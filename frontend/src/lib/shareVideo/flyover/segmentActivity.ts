import { createOverlaySampler, interpolateElevation, type OverlaySampler, projectTrack } from './flyoverOverlayKit'
import { getClosingWindow } from './flyoverTimeline'
import { computeSegmentTimeline, locateOnTimeline, timedExtent, type SegmentTimeline, type TimelinePosition } from './segmentTimeline'
import { createTravelPacing } from './travelPacing'
import type { ShareRenderData, TrackTimelinePoint } from '../../shareImage/types'
import { type ActivitySample, type ActivitySeries, createActivitySeries } from '../activitySeries'
import { createPathProgress, type PathPoint, type PathSegmentPosition } from '../pathProgress'
import { clamp01, phaseProgress } from '../timeline'
import type { ShareVideoOptions, ShareVideoSegment } from '../types'

/** Share of a transition over which the things that show one segment (profile, minimap) change to the next. */
const SWAP = {
  start: 0.3,
  end: 0.7,
}
/** The heart-rate trace comes and goes over this long at both ends of a transition. */
const TRACE_FADE_MS = 300

/** What a finished part of the video adds up to. */
interface Totals {
  distanceKm: number;
  elapsedSec: number;
  ascentM: number;
  descentM: number;
  maxElevationM: number | null;
}

interface Params {
  /** At least two, in playing order. */
  segments: readonly ShareVideoSegment[];
  durationMs: number;
  flyoverParts?: ShareVideoOptions['flyoverParts'];
  travelPacing?: ShareVideoOptions['travelPacing'];
}

export interface SegmentActivity {
  /** The same timeline as the camera's. */
  timeline: SegmentTimeline;
  locate: (tMs: number) => TimelinePosition;
  /** Share (0..1) of segment `index` flown at `tMs`, paced the same way as the camera. */
  localProgress: (index: number, tMs: number) => number;
  /** The segment to show (profile, minimap) at `tMs`; `alpha` dips to 0 where it changes, in a transition. */
  shown: (tMs: number) => { index: number; alpha: number; };
  /** Position in `series` of the readings at `tMs`; `progress` is that of the current segment. */
  positionAt: (progress: number, tMs: number) => PathSegmentPosition;
  /**
   * All segments as one series: distance, time, ascent, descent and highest point run on across them; pace, speed, heart rate
   * and altitude are those of the current segment alone, and empty between two segments.
   */
  series: ActivitySeries;
  sampleAt: (progress: number, tMs: number) => ActivitySample;
  /**
   * Which part of the heart-rate trace to draw at `tMs`: only beats of the video times `fromMs`..`toMs` (the current
   * segment's), at `alpha` (0 = the current segment has no heart rate).
   */
  heartTraceAt: (tMs: number) => { alpha: number; fromMs: number; toMs: number; };
  /** Local meters of each segment's track, as `projectTrack` gives them. */
  tracks: readonly PathPoint[][];
}

/** A point series for a segment recorded without one: by distance along the track, with the profile's altitude. */
function syntheticTimeline(data: ShareRenderData, track: readonly PathPoint[]): TrackTimelinePoint[] {
  const walked = [0]
  for (let i = 1; i < track.length; i++) {
    walked.push(walked[i - 1] + Math.hypot(track[i].x - track[i - 1].x, track[i].y - track[i - 1].y))
  }
  const total = walked[walked.length - 1]
  const profileKm = data.elevationSamples.at(-1)?.distanceKm ?? 0
  return walked.map((meters) => {
    const share = total > 0 ? meters / total : 0
    return {
      elapsedSec: null,
      distanceKm: share * data.stats.distanceKm,
      heartRate: null,
      altitudeM: interpolateElevation(data.elevationSamples, share * profileKm),
    }
  })
}

function prepareRoute(data: ShareRenderData, travelPacing: ShareVideoOptions['travelPacing']) {
  const track = projectTrack(data)
  const timeline = data.timeline && data.timeline.length === data.trackPoints.length ? data.timeline : syntheticTimeline(data, track)
  const series = createActivitySeries(timeline, {
    distanceKm: data.stats.distanceKm,
    durationSec: data.stats.durationSec,
    ascentM: data.stats.ascentM ?? 0,
    descentM: data.stats.descentM ?? 0,
    maxElevationM: data.stats.maxElevationM,
  })
  if (!series) {
    throw new Error('A segment needs at least one track point')
  }
  return {
    data,
    track,
    path: createPathProgress(track),
    pacing: createTravelPacing(data, travelPacing),
    series,
    hasTimes: timeline.some(point => point.elapsedSec !== null),
    hasHeartRate: timeline.some(point => point.heartRate !== null && point.heartRate > 0),
  }
}

function higher(a: number | null, b: number | null): number | null {
  return a === null ? b : (b === null ? a : Math.max(a, b))
}

/** The totals of everything before each segment. */
function totalsBefore(routes: readonly { data: ShareRenderData; }[]): Totals[] {
  let sum: Totals = {
    distanceKm: 0,
    elapsedSec: 0,
    ascentM: 0,
    descentM: 0,
    maxElevationM: null,
  }
  return routes.map(({ data: { stats } }) => {
    const before = sum
    sum = {
      distanceKm: before.distanceKm + stats.distanceKm,
      elapsedSec: before.elapsedSec + stats.durationSec,
      ascentM: before.ascentM + (stats.ascentM ?? 0),
      descentM: before.descentM + (stats.descentM ?? 0),
      maxElevationM: higher(before.maxElevationM, stats.maxElevationM),
    }
    return before
  })
}

/**
 * The activity of a video with several segments, for every overlay: which segment is current at a video time, and the
 * readings there.
 */
export function createSegmentActivity({ segments, durationMs, flyoverParts, travelPacing }: Params): SegmentActivity {
  const timeline = computeSegmentTimeline({
    durationMs,
    parts: flyoverParts,
    segments: segments.map(timedExtent),
  })
  const routes = segments.map(({ data }) => prepareRoute(data, travelPacing))
  const before = totalsBefore(routes)
  // Each segment's points, plus one more for "finished, nothing live" (what a transition reads).
  const offsets = routes.reduce<number[]>((list, { series }) => [...list, list[list.length - 1] + series.pointCount + 1], [0])
  const locate = (tMs: number) => locateOnTimeline(timeline, tMs)

  function tauAt(index: number, tMs: number): number {
    const { startMs, endMs } = timeline.travels[index]
    return clamp01((tMs - startMs) / Math.max(1, endMs - startMs))
  }

  const series: ActivitySeries = {
    pointCount: offsets[offsets.length - 1],
    sampleAt(position, local) {
      const index = Math.max(0, offsets.findLastIndex((offset, i) => i < routes.length && offset <= position))
      const route = routes[index]
      const point = position - offsets[index]
      const resting = point >= route.series.pointCount
      const raw = resting ? route.series.sampleAt(route.series.pointCount - 1, 0) : route.series.sampleAt(point, local)
      const total = before[index]
      const maxElevationM = higher(total.maxElevationM, raw.maxElevationM)
      const share = route.data.stats.distanceKm > 0 ? raw.distanceKm / route.data.stats.distanceKm : 0
      const profileKm = route.data.elevationSamples.at(-1)?.distanceKm ?? 0
      return {
        distanceKm: total.distanceKm + raw.distanceKm,
        elapsedSec: total.elapsedSec + raw.elapsedSec,
        ascentM: total.ascentM + raw.ascentM,
        descentM: total.descentM + raw.descentM,
        maxElevationM,
        // Not the video's final value yet, which may come from a later segment.
        maxElevationUnknown: maxElevationM === null,
        paceSecPerKm: resting || !route.hasTimes ? null : raw.paceSecPerKm,
        speedKmh: resting || !route.hasTimes ? null : raw.speedKmh,
        heartRate: resting ? null : raw.heartRate,
        altitudeM: resting ? undefined : raw.altitudeM ?? interpolateElevation(route.data.elevationSamples, share * profileKm) ?? undefined,
      }
    },
  }

  function positionAt(progress: number, tMs: number): PathSegmentPosition {
    const { index, inTransition } = locate(tMs)
    const route = routes[index]
    if (inTransition) {
      return {
        index: offsets[index] + route.series.pointCount,
        local: 0,
      }
    }
    const at = route.pacing.positionAt(tauAt(index, tMs)) ?? route.path.segmentAt(progress)
    return {
      index: offsets[index] + at.index,
      local: at.local,
    }
  }

  return {
    timeline,
    locate,
    series,
    positionAt,
    tracks: routes.map(({ track }) => track),
    localProgress: (index, tMs) => routes[index].pacing.progressAt(tauAt(index, tMs)),
    sampleAt(progress, tMs) {
      const { index, local } = positionAt(progress, tMs)
      return series.sampleAt(index, local)
    },
    shown(tMs) {
      const { index, inTransition } = locate(tMs)
      if (!inTransition) {
        return {
          index,
          alpha: 1,
        }
      }
      const { startMs, endMs } = timeline.transitions[index]
      const swap = phaseProgress((tMs - startMs) / (endMs - startMs), SWAP.start, SWAP.end)
      return {
        index: swap < 0.5 ? index : index + 1,
        alpha: Math.abs(1 - (2 * swap)),
      }
    },
    heartTraceAt(tMs) {
      const { index, inTransition } = locate(tMs)
      const { startMs, endMs } = timeline.travels[index]
      const alpha = inTransition
        ? 1 - phaseProgress(tMs, endMs, endMs + TRACE_FADE_MS)
        // The first segment is there from the intro on.
        : (index === 0 ? 1 : phaseProgress(tMs, startMs, startMs + TRACE_FADE_MS))
      return {
        alpha: routes[index].hasHeartRate ? alpha : 0,
        fromMs: index === 0 ? -Infinity : startMs,
        toMs: inTransition ? endMs : Infinity,
      }
    },
  }
}

export interface VideoSampler extends OverlaySampler {
  /** Null = the video has a single route. */
  activity: SegmentActivity | null;
}

/**
 * What an overlay reads. A single route gives `createOverlaySampler`. With several `options.segments`, the same
 * questions are answered from all of them: `data` (their total) is then not followed, and `path` is only the first
 * segment's (see `activity.tracks`).
 */
export function createVideoSampler(
  data: ShareRenderData,
  durationMs: number,
  options: Pick<ShareVideoOptions, 'flyoverParts' | 'travelPacing' | 'segments'> = {},
): VideoSampler {
  const { segments, flyoverParts, travelPacing } = options
  if (!segments || segments.length < 2) {
    return {
      ...createOverlaySampler(data, durationMs, options),
      activity: null,
    }
  }
  const activity = createSegmentActivity({
    segments,
    durationMs,
    flyoverParts,
    travelPacing,
  })
  const { parts, travels } = activity.timeline
  return {
    activity,
    segments: parts,
    closing: getClosingWindow(parts),
    path: createPathProgress(activity.tracks[0]),
    series: activity.series,
    progressAt: tMs => activity.localProgress(activity.locate(tMs).index, tMs),
    segmentAt: (progress, tMs) => activity.positionAt(progress, tMs ?? travels[0].startMs),
    sampleAt: (progress, tMs) => activity.sampleAt(progress, tMs ?? travels[0].startMs),
  }
}
