/** The photo track of the timeline: what its blocks are and what moving or stretching one gives. */
import type { TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import { exceedsExtraLimit, type NoteSlowdown, type TrailNote } from './notes'
import { clampPhotoSeconds, isSamePlace, type PhotoPosition, snapPhotoPosition, type TrailPhoto } from './photos'
import { type PhotoSchedule, type RouteClock, toContentMs } from './photoTimeline'
import type { TrailSegment } from './segments'

export interface PhotoTrackBlock {
  photo: TrailPhoto;
  /** In video time. */
  startMs: number;
  durationMs: number;
}

export interface Box {
  left: number;
  width: number;
}

export interface PhotoDragContext {
  photos: readonly TrailPhoto[];
  /** A photo moved close to a note joins its place. */
  notes?: readonly TrailNote[];
  segments: readonly TrailSegment[];
  schedule: PhotoSchedule;
  clock: RouteClock;
  /** Where the point moves, in content time and playing order. */
  travels: readonly TimeRange[];
}

/** One block for every placed photo, in playing order. */
export function getPhotoBlocks({ stops }: PhotoSchedule): PhotoTrackBlock[] {
  return stops.flatMap((stop) => {
    let startMs = stop.startMs
    return stop.photos.map((photo) => {
      const block = {
        photo,
        startMs,
        durationMs: photo.seconds * 1000,
      }
      startMs += block.durationMs
      return block
    })
  })
}

/**
 * The indexes of `ids` (the blocks as a drag shows them) in the order they had before it. Rendered like this no element
 * is moved in the page during a drag: the browser would release the pointer of the one being dragged.
 */
export function getRenderOrder(ids: readonly string[], storedIds: readonly string[]): number[] {
  const rank = new Map(storedIds.map((id, i) => [id, i]))
  const rankAt = (i: number) => rank.get(ids[i]) ?? storedIds.length
  return ids.map((_, i) => i).sort((a, b) => rankAt(a) - rankAt(b))
}

/** `contentMs`, or in the intro, a transition and the outro the nearest end of a travel. */
export function clampToTravels(travels: readonly TimeRange[], contentMs: number): number {
  const ends = travels.map(({ startMs, endMs }) => Math.min(endMs, Math.max(startMs, contentMs)))
  return ends.reduce((best, ms) => (Math.abs(ms - contentMs) < Math.abs(best - contentMs) ? ms : best), ends[0] ?? contentMs)
}

/** The place `contentMs` gives the photo `id`, joined with close ones; null when it would stay where it is. */
function movedPosition({ photos, notes = [], segments, clock, travels }: PhotoDragContext, id: string, contentMs: number): PhotoPosition | null {
  const current = photos.find(photo => photo.id === id)?.position
  const target = clock.contentMsToPosition(clampToTravels(travels, contentMs))
  const snapped = current && target && snapPhotoPosition([...photos, ...notes], segments, target, id)
  return snapped && !isSamePlace(snapped, current) ? snapped : null
}

/** Where the photo `id` goes when it is dropped at `videoMs`; null = it stays. */
export function getPhotoDropPosition(context: PhotoDragContext, id: string, videoMs: number): PhotoPosition | null {
  const position = context.photos.find(photo => photo.id === id)?.position
  const ownMs = position && context.clock.positionToContentMs(position)
  const contentMs = toContentMs(context.schedule, videoMs)
  // Over its own stop (or one at the same moment) nothing moves.
  return typeof ownMs === 'number' && Math.abs(contentMs - ownMs) >= 1 ? movedPosition(context, id, contentMs) : null
}

/**
 * Where an arrow key takes the photo `id`. A step that would not get it anywhere (close to its neighbors, which it
 * would join again, or in a part where the point stands) is taken further; null at the end of the route.
 */
export function getPhotoStepPosition(context: PhotoDragContext, id: string, stepMs: number): PhotoPosition | null {
  const current = context.photos.find(photo => photo.id === id)?.position
  const fromMs = current && context.clock.positionToContentMs(current)
  if (typeof fromMs !== 'number' || !stepMs) {
    return null
  }
  const endMs = context.schedule.contentDurationMs
  for (let ms = fromMs + stepMs; ms > -Math.abs(stepMs) && ms < endMs + Math.abs(stepMs); ms += stepMs) {
    const position = movedPosition(context, id, Math.min(endMs, Math.max(0, ms)))
    const reachedMs = position && context.clock.positionToContentMs(position)
    if (position && typeof reachedMs === 'number' && (reachedMs - fromMs) * stepMs > 0) {
      return position
    }
  }
  return null
}

/** The photos as they would be with `id` at `position`: what `placePhoto` does, for a preview. */
export function withPhotoAt(photos: readonly TrailPhoto[], id: string, position: PhotoPosition): TrailPhoto[] {
  const moved = photos.find(photo => photo.id === id)
  return moved
    ? [...photos.filter(photo => photo.id !== id), {
      ...moved,
      position,
    }]
    : [...photos]
}

/** The display time of the photo `id` set to `seconds`, and whether the video would then be too long. */
export function getPhotoResize(
  photos: readonly TrailPhoto[],
  id: string,
  seconds: number,
  notes: readonly TrailNote[] = [],
  slowdown?: NoteSlowdown,
): { seconds: number; overLimit: boolean; } {
  const next = clampPhotoSeconds(seconds)
  const current = photos.find(photo => photo.id === id)?.seconds ?? next
  return {
    seconds: next,
    overLimit: next > current && exceedsExtraLimit(photos.map(photo => (photo.id === id
      ? {
        ...photo,
        seconds: next,
      }
      : photo)), notes, slowdown),
  }
}

/**
 * What can be pressed for each block (in order): at least `minPx` wide where there is room, and never over one
 * another, so that a very short photo can still be picked.
 */
export function layoutPhotoHits(boxes: readonly Box[], totalPx: number, minPx: number): Box[] {
  const min = Math.min(minPx, totalPx / Math.max(1, boxes.length))
  const hits = boxes.map(({ left, width }) => {
    const wide = Math.max(width, min)
    return {
      left: left - ((wide - width) / 2),
      width: wide,
    }
  })
  // Pushed right past the one before, then back left from the end.
  let end = 0
  for (const hit of hits) {
    hit.left = Math.max(end, hit.left)
    end = hit.left + hit.width
  }
  let start = totalPx
  for (let i = hits.length - 1; i >= 0; i--) {
    hits[i].left = Math.max(0, Math.min(hits[i].left, start - hits[i].width))
    start = hits[i].left
  }
  return hits
}
