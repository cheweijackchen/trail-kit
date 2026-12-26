import { describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { cameraViewRegion, type FlyoverCameraView } from '@/lib/shareVideo/flyover/cameraViews'
import { computeSegmentTimeline, getMinimumDurationMs, timedExtent } from '@/lib/shareVideo/flyover/segmentTimeline'
import {
  cameraTravel,
  cameraTravels,
  dragView,
  findSuggestionSlot,
  findViewSlot,
  placeSegmentViews,
  retimeCameraView,
  segmentViewRamps,
  viewBounds,
  viewShareAt,
} from './cameraTimeline'
import { DEFAULT_TIMELINE_PARTS, resolvePartSeconds } from './settings'

const route = createDemoTrailRoute('Demo')
const segments = (count: number) => Array.from({ length: count }, (_, i) => ({
  id: `s${i}`,
  data: route.data,
}))

function travelsOf(count: number, durationMs?: number) {
  const list = segments(count)
  const duration = durationMs ?? getMinimumDurationMs(list.map(timedExtent), resolvePartSeconds(DEFAULT_TIMELINE_PARTS))
  return {
    duration,
    travels: cameraTravels(duration, DEFAULT_TIMELINE_PARTS, list),
  }
}

const view = (id: string, segmentId: string, arrivalShare: number, holdMs = 2000): FlyoverCameraView => ({
  id,
  segmentId,
  arrivalShare,
  holdMs,
  bearingOffsetDeg: 0,
  pitchDeg: 60,
  distanceRatio: 1,
})

describe('cameraTravels', () => {
  it('is the plain travel of a single route', () => {
    expect(cameraTravels(40_000, DEFAULT_TIMELINE_PARTS, segments(1))).toEqual([cameraTravel(40_000, DEFAULT_TIMELINE_PARTS)])
    expect(cameraTravels(40_000, DEFAULT_TIMELINE_PARTS)).toEqual([cameraTravel(40_000, DEFAULT_TIMELINE_PARTS)])
  })

  it.each([2, 10])('has one travel per segment, as the video times %i of them', (count) => {
    const { duration, travels } = travelsOf(count)
    const timeline = computeSegmentTimeline({
      durationMs: duration,
      parts: resolvePartSeconds(DEFAULT_TIMELINE_PARTS),
      segments: segments(count).map(timedExtent),
    })

    expect(travels).toEqual(timeline.travels.map((travel, i) => ({
      ...travel,
      segmentId: `s${i}`,
    })))
  })
})

describe('placeSegmentViews', () => {
  it.each([2, 10])('keeps every view inside the room of its own segment (%i segments)', (count) => {
    const { travels } = travelsOf(count)
    const views = travels.flatMap((_, i) => [view(`a${i}`, `s${i}`, 0, 20_000), view(`b${i}`, `s${i}`, 1)])
    const { placed, unplaced } = placeSegmentViews(views, travels)

    expect(placed.length + unplaced.length).toBe(views.length)
    expect(new Set(placed.map(item => item.segmentId)).size).toBe(count)
    for (const item of placed) {
      const region = cameraViewRegion(travels[Number(item.segmentId!.slice(1))])
      expect(item.startMs).toBeGreaterThanOrEqual(region.startMs - 1e-6)
      expect(item.endMs).toBeLessThanOrEqual(region.endMs + 1e-6)
    }
    expect(placed.map(item => item.startMs)).toEqual([...placed.map(item => item.startMs)].sort((a, b) => a - b))
  })

  it('keeps a view at the same share of its segment wherever the segment plays', () => {
    const before = travelsOf(2, 40_000).travels
    const after = [before[0], before[1]].map((travel, i) => ({
      ...travel,
      segmentId: `s${1 - i}`,
    }))
    const [was] = placeSegmentViews([view('a', 's0', 0.5)], before).placed
    const [is] = placeSegmentViews([view('a', 's0', 0.5)], after).placed

    expect(viewShareAt(was.startMs, before[0])).toBeCloseTo(0.5)
    expect(viewShareAt(is.startMs, after[1])).toBeCloseTo(0.5)
  })

  it('never turns straight from one segment to the next', () => {
    const { travels } = travelsOf(2)
    const { placed } = placeSegmentViews([view('a', 's0', 1), view('b', 's1', 0)], travels)
    const ramps = segmentViewRamps(placed, travels)

    expect(ramps.map(ramp => ramp.direct)).toEqual([false, false])
    expect(ramps[0].outEndMs).toBeLessThanOrEqual(travels[0].endMs)
    expect(ramps[1].inStartMs).toBeGreaterThanOrEqual(travels[1].startMs)
  })
})

describe('findViewSlot with several segments', () => {
  const { travels } = travelsOf(3, 60_000)
  const regions = travels.map(cameraViewRegion)
  const full = (i: number) => view(`full${i}`, `s${i}`, 0, 60_000)

  it('adds nearby when the playhead is in a transition', () => {
    const slot = findViewSlot([], regions, travels[0].endMs + 500)

    expect(slot).toMatchObject({
      kind: 'nearby',
      endMs: regions[0].endMs,
    })
  })

  it('takes the next segment when its start is nearer', () => {
    const slot = findViewSlot([], regions, travels[1].startMs - 1)

    expect(slot).toMatchObject({
      kind: 'nearby',
      startMs: regions[1].startMs,
    })
  })

  it('finds room in another segment when this one is full', () => {
    const { placed } = placeSegmentViews([full(0), full(1)], travels)
    const slot = findViewSlot(placed, regions, travels[0].startMs - 500)

    expect(slot).toMatchObject({
      kind: 'nearby',
      startMs: regions[2].startMs,
    })
  })

  it('is full only when every segment is', () => {
    const { placed } = placeSegmentViews([full(0), full(1), full(2)], travels)

    expect(findViewSlot(placed, regions, 0)).toEqual({ kind: 'full' })
  })

  it('does not offer a suggestion a place in another segment', () => {
    const { placed } = placeSegmentViews([full(0)], travels)

    expect(findSuggestionSlot(placed, regions[0], regions[0].endMs - 2000)).toEqual({ kind: 'full' })
  })
})

describe('dragging with several segments', () => {
  const { travels } = travelsOf(2, 40_000)
  const regions = travels.map(cameraViewRegion)
  const views = [view('a', 's0', 0.3), view('b', 's1', 0.3)]
  const { placed } = placeSegmentViews(views, travels)

  it('stops a block at the edges of its own segment', () => {
    const first = dragView(placed[0], 'move', 100_000, viewBounds(placed, 'a', regions))
    const second = dragView(placed[1], 'move', -100_000, viewBounds(placed, 'b', regions))
    const stretched = dragView(placed[0], 'end', 100_000, viewBounds(placed, 'a', regions))

    expect(first.endMs).toBeCloseTo(regions[0].endMs, 6)
    expect(second.startMs).toBeCloseTo(regions[1].startMs, 6)
    expect(stretched.endMs).toBeLessThanOrEqual(regions[0].endMs)
  })

  it('rewrites only the dragged view, in shares of its own segment', () => {
    const range = {
      startMs: regions[1].startMs + 1000,
      endMs: regions[1].startMs + 3000,
    }
    const next = retimeCameraView(views, 'b', range, travels[1], 'move')

    expect(next[0]).toBe(views[0])
    expect(placeSegmentViews(next, travels).placed[1].startMs).toBeCloseTo(range.startMs, 6)
  })

  it('does not take a view of another segment along', () => {
    const reversed = [view('a', 's0', 0.9), view('b', 's1', 0.1)]
    const at = placeSegmentViews(reversed, travels).placed[0]
    const next = retimeCameraView(reversed, 'a', {
      startMs: at.startMs - 100,
      endMs: at.endMs - 100,
    }, travels[0], 'move')

    expect(next[1]).toBe(reversed[1])
  })
})
