import type { TimeRange } from './cameraViews'
import {
  FLYOVER_DEFAULT_PART_SECONDS, FLYOVER_DURATION_SECONDS, FLYOVER_SEGMENT_MIN_SECONDS, FLYOVER_TRANSITION_SECONDS, type FlyoverTransitionKind,
} from './constants'
import { computeFlyoverSegments, type FlyoverSegments } from './flyoverTimeline'
import { distanceBetweenM } from './geo'
import { transitionKindFor } from './segmentTransition'
import type { GeoPoint, ShareRenderData } from '../../shareImage/types'
import type { FlyoverPartSeconds, ShareVideoSegment } from '../types'

/** What the timeline needs to know about a segment (one independent route of the video). */
export interface SegmentExtent {
  distanceKm: number;
  start: GeoPoint;
  end: GeoPoint;
  /** The picked length of the travel; absent = a share of what is left. */
  travelSeconds?: number;
}

export interface TimedTransition extends TimeRange {
  kind: FlyoverTransitionKind;
}

/** The video is: intro, travel 1, transition, travel 2, …, outro, flat transition, flat hold. */
export interface SegmentTimeline {
  durationMs: number;
  /** The fixed parts; `travelEnd` is the end of the last travel. */
  parts: FlyoverSegments;
  /** When the moving point travels along each segment. */
  travels: TimeRange[];
  /** `transitions[i]` leads from segment `i` to `i + 1`. */
  transitions: TimedTransition[];
}

interface Params {
  durationMs: number;
  /** An absent part keeps its default length, 0 leaves it out. */
  parts?: Partial<FlyoverPartSeconds>;
  /** At least one. */
  segments: readonly SegmentExtent[];
}

export function segmentExtent({ stats, trackPoints }: Pick<ShareRenderData, 'stats' | 'trackPoints'>): SegmentExtent {
  return {
    distanceKm: stats.distanceKm,
    start: trackPoints[0],
    end: trackPoints[trackPoints.length - 1],
  }
}

/** With the length picked for its travel, if any. */
export function timedExtent({ data, travelSeconds }: Pick<ShareVideoSegment, 'data' | 'travelSeconds'>): SegmentExtent {
  return {
    ...segmentExtent(data),
    ...(travelSeconds !== undefined && { travelSeconds }),
  }
}

function transitionKinds(segments: readonly SegmentExtent[]): FlyoverTransitionKind[] {
  return segments.slice(1).map(({ start }, i) => transitionKindFor(distanceBetweenM(segments[i].end, start)))
}

function wantedSeconds(segments: readonly SegmentExtent[], kinds: readonly FlyoverTransitionKind[], parts?: Partial<FlyoverPartSeconds>) {
  const fixed: FlyoverPartSeconds = {
    ...FLYOVER_DEFAULT_PART_SECONDS,
    ...parts,
  }
  const travels = segments.map(({ travelSeconds }) => travelSeconds ?? FLYOVER_SEGMENT_MIN_SECONDS)
  const total = fixed.intro + fixed.outro + fixed.flat + fixed.hold
    + kinds.reduce((sum, kind) => sum + FLYOVER_TRANSITION_SECONDS[kind], 0)
    + travels.reduce((sum, seconds) => sum + seconds, 0)
  return {
    fixed,
    travels,
    total,
  }
}

/** The time several segments really need, to the half second: with that length every picked travel is kept exactly. */
export function getNeededDurationMs(segments: readonly SegmentExtent[], parts?: Partial<FlyoverPartSeconds>): number {
  return segments.length < 2
    ? FLYOVER_DURATION_SECONDS.min * 1000
    : wantedSeconds(segments, transitionKinds(segments), parts).total * 1000
}

/**
 * The shortest video (whole steps of the length slider) in which every segment travels its picked length or the minimum, and all parts keep
 * their picked length. A single segment has the usual minimum: there the parts shrink instead.
 */
export function getMinimumDurationMs(segments: readonly SegmentExtent[], parts?: Partial<FlyoverPartSeconds>): number {
  const { min, step } = FLYOVER_DURATION_SECONDS
  if (segments.length < 2) {
    return min * 1000
  }
  const { total } = wantedSeconds(segments, transitionKinds(segments), parts)
  return Math.max(min, Math.ceil(total / step) * step) * 1000
}

/**
 * Splits the video. The fixed parts, the transitions and the travels with a picked length have that length, every other
 * segment gets the minimum, and what is left is shared by distance among those (among all, by their length, when every
 * one is picked). A video below `getMinimumDurationMs` shrinks all of them by the same factor.
 */
export function computeSegmentTimeline({ durationMs, parts, segments }: Params): SegmentTimeline {
  if (segments.length < 2) {
    const single = computeFlyoverSegments(durationMs, parts)
    return {
      durationMs,
      parts: single,
      travels: [{
        startMs: single.introEnd,
        endMs: single.travelEnd,
      }],
      transitions: [],
    }
  }
  const kinds = transitionKinds(segments)
  const { fixed, travels: travelSeconds, total } = wantedSeconds(segments, kinds, parts)
  const scaleMs = Math.min(1, durationMs / 1000 / total) * 1000
  const spareMs = Math.max(0, durationMs - (total * 1000))
  const sharing = segments.filter(segment => segment.travelSeconds === undefined).length
  const weights = segments.map(({ distanceKm, travelSeconds: picked }) => {
    if (picked !== undefined) {
      return sharing > 0 ? 0 : picked
    }
    return Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : 0
  })
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0)
  const shareOf = (i: number) => {
    if (totalWeight > 0) {
      return weights[i] / totalWeight
    }
    return segments[i].travelSeconds === undefined ? 1 / sharing : 0
  }

  // Counted back from the end, as in `computeFlyoverSegments`.
  const flatTransitionEnd = durationMs - (fixed.hold * scaleMs)
  const outroEnd = flatTransitionEnd - (fixed.flat * scaleMs)
  const travelEnd = outroEnd - (fixed.outro * scaleMs)
  const introEnd = fixed.intro * scaleMs

  const travels: TimeRange[] = []
  const transitions: TimedTransition[] = []
  let cursor = introEnd
  segments.forEach((_, i) => {
    const isLast = i === segments.length - 1
    const endMs = isLast ? travelEnd : cursor + (travelSeconds[i] * scaleMs) + (spareMs * shareOf(i))
    travels.push({
      startMs: cursor,
      endMs,
    })
    if (!isLast) {
      cursor = endMs + (FLYOVER_TRANSITION_SECONDS[kinds[i]] * scaleMs)
      transitions.push({
        kind: kinds[i],
        startMs: endMs,
        endMs: cursor,
      })
    }
  })
  return {
    durationMs,
    parts: {
      introEnd,
      travelEnd,
      outroEnd,
      flatTransitionEnd,
      holdEnd: durationMs,
    },
    travels,
    transitions,
  }
}

export interface TimelinePosition {
  /** The segment being shown, or the one before the transition. */
  index: number;
  inTransition: boolean;
}

/** The intro belongs to the first segment, everything after the last travel to the last one. */
export function locateOnTimeline({ travels, transitions }: Pick<SegmentTimeline, 'travels' | 'transitions'>, tMs: number): TimelinePosition {
  const next = travels.findIndex(({ startMs }, i) => i > 0 && tMs < startMs)
  const index = next < 0 ? travels.length - 1 : next - 1
  return {
    index,
    inTransition: index < transitions.length && tMs >= travels[index].endMs,
  }
}
