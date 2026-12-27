'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { BIG_STEP_MS, DRAG_THRESHOLD_PX, KEY_DIRECTIONS } from '@/components/trailStory/playbar/camera/useTimelineGestures'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { VIEW_STEP_MS } from '@/lib/trailStory/cameraTimeline'
import { clampNoteSeconds, NOTE_SECONDS } from '@/lib/trailStory/notes'
import { getNoteMovePosition, getNoteStepPosition, getNoteTrackItems, type NoteDragContext } from '@/lib/trailStory/noteTrack'
import type { PhotoPosition } from '@/lib/trailStory/photos'
import { buildPhotoSchedule, createRouteClock, type PhotoSchedule, toContentMs, toVideoMs } from '@/lib/trailStory/photoTimeline'
import { getRenderOrder } from '@/lib/trailStory/photoTrack'
import { getTrailTimeline } from '@/lib/trailStory/segments'
import type { TrailStoryTimelineParts } from '@/lib/trailStory/settings'
import type { LengthLimit } from '@/lib/trailStory/totalLength'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useLengthLimit } from './useLengthLimit'
import { PHOTO_MESSAGE_MS } from './usePhotoTrack'

export type NoteDragMode = 'move' | 'resize'

interface Drag {
  id: string;
  mode: NoteDragMode;
  pointerId: number;
  x: number;
  /** As when pressed. */
  seconds: number;
  pxPerMs: number;
  moved: boolean;
  /** The video without this note, and when its place is reached there: its own slowdown would hold the drag back. */
  base: PhotoSchedule;
  arrivalMs: number;
}

/** What a drag would give; nothing is stored before the release. */
export type NotePreview =
  | { id: string; mode: 'move'; position: PhotoPosition | null; }
  | { id: string; mode: 'resize'; seconds: number; limit: LengthLimit | null; pxPerMs: number; }

interface Params {
  schedule: PhotoSchedule;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
  contentWidth: number;
  isPlaying: boolean;
  disabled: boolean;
  onToggle: () => void;
  /** Marks the note, opens its card and shows it. */
  onPick?: (id: string) => void;
}

/** Picking, moving and stretching the notes on the timeline. */
export function useNoteTrack({ schedule, timelineParts, travelPacing, contentWidth, isPlaying, disabled, onToggle, onPick }: Params) {
  const photos = useTrailStoryStore.use.photos()
  const notes = useTrailStoryStore.use.notes()
  const segments = useTrailStoryStore.use.segments()
  const { slowdown, leadSeconds } = useTrailStoryStore.use.noteSettings()
  const { placeNote, updateNote } = useTrailStoryActions()
  const getLimit = useLengthLimit()
  const durationMs = schedule.contentDurationMs
  const params = useMemo(() => ({
    segments,
    durationMs,
    timelineParts,
    travelPacing,
  }), [segments, durationMs, timelineParts, travelPacing])
  const clock = useMemo(() => createRouteClock(params), [params])
  const travels = useMemo(() => (segments.length ? getTrailTimeline(segments, durationMs, timelineParts).travels : []), [segments, durationMs, timelineParts])
  const context: NoteDragContext = {
    photos,
    notes,
    segments,
    clock,
    travels,
  }
  const scheduleWith = (changed: typeof notes) => buildPhotoSchedule({
    ...params,
    photos,
    notes: changed,
    slowdown,
    leadSeconds,
  })

  const dragRef = useRef<Drag | null>(null)
  const draggedRef = useRef(false)
  const [preview, setPreview] = useState<NotePreview | null>(null)
  /** The same as `preview`, readable by the release that follows a move within one task. */
  const previewRef = useRef<NotePreview | null>(null)
  const show = (next: NotePreview | null) => {
    previewRef.current = next
    setPreview(next)
  }

  /** What refused the last change; a new object each time, so that its message stays anew. */
  const [refusal, setRefusal] = useState<{ limit: LengthLimit; moved?: boolean; } | null>(null)
  useEffect(() => {
    if (!refusal) {
      return
    }
    const timer = window.setTimeout(() => setRefusal(null), PHOTO_MESSAGE_MS)
    return () => window.clearTimeout(timer)
  }, [refusal])

  const moved = preview?.mode === 'move' && preview.position
    ? notes.map(note => (note.id === preview.id
      ? {
        ...note,
        position: preview.position,
      }
      : note))
    : null
  const shownSchedule = moved ? scheduleWith(moved) : schedule
  const items = getNoteTrackItems(shownSchedule, moved ?? notes, clock)
  const renderOrder = getRenderOrder(
    items.map(item => item.note.id),
    getNoteTrackItems(schedule, notes, clock).map(item => item.note.id),
  )

  function pause() {
    if (isPlaying) {
      onToggle()
    }
  }

  function move(id: string, position: PhotoPosition) {
    pause()
    const result = placeNote(id, position)
    if (result.ok) {
      onPick?.(id)
    } else if (result.reason === 'stop-limit' || result.reason === 'lock-limit') {
      setRefusal({
        limit: result.reason,
        moved: true,
      })
    }
  }

  function resize(id: string, seconds: number) {
    pause()
    const result = updateNote(id, { seconds })
    if (result.ok) {
      setRefusal(null)
      onPick?.(id)
    } else if (result.reason === 'stop-limit' || result.reason === 'lock-limit') {
      setRefusal({ limit: result.reason })
    }
  }

  function startDrag(event: React.PointerEvent, mode: NoteDragMode, id: string, selected: boolean) {
    event.stopPropagation()
    draggedRef.current = false
    const note = notes.find(item => item.id === id)
    // An unselected block scrolls under a finger.
    if (disabled || !note?.position || event.button !== 0 || (event.pointerType === 'touch' && !selected)) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const base = scheduleWith(notes.filter(item => item.id !== id))
    const contentMs = clock.positionToContentMs(note.position)
    dragRef.current = {
      id,
      mode,
      pointerId: event.pointerId,
      x: event.clientX,
      seconds: note.seconds,
      pxPerMs: contentWidth / schedule.durationMs,
      moved: false,
      base,
      arrivalMs: toVideoMs(base, contentMs ?? 0),
    }
  }

  const dragHandlers = {
    onPointerMove(event: React.PointerEvent) {
      const drag = dragRef.current
      if (drag?.pointerId !== event.pointerId || disabled) {
        return
      }
      const dx = event.clientX - drag.x
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_THRESHOLD_PX) {
          return
        }
        drag.moved = true
        draggedRef.current = true
        pause()
      }
      if (drag.mode === 'resize') {
        const seconds = clampNoteSeconds(drag.seconds + (dx / drag.pxPerMs / 1000))
        show({
          id: drag.id,
          mode: 'resize',
          seconds,
          pxPerMs: drag.pxPerMs,
          limit: getLimit({
            notes: notes.map(note => (note.id === drag.id
              ? {
                ...note,
                seconds,
              }
              : note)),
          }),
        })
        return
      }
      show({
        id: drag.id,
        mode: 'move',
        position: getNoteMovePosition(context, drag.id, toContentMs(drag.base, drag.arrivalMs + (dx / drag.pxPerMs))),
      })
    },
    onPointerUp(event: React.PointerEvent) {
      if (dragRef.current?.pointerId !== event.pointerId) {
        return
      }
      const result = previewRef.current
      cancel()
      if (disabled || !result) {
        return
      }
      if (result.mode === 'move') {
        if (result.position) {
          move(result.id, result.position)
        }
      } else if (result.limit) {
        setRefusal({ limit: result.limit })
      } else {
        resize(result.id, result.seconds)
      }
    },
    onPointerCancel(event: React.PointerEvent) {
      if (dragRef.current?.pointerId === event.pointerId) {
        cancel()
      }
    },
  }

  function cancel() {
    dragRef.current = null
    show(null)
  }

  function pickByClick(id: string) {
    // The click that ends a drag changes nothing.
    if (!draggedRef.current && !disabled) {
      pause()
      onPick?.(id)
    }
    draggedRef.current = false
  }

  /** On a block the arrow keys move the note, on its handle they change how long it shows. */
  function handleKey(event: React.KeyboardEvent, mode: NoteDragMode, id: string) {
    const direction = KEY_DIRECTIONS[event.key]
    if (direction) {
      event.preventDefault()
      const note = notes.find(item => item.id === id)
      if (disabled || !note) {
        return
      }
      if (mode === 'resize') {
        resize(id, note.seconds + (direction * (event.shiftKey ? 2 : 1) * NOTE_SECONDS.step))
        return
      }
      const position = getNoteStepPosition(context, id, direction * (event.shiftKey ? BIG_STEP_MS : VIEW_STEP_MS), durationMs)
      if (position) {
        move(id, position)
      }
    } else if (mode === 'move' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      pickByClick(id)
    }
  }

  return {
    items,
    renderOrder,
    schedule: shownSchedule,
    travels,
    preview,
    refusal: (preview?.mode === 'resize' ? preview.limit : null) ?? refusal?.limit ?? null,
    /** The refused change was a move: nothing was moved, rather than nothing made longer. */
    refusedMove: !(preview?.mode === 'resize' && preview.limit) && !!refusal?.moved,
    disabled,
    /** True while a note is being dragged: the timeline must not scroll under it. */
    isHeld: () => !!dragRef.current,
    startDrag,
    dragHandlers,
    pickByClick,
    handleKey,
  }
}

export type NoteTrackModel = ReturnType<typeof useNoteTrack>
