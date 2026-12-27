import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import { calcAvgSpeedKmh, calcPaceSecPerKm } from '@/lib/shareImage/extract'
import type { ShareColor, ShareRenderData, ShareStats, TrackTimelinePoint } from '@/lib/shareImage/types'
import { FLYOVER_DURATION_SECONDS, FLYOVER_SEGMENT_MAX_SECONDS, FLYOVER_SEGMENT_MIN_SECONDS } from '@/lib/shareVideo/flyover/constants'
import { getFlyoverDefaultDurationMs } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { computeSegmentTimeline, getMinimumDurationMs, getNeededDurationMs, type SegmentExtent, type SegmentTimeline, timedExtent } from '@/lib/shareVideo/flyover/segmentTimeline'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { clampDurationMs, resolvePartSeconds, resolveTrailTravelPacing, type TrailStoryTimelineParts } from './settings'

export const MAX_SEGMENTS = 10
/** "Day N" is only used while the first and last segment are within this many calendar days. */
const MAX_DAY_NUMBER = 10
const MS_PER_DAY = 86_400_000

/** What one segment can have of its own; null = as the whole video. */
export interface TrailSegmentStyle {
  color: ShareColor | null;
  travelSeconds: number | null;
}

export interface TrailSegment extends TrailSegmentStyle {
  id: string;
  route: TrailRoute;
  trackName?: string;
  /** The name the user typed; null = use the default name. */
  customName: string | null;
}

/** A name the UI can translate. */
export type SegmentName =
  | { kind: 'day'; day: number; }
  | { kind: 'text'; text: string; }

/** By start time; the given order is kept when any segment has no time. */
export function sortSegmentsByStartTime(segments: readonly TrailSegment[]): TrailSegment[] {
  if (segments.some(segment => segment.route.startTimeMs === undefined)) {
    return [...segments]
  }
  return [...segments].sort((a, b) => a.route.startTimeMs! - b.route.startTimeMs!)
}

/**
 * Adds segments in import order until the limit is reached.
 * `keepOrder` (the user has reordered by hand) appends them without sorting.
 */
export function addSegments(
  current: readonly TrailSegment[],
  incoming: readonly TrailSegment[],
  { keepOrder = false }: { keepOrder?: boolean; } = {},
): { segments: TrailSegment[]; skippedCount: number; } {
  const accepted = incoming.slice(0, Math.max(0, MAX_SEGMENTS - current.length))
  const combined = [...current, ...accepted]
  return {
    segments: keepOrder ? combined : sortSegmentsByStartTime(combined),
    skippedCount: incoming.length - accepted.length,
  }
}

/** Ordinal of the local calendar date, unaffected by daylight saving. */
function localDayIndex(timeMs: number): number {
  const date = new Date(timeMs)
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY
}

/** Day number of every segment, or null when "Day N" does not apply. */
function dayNumbers(segments: readonly TrailSegment[]): number[] | null {
  if (segments.length < 2 || segments.some(segment => segment.route.startTimeMs === undefined)) {
    return null
  }
  const days = segments.map(segment => localDayIndex(segment.route.startTimeMs!))
  const firstDay = Math.min(...days)
  const numbers = days.map(day => day - firstDay + 1)
  const distinct = new Set(numbers).size === numbers.length
  return distinct && Math.max(...numbers) <= MAX_DAY_NUMBER ? numbers : null
}

/** The name to show for each segment, in the given order. */
export function resolveSegmentNames(segments: readonly TrailSegment[]): SegmentName[] {
  const days = dayNumbers(segments)
  return segments.map((segment, index) => {
    if (segment.customName !== null) {
      return {
        kind: 'text',
        text: segment.customName
      }
    }
    return days
      ? {
        kind: 'day',
        day: days[index]
      }
      : {
        kind: 'text',
        text: segment.trackName ?? segment.route.name
      }
  })
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

/** Weighted by time; a plain mean when none of the segments with heart rate has time. */
function mergeHeartRate(stats: readonly ShareStats[]): number | null {
  const readings = stats.flatMap(({ avgHeartRate, durationSec }) => (
    avgHeartRate === null ? [] : [{
      avgHeartRate,
      durationSec
    }]
  ))
  if (readings.length === 0) {
    return null
  }
  const totalSec = sum(readings.map(r => r.durationSec))
  return Math.round(totalSec > 0
    ? sum(readings.map(r => r.avgHeartRate * r.durationSec)) / totalSec
    : sum(readings.map(r => r.avgHeartRate)) / readings.length)
}

/** A total that would be short is not given: one segment without the value leaves it unknown. */
function mergeStats(stats: readonly ShareStats[]): ShareStats {
  const distanceKm = sum(stats.map(s => s.distanceKm))
  const ascents = stats.flatMap(s => s.ascentM ?? [])
  const descents = stats.flatMap(s => s.descentM ?? [])
  const elevations = stats.flatMap(s => s.maxElevationM ?? [])
  const durationSec = stats.every(s => s.durationSec > 0) ? sum(stats.map(s => s.durationSec)) : 0
  return {
    distanceKm,
    ascentM: ascents.length === stats.length ? sum(ascents) : null,
    descentM: descents.length === stats.length ? sum(descents) : null,
    durationSec,
    maxElevationM: elevations.length > 0 ? Math.max(...elevations) : null,
    avgHeartRate: mergeHeartRate(stats),
    avgPaceSecPerKm: durationSec > 0 ? calcPaceSecPerKm(undefined, distanceKm, durationSec) : null,
    avgSpeedKmh: durationSec > 0 ? calcAvgSpeedKmh(undefined, distanceKm, durationSec) : null,
    activityName: stats[0].activityName,
  }
}

const EMPTY_READING: TrackTimelinePoint = {
  elapsedSec: null,
  distanceKm: null,
  heartRate: null,
  altitudeM: null,
}

/** Keeps the result index-aligned with the joined track points. */
function mergeTimelines(data: readonly ShareRenderData[]): TrackTimelinePoint[] | undefined {
  if (data.every(d => d.timeline === undefined)) {
    return undefined
  }
  return data.flatMap(d => d.timeline ?? d.trackPoints.map(() => EMPTY_READING))
}

/**
 * The data of the whole video. A single segment gives its own `data` object.
 * For several, the arrays are only joined in playback order: use them for overall bounds or to see
 * whether some kind of data exists, never to follow the route (the gaps would count again).
 */
export function mergeSegmentData(segments: readonly TrailSegment[]): ShareRenderData {
  if (segments.length === 0) {
    throw new Error('mergeSegmentData needs at least one segment')
  }
  const data = segments.map(segment => segment.route.data)
  if (data.length === 1) {
    return data[0]
  }
  const stats = data.map(d => d.stats)
  // Heart-rate settings come from a recording that has heart rate, when there is one.
  const heartRateSettings = (data.find(d => d.stats.avgHeartRate !== null && d.heartRateSettings)
    ?? data.find(d => d.heartRateSettings))?.heartRateSettings
  const timeline = mergeTimelines(data)
  return {
    stats: mergeStats(stats),
    ...(heartRateSettings && { heartRateSettings }),
    trackPoints: data.flatMap(d => d.trackPoints),
    ...(timeline && { timeline }),
    elevationSamples: data.flatMap(d => d.elevationSamples),
  }
}

/** The segments with the one `id` names moved to `toIndex`; the same list when that changes nothing. */
export function moveSegment(segments: readonly TrailSegment[], id: string, toIndex: number): readonly TrailSegment[] {
  const from = segments.findIndex(segment => segment.id === id)
  if (from < 0 || from === toIndex || toIndex < 0 || toIndex >= segments.length) {
    return segments
  }
  const rest = segments.filter((_, i) => i !== from)
  return [...rest.slice(0, toIndex), segments[from], ...rest.slice(toIndex)]
}

/** The shortest video these segments fit in with the picked parts. */
export function getTrailMinimumDurationMs(segments: readonly TrailSegment[], parts: TrailStoryTimelineParts): number {
  return getMinimumDurationMs(segmentExtents(segments), resolvePartSeconds(parts))
}

function segmentExtents(segments: readonly TrailSegment[]): SegmentExtent[] {
  return segments.map(({ route, travelSeconds }) => timedExtent({
    data: route.data,
    travelSeconds: travelSeconds ?? undefined,
  }))
}

/** With several segments, all of a picked length, the video is as long as they need. */
export function hasPickedLength(segments: readonly TrailSegment[]): boolean {
  return segments.length > 1 && segments.every(segment => segment.travelSeconds !== null)
}

/** The timing the video really uses for these segments. */
export function getTrailTimeline(segments: readonly TrailSegment[], durationMs: number, parts: TrailStoryTimelineParts): SegmentTimeline {
  return computeSegmentTimeline({
    durationMs,
    parts: resolvePartSeconds(parts),
    segments: segmentExtents(segments),
  })
}

/**
 * The video length in effect. The base (the length the user picked, else the default of the distance) is only
 * stretched while the segments and parts need more, so shortening them again brings it back. With every segment
 * of a picked length, the video is exactly as long as they need: rounding it up would lengthen the picked ones.
 */
export function resolveDurationMs({ baseDurationMs, distanceKm, segments, parts }: {
  baseDurationMs: number | null;
  distanceKm: number;
  segments: readonly TrailSegment[];
  parts: TrailStoryTimelineParts;
}): number {
  const needed = getNeededDurationMs(segmentExtents(segments), resolvePartSeconds(parts))
  const base = baseDurationMs ?? getFlyoverDefaultDurationMs(distanceKm)
  return clampDurationMs(hasPickedLength(segments) ? needed : Math.max(base, needed))
}

/** Setting a segment free again when all were picked starts from the current length, so the total does not jump. */
export function getNextBaseDurationMs({ baseDurationMs, durationMs, before, after }: {
  baseDurationMs: number | null;
  durationMs: number;
  before: readonly TrailSegment[];
  after: readonly TrailSegment[];
}): number | null {
  return hasPickedLength(before) && !hasPickedLength(after) ? durationMs : baseDurationMs
}

/** The longest travel the segment `id` can have before the video gets longer than allowed. */
export function getMaxTravelSeconds(segments: readonly TrailSegment[], id: string, parts: TrailStoryTimelineParts): number {
  const shortest = segments.map(segment => (segment.id === id
    ? {
      ...segment,
      travelSeconds: FLYOVER_SEGMENT_MIN_SECONDS,
    }
    : segment))
  const room = FLYOVER_DURATION_SECONDS.max - (getTrailMinimumDurationMs(shortest, parts) / 1000)
  return Math.min(FLYOVER_SEGMENT_MAX_SECONDS, FLYOVER_SEGMENT_MIN_SECONDS + Math.max(0, room))
}

/**
 * The pacing handed to the video and shown in the panel. With several segments "by time" stays as long as one of them
 * has times: the video falls back to distance on each of the others.
 */
export function resolveSegmentsTravelPacing(travelPacing: FlyoverTravelPacing, segments: readonly TrailSegment[]): FlyoverTravelPacing {
  return segments.some(segment => resolveTrailTravelPacing(travelPacing, segment.route.data) === 'time') ? 'time' : 'distance'
}
