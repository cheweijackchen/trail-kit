'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { NoteSettings, TrailNote } from '@/lib/trailStory/notes'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { getPhotoStartMs, type PhotoSchedule, toVideoMoment, toVideoMs } from '@/lib/trailStory/photoTimeline'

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
  const [jump, setJump] = useState<{ id: string; } | null>(null)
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
    const startMs = jump && jump !== doneRef.current && schedule ? getPhotoStartMs(schedule, jump.id) : null
    if (startMs !== null) {
      player.pause()
      // Past the pop, where the card is at its full size.
      player.seek(startMs + PHOTO_POP_MS)
      doneRef.current = jump
    } else if (kept && schedule && player.getTime() === Math.min(kept.from, schedule.durationMs)) {
      // Unless someone else has moved the playhead meanwhile, as the photo track does after a drag.
      player.seek(kept.tMs)
    }
  }, [schedule, jump, player])

  return useCallback((id: string) => setJump({ id }), [])
}
