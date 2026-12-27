'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { NoteSettings, TrailNote } from '@/lib/trailStory/notes'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import {
  getPhotoStartMs,
  mapContentMs,
  type PhotoSchedule,
  type RouteClockParams,
  toVideoMoment,
  toVideoMs,
} from '@/lib/trailStory/photoTimeline'

/** Of a card, past its fade at either end. */
const CARD_INSET_MS = 300

interface Player {
  getTime: () => number;
  seek: (tMs: number) => void;
  pause: () => void;
}

/** What the route follows from besides its length, and the total it is held at. */
export type PlayheadRoute = Omit<RouteClockParams, 'durationMs'> & { lockedTotalMs: number | null; }

/**
 * `tMs` of one schedule as the same moment of the route (and the same photo) in another. `mapMs` takes a content time of
 * the first to the second, for a route that changed its length.
 */
export function remapVideoMs(
  from: PhotoSchedule,
  to: PhotoSchedule,
  tMs: number,
  mapMs: (contentMs: number) => number = contentMs => contentMs,
): number {
  const { contentMs, photo } = toVideoMoment(from, tMs)
  if (photo) {
    const startMs = getPhotoStartMs(to, photo.photo.id)
    if (startMs !== null) {
      return startMs + photo.elapsedMs
    }
  }
  const after = !photo && from.stops.some(stop => stop.contentMs <= contentMs && stop.startMs + stop.durationMs <= tMs)
  return toVideoMs(to, mapMs(contentMs), { after })
}

/**
 * Where to go for a photo or a note; null while the schedule does not have it. For a note `contentMs` is when the point
 * gets to its place: the video goes there, or as near to it as its card is up.
 */
function getJumpMs(schedule: PhotoSchedule, { id, contentMs }: { id: string; contentMs?: number; }): number | null {
  const photoStartMs = getPhotoStartMs(schedule, id)
  if (photoStartMs !== null) {
    // Past the pop, where the card is at its full size.
    return photoStartMs + PHOTO_POP_MS
  }
  if (contentMs === undefined) {
    return null
  }
  const arrivalMs = toVideoMs(schedule, contentMs)
  const card = schedule.cards?.find(item => item.note.id === id)
  return card
    ? Math.min(card.startMs + card.durationMs - CARD_INSET_MS, Math.max(card.startMs + CARD_INSET_MS, arrivalMs))
    : arrivalMs
}

/**
 * How content times carry over when the locked total made the route longer or shorter to hold it; undefined when it did
 * not: a total the user picks, or unlocked, leaves the playhead where it is.
 */
function getRelockMap(
  from: { schedule?: PhotoSchedule; route?: PlayheadRoute; },
  to: { schedule?: PhotoSchedule; route?: PlayheadRoute; },
): ((contentMs: number) => number) | undefined {
  if (!from.schedule || !to.schedule || !from.route || !to.route) {
    return undefined
  }
  const fromMs = from.schedule.contentDurationMs
  const toMs = to.schedule.contentDurationMs
  if (fromMs === toMs || to.route.lockedTotalMs === null || from.route.lockedTotalMs !== to.route.lockedTotalMs
    || from.route.segments !== to.route.segments) {
    return undefined
  }
  const fromParams = {
    ...from.route,
    durationMs: fromMs,
  }
  const toParams = {
    ...to.route,
    durationMs: toMs,
  }
  return contentMs => mapContentMs(fromParams, toParams, contentMs)
}

/**
 * Keeps the playhead at the same place of the route when the photos or notes change the length of the video, and jumps to a
 * photo once it is in the schedule. Call it after the player hook: it seeks in the player's new video.
 */
export function usePhotoPlayhead(
  schedule: PhotoSchedule | undefined,
  photos: readonly TrailPhoto[],
  player: Player,
  notes?: readonly TrailNote[],
  noteSettings?: NoteSettings,
  route?: PlayheadRoute,
) {
  /** A new object for every request, so the same photo can be gone to again. */
  const [jump, setJump] = useState<{ id: string; contentMs?: number; } | null>(null)
  const doneRef = useRef<typeof jump>(null)
  /** The last jump made and where it put the playhead. */
  const jumpedRef = useRef<{ id: string; contentMs?: number; tMs: number; } | null>(null)
  /** The last jump is to be made again, the route having changed its length under it. */
  const againRef = useRef(false)
  const previousRef = useRef({
    schedule,
    photos,
    notes,
    noteSettings,
    route,
  })
  /** Where to go in the new video, and the time the playhead had when that was worked out. */
  const keptRef = useRef<{ tMs: number; from: number; } | null>(null)

  // Before the player takes the new video, which cuts the time to its length.
  useLayoutEffect(() => {
    const previous = previousRef.current
    previousRef.current = {
      schedule,
      photos,
      notes,
      noteSettings,
      route,
    }
    const changed = previous.photos !== photos || previous.notes !== notes || previous.noteSettings !== noteSettings
    const mapMs = getRelockMap(previous, {
      schedule,
      route,
    })
    if ((changed || mapMs) && previous.schedule && schedule) {
      const tMs = player.getTime?.() ?? 0
      const jumped = jumpedRef.current
      if (mapMs && jumped) {
        jumped.contentMs = jumped.contentMs === undefined ? undefined : mapMs(jumped.contentMs)
        // Cut to the length of the new video by the player by now, if it was past it.
        againRef.current = Math.abs(tMs - Math.min(jumped.tMs, previous.schedule.durationMs)) <= 0.5
      }
      const next = remapVideoMs(previous.schedule, schedule, tMs, mapMs)
      keptRef.current = Math.abs(next - tMs) > 0.5
        ? {
          tMs: next,
          from: tMs,
        }
        : null
    }
  }, [schedule, photos, notes, noteSettings, route, player])

  useEffect(() => {
    const kept = keptRef.current
    keptRef.current = null
    const again = againRef.current ? jumpedRef.current : null
    againRef.current = false
    const asked = jump && jump !== doneRef.current ? jump : again
    const jumpMs = asked && schedule ? getJumpMs(schedule, asked) : null
    if (asked && jumpMs !== null) {
      player.pause()
      player.seek(jumpMs)
      doneRef.current = jump
      jumpedRef.current = {
        id: asked.id,
        contentMs: asked.contentMs,
        tMs: player.getTime(),
      }
    } else if (kept && schedule && player.getTime() === Math.min(kept.from, schedule.durationMs)) {
      // Unless someone else has moved the playhead meanwhile, as the photo track does after a drag.
      // The playhead a jump put there stays that jump's as it moves along.
      if (jumpedRef.current?.tMs === kept.from) {
        jumpedRef.current.tMs = kept.tMs
      }
      player.seek(kept.tMs)
    }
  }, [schedule, jump, player])

  return useCallback((id: string, contentMs?: number) => setJump({
    id,
    contentMs,
  }), [])
}
