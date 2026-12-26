import { describe, expect, it } from 'vitest'
import { getClosingWindow } from './flyoverTimeline'
import { createSegmentActivity } from './segmentActivity'
import { makeTestVideo, type TestSegmentSpec } from './segmentTestData'

function setup(specs: TestSegmentSpec[]) {
  const { data, options } = makeTestVideo(specs)
  const activity = createSegmentActivity({
    segments: options.segments!,
    durationMs: options.durationMs,
  })
  /** The reading with the progress the camera would pass at `tMs`. */
  const sampleAt = (tMs: number) => activity.sampleAt(activity.localProgress(activity.locate(tMs).index, tMs), tMs)
  return {
    data,
    activity,
    sampleAt,
  }
}

const KEYS = ['distanceKm', 'elapsedSec', 'ascentM', 'descentM', 'maxElevationM'] as const

describe('segment activity', () => {
  it('keeps the totals continuous and ends on the sum of the segments', () => {
    const { data, activity, sampleAt } = setup([{}, {}, {}])
    const { travels, transitions } = activity.timeline
    transitions.forEach(({ startMs, endMs }, i) => {
      const before = sampleAt(startMs - 0.001)
      for (const tMs of [startMs, (startMs + endMs) / 2, endMs]) {
        const at = sampleAt(tMs)
        for (const key of KEYS) {
          expect(at[key]).toBeCloseTo(before[key] as number, 2)
        }
        expect(at.distanceKm).toBeCloseTo(4 * (i + 1))
      }
      expect(sampleAt(endMs + 0.001).distanceKm).toBeCloseTo(before.distanceKm, 2)
    })
    const end = sampleAt(travels[2].endMs)
    expect(end.distanceKm).toBeCloseTo(data.stats.distanceKm)
    expect(end.elapsedSec).toBeCloseTo(data.stats.durationSec)
    expect(end.ascentM).toBeCloseTo(data.stats.ascentM!)
    expect(data.stats.descentM).toBe(900)
    expect(end.descentM).toBeCloseTo(900)
    expect(end.maxElevationM).toBeCloseTo(data.stats.maxElevationM!)
  })

  it('never lets a total go down', () => {
    const { activity, sampleAt } = setup([{}, {
      elevation: false,
      time: false,
    }, { timeline: false }])
    let last = sampleAt(0)
    for (let tMs = 100; tMs <= activity.timeline.durationMs; tMs += 100) {
      const next = sampleAt(tMs)
      for (const key of KEYS) {
        expect(next[key] ?? 0).toBeGreaterThanOrEqual((last[key] ?? 0) - 1e-6)
      }
      last = next
    }
    expect(last.distanceKm).toBeCloseTo(12)
  })

  it('has no live values in a transition', () => {
    const { activity, sampleAt } = setup([{}, {}])
    const [{ startMs, endMs }] = activity.timeline.transitions
    for (const tMs of [startMs, (startMs + endMs) / 2, endMs - 1]) {
      expect(sampleAt(tMs)).toMatchObject({
        paceSecPerKm: null,
        speedKmh: null,
        heartRate: null,
        altitudeM: undefined,
      })
    }
  })

  it('reads heart rate and altitude from the current segment only', () => {
    const { activity, sampleAt } = setup([{}, {
      heartRate: false,
      elevation: false,
    }, { timeline: false }])
    const [first, second, third] = activity.timeline.travels.map(({ startMs, endMs }) => sampleAt((startMs + endMs) / 2))
    expect(first.heartRate).toBeGreaterThan(0)
    expect(first.altitudeM).toBeGreaterThan(0)
    expect(second.heartRate).toBeNull()
    expect(second.altitudeM).toBeUndefined()
    // Without a timeline the profile still gives the altitude, nothing gives the pace.
    expect(third.altitudeM).toBeGreaterThan(0)
    expect(third.paceSecPerKm).toBeNull()
    expect(third.heartRate).toBeNull()
  })

  it('has no highest point before a segment with elevation', () => {
    const { activity, sampleAt } = setup([{ elevation: false }, {}])
    expect(sampleAt(activity.timeline.travels[0].endMs).maxElevationM).toBeNull()
    expect(sampleAt(activity.timeline.travels[1].endMs).maxElevationM).toBeCloseTo(1300)
  })

  it('closes once, after the last travel', () => {
    const { activity } = setup([{}, {}, {}])
    const { startMs } = getClosingWindow(activity.timeline.parts)
    expect(startMs).toBe(activity.timeline.travels[2].endMs)
    expect(startMs).toBeGreaterThan(activity.timeline.transitions[1].endMs)
  })

  it('serves the series positions of the same readings', () => {
    const { activity, sampleAt } = setup([{}, {}])
    for (const tMs of [5000, activity.timeline.transitions[0].startMs + 10, 20000]) {
      const { index, local } = activity.positionAt(activity.localProgress(activity.locate(tMs).index, tMs), tMs)
      expect(activity.series.sampleAt(index, local)).toEqual(sampleAt(tMs))
    }
  })

  it('swaps what is shown in the middle of a transition', () => {
    const { activity } = setup([{}, {}])
    const [{ startMs, endMs }] = activity.timeline.transitions
    const at = (u: number) => activity.shown(startMs + ((endMs - startMs) * u))
    expect(activity.shown(startMs - 1)).toEqual({
      index: 0,
      alpha: 1,
    })
    expect(at(0.1)).toEqual({
      index: 0,
      alpha: 1,
    })
    expect(at(0.5).alpha).toBeCloseTo(0)
    expect(at(0.45).index).toBe(0)
    expect(at(0.55).index).toBe(1)
    expect(at(0.9)).toEqual({
      index: 1,
      alpha: 1,
    })
  })
})
