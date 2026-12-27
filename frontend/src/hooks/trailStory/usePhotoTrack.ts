'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { BIG_STEP_MS, DRAG_THRESHOLD_PX, KEY_DIRECTIONS } from '@/components/trailStory/playbar/camera/useTimelineGestures'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { VIEW_STEP_MS } from '@/lib/trailStory/cameraTimeline'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import { PHOTO_SECONDS, type PhotoPosition } from '@/lib/trailStory/photos'
import { buildPhotoSchedule, createRouteClock, getPhotoStartMs, type PhotoSchedule } from '@/lib/trailStory/photoTimeline'
import {
  getPhotoBlocks,
  getPhotoDropPosition,
  getPhotoResize,
  getPhotoStepPosition,
  getRenderOrder,
  type PhotoDragContext,
  withPhotoAt,
} from '@/lib/trailStory/photoTrack'
import { getTrailTimeline } from '@/lib/trailStory/segments'
import type { TrailStoryTimelineParts } from '@/lib/trailStory/settings'
import type { LengthLimit } from '@/lib/trailStory/totalLength'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useLengthLimit } from './useLengthLimit'
import { useSegmentNames } from './useSegmentNames'

/** How long the "too long" message stays. */
export const PHOTO_MESSAGE_MS = 5000

export type PhotoDragMode = 'move' | 'resize'

interface Drag {
  id: string;
  mode: PhotoDragMode;
  pointerId: number;
  x: number;
  /** As when pressed. */
  seconds: number;
  pxPerMs: number;
  moved: boolean;
}

/** What a drag would give; nothing is stored before the release. */
export type PhotoPreview =
  | { id: string; mode: 'move'; position: PhotoPosition | null; x: number; }
  | { id: string; mode: 'resize'; seconds: number; overLimit: boolean; limit: LengthLimit | null; pxPerMs: number; }

interface Params {
  schedule: PhotoSchedule;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
  /** The element as wide as the whole video. */
  contentRef: React.RefObject<HTMLDivElement | null>;
  contentWidth: number;
  isPlaying: boolean;
  disabled: boolean;
  onToggle: () => void;
  /** In video time. */
  onSeek: (tMs: number) => void;
}

/** Picking, moving and stretching the photos on the timeline. */
export function usePhotoTrack({ schedule, timelineParts, travelPacing, contentRef, contentWidth, isPlaying, disabled, onToggle, onSeek }: Params) {
  const t = useTranslations('trail-story.photoTrack')
  const photos = useTrailStoryStore.use.photos()
  const segments = useTrailStoryStore.use.segments()
  const notes = useTrailStoryStore.use.notes()
  const { slowdown, leadSeconds } = useTrailStoryStore.use.noteSettings()
  const selectedId = useTrailStoryStore.use.selectedPhotoId()
  const { selectPhoto, placePhoto, updatePhoto } = useTrailStoryActions()
  const names = useSegmentNames(segments)
  const durationMs = schedule.contentDurationMs
  const params = useMemo(() => ({
    segments,
    durationMs,
    timelineParts,
    travelPacing,
  }), [segments, durationMs, timelineParts, travelPacing])
  const clock = useMemo(() => createRouteClock(params), [params])
  const travels = useMemo(() => (segments.length ? getTrailTimeline(segments, durationMs, timelineParts).travels : []), [segments, durationMs, timelineParts])
  const context: PhotoDragContext = {
    photos,
    notes,
    segments,
    schedule,
    clock,
    travels,
  }

  const dragRef = useRef<Drag | null>(null)
  const draggedRef = useRef(false)
  const [preview, setPreview] = useState<PhotoPreview | null>(null)
  /** The same as `preview`, readable by the release that follows a move within one task. */
  const previewRef = useRef<PhotoPreview | null>(null)
  const show = (next: PhotoPreview | null) => {
    previewRef.current = next
    setPreview(next)
  }

  const getLimit = useLengthLimit()
  /** What refused the last change; a new object each time, so that its message stays anew. */
  const [refusal, setRefusal] = useState<{ limit: LengthLimit; moved?: boolean; } | null>(null)
  useEffect(() => {
    if (!refusal) {
      return
    }
    const timer = window.setTimeout(() => setRefusal(null), PHOTO_MESSAGE_MS)
    return () => window.clearTimeout(timer)
  }, [refusal])
  function refuse(reason: string, moved = false) {
    if (reason === 'stop-limit' || reason === 'lock-limit') {
      setRefusal({
        limit: reason,
        moved,
      })
    }
  }

  /** The photos as the preview has them; a resize keeps their places in time, so the scale does not jump. */
  const shownSchedule = useMemo(() => (preview?.mode === 'move' && preview.position
    ? buildPhotoSchedule({
      ...params,
      photos: withPhotoAt(photos, preview.id, preview.position),
      notes,
      slowdown,
      leadSeconds,
    })
    : schedule), [preview, params, photos, notes, slowdown, leadSeconds, schedule])
  const blocks = useMemo(() => getPhotoBlocks(shownSchedule), [shownSchedule])
  const renderOrder = useMemo(() => getRenderOrder(
    blocks.map(block => block.photo.id),
    getPhotoBlocks(schedule).map(block => block.photo.id),
  ), [blocks, schedule])

  /** The mileage along its segment, with the segment's name when there are several. */
  function placeLabel(position: PhotoPosition): string {
    const i = segments.findIndex(segment => segment.id === position.segmentId)
    if (i < 0) {
      return ''
    }
    const km = t('km', { value: (position.share * segments[i].route.data.stats.distanceKm).toFixed(1) })
    return segments.length > 1 ? `${names[i]} ${km}` : km
  }

  // A photo that was moved or stretched is followed once the video has been timed anew.
  const followRef = useRef<string | null>(null)
  const follow = useEffectEvent(() => {
    const id = followRef.current
    followRef.current = null
    const startMs = id ? getPhotoStartMs(schedule, id) : null
    if (startMs !== null) {
      // Past the pop-in, so the photo is in sight.
      onSeek(startMs + PHOTO_POP_MS)
    }
  })
  useEffect(() => {
    follow()
  }, [schedule])

  function pause() {
    if (isPlaying) {
      onToggle()
    }
  }

  /** Marks the photo and shows it. */
  function pick(id: string) {
    const startMs = getPhotoStartMs(schedule, id)
    if (disabled || startMs === null) {
      return
    }
    selectPhoto(id)
    pause()
    onSeek(startMs + PHOTO_POP_MS)
  }

  function move(id: string, position: PhotoPosition) {
    followRef.current = id
    selectPhoto(id)
    pause()
    const result = placePhoto(id, position)
    if (!result.ok) {
      followRef.current = null
      refuse(result.reason, true)
    }
  }

  function resize(id: string, seconds: number) {
    selectPhoto(id)
    pause()
    followRef.current = id
    const result = updatePhoto(id, { seconds })
    if (result.ok) {
      setRefusal(null)
    } else {
      followRef.current = null
      refuse(result.reason)
    }
  }

  function startDrag(event: React.PointerEvent, mode: PhotoDragMode, id: string) {
    event.stopPropagation()
    draggedRef.current = false
    const photo = photos.find(item => item.id === id)
    // An unselected block scrolls under a finger.
    if (disabled || !photo || event.button !== 0 || (event.pointerType === 'touch' && selectedId !== id)) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      id,
      mode,
      pointerId: event.pointerId,
      x: event.clientX,
      seconds: photo.seconds,
      pxPerMs: contentWidth / schedule.durationMs,
      moved: false,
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
        selectPhoto(drag.id)
        pause()
      }
      if (drag.mode === 'resize') {
        const { seconds, overLimit } = getPhotoResize(photos, drag.id, drag.seconds + (dx / drag.pxPerMs / 1000), notes, slowdown)
        const limit = overLimit
          ? 'stop-limit'
          : getLimit({
            photos: photos.map(photo => (photo.id === drag.id
              ? {
                ...photo,
                seconds,
              }
              : photo)),
          })
        show({
          id: drag.id,
          mode: 'resize',
          pxPerMs: drag.pxPerMs,
          seconds,
          limit,
          overLimit: limit !== null,
        })
        return
      }
      const box = contentRef.current!.getBoundingClientRect()
      const x = Math.min(box.width, Math.max(0, event.clientX - box.left))
      show({
        id: drag.id,
        mode: 'move',
        x,
        position: getPhotoDropPosition(context, drag.id, (x / box.width) * schedule.durationMs),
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
        refuse(result.limit)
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
    if (!draggedRef.current) {
      pick(id)
    }
    draggedRef.current = false
  }

  /** Where the keyboard focus belongs after a move has reordered the blocks. */
  const focusRef = useRef<{ id: string; mode: PhotoDragMode; } | null>(null)

  /** On a block the arrow keys move the photo, on its handle they change how long it shows. */
  function handleKey(event: React.KeyboardEvent, mode: PhotoDragMode, id: string) {
    const direction = KEY_DIRECTIONS[event.key]
    if (direction) {
      event.preventDefault()
      const photo = photos.find(item => item.id === id)
      if (disabled || !photo) {
        return
      }
      focusRef.current = {
        id,
        mode,
      }
      if (mode === 'resize') {
        resize(id, photo.seconds + (direction * (event.shiftKey ? 2 : 1) * PHOTO_SECONDS.step))
        return
      }
      const position = getPhotoStepPosition(context, id, direction * (event.shiftKey ? BIG_STEP_MS : VIEW_STEP_MS))
      if (position) {
        move(id, position)
      }
    } else if (mode === 'move' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      pick(id)
    }
  }

  return {
    blocks,
    renderOrder,
    schedule: shownSchedule,
    selectedId,
    preview,
    refusal: (preview?.mode === 'resize' ? preview.limit : null) ?? refusal?.limit ?? null,
    /** The refused change was a move: nothing was moved, rather than nothing made longer. */
    refusedMove: !(preview?.mode === 'resize' && preview.limit) && !!refusal?.moved,
    disabled,
    placeLabel,
    focusRef,
    /** True while a photo is being dragged: the timeline must not scroll under it. */
    isHeld: () => !!dragRef.current,
    startDrag,
    dragHandlers,
    pickByClick,
    handleKey,
  }
}

export type PhotoTrackModel = ReturnType<typeof usePhotoTrack>
