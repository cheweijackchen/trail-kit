import { describe, expect, it } from 'vitest'
import { Taiwan100MountainPeak } from '@/constants/peaks'
import { cameraViewRegion } from '@/lib/shareVideo/flyover/cameraViews'
import { type PeakId, suggestSegmentViews } from './cameraSuggestions'
import { cameraTravels } from './cameraTimeline'
import { DEFAULT_TRAIL_STORY_SETTINGS } from './settings'
import type { ShareRenderData } from '../shareImage/types'

const { timelineParts } = DEFAULT_TRAIL_STORY_SETTINGS

/** [lat, lng, altitude m or null, activity seconds] */
type Waypoint = [number, number, number | null, number?]

/** A route through the waypoints with points about every 20 m, one second per meter unless a time is given. */
function route(waypoints: Waypoint[]): ShareRenderData {
  const trackPoints: ShareRenderData['trackPoints'] = []
  const timeline: NonNullable<ShareRenderData['timeline']> = []
  let elapsed = 0
  waypoints.forEach(([lat, lng, altitude, time], i) => {
    const previous = waypoints[i - 1] ?? waypoints[i]
    const meters = Math.hypot((lat - previous[0]) * 111_000, (lng - previous[1]) * 102_000)
    const steps = i === 0 ? 1 : Math.max(1, Math.round(meters / 20))
    const endTime = time ?? elapsed + meters
    for (let s = 1; s <= steps; s++) {
      const f = s / steps
      trackPoints.push({
        lat: previous[0] + ((lat - previous[0]) * f),
        lng: previous[1] + ((lng - previous[1]) * f),
      })
      timeline.push({
        elapsedSec: elapsed + ((endTime - elapsed) * f),
        distanceKm: null,
        heartRate: null,
        altitudeM: altitude === null || previous[2] === null ? null : previous[2] + ((altitude - previous[2]) * f),
      })
    }
    elapsed = endTime
  })
  return {
    stats: {} as ShareRenderData['stats'],
    trackPoints,
    timeline,
    elevationSamples: [],
  }
}

const summit = (id: PeakId, altitude: number | null = Taiwan100MountainPeak[id].elevation): Waypoint => {
  const { lat, lng } = Taiwan100MountainPeak[id].coordinate
  return [lat, lng, altitude]
}

/** A point `southM` south of the summit. */
const below = (id: PeakId, southM: number, altitude: number | null): Waypoint => {
  const [lat, lng] = summit(id)
  return [lat - (southM / 111_000), lng, altitude]
}

const withStats = (data: ShareRenderData): ShareRenderData => ({
  ...data,
  stats: { distanceKm: 6 } as ShareRenderData['stats'],
})

const climb = (id: PeakId) => withStats(route([below(id, 3000, 3000), summit(id), below(id, 3000, 3000)]))

const ridge = withStats(route([below('P034', 4000, 2600), summit('P034'), summit('P035'), summit('P037'), summit('P036')]))

function suggest(data: ShareRenderData[], durationMs = 91_000) {
  const segments = data.map((item, i) => ({
    id: `s${i}`,
    data: item,
  }))
  const travels = cameraTravels(durationMs, timelineParts, segments)
  return {
    travels,
    suggestions: suggestSegmentViews({
      segments,
      travels,
      durationMs,
      timelineParts,
      travelPacing: 'distance',
    }),
  }
}

describe('suggestSegmentViews', () => {
  it('finds the places of every segment on its own, within its own time', () => {
    const { travels, suggestions } = suggest([climb('P001'), climb('P034')])

    expect(suggestions.map(s => [s.segmentId, s.kind === 'peak' && s.peakId])).toEqual([['s0', 'P001'], ['s1', 'P034']])
    suggestions.forEach((suggestion, i) => {
      const region = cameraViewRegion(travels[i])
      expect(suggestion.reachedMs).toBeGreaterThan(travels[i].startMs)
      expect(suggestion.reachedMs).toBeLessThan(travels[i].endMs)
      expect(suggestion.arrivalMs).toBeGreaterThanOrEqual(region.startMs)
      expect(suggestion.arrivalMs).toBeLessThanOrEqual(region.endMs)
      expect(travels[i].startMs + (suggestion.arrivalShare * (travels[i].endMs - travels[i].startMs))).toBeCloseTo(suggestion.arrivalMs, 6)
    })
  })

  it('suggests at most three per segment, for each of ten', () => {
    const { suggestions } = suggest(Array.from({ length: 10 }, () => ridge), 120_000)
    const counts = Array.from({ length: 10 }, (_, i) => suggestions.filter(s => s.segmentId === `s${i}`).length)

    expect(counts).toEqual(Array(10).fill(3))
    expect(suggestions.map(s => s.reachedMs)).toEqual([...suggestions.map(s => s.reachedMs)].sort((a, b) => a - b))
  })

  it('does not mark a summit the gap between two segments passes over', () => {
    const south = withStats(route([below('P001', 6000, 2000), below('P001', 3000, 2050)]))
    const north = withStats(route([below('P001', -3000, 2000), below('P001', -6000, 2050)]))

    expect(suggest([south, north]).suggestions).toEqual([])
  })
})
