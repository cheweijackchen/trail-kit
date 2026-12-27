'use client'

import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { NOTE_DRAFT_ID, type NotePatch, type NoteResult } from '@/lib/trailStory/notes'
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
  /** A photo, a note or the note being written; null = about all photos. */
  itemId: string | null;
  kind: 'stopLimit' | 'lockLimit' | 'badCoordinate' | 'tooFar';
  km?: number;
}

export interface PhotoChoice {
  /** A photo, a note or the note being written. */
  itemId: string;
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
  const noteDraft = useTrailStoryStore.use.noteDraft()
  const {
    placePhoto, updatePhoto, removePhoto, movePhoto, selectPhoto, applyPhotoSecondsToAll,
    setMediaKind, startNoteDraft, updateNoteDraft, discardNoteDraft, addNote, updateNote, placeNote, moveNote, removeNote,
  } = useTrailStoryActions()
  const files = usePhotoFiles()
  /** Photos left out of a pick or a drop are reported on the photo tab. */
  function addFiles(picked: File[]) {
    setMediaKind('photos')
    return files.addFiles(picked)
  }
  const lockedTotalMs = useTrailStoryStore.use.lockedTotalMs()
  const route = useMemo(() => ({
    segments,
    timelineParts,
    travelPacing,
    lockedTotalMs,
  }), [segments, timelineParts, travelPacing, lockedTotalMs])
  const jumpTo = usePhotoPlayhead(schedule, photos, player, notes, noteSettings, route)
  const [notice, setNotice] = useState<MediaNotice | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [choice, setChoice] = useState<PhotoChoice | null>(null)
  /** Grows with every delete by keyboard: the undo button takes the focus the deleted card had. */
  const [undoFocus, setUndoFocus] = useState(0)
  /** A card that is to take the focus. */
  const [focusId, setFocusId] = useState<string | null>(null)
  const [pickingId, setPickingId] = useState<string | null>(null)
  /** The note whose card is open. */
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [noteUndoFocus, setNoteUndoFocus] = useState(0)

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
  const isDraft = (id: string) => id === NOTE_DRAFT_ID && !!noteDraft
  const isNote = (id: string) => notes.some(note => note.id === id)
  if (pickingId !== null && (interrupted || !(isDraft(pickingId) || isNote(pickingId) || photos.some(photo => photo.id === pickingId)))) {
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

  /** Goes to where a note, or the one being written, is on the route. */
  function jumpToNote(id: string, position: PhotoPosition | null) {
    const contentMs = position && clock.positionToContentMs(position)
    if (contentMs === null) {
      return
    }
    onTakeStage()
    jumpTo(id, contentMs)
  }

  /** Where the note is by now: placing it may have moved it onto a neighbor. */
  function jumpToStoredNote(id: string) {
    jumpToNote(id, useTrailStoryStore.getState().notes.find(note => note.id === id)?.position ?? null)
  }

  function report(itemId: string | null, result: PhotoResult | NoteResult) {
    setNotice(!result.ok && (result.reason === 'stop-limit' || result.reason === 'lock-limit')
      ? {
        itemId,
        kind: result.reason === 'stop-limit' ? 'stopLimit' : 'lockLimit',
      }
      : null)
    return result.ok
  }

  /** Puts the photo or note there and goes to it. */
  function place(id: string, position: PhotoPosition): boolean {
    setChoice(null)
    if (id === NOTE_DRAFT_ID) {
      setNotice(null)
      updateNoteDraft({ position })
      jumpToNote(id, useTrailStoryStore.getState().noteDraft?.position ?? null)
      return true
    }
    if (isNote(id)) {
      if (!report(id, placeNote(id, position))) {
        return false
      }
      jumpToStoredNote(id)
      return true
    }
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
      itemId: id,
      candidates: passes,
    })
    return true
  }

  return {
    loading: files.loading,
    fileErrors: files.errors,
    skippedFiles: files.skipped,
    addFiles,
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
          itemId: id,
          kind: 'badCoordinate',
        })
        return false
      }
      const candidates = findRouteCandidates(segments, point)
      if (!candidates.length) {
        const all = findRouteCandidates(segments, point, Infinity)
        setNotice({
          itemId: id,
          kind: 'tooFar',
          km: Math.min(...all.map(candidate => candidate.offsetM)) / 1000,
        })
        return false
      }
      return placeNear(id, candidates)
    },
    choose(candidate: RouteCandidate) {
      if (choice) {
        place(choice.itemId, candidate.position)
      }
    },
    cancelChoice: () => setChoice(null),
    startPick(id: string) {
      player.pause()
      onTakeStage()
      if (!isDraft(id) && !isNote(id)) {
        selectPhoto(id)
      }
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
    editingNoteId,
    noteUndoFocus,
    /** A new note starts where the video is, and the preview stops there. */
    startNote() {
      player.pause()
      setNotice(null)
      setChoice(null)
      startNoteDraft(schedule ? getPhotoPositionAt(schedule, clock, player.getTime()) : null)
      jumpToNote(NOTE_DRAFT_ID, useTrailStoryStore.getState().noteDraft?.position ?? null)
    },
    updateDraft(patch: NotePatch) {
      setNotice(null)
      updateNoteDraft(patch)
    },
    cancelNote() {
      setNotice(null)
      setChoice(null)
      discardNoteDraft()
    },
    /** False when the draft cannot be added; the notice says why when it is the time limit. */
    addDraft(): boolean {
      if (!noteDraft) {
        return false
      }
      const result = addNote(noteDraft)
      if (!report(NOTE_DRAFT_ID, result) || !result.id) {
        return false
      }
      discardNoteDraft()
      setChoice(null)
      setFocusId(result.id)
      jumpToStoredNote(result.id)
      return true
    },
    /** Opens or closes the card of a note; opening it also goes to its place. */
    toggleNote(id: string) {
      const opening = editingNoteId !== id
      setEditingNoteId(opening ? id : null)
      setNotice(null)
      setChoice(null)
      if (opening) {
        jumpToStoredNote(id)
      }
    },
    /** From its marker on the map: the notes tab with that card open. */
    openNote(id: string) {
      setMediaKind('notes')
      if (isNote(id)) {
        setEditingNoteId(id)
        setNotice(null)
        setChoice(null)
        jumpToStoredNote(id)
      }
    },
    /** Goes to a placed note. */
    showNote: jumpToStoredNote,
    changeNote(id: string, patch: NotePatch): boolean {
      return report(id, updateNote(id, patch))
    },
    deleteNote(id: string, byKeyboard: boolean) {
      removeNote(id)
      setNotice(null)
      setChoice(null)
      setEditingNoteId(current => (current === id ? null : current))
      if (byKeyboard) {
        setNoteUndoFocus(count => count + 1)
      }
    },
    moveNoteEarlier(id: string, index: number) {
      moveNote(id, index - 1)
    },
    /** False for a placed note that is too crowded to get a card. */
    hasCard: (id: string) => !!schedule?.cards?.some(card => card.note.id === id),
  }
}

export type TrailStoryMedia = ReturnType<typeof useTrailStoryMedia>
