import { describe, expect, it } from 'vitest'
import type { ShareRenderData, ShareStats, TrackTimelinePoint } from '@/lib/shareImage/types'
import {
  addSegments,
  MAX_SEGMENTS,
  mergeSegmentData,
  resolveSegmentNames,
  sortSegmentsByStartTime,
  type TrailSegment,
} from './segments'

interface SegmentOptions {
  start?: string;
  stats?: Partial<ShareStats>;
  data?: Partial<ShareRenderData>;
  trackName?: string;
  customName?: string;
}

function segment(id: string, { start, stats, data, trackName, customName }: SegmentOptions = {}): TrailSegment {
  return {
    id,
    trackName,
    customName: customName ?? null,
    color: null,
    travelSeconds: null,
    route: {
      name: `file-${id}`,
      ...(start ? { startTimeMs: Date.parse(start) } : {}),
      data: {
        stats: {
          distanceKm: 10,
          ascentM: 500,
          descentM: 500,
          durationSec: 3600,
          maxElevationM: 2000,
          avgHeartRate: 120,
          avgPaceSecPerKm: 360,
          avgSpeedKmh: 10,
          activityName: `file-${id}`,
          ...stats,
        },
        trackPoints: [{
          lat: 24,
          lng: 121 
        }, {
          lat: 24.01,
          lng: 121 
        }],
        elevationSamples: [{
          distanceKm: 0,
          elevationM: 100 
        }],
        ...data,
      },
    },
  }
}

const ids = (segments: readonly TrailSegment[]) => segments.map(s => s.id)

function freeze(segments: TrailSegment[]): readonly TrailSegment[] {
  segments.forEach((s) => {
    Object.values(s.route.data).forEach(value => Object.freeze(value))
    Object.freeze(s.route.data)
    Object.freeze(s)
  })
  return Object.freeze(segments)
}

describe('sortSegmentsByStartTime', () => {
  it('sorts by start time without touching the input', () => {
    const input = freeze([segment('b', { start: '2026-01-02T00:00:00Z' }), segment('a', { start: '2026-01-01T00:00:00Z' })])
    expect(ids(sortSegmentsByStartTime(input))).toEqual(['a', 'b'])
    expect(ids(input)).toEqual(['b', 'a'])
  })

  it('keeps the import order when any segment has no time', () => {
    const input = [segment('b', { start: '2026-01-02T00:00:00Z' }), segment('x'), segment('a', { start: '2026-01-01T00:00:00Z' })]
    expect(ids(sortSegmentsByStartTime(input))).toEqual(['b', 'x', 'a'])
  })
})

describe('addSegments', () => {
  const late = segment('late', { start: '2026-01-03T00:00:00Z' })
  const early = segment('early', { start: '2026-01-01T00:00:00Z' })

  it('sorts the combined list', () => {
    const current = freeze([late])
    const result = addSegments(current, freeze([early]))
    expect(ids(result.segments)).toEqual(['early', 'late'])
    expect(result.skippedCount).toBe(0)
    expect(ids(current)).toEqual(['late'])
  })

  it('appends without sorting after a manual reorder', () => {
    expect(ids(addSegments([late], [early], { keepOrder: true }).segments)).toEqual(['late', 'early'])
  })

  it('fills up to the limit in import order and reports the rest', () => {
    const incoming = Array.from({ length: 12 }, (_, i) =>
      segment(`${i}`, { start: `2026-01-${String(20 - i).padStart(2, '0')}T00:00:00Z` }))
    const result = addSegments([], incoming)
    expect(MAX_SEGMENTS).toBe(10)
    expect(ids(result.segments)).toEqual(['9', '8', '7', '6', '5', '4', '3', '2', '1', '0'])
    expect(result.skippedCount).toBe(2)
    expect(addSegments(result.segments, [late]).skippedCount).toBe(1)
  })
})

describe('resolveSegmentNames', () => {
  const day = (n: number) => ({
    kind: 'day',
    day: n 
  })
  const text = (value: string) => ({
    kind: 'text',
    text: value 
  })

  it('numbers days by local calendar date, keeping rest days', () => {
    // Tests run in Asia/Taipei (UTC+8): the first two share a UTC date but not a local one.
    const names = resolveSegmentNames([
      segment('a', { start: '2026-01-01T15:59:00Z' }),
      segment('b', { start: '2026-01-01T16:00:00Z' }),
      segment('c', { start: '2026-01-03T16:00:00Z' }),
    ])
    expect(names).toEqual([day(1), day(2), day(4)])
  })

  it('numbers by date even after a manual reorder', () => {
    const names = resolveSegmentNames([
      segment('b', { start: '2026-01-02T00:00:00Z' }),
      segment('a', { start: '2026-01-01T00:00:00Z' }),
    ])
    expect(names).toEqual([day(2), day(1)])
  })

  it('falls back when two segments share a local date', () => {
    // Different UTC dates, same local date.
    const names = resolveSegmentNames([
      segment('a', {
        start: '2026-01-01T16:00:00Z',
        trackName: 'Ridge' 
      }),
      segment('b', { start: '2026-01-02T01:00:00Z' }),
    ])
    expect(names).toEqual([text('Ridge'), text('file-b')])
  })

  it('allows a span of 10 days but not 11', () => {
    const first = segment('a', { start: '2026-01-01T00:00:00Z' })
    expect(resolveSegmentNames([first, segment('b', { start: '2026-01-10T00:00:00Z' })])).toEqual([day(1), day(10)])
    expect(resolveSegmentNames([first, segment('b', { start: '2026-01-11T00:00:00Z' })]))
      .toEqual([text('file-a'), text('file-b')])
  })

  it('falls back without time, and for a single segment', () => {
    expect(resolveSegmentNames([segment('a', { start: '2026-01-01T00:00:00Z' }), segment('b')]))
      .toEqual([text('file-a'), text('file-b')])
    expect(resolveSegmentNames([segment('a', { start: '2026-01-01T00:00:00Z' })])).toEqual([text('file-a')])
  })

  it('keeps a custom name', () => {
    const names = resolveSegmentNames([
      segment('a', {
        start: '2026-01-01T00:00:00Z',
        customName: 'Mine' 
      }),
      segment('b', { start: '2026-01-02T00:00:00Z' }),
    ])
    expect(names).toEqual([text('Mine'), day(2)])
  })
})

describe('mergeSegmentData', () => {
  const reading = (distanceKm: number): TrackTimelinePoint => ({
    elapsedSec: 0,
    distanceKm,
    heartRate: null,
    altitudeM: null,
  })

  it('returns the data of a single segment itself', () => {
    const only = segment('a')
    expect(mergeSegmentData([only])).toBe(only.route.data)
  })

  it('refuses an empty list', () => {
    expect(() => mergeSegmentData([])).toThrow()
  })

  it('adds up the segments without the gaps between them', () => {
    const merged = mergeSegmentData(freeze([
      segment('a', {
        start: '2026-01-01T00:00:00Z',
        stats: {
          distanceKm: 10,
          ascentM: 500,
          descentM: 100,
          durationSec: 3600,
          maxElevationM: 2000,
          avgHeartRate: 100 
        },
        data: {
          heartRateSettings: {
            restingHeartRate: 50,
            maxHeartRate: 190 
          },
          timeline: [reading(0), reading(10)] 
        },
      }),
      segment('b', {
        start: '2026-01-05T00:00:00Z',
        stats: {
          distanceKm: 20,
          ascentM: 0,
          descentM: 400,
          durationSec: 10_800,
          maxElevationM: 3000,
          avgHeartRate: 140 
        },
        data: {
          trackPoints: [{
            lat: 25,
            lng: 121 
          }, {
            lat: 25.01,
            lng: 121 
          }],
          elevationSamples: [{
            distanceKm: 0,
            elevationM: 3000 
          }] 
        },
      }),
    ]))
    expect(merged.stats).toEqual({
      distanceKm: 30,
      ascentM: 500,
      descentM: 500,
      durationSec: 14_400,
      maxElevationM: 3000,
      avgHeartRate: 130,
      avgPaceSecPerKm: 480,
      avgSpeedKmh: 7.5,
      activityName: 'file-a',
    })
    expect(merged.trackPoints.map(p => p.lat)).toEqual([24, 24.01, 25, 25.01])
    expect(merged.timeline).toHaveLength(4)
    expect(merged.timeline?.[2]).toEqual({
      elapsedSec: null,
      distanceKm: null,
      heartRate: null,
      altitudeM: null 
    })
    expect(merged.elevationSamples.map(s => s.elevationM)).toEqual([100, 3000])
    expect(merged.heartRateSettings).toEqual({
      restingHeartRate: 50,
      maxHeartRate: 190 
    })
  })

  it('has no time, pace or speed when any segment lacks time', () => {
    const { stats } = mergeSegmentData([segment('a'), segment('b', { stats: { durationSec: 0 } })])
    expect(stats).toMatchObject({
      durationSec: 0,
      avgPaceSecPerKm: null,
      avgSpeedKmh: null,
      distanceKm: 20 
    })
  })

  it('has no ascent when any segment lacks it', () => {
    expect(mergeSegmentData([segment('a'), segment('b', { stats: { ascentM: null } })]).stats.ascentM).toBeNull()
  })

  it('has no descent when any segment lacks it', () => {
    expect(mergeSegmentData([segment('a'), segment('b', { stats: { descentM: null } })]).stats.descentM).toBeNull()
  })

  it('averages heart rate over the segments that have it', () => {
    const none = { stats: { avgHeartRate: null } }
    expect(mergeSegmentData([segment('a'), segment('b', none)]).stats.avgHeartRate).toBe(120)
    expect(mergeSegmentData([segment('a', none), segment('b', none)]).stats.avgHeartRate).toBeNull()
    // without any time to weigh by, a plain mean
    const untimed = (avgHeartRate: number) => ({
      stats: {
        avgHeartRate,
        durationSec: 0 
      } 
    })
    expect(mergeSegmentData([segment('a', untimed(100)), segment('b', untimed(140))]).stats.avgHeartRate).toBe(120)
  })

  it('has no maximum elevation or timeline when no segment has them', () => {
    const flat = { stats: { maxElevationM: null } }
    const merged = mergeSegmentData([segment('a', flat), segment('b', flat)])
    expect(merged.stats.maxElevationM).toBeNull()
    expect(merged).not.toHaveProperty('timeline')
    expect(merged).not.toHaveProperty('heartRateSettings')
  })
})
