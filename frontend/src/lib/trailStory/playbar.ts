import type { ShareRenderData } from '@/lib/shareImage/types'
import type { TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import { computeFlyoverSegments } from '@/lib/shareVideo/flyover/flyoverTimeline'
import { createLocalFrame, toLocal } from '@/lib/shareVideo/flyover/geo'
import { computeSegmentTimeline, type SegmentExtent, type SegmentTimeline } from '@/lib/shareVideo/flyover/segmentTimeline'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import type { FlyoverPartSeconds, FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { clampDurationMs } from './settings'

export type PlaybarSectionId = 'intro' | 'travel' | 'transition' | 'outro' | 'flat' | 'hold' | 'ending'

export interface PlaybarSection {
  id: PlaybarSectionId;
  startMs: number;
  endMs: number;
  /** Width as a share (0..1) of the whole bar. */
  ratio: number;
  /** With several segments: the one a travel is along, or the one a transition leaves. */
  segment?: number;
}

export interface ElevationProfilePoint {
  /** Horizontal position (0..1) inside the travel section; linear in video time. */
  ratio: number;
  timeMs: number;
  elevationM: number;
  /** Height (0..1) between `minM` and `maxM`; 0.5 for a perfectly level route. */
  level: number;
}

export interface TrailElevationProfile {
  points: ElevationProfilePoint[];
  minM: number;
  maxM: number;
}

export const DEFAULT_PROFILE_POINTS = 120

type SectionEnd = Pick<PlaybarSection, 'id' | 'endMs' | 'segment'>

/** Every travel and the transition after it, as the video times them. */
function segmentEnds({ travels, transitions }: SegmentTimeline): SectionEnd[] {
  return travels.flatMap((travel, segment): SectionEnd[] => {
    const transition = transitions[segment]
    const along: SectionEnd = {
      id: 'travel',
      endMs: travel.endMs,
      segment,
    }
    return transition
      ? [along, {
        id: 'transition',
        endMs: transition.endMs,
        segment,
      }]
      : [along]
  })
}

/**
 * The bar's parts, from the engine's own timeline, without the ones left out; `compact` merges everything after the
 * last travel into "ending". With two or more `segments` every one has its own travel, joined by the transitions.
 */
export function computePlaybarSections(
  durationMs: number,
  { compact = false, parts, segments }: { compact?: boolean; parts?: Partial<FlyoverPartSeconds>; segments?: readonly SegmentExtent[]; } = {},
): PlaybarSection[] {
  const total = clampDurationMs(durationMs)
  const timeline = segments && segments.length > 1
    ? computeSegmentTimeline({
      durationMs: total,
      parts,
      segments,
    })
    : null
  const s = timeline?.parts ?? computeFlyoverSegments(total, parts)
  const travel: SectionEnd[] = timeline
    ? segmentEnds(timeline)
    : [{
      id: 'travel',
      endMs: s.travelEnd,
    }]
  const rest: [PlaybarSectionId, number][] = compact
    ? [['ending', total]]
    : [['outro', s.outroEnd], ['flat', s.flatTransitionEnd], ['hold', total]]
  const ends: SectionEnd[] = [
    {
      id: 'intro',
      endMs: s.introEnd,
    },
    ...travel,
    ...rest.map(([id, endMs]) => ({
      id,
      endMs,
    })),
  ]
  return ends.map((end, i) => {
    const startMs = i === 0 ? 0 : ends[i - 1].endMs
    return {
      ...end,
      startMs,
      ratio: (end.endMs - startMs) / total,
    }
  }).filter(section => section.endMs > section.startMs)
}

type ElevationSample = Omit<ElevationProfilePoint, 'level'>

/** The altitude along one route, evenly in the time of its travel; null without altitude data. */
function sampleElevation(
  data: ShareRenderData,
  { startMs, endMs }: TimeRange,
  pointCount: number,
  travelPacing?: FlyoverTravelPacing,
): ElevationSample[] | null {
  const { trackPoints, timeline } = data
  if (trackPoints.length < 2 || !timeline) {
    return null
  }
  // Same local-meter distance as the camera route, so a distance here is the same place there.
  const lats = trackPoints.map(p => p.lat)
  const lngs = trackPoints.map(p => p.lng)
  const frame = createLocalFrame(
    (Math.min(...lats) + Math.max(...lats)) / 2,
    (Math.min(...lngs) + Math.max(...lngs)) / 2,
  )
  const local = trackPoints.map(p => toLocal(p.lat, p.lng, frame))
  let distance = 0
  const known: { distance: number; altitudeM: number; }[] = []
  local.forEach((point, i) => {
    if (i > 0) {
      distance += Math.hypot(point.x - local[i - 1].x, point.y - local[i - 1].y)
    }
    const altitudeM = timeline[i]?.altitudeM
    if (typeof altitudeM === 'number' && Number.isFinite(altitudeM)) {
      known.push({
        distance,
        altitudeM,
      })
    }
  })
  if (known.length < 2) {
    return null
  }

  const pacing = createTravelPacing(data, travelPacing)
  const count = Math.max(2, Math.floor(pointCount))
  let cursor = 0
  return Array.from({ length: count }, (_, i) => {
    const ratio = i / (count - 1)
    const at = pacing.progressAt(ratio) * distance
    while (cursor < known.length - 2 && known[cursor + 1].distance < at) {
      cursor++
    }
    const from = known[cursor]
    const to = known[cursor + 1]
    const span = to.distance - from.distance
    const f = span > 0 ? Math.min(1, Math.max(0, (at - from.distance) / span)) : 0
    return {
      ratio,
      timeMs: startMs + (ratio * (endMs - startMs)),
      elevationM: from.altitudeM + ((to.altitudeM - from.altitudeM) * f),
    }
  })
}

/** Heights between the lowest and the highest of all `samples`, so their profiles compare. */
function scaleProfiles(samples: readonly (ElevationSample[] | null)[]): (TrailElevationProfile | null)[] {
  const elevations = samples.flatMap(route => route?.map(p => p.elevationM) ?? [])
  const minM = Math.min(...elevations)
  const maxM = Math.max(...elevations)
  return samples.map(route => route && {
    minM,
    maxM,
    points: route.map(p => ({
      ...p,
      level: maxM > minM ? (p.elevationM - minM) / (maxM - minM) : 0.5,
    })),
  })
}

/**
 * Elevation over the travel part, sampled evenly in video time (so it includes the engine's speed ramps and pacing).
 * Null when the route has no altitude data.
 */
export function computeElevationProfile(
  data: ShareRenderData,
  durationMs: number,
  pointCount = DEFAULT_PROFILE_POINTS,
  { parts, travelPacing }: { parts?: Partial<FlyoverPartSeconds>; travelPacing?: FlyoverTravelPacing; } = {},
): TrailElevationProfile | null {
  const { introEnd, travelEnd } = computeFlyoverSegments(clampDurationMs(durationMs), parts)
  const travel = {
    startMs: introEnd,
    endMs: travelEnd,
  }
  return scaleProfiles([sampleElevation(data, travel, pointCount, travelPacing)])[0]
}

/**
 * One profile per segment over its own travel, all on the same height scale. A segment without times plays by distance;
 * one without altitude gives null.
 */
export function computeSegmentProfiles(
  routes: readonly ShareRenderData[],
  travels: readonly TimeRange[],
  { travelPacing, pointCounts }: { travelPacing?: FlyoverTravelPacing; pointCounts?: readonly number[]; } = {},
): (TrailElevationProfile | null)[] {
  return scaleProfiles(routes.map((data, i) => sampleElevation(data, travels[i], pointCounts?.[i] ?? DEFAULT_PROFILE_POINTS, travelPacing)))
}
