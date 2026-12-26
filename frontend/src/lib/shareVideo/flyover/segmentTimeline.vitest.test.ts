import { describe, expect, it } from 'vitest'
import { FLYOVER_PART_RANGES } from './constants'
import { computeFlyoverSegments } from './flyoverTimeline'
import { computeSegmentTimeline, getMinimumDurationMs, locateOnTimeline, type SegmentExtent, segmentExtent } from './segmentTimeline'
import type { FlyoverPartSeconds } from '../types'

const NO_PARTS: FlyoverPartSeconds = {
  intro: 0,
  outro: 0,
  flat: 0,
  hold: 0,
}
const LONGEST_PARTS: FlyoverPartSeconds = {
  intro: FLYOVER_PART_RANGES.intro.max,
  outro: FLYOVER_PART_RANGES.outro.max,
  flat: FLYOVER_PART_RANGES.flat.max,
  hold: FLYOVER_PART_RANGES.hold.max,
}
const M_PER_DEG = 111_195

/** Segments heading nowhere, `gapsM` apart. */
function extents(distancesKm: number[], gapM = 0): SegmentExtent[] {
  return distancesKm.map((distanceKm, i) => {
    const at = {
      lat: 24 + ((i * gapM) / M_PER_DEG),
      lng: 121,
    }
    return {
      distanceKm,
      start: at,
      end: at,
    }
  })
}

const seconds = ({ startMs, endMs }: { startMs: number; endMs: number; }) => (endMs - startMs) / 1000

describe('computeSegmentTimeline', () => {
  it('gives every segment 4 seconds and shares the rest by distance', () => {
    const { travels, transitions, parts } = computeSegmentTimeline({
      durationMs: 60_000,
      segments: extents([10, 20, 30]),
    })
    expect(travels.map(seconds)).toEqual([expect.closeTo(9.833, 2), expect.closeTo(15.667, 2), expect.closeTo(21.5, 2)])
    expect(transitions.map(seconds)).toEqual([expect.closeTo(2, 6), expect.closeTo(2, 6)])
    expect(parts).toMatchObject({
      introEnd: 2000,
      travelEnd: 53_000,
      outroEnd: 55_500,
      flatTransitionEnd: 57_000,
      holdEnd: 60_000,
    })
  })

  it.each([2, 10])('joins the pieces of %i segments without a gap or an overlap', (count) => {
    const { travels, transitions, parts } = computeSegmentTimeline({
      durationMs: 100_000,
      segments: extents(Array.from({ length: count }, (_, i) => i + 1), 30_000),
    })
    expect(travels).toHaveLength(count)
    expect(transitions).toHaveLength(count - 1)
    expect(travels[0].startMs).toBe(parts.introEnd)
    expect(travels[count - 1].endMs).toBe(parts.travelEnd)
    transitions.forEach((transition, i) => {
      expect(transition.startMs).toBe(travels[i].endMs)
      expect(transition.endMs).toBe(travels[i + 1].startMs)
    })
  })

  it.each([
    [2, {}],
    [10, {}],
    [10, LONGEST_PARTS],
    [2, NO_PARTS],
  ])('keeps the picked parts at the minimum length of %i segments', (count, picked) => {
    const segments = extents(Array.from({ length: count }, () => 5), 30_000)
    const durationMs = getMinimumDurationMs(segments, picked)
    const { travels, parts } = computeSegmentTimeline({
      durationMs,
      parts: picked,
      segments,
    })
    const wanted = {
      intro: 2,
      outro: 2.5,
      flat: 1.5,
      hold: 3,
      ...picked,
    }
    expect(parts.introEnd).toBeCloseTo(wanted.intro * 1000, 6)
    expect(parts.outroEnd - parts.travelEnd).toBeCloseTo(wanted.outro * 1000, 6)
    expect(parts.flatTransitionEnd - parts.outroEnd).toBeCloseTo(wanted.flat * 1000, 6)
    expect(parts.holdEnd - parts.flatTransitionEnd).toBeCloseTo(wanted.hold * 1000, 6)
    travels.forEach(travel => expect(seconds(travel)).toBeGreaterThanOrEqual(4 - 1e-9))
  })

  it('shrinks everything alike in a video that is too short', () => {
    const { travels, transitions, parts } = computeSegmentTimeline({
      durationMs: 15_000,
      segments: extents(Array.from({ length: 10 }, () => 5)),
    })
    const all = [...travels, ...transitions].map(seconds)
    expect(Math.min(...all)).toBeGreaterThan(0)
    expect(seconds(travels[3]) / seconds(transitions[3])).toBeCloseTo(2, 6)
    expect(parts.introEnd / 1000 / seconds(transitions[0])).toBeCloseTo(1, 6)
    expect(parts.holdEnd).toBe(15_000)
  })

  it('shares evenly when no segment has a distance', () => {
    const { travels } = computeSegmentTimeline({
      durationMs: 40_000,
      segments: extents([0, NaN]),
    })
    expect(seconds(travels[0])).toBeCloseTo(seconds(travels[1]), 6)
  })

  it.each([15_000, 13_000, 30_000])('splits a single segment as a video of one route (%i ms)', (durationMs) => {
    const { travels, transitions, parts } = computeSegmentTimeline({
      durationMs,
      segments: extents([5]),
    })
    const single = computeFlyoverSegments(durationMs)
    expect(parts).toEqual(single)
    expect(travels).toEqual([{
      startMs: single.introEnd,
      endMs: single.travelEnd,
    }])
    expect(transitions).toEqual([])
  })
})

describe('getMinimumDurationMs', () => {
  it('fits the longest video of ten segments', () => {
    expect(getMinimumDurationMs(extents(Array.from({ length: 10 }, () => 5), 30_000), LONGEST_PARTS)).toBe(91_000)
  })

  it('is never below 15 seconds, and whole seconds only', () => {
    expect(getMinimumDurationMs(extents([5]))).toBe(15_000)
    expect(getMinimumDurationMs(extents([5, 5]), NO_PARTS)).toBe(15_000)
    // 9 + 1.5 + 8 = 18.5
    expect(getMinimumDurationMs(extents([5, 5], 200_000))).toBe(19_000)
  })
})

describe('locateOnTimeline', () => {
  const timeline = computeSegmentTimeline({
    durationMs: 40_000,
    segments: extents([5, 5]),
  })
  const [first, second] = timeline.travels

  it('counts the intro to the first segment and the closing parts to the last', () => {
    expect(locateOnTimeline(timeline, 0)).toEqual({
      index: 0,
      inTransition: false,
    })
    expect(locateOnTimeline(timeline, 40_000)).toEqual({
      index: 1,
      inTransition: false,
    })
  })

  it('names the segment before a transition while in it', () => {
    expect(locateOnTimeline(timeline, first.endMs - 1).inTransition).toBe(false)
    expect(locateOnTimeline(timeline, first.endMs)).toEqual({
      index: 0,
      inTransition: true,
    })
    expect(locateOnTimeline(timeline, second.startMs)).toEqual({
      index: 1,
      inTransition: false,
    })
  })
})

describe('segmentExtent', () => {
  it('reads the distance and both ends', () => {
    const trackPoints = [[24, 121], [24.1, 121.1], [24.2, 121.3]].map(([lat, lng]) => ({
      lat,
      lng,
    }))
    expect(segmentExtent({
      stats: { distanceKm: 7 },
      trackPoints,
    } as Parameters<typeof segmentExtent>[0])).toEqual({
      distanceKm: 7,
      start: trackPoints[0],
      end: trackPoints[2],
    })
  })
})

describe('picked travel lengths', () => {
  const picked = (...list: (number | undefined)[]) => extents([10, 20, 30]).map((extent, i) => ({
    ...extent,
    ...(list[i] !== undefined && { travelSeconds: list[i] }),
  }))

  it('keeps a picked length and shares the rest among the others', () => {
    const { travels, parts } = computeSegmentTimeline({
      durationMs: 60_000,
      segments: picked(undefined, 12),
    })
    // 60 - 9 (parts) - 4 (transitions) - 12 = 35, of which 27 beyond the minimum are shared 10 : 30.
    expect(travels.map(seconds)).toEqual([expect.closeTo(10.75, 6), expect.closeTo(12, 6), expect.closeTo(24.25, 6)])
    expect(travels[2].endMs).toBe(parts.travelEnd)
  })

  it('counts picked lengths in the shortest video', () => {
    expect(getMinimumDurationMs(picked(undefined, 12, 20))).toBe((9 + 4 + 4 + 12 + 20) * 1000)
  })

  it('spreads what is left by length when every segment is picked', () => {
    const { travels } = computeSegmentTimeline({
      durationMs: 53_000,
      segments: picked(10, 10, 16),
    })
    expect(travels.map(seconds)).toEqual([expect.closeTo(11.111, 2), expect.closeTo(11.111, 2), expect.closeTo(17.778, 2)])
  })

  it('leaves segments without a distance an equal share', () => {
    const { travels } = computeSegmentTimeline({
      durationMs: 60_000,
      segments: extents([0, 0, 5]).map((extent, i) => (i === 2
        ? {
          ...extent,
          travelSeconds: 7,
        }
        : extent)),
    })
    expect(travels.map(seconds)).toEqual([expect.closeTo(20, 6), expect.closeTo(20, 6), expect.closeTo(7, 6)])
  })
})
