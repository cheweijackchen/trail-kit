'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { NoteSettings, TrailNote } from '@/lib/trailStory/notes'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { getPhotoStartMs, type PhotoSchedule, toVideoMoment, toVideoMs } from '@/lib/trailStory/photoTimeline'

/** Of a card, past its fade at either end. */
const CARD_INSET_MS = 300

interface Player {
  getTime: () => number;
  seek: (tMs: number) => void;
  pause: () => void;
}

/** `tMs` of one schedule as the same moment of the route (and the same photo) in another. */
export function remapVideoMs(from: PhotoSchedule, to: PhotoSchedule, tMs: number): number {
  const { contentMs, photo } = toVideoMoment(from, tMs)
  if (photo) {
    const startMs = getPhotoStartMs(to, photo.photo.id)
    if (startMs !== null) {
      return startMs + photo.elapsedMs
    }
  }
  const after = !photo && from.stops.some(stop => stop.contentMs <= contentMs && stop.startMs + stop.durationMs <= tMs)
  return toVideoMs(to, contentMs, { after })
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
 * Keeps the playhead at the same place of the route when the photos or notes change the length of the video, and jumps to a
 * photo once it is in the schedule. Call it after the player hook: it seeks in the player's new video.
 */
export function usePhotoPlayhead(
  schedule: PhotoSchedule | undefined,
  photos: readonly TrailPhoto[],
  player: Player,
  notes?: readonly TrailNote[],
  noteSettings?: NoteSettings,
) {
  /** A new object for every request, so the same photo can be gone to again. */
  const [jump, setJump] = useState<{ id: string; contentMs?: number; } | null>(null)
  const doneRef = useRef<typeof jump>(null)
  const previousRef = useRef({
    schedule,
    photos,
    notes,
    noteSettings,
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
    }
    const changed = previous.photos !== photos || previous.notes !== notes || previous.noteSettings !== noteSettings
    if (changed && previous.schedule && schedule) {
      const tMs = player.getTime?.() ?? 0
      const next = remapVideoMs(previous.schedule, schedule, tMs)
      keptRef.current = Math.abs(next - tMs) > 0.5
        ? {
          tMs: next,
          from: tMs,
        }
        : null
    }
  }, [schedule, photos, notes, noteSettings, player])

  useEffect(() => {
    const kept = keptRef.current
    keptRef.current = null
    const jumpMs = jump && jump !== doneRef.current && schedule ? getJumpMs(schedule, jump) : null
    if (jumpMs !== null) {
      player.pause()
      player.seek(jumpMs)
      doneRef.current = jump
    } else if (kept && schedule && player.getTime() === Math.min(kept.from, schedule.durationMs)) {
      // Unless someone else has moved the playhead meanwhile, as the photo track does after a drag.
      player.seek(kept.tMs)
    }
  }, [schedule, jump, player])

  return useCallback((id: string, contentMs?: number) => setJump({
    id,
    contentMs,
  }), [])
}
