import { describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { computeSegmentTimeline, segmentExtent } from '@/lib/shareVideo/flyover/segmentTimeline'
import { computePlaybarSections, computeSegmentProfiles } from './playbar'

const { data } = createDemoTrailRoute('Demo')

/** The demo route moved north, with its altitude replaced. */
function segment(index: number, altitude: (ratio: number) => number | null = r => 1000 + (r * 500)): ShareRenderData {
  return {
    ...data,
    trackPoints: data.trackPoints.map(p => ({
      lat: p.lat + (index * 0.3),
      lng: p.lng,
    })),
    timeline: data.timeline!.map((p, i, all) => ({
      ...p,
      altitudeM: altitude(i / (all.length - 1)),
    })),
  }
}

const many = (count: number) => Array.from({ length: count }, (_, i) => segment(i))

describe('computePlaybarSections with several segments', () => {
  it.each([2, 10])('takes the boundaries of %i segments from the video timeline', (count) => {
    const segments = many(count).map(segmentExtent)
    const timeline = computeSegmentTimeline({
      durationMs: 90_000,
      segments,
    })
    const sections = computePlaybarSections(90_000, { segments })

    const travels = sections.filter(s => s.id === 'travel')
    expect(travels.map(({ startMs, endMs }) => ({
      startMs,
      endMs,
    }))).toEqual(timeline.travels)
    expect(travels.map(s => s.segment)).toEqual(Array.from({ length: count }, (_, i) => i))
    expect(sections.filter(s => s.id === 'transition').map(({ startMs, endMs }) => ({
      startMs,
      endMs,
    }))).toEqual(timeline.transitions.map(({ startMs, endMs }) => ({
      startMs,
      endMs,
    })))
    expect(sections[0]).toMatchObject({
      id: 'intro',
      endMs: timeline.parts.introEnd,
    })
    expect(sections.slice(-3).map(s => s.id)).toEqual(['outro', 'flat', 'hold'])
    sections.slice(1).forEach((s, i) => expect(s.startMs).toBe(sections[i].endMs))
    expect(sections.reduce((sum, s) => sum + s.ratio, 0)).toBeCloseTo(1)
  })

  it('merges only the parts after the last travel on narrow screens', () => {
    const segments = many(3).map(segmentExtent)
    const sections = computePlaybarSections(60_000, {
      segments,
      compact: true,
    })

    expect(sections.map(s => s.id)).toEqual(['intro', 'travel', 'transition', 'travel', 'transition', 'travel', 'ending'])
    expect(sections.at(-1)).toMatchObject({
      startMs: computeSegmentTimeline({
        durationMs: 60_000,
        segments,
      }).parts.travelEnd,
      endMs: 60_000,
    })
  })

  it('is the single-route layout for one segment', () => {
    expect(computePlaybarSections(30_000, { segments: [segmentExtent(data)] })).toEqual(computePlaybarSections(30_000))
  })
})

describe('computeSegmentProfiles', () => {
  const travels = [{
    startMs: 2000,
    endMs: 10_000,
  }, {
    startMs: 12_000,
    endMs: 30_000,
  }]

  it('uses one height scale for every segment', () => {
    const [low, high] = computeSegmentProfiles([segment(0, r => r * 100), segment(1, r => 900 + (r * 100))], travels)

    expect(low).toMatchObject({
      minM: 0,
      maxM: 1000,
    })
    expect(high).toMatchObject({
      minM: 0,
      maxM: 1000,
    })
    expect(low!.points.at(-1)!.level).toBeCloseTo(0.1)
    expect(high!.points[0].level).toBeCloseTo(0.9)
    expect(high!.points[0].timeMs).toBe(12_000)
    expect(high!.points.at(-1)!.timeMs).toBe(30_000)
  })

  it('leaves out a segment without altitude', () => {
    const [known, unknown] = computeSegmentProfiles([segment(0), segment(1, () => null)], travels)

    expect(known).not.toBeNull()
    expect(unknown).toBeNull()
  })

  it('paces each segment by its own clock, by distance without one', () => {
    const climb = segment(0, r => r * 1000)
    const stopped = {
      ...climb,
      timeline: climb.timeline!.map((p, i, all) => ({
        ...p,
        elapsedSec: i <= all.length / 4 ? i : i + 10_000,
      })),
    }
    const untimed = {
      ...climb,
      timeline: climb.timeline!.map(p => ({
        ...p,
        elapsedSec: null,
      })),
    }
    const middle = (travelPacing: 'time' | 'distance') => computeSegmentProfiles([stopped, untimed], travels, {
      travelPacing,
      pointCounts: [101, 101],
    }).map(profile => profile!.points[50].elevationM)

    expect(middle('time')[0]).toBeLessThan(middle('distance')[0])
    expect(middle('time')[1]).toBe(middle('distance')[1])
  })
})
