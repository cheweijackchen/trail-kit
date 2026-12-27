/**
 * The total length of the video: the route (content time) plus what the photos and notes add to it. With the total
 * locked, the route is what gives way, within what a route may last.
 */
import { FLYOVER_DURATION_SECONDS } from '@/lib/shareVideo/flyover/constants'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { exceedsExtraLimit, getExtraSeconds, type NoteSettings, type TrailNote } from './notes'
import type { TrailPhoto } from './photos'
import { buildPhotoSchedule } from './photoTimeline'
import { getTrailMinimumDurationMs, hasPickedLength, type TrailSegment } from './segments'
import type { TrailStoryTimelineParts } from './settings'

/** What the total length follows from, besides the length of the route. */
export interface TotalLengthState {
  photos: readonly TrailPhoto[];
  notes: readonly TrailNote[];
  noteSettings: NoteSettings;
  segments: readonly TrailSegment[];
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
}

/** Why photos and notes may not take what they ask for. */
export type LengthLimit = 'stop-limit' | 'lock-limit'

/** Two totals this close are the same. */
const TOLERANCE_MS = 1
/** The route settles in two or three; the rest is for when a card comes or goes with its length. */
const STEPS = 6
const HALVINGS = 12

/** What the photos and notes add to a route lasting `contentMs`. */
export function getExtraMs({ noteSettings, ...state }: TotalLengthState, contentMs: number): number {
  return buildPhotoSchedule({
    ...state,
    slowdown: noteSettings.slowdown,
    leadSeconds: noteSettings.leadSeconds,
    durationMs: contentMs,
  }).durationMs - contentMs
}

export function getRouteBoundsMs({ segments, timelineParts }: Pick<TotalLengthState, 'segments' | 'timelineParts'>): { minMs: number; maxMs: number; } {
  return {
    minMs: segments.length > 1 ? getTrailMinimumDurationMs(segments, timelineParts) : FLYOVER_DURATION_SECONDS.min * 1000,
    maxMs: FLYOVER_DURATION_SECONDS.max * 1000,
  }
}

/**
 * How long the route lasts in a video of `totalMs`: the longest, within its bounds, that does not make the video longer.
 * It follows from the arguments alone, so asking again never moves it.
 */
export function solveRouteMs(state: TotalLengthState, totalMs: number): number {
  const { minMs, maxMs } = getRouteBoundsMs(state)
  const clamp = (ms: number) => Math.min(maxMs, Math.max(minMs, Math.round(ms)))
  const over = (contentMs: number) => contentMs + getExtraMs(state, contentMs) - totalMs
  /** The longest tried that fits, and the shortest that does not. */
  let low = minMs
  let high = maxMs
  let contentMs = clamp(totalMs - (getExtraSeconds(state.photos, state.notes, state.noteSettings.slowdown) * 1000))
  for (let i = 0; i < STEPS; i++) {
    const excess = over(contentMs)
    if (Math.abs(excess) <= TOLERANCE_MS) {
      return contentMs
    }
    if (excess > 0) {
      high = Math.min(high, contentMs)
    } else {
      low = Math.max(low, contentMs)
    }
    const next = clamp(contentMs - excess)
    // At a bound, or going round: halve what is left instead.
    if (next === contentMs) {
      return contentMs
    }
    contentMs = next > low && next < high ? next : Math.round((low + high) / 2)
  }
  for (let i = 0; i < HALVINGS && high - low > TOLERANCE_MS; i++) {
    const middle = Math.round((low + high) / 2)
    if (over(middle) <= TOLERANCE_MS) {
      low = middle
    } else {
      high = middle
    }
  }
  return low
}

/** By how much the video is over the locked total with the route as short as it goes. */
function overLockMs(state: TotalLengthState, totalMs: number): number {
  const { minMs } = getRouteBoundsMs(state)
  return minMs + getExtraMs(state, minMs) - totalMs
}

/**
 * Which limit the change from `state` to `changed` runs into; null = none. A change that asks for no more than before
 * always goes through.
 */
export function getLengthLimit(
  state: TotalLengthState,
  changed: Partial<Pick<TotalLengthState, 'photos' | 'notes' | 'noteSettings'>>,
  lockedTotalMs: number | null,
): LengthLimit | null {
  const next = {
    ...state,
    ...changed,
  }
  const { photos, notes, noteSettings } = next
  const grows = getExtraSeconds(photos, notes, noteSettings.slowdown)
    > getExtraSeconds(state.photos, state.notes, state.noteSettings.slowdown) + 1e-9
  if (grows && exceedsExtraLimit(photos, notes, noteSettings.slowdown)) {
    return 'stop-limit'
  }
  if (lockedTotalMs === null || !state.segments.length) {
    return null
  }
  const excess = overLockMs(next, lockedTotalMs)
  return excess > TOLERANCE_MS && excess > overLockMs(state, lockedTotalMs) + TOLERANCE_MS ? 'lock-limit' : null
}

/** The state a locked total writes to. */
export interface LockedTotalState extends TotalLengthState {
  /** How long the route lasts. */
  durationMs: number;
  /** The total the video is held at; null = it grows with the photos and notes. */
  lockedTotalMs: number | null;
}

/** A change to any of these can move the route of a locked total. */
const RELOCK_KEYS = [
  'photos', 'notes', 'noteSettings', 'segments', 'timelineParts', 'travelPacing', 'durationMs', 'lockedTotalMs',
] as const

/** What `patch` has to bring along to keep the total where it is locked. */
export function getRelockPatch(state: LockedTotalState, patch: Partial<LockedTotalState>): Partial<Pick<LockedTotalState, 'durationMs' | 'lockedTotalMs'>> {
  const next = {
    ...state,
    ...patch,
  }
  if (next.lockedTotalMs === null || !RELOCK_KEYS.some(key => key in patch && patch[key] !== state[key])) {
    return {}
  }
  // Without routes there is nothing to hold, and with all of them picked they decide the total.
  return !next.segments.length || hasPickedLength(next.segments)
    ? { lockedTotalMs: null }
    : { durationMs: solveRouteMs(next, next.lockedTotalMs) }
}
