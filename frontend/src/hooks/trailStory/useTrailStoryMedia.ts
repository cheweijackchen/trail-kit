'use client'

import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { findRouteCandidates, parseLatLng, type RouteCandidate } from '@/lib/trailStory/photoLocate'
import { projectRoutes, type Projector, snapToRoutes } from '@/lib/trailStory/photoPick'
import type { PhotoPatch, PhotoPosition, PhotoResult } from '@/lib/trailStory/photos'
import { createRouteClock, getPhotoPositionAt, type PhotoSchedule, toVideoMoment } from '@/lib/trailStory/photoTimeline'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { usePhotoFiles } from './usePhotoFiles'
import { usePhotoPlayhead } from './usePhotoPlayhead'

/** Passes closer together than this along one segment are one choice. */
const SAME_PASS_KM = 0.05

export interface MediaNotice {
  /** Null = about all photos. */
  photoId: string | null;
  kind: 'stopLimit' | 'badCoordinate' | 'tooFar';
  km?: number;
}

export interface PhotoChoice {
  photoId: string;
  candidates: readonly RouteCandidate[];
}

interface Params {
  schedule: PhotoSchedule | undefined;
  player: {
    getTime: () => number;
    seek: (tMs: number) => void;
    pause: () => void;
    isPlaying: boolean;
  };
  /** A video is being made: nothing can change. */
  locked: boolean;
  /** Leaves whatever holds the preview (a camera view being adjusted). */
  onTakeStage: () => void;
  /** Narrow screens: the panel leaves the map while a place is picked on it, and comes back. */
  onYieldMap: () => void;
  onReturnFromMap: () => void;
}

function distinct(candidates: readonly RouteCandidate[]): RouteCandidate[] {
  return candidates.filter((candidate, i) => !candidates.slice(0, i).some(other => (
    other.position.segmentId === candidate.position.segmentId && Math.abs(other.distanceKm - candidate.distanceKm) < SAME_PASS_KM
  )))
}

/**
 * What the media panel and the map picking share. It lives with the page, so that it outlasts the panel: a narrow
 * screen closes it to pick a place.
 */
export function useTrailStoryMedia({ schedule, player, locked, onTakeStage, onYieldMap, onReturnFromMap }: Params) {
  const photos = useTrailStoryStore.use.photos()
  const notes = useTrailStoryStore.use.notes()
  const noteSettings = useTrailStoryStore.use.noteSettings()
  const segments = useTrailStoryStore.use.segments()
  const durationMs = useTrailStoryStore.use.durationMs()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const activeStep = useTrailStoryStore.use.activeStep()
  const { placePhoto, updatePhoto, removePhoto, movePhoto, selectPhoto, applyPhotoSecondsToAll } = useTrailStoryActions()
  const files = usePhotoFiles()
  const jumpTo = usePhotoPlayhead(schedule, photos, player, notes, noteSettings)
  const [notice, setNotice] = useState<MediaNotice | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [choice, setChoice] = useState<PhotoChoice | null>(null)
  /** Grows with every delete by keyboard: the undo button takes the focus the deleted card had. */
  const [undoFocus, setUndoFocus] = useState(0)
  /** A card that is to take the focus. */
  const [focusId, setFocusId] = useState<string | null>(null)
  const [pickingId, setPickingId] = useState<string | null>(null)

  const contentDurationMs = schedule?.contentDurationMs ?? durationMs
  const clock = useMemo(() => createRouteClock({
    segments,
    durationMs: contentDurationMs,
    timelineParts,
    travelPacing,
  }), [segments, contentDurationMs, timelineParts, travelPacing])

  // Picking ends when something else takes over: another step, playback, the export, or other routes.
  const interrupted = locked || player.isPlaying || (activeStep !== null && activeStep !== 'media')
  const [pickedSegments, setPickedSegments] = useState(segments)
  if (pickedSegments !== segments) {
    setPickedSegments(segments)
    setPickingId(null)
    setChoice(null)
  }
  if (pickingId !== null && (interrupted || !photos.some(photo => photo.id === pickingId))) {
    setPickingId(null)
  }

  function cancelPick() {
    setPickingId(null)
    onReturnFromMap()
  }

  const cancelOnEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      cancelPick()
    }
  })
  const picking = pickingId !== null
  useEffect(() => {
    if (!picking) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => cancelOnEscape(event)
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [picking])

  function jump(id: string) {
    onTakeStage()
    selectPhoto(id)
    jumpTo(id)
  }

  function report(photoId: string | null, result: PhotoResult) {
    setNotice(!result.ok && result.reason === 'stop-limit'
      ? {
        photoId,
        kind: 'stopLimit',
      }
      : null)
    return result.ok
  }

  /** Puts the photo there and goes to it. */
  function place(id: string, position: PhotoPosition): boolean {
    setChoice(null)
    if (!report(id, placePhoto(id, position))) {
      return false
    }
    jump(id)
    return true
  }

  /** Places it, or asks which pass when the route goes by more than once. */
  function placeNear(id: string, candidates: readonly RouteCandidate[]): boolean {
    const passes = distinct(candidates)
    if (passes.length === 1) {
      return place(id, passes[0].position)
    }
    setNotice(null)
    setChoice({
      photoId: id,
      candidates: passes,
    })
    return true
  }

  return {
    loading: files.loading,
    fileErrors: files.errors,
    skippedFiles: files.skipped,
    addFiles: files.addFiles,
    notice,
    editingId,
    choice,
    pickingId,
    canPlace: segments.length > 0 && !locked,
    /** Editing a placed photo also goes to it, so that the preview shows what is being edited. */
    toggleEdit(id: string) {
      const opening = editingId !== id
      setEditingId(opening ? id : null)
      setNotice(null)
      setChoice(null)
      if (opening && photos.find(photo => photo.id === id)?.position) {
        jump(id)
      } else {
        selectPhoto(id)
      }
    },
    /** Goes to a placed photo; an unplaced one is only selected. */
    open(id: string) {
      if (photos.find(photo => photo.id === id)?.position) {
        jump(id)
      } else {
        selectPhoto(id)
      }
    },
    /** Where "place here" would put a photo now. */
    positionHere: () => (schedule ? getPhotoPositionAt(schedule, clock, player.getTime()) : null),
    placeHere(id: string) {
      const position = schedule && getPhotoPositionAt(schedule, clock, player.getTime())
      if (position) {
        place(id, position)
      }
    },
    /** False when the text is no coordinate, or one too far from every route. */
    placeAt(id: string, text: string): boolean {
      const point = parseLatLng(text)
      if (!point) {
        setNotice({
          photoId: id,
          kind: 'badCoordinate',
        })
        return false
      }
      const candidates = findRouteCandidates(segments, point)
      if (!candidates.length) {
        const all = findRouteCandidates(segments, point, Infinity)
        setNotice({
          photoId: id,
          kind: 'tooFar',
          km: Math.min(...all.map(candidate => candidate.offsetM)) / 1000,
        })
        return false
      }
      return placeNear(id, candidates)
    },
    choose(candidate: RouteCandidate) {
      if (choice) {
        place(choice.photoId, candidate.position)
      }
    },
    cancelChoice: () => setChoice(null),
    startPick(id: string) {
      player.pause()
      onTakeStage()
      selectPhoto(id)
      setNotice(null)
      setChoice(null)
      // A photo card on screen would cover the map: go to where it has just left.
      const shown = schedule && toVideoMoment(schedule, player.getTime()).photo
      if (shown) {
        player.seek(shown.stop.startMs + shown.stop.durationMs)
      }
      setPickingId(id)
      onYieldMap()
    },
    cancelPick,
    /** A click on the map while picking; false when no route is near it. */
    pickAt(project: Projector, at: { x: number; y: number; }, maxDistancePx: number): boolean {
      const snap = snapToRoutes(projectRoutes(segments, project), at, maxDistancePx)
      if (pickingId === null || !snap) {
        return false
      }
      setPickingId(null)
      onReturnFromMap()
      placeNear(pickingId, findRouteCandidates(segments, snap.point))
      return true
    },
    update(id: string, patch: PhotoPatch): boolean {
      return report(id, updatePhoto(id, patch))
    },
    undoFocus,
    focusId,
    focusCard: setFocusId,
    remove(id: string, byKeyboard: boolean) {
      removePhoto(id)
      setNotice(null)
      setChoice(null)
      setEditingId(current => (current === id ? null : current))
      if (byKeyboard) {
        setUndoFocus(count => count + 1)
      }
    },
    moveEarlier(id: string, index: number) {
      movePhoto(id, index - 1)
    },
    applyAll() {
      report(null, applyPhotoSecondsToAll())
    },
  }
}

export type TrailStoryMedia = ReturnType<typeof useTrailStoryMedia>
