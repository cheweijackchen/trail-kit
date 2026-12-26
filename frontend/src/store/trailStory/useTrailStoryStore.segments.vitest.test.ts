import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import type { LoadedSegment } from '@/lib/routeFile/loadSegments'
import { getFlyoverDefaultDurationMs } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { useTrailStoryStore } from './useTrailStoryStore'

const get = () => useTrailStoryStore.getState()
const actions = () => get().actions

function loaded(name: string, { day, distanceKm = 10 }: { day?: number; distanceKm?: number; } = {}): LoadedSegment {
  const route = createDemoTrailRoute(name)
  return {
    route: {
      name,
      ...(day !== undefined && { startTimeMs: Date.UTC(2026, 0, day, 4) }),
      data: {
        ...route.data,
        stats: {
          ...route.data.stats,
          distanceKm,
        },
      },
    },
  }
}

const names = () => get().segments.map(s => s.route.name)
const ids = () => get().segments.map(s => s.id)
const view = {
  id: 'v1',
  arrivalShare: 0.5,
  holdMs: 2000,
  bearingOffsetDeg: 0,
  pitchDeg: 45,
  distanceRatio: 1,
}

describe('trail story segments', () => {
  beforeEach(() => {
    actions().reset()
  })

  it('takes the title, length and data of a first single route', () => {
    const item = loaded('a', { distanceKm: 20 })
    actions().addRoutes([item])

    expect(get().title).toBe('a')
    expect(get().data).toBe(item.route.data)
    expect(get().durationMs).toBe(getFlyoverDefaultDurationMs(20))
  })

  it('sorts by start time, totals the data and keeps the title of the first batch', () => {
    actions().addRoutes([loaded('b', { day: 2 }), loaded('a', { day: 1 })])
    expect(names()).toEqual(['a', 'b'])
    expect(get().title).toBe('a')
    expect(get().data?.stats.distanceKm).toBe(20)

    actions().addRoutes([loaded('c', {
      day: 0,
      distanceKm: 30,
    })])
    expect(names()).toEqual(['c', 'a', 'b'])
    expect(get().title).toBe('a')
    expect(get().durationMs).toBe(getFlyoverDefaultDurationMs(50))
  })

  it('stops sorting once the order was changed by hand', () => {
    actions().addRoutes([loaded('a', { day: 2 }), loaded('b', { day: 3 })])
    actions().moveSegment(ids()[1], 0)
    actions().addRoutes([loaded('c', { day: 1 })])

    expect(names()).toEqual(['b', 'a', 'c'])
  })

  it('reports how many segments are over the limit', () => {
    actions().addRoutes(Array.from({ length: 9 }, (_, i) => loaded(`s${i}`)))

    expect(actions().addRoutes([loaded('x'), loaded('y'), loaded('z')])).toEqual({ skippedCount: 2 })
    expect(get().segments).toHaveLength(10)
  })

  it('renames without a new data object; an empty name restores the default', () => {
    actions().addRoutes([loaded('a'), loaded('b')])
    const { data } = get()

    actions().renameSegment(ids()[0], '  Summit day  ')
    expect(get().segments[0].customName).toBe('Summit day')
    expect(get().data).toBe(data)
    actions().renameSegment(ids()[0], '   ')
    expect(get().segments[0].customName).toBeNull()
    expect(get().title).toBe('a')
  })

  it('makes a new data object when the order or the content changes', () => {
    actions().addRoutes([loaded('a'), loaded('b'), loaded('c')])
    const first = get().data

    actions().moveSegment(ids()[2], 0)
    expect(names()).toEqual(['c', 'a', 'b'])
    expect(get().data).not.toBe(first)

    actions().removeSegment(ids()[0])
    actions().removeSegment(ids()[0])
    expect(get().data).toBe(get().segments[0].route.data)
  })

  it('ignores a move that changes nothing', () => {
    actions().addRoutes([loaded('a', { day: 2 }), loaded('b', { day: 3 })])
    const { data } = get()
    actions().moveSegment(ids()[0], -1)
    actions().moveSegment('gone', 0)

    expect(get().data).toBe(data)
    actions().addRoutes([loaded('c', { day: 1 })])
    expect(names()).toEqual(['c', 'a', 'b'])
  })

  it('removing the last segment is removing the route', () => {
    actions().addRoutes([loaded('a')])
    actions().removeSegment(ids()[0])

    expect(get()).toMatchObject({
      segments: [],
      data: null,
      title: '',
    })
  })

  it('replaces every segment with setRoute, counting it as a new generation', () => {
    actions().addRoutes([loaded('a'), loaded('b')])
    const { generation } = get()
    actions().setRoute(loaded('c').route)

    expect(names()).toEqual(['c'])
    expect(get().title).toBe('c')
    expect(get().generation).toBeGreaterThan(generation)
    const replaced = get().generation
    actions().reset()
    expect(get().generation).toBeGreaterThan(replaced)
  })

  it('keeps a picked length and only lengthens it below the minimum', () => {
    actions().addRoutes([loaded('a'), loaded('b')])
    actions().updateSettings({ durationMs: 40_000 })
    actions().addRoutes([loaded('c')])
    expect(get().durationMs).toBe(40_000)

    actions().addRoutes(Array.from({ length: 7 }, (_, i) => loaded(`s${i}`)))
    // Ten segments of 4 s, nine 2 s pans and the 9 s of fixed parts.
    expect(get().durationMs).toBe(67_000)

    actions().updateSettings({ durationMs: 15_000 })
    expect(get().durationMs).toBe(67_000)
    actions().updateSettings({
      timelineParts: {
        ...get().timelineParts,
        intro: {
          enabled: true,
          seconds: 6,
        },
      },
    })
    expect(get().durationMs).toBeGreaterThan(67_000)
  })

  it('drops camera views with the segment they were made on', () => {
    actions().addRoutes([loaded('a')])
    actions().updateSettings({ cameraViews: [view] })
    actions().addRoutes([loaded('b'), loaded('c')])
    actions().removeSegment(ids()[1])
    expect(get().cameraViews).toHaveLength(1)

    actions().removeSegment(ids()[0])
    expect(get().cameraViews).toEqual([])
  })
})

describe('the style of one segment', () => {
  beforeEach(() => {
    actions().reset()
    actions().addRoutes([loaded('a'), loaded('b'), loaded('c')])
  })

  it('changes the color without a new data object, and clears them all at once', () => {
    const { data, durationMs } = get()
    actions().updateSegment(ids()[1], {
      color: {
        kind: 'custom',
        value: '#ff0000',
      },
    })
    expect(get().segments[1].color).toEqual({
      kind: 'custom',
      value: '#ff0000',
    })
    expect(get().data).toBe(data)
    expect(get().durationMs).toBe(durationMs)

    actions().clearSegmentColors()
    expect(get().segments.every(s => s.color === null)).toBe(true)
  })

  it('keeps the style with its segment when that is moved', () => {
    actions().updateSegment(ids()[0], { travelSeconds: 9 })
    actions().moveSegment(ids()[0], 2)
    expect(get().segments.map(s => s.travelSeconds)).toEqual([null, null, 9])
  })

  it('makes the video longer only when the lengths no longer fit', () => {
    const before = get().durationMs
    actions().updateSegment(ids()[0], { travelSeconds: 5 })
    expect(get().durationMs).toBe(before)

    actions().updateSegment(ids()[0], { travelSeconds: 60 })
    expect(get().durationMs).toBeGreaterThanOrEqual(68_000)
  })

  it('limits a single segment to two minutes', () => {
    actions().updateSegment(ids()[0], { travelSeconds: 150 })
    expect(get().segments[0].travelSeconds).toBe(120)
  })

  it('never lets the lengths exceed the longest video', () => {
    for (const id of ids()) {
      actions().updateSegment(id, { travelSeconds: 60 })
    }
    const total = get().segments.reduce((sum, s) => sum + s.travelSeconds!, 0)
    expect(get().durationMs).toBe(180_000)
    expect(total).toBeLessThan(180)
    expect(Math.min(...get().segments.map(s => s.travelSeconds!))).toBeGreaterThanOrEqual(4)
  })

  it('is exactly as long as needed once every segment is picked', () => {
    for (const id of ids()) {
      actions().updateSegment(id, { travelSeconds: 6 })
    }
    const needed = get().durationMs
    actions().updateSettings({ durationMs: 90_000 })
    expect(get().durationMs).toBe(needed)

    actions().updateSegment(ids()[0], { travelSeconds: null })
    actions().updateSettings({ durationMs: 90_000 })
    expect(get().durationMs).toBe(90_000)
  })
})
