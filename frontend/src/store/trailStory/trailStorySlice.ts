import type { StateCreator } from 'zustand'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import type { LoadedSegment } from '@/lib/routeFile/loadSegments'
import { sanitizeRouteName } from '@/lib/routeFile/sanitizeRoute'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { FLYOVER_SEGMENT_MIN_SECONDS } from '@/lib/shareVideo/flyover/constants'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import { repaceSegmentViews } from '@/lib/trailStory/cameraTimeline'
import {
  DEFAULT_NOTE_FIELDS,
  DEFAULT_NOTE_SETTINGS,
  NOTE_MAX_COUNT,
  type NoteDraft,
  type NoteForm,
  type NotePatch,
  type NoteResult,
  type NoteSettings,
  sanitizeNotePatch,
  sanitizeNoteSettings,
  type TrailNote,
} from '@/lib/trailStory/notes'
import {
  type CaptionPlacement,
  clampPhotoSeconds,
  DEFAULT_PHOTO_CROP,
  isSamePlace,
  movePhotoInPlace,
  PHOTO_MAX_COUNT,
  PHOTO_SECONDS,
  type PhotoImage,
  type PhotoPatch,
  type Placeable,
  type PhotoPosition,
  type PhotoResult,
  sanitizeCaption,
  sanitizeCrop,
  snapPhotoPosition,
  type TrailPhoto,
  unplaceMissing,
} from '@/lib/trailStory/photos'
import {
  addSegments,
  getMaxTravelSeconds,
  getNextBaseDurationMs,
  hasPickedLength,
  mergeSegmentData,
  moveSegment,
  resolveDurationMs,
  type TrailSegment,
  type TrailSegmentStyle,
} from '@/lib/trailStory/segments'
import {
  clampCameraPitchDeg,
  clampDurationMs,
  clampLevel,
  clampTerrainExaggeration,
  clampTimelineParts,
  DEFAULT_TRAIL_STORY_SETTINGS,
  type TrailStorySettings,
} from '@/lib/trailStory/settings'
import { getExtraMs, getLengthLimit, getRelockPatch, getRouteBoundsMs, type LengthLimit, solveRouteMs } from '@/lib/trailStory/totalLength'

export const TRAIL_STORY_STEPS = ['route', 'time', 'style', 'map', 'camera', 'media', 'export'] as const
export type TrailStoryStep = typeof TRAIL_STORY_STEPS[number]
export const MEDIA_KINDS = ['photos', 'videos', 'notes'] as const
export type MediaKind = typeof MEDIA_KINDS[number]

export interface TrailStorySlice extends TrailStorySettings {
  /** Change them only through the actions. Photos of one place play in the order they have here. */
  photos: readonly TrailPhoto[];
  /** Display time of a new photo, and what "apply to all" gives. */
  photoSeconds: number;
  /** The markers on the route stay after their photos have been shown. */
  keepPhotoPins: boolean;
  /** Where the captions of all photos are drawn. */
  captionPlacement: CaptionPlacement;
  /** Deleted photos that can still be brought back, the latest last; their pictures are not released yet. */
  removedPhotos: readonly { photo: TrailPhoto; index: number; }[];
  /** Marked in the media panel and on the photo track. */
  selectedPhotoId: string | null;
  /** Change them only through the actions. Notes of one place play in the order they have here. */
  notes: readonly TrailNote[];
  noteSettings: NoteSettings;
  /** Null = no note is being written. */
  noteDraft: NoteForm | null;
  /** The tab of the media step. */
  mediaKind: MediaKind;
  /** The video length, photos and notes included, that is held; null = they make it longer. */
  lockedTotalMs: number | null;
  /** Deleted notes that can still be brought back, the latest last. */
  removedNotes: readonly { note: TrailNote; index: number; }[];
  /** The routes of the video in playing order; change them only through the actions. */
  segments: readonly TrailSegment[];
  /** Their total; a new object only when their content or order changes (the map is told apart by it). */
  data: ShareRenderData | null;
  /** The order was changed by hand: nothing sorts it any more. */
  manualOrder: boolean;
  /** The video length before the segments or parts stretched it; null = the default of the distance. */
  baseDurationMs: number | null;
  /** Grows when the segments are replaced as a whole: files still being read for the old ones are dropped. */
  generation: number;
  /** Null = the settings panel is collapsed. */
  activeStep: TrailStoryStep | null;
  infoOpen: boolean;
  /** The camera view being adjusted. */
  selectedCameraViewId: string | null;
  /** The camera view timeline is unfolded. */
  cameraTimelineOpen: boolean;
  /** Counts the requests to point the timeline out; 0 when there is none to show. */
  cameraTimelineFlash: number;
  actions: {
    /** Replaces every segment with one route; the title and video length become its defaults. */
    setRoute: (route: TrailRoute) => void;
    /** Adds in import order up to the limit; `skippedCount` = how many did not fit. */
    addRoutes: (loaded: readonly LoadedSegment[]) => { skippedCount: number; };
    /** Removing the last one is `removeRoute`. */
    removeSegment: (id: string) => void;
    moveSegment: (id: string, toIndex: number) => void;
    /** A blank name brings the default one back. */
    renameSegment: (id: string, name: string) => void;
    /** Color and length of one segment; the video grows when the lengths no longer fit. */
    updateSegment: (id: string, patch: Partial<TrailSegmentStyle>) => void;
    /** Every segment is drawn in the color of the video again. */
    clearSegmentColors: () => void;
    /** Drops every segment and the title they brought; every other setting stays. */
    removeRoute: () => void;
    setActiveStep: (step: TrailStoryStep | null) => void;
    /** Step icon click: opens that step, or collapses the panel when it is already open. */
    toggleStep: (step: TrailStoryStep) => void;
    setInfoOpen: (open: boolean) => void;
    updateSettings: (patch: Partial<TrailStorySettings>) => void;
    /** Holds the video at the length it has, or lets it follow the photos and notes again. */
    setTotalLocked: (locked: boolean) => void;
    /** The video length with the photos and notes: the held one when locked, else it sets the length of the route. */
    setTotalMs: (totalMs: number) => void;
    reset: () => void;
    selectCameraView: (id: string | null) => void;
    setCameraTimelineOpen: (open: boolean) => void;
    /** Unfolds the timeline and points it out. */
    flashCameraTimeline: () => void;
    endCameraTimelineFlash: () => void;
    /**
     * Adds them unplaced, with the default display time; returns their ids. Those past `PHOTO_MAX_COUNT` are released.
     * Deleted photos whose place the new ones have taken are given up on.
     */
    addPhotos: (files: readonly { name: string; image: PhotoImage; }[]) => string[];
    /** Keeps the photo aside until `discardRemovedPhotos`. */
    removePhoto: (id: string) => void;
    /**
     * Brings the last deleted photo back where it was. 'stop-limit' = it came back unplaced, because the stops would
     * have gone past their limit.
     */
    restorePhoto: () => PhotoResult;
    /** Gives up on the deleted photos and releases their pictures. */
    discardRemovedPhotos: () => void;
    /** Refused ('stop-limit') when a longer time would take the video past its limit. */
    updatePhoto: (id: string, patch: PhotoPatch) => PhotoResult;
    /** null takes it off the route. A place close to other photos or notes joins them, after those of its kind. */
    placePhoto: (id: string, position: PhotoPosition | null) => PhotoResult;
    /** Order among the photos of its place. */
    movePhoto: (id: string, toIndex: number) => void;
    selectPhoto: (id: string | null) => void;
    setPhotoSeconds: (seconds: number) => void;
    setKeepPhotoPins: (keep: boolean) => void;
    setCaptionPlacement: (placement: CaptionPlacement) => void;
    /** Gives every photo the default display time, or none of them when that is over the limit. */
    applyPhotoSecondsToAll: () => PhotoResult;
    setMediaKind: (kind: MediaKind) => void;
    /** A note with the default fields at `position`; one already being written stays. */
    startNoteDraft: (position: PhotoPosition | null) => void;
    /** Each field within its rules; a place close to other photos or notes joins them. */
    updateNoteDraft: (patch: NotePatch & { position?: PhotoPosition; }) => void;
    discardNoteDraft: () => void;
    /** Adds a placed note with a title; `id` is that of the new note. */
    addNote: (draft: NoteDraft) => NoteResult & { id?: string; };
    /** Refused whole ('stop-limit') when it would take the video past its limit. */
    updateNote: (id: string, patch: NotePatch) => NoteResult;
    /** null takes it off the route. A place close to other photos or notes joins them, after those of its kind. */
    placeNote: (id: string, position: PhotoPosition | null) => NoteResult;
    /** Order among the notes of its place. */
    moveNote: (id: string, toIndex: number) => void;
    /** Keeps the note aside until `discardRemovedNotes`. */
    removeNote: (id: string) => void;
    /** Brings the last deleted note back where it was; 'stop-limit' = it came back unplaced. */
    restoreNote: () => NoteResult;
    discardRemovedNotes: () => void;
    /** Refused ('stop-limit') when a stronger slowdown would take the video past its limit. */
    updateNoteSettings: (patch: Partial<NoteSettings>) => NoteResult;
  };
}

type TrailStoryData = Omit<TrailStorySlice, 'actions'>

const INITIAL_STATE: TrailStoryData = {
  ...DEFAULT_TRAIL_STORY_SETTINGS,
  photos: [],
  removedPhotos: [],
  photoSeconds: PHOTO_SECONDS.default,
  keepPhotoPins: false,
  captionPlacement: 'photo',
  selectedPhotoId: null,
  notes: [],
  noteSettings: DEFAULT_NOTE_SETTINGS,
  removedNotes: [],
  noteDraft: null,
  mediaKind: 'photos',
  lockedTotalMs: null,
  segments: [],
  data: null,
  manualOrder: false,
  baseDurationMs: null,
  generation: 0,
  activeStep: 'route',
  infoOpen: false,
  selectedCameraViewId: null,
  cameraTimelineOpen: false,
  cameraTimelineFlash: 0,
}

function sanitize(patch: Partial<TrailStorySettings>): Partial<TrailStorySettings> {
  return {
    ...patch,
    ...(patch.durationMs !== undefined && { durationMs: clampDurationMs(patch.durationMs) }),
    ...(patch.timelineParts && { timelineParts: clampTimelineParts(patch.timelineParts) }),
    ...(patch.trackWidthLevel !== undefined && { trackWidthLevel: clampLevel(patch.trackWidthLevel) }),
    ...(patch.markerSizeLevel !== undefined && { markerSizeLevel: clampLevel(patch.markerSizeLevel) }),
    ...(patch.cameraPitchDeg !== undefined && { cameraPitchDeg: clampCameraPitchDeg(patch.cameraPitchDeg) }),
    ...(patch.terrainExaggeration !== undefined && { terrainExaggeration: clampTerrainExaggeration(patch.terrainExaggeration) }),
    ...(patch.statKeys && { statKeys: limitStatKeys(patch.statKeys) }),
  }
}

let segmentCount = 0
let photoCount = 0
let noteCount = 0

const DONE = { ok: true } as const
const refused = (reason: LengthLimit) => ({
  ok: false as const,
  reason,
})
const NOT_FOUND = {
  ok: false,
  reason: 'not-found',
} as const

function toSegment({ route, trackName }: LoadedSegment): TrailSegment {
  segmentCount += 1
  return {
    id: `segment-${segmentCount}`,
    route,
    ...(trackName && { trackName }),
    customName: null,
    color: null,
    travelSeconds: null,
  }
}

/** `item`, joined with what has been placed close to it since it was deleted. */
function rejoined<T extends Placeable>(item: T, others: readonly Placeable[], segments: readonly TrailSegment[]): T {
  return item.position
    ? {
      ...item,
      position: snapPhotoPosition(others, segments, item.position, item.id),
    }
    : item
}

/** The length in effect; without a route it stays what it is. */
function fitDurationMs(
  { durationMs, baseDurationMs, timelineParts }: Pick<TrailStorySlice, 'durationMs' | 'baseDurationMs' | 'timelineParts'>,
  segments: readonly TrailSegment[],
  data: ShareRenderData | null,
): number {
  return data
    ? resolveDurationMs({
      baseDurationMs,
      distanceKm: data.stats.distanceKm,
      segments,
      parts: timelineParts,
    })
    : durationMs
}

const REMOVED: Partial<TrailStoryData> = {
  segments: [],
  data: null,
  manualOrder: false,
  baseDurationMs: null,
  lockedTotalMs: null,
  title: DEFAULT_TRAIL_STORY_SETTINGS.title,
  cameraViews: [],
  selectedCameraViewId: null,
}

/** The views that stay with a new list of segments. Those made while there was only one stay with that one. */
function keptViews(state: TrailStorySlice, segments: readonly TrailSegment[]): Partial<TrailStoryData> {
  if (state.segments.length === 0) {
    return {
      cameraViews: [],
      selectedCameraViewId: null,
    }
  }
  const only = state.segments.length === 1 ? state.segments[0].id : undefined
  const ids = new Set(segments.map(segment => segment.id))
  const cameraViews = state.cameraViews
    .map(view => (view.segmentId === undefined && only
      ? {
        ...view,
        segmentId: only,
      }
      : view))
    .filter(view => view.segmentId === undefined || ids.has(view.segmentId))
  return {
    cameraViews,
    ...(!cameraViews.some(view => view.id === state.selectedCameraViewId) && { selectedCameraViewId: null }),
  }
}

/** The note being written loses a place on a segment that is gone. */
function unplaceDraft(draft: NoteForm | null, segments: readonly TrailSegment[]): NoteForm | null {
  return draft?.position && !segments.some(segment => segment.id === draft.position!.segmentId)
    ? {
      ...draft,
      position: null,
    }
    : draft
}

/** Everything that follows from a new list of segments. */
function withSegments(state: TrailStorySlice, segments: readonly TrailSegment[]): Partial<TrailStoryData> {
  const photos = unplaceMissing(state.photos, segments)
  const notes = unplaceMissing(state.notes, segments)
  const noteDraft = unplaceDraft(state.noteDraft, segments)
  if (segments.length === 0) {
    return {
      ...REMOVED,
      photos,
      notes,
      noteDraft,
    }
  }
  const data = mergeSegmentData(segments)
  const first = state.segments.length === 0
  return {
    photos,
    notes,
    noteDraft,
    segments,
    data,
    ...keptViews(state, segments),
    ...(first && {
      title: segments[0].route.name,
      baseDurationMs: null,
    }),
    durationMs: fitDurationMs(first
      ? {
        ...state,
        baseDurationMs: null,
      }
      : state, segments, data),
  }
}

type SetState = Parameters<StateCreator<TrailStorySlice>>[0]
type StatePatch = TrailStorySlice | Partial<TrailStorySlice> | ((state: TrailStorySlice) => TrailStorySlice | Partial<TrailStorySlice>)

/** `set`, with the route taking up every change while the total is held. */
function keepingTotal(set: SetState) {
  return (partial: StatePatch) => set((state) => {
    const patch = typeof partial === 'function' ? partial(state) : partial
    return patch === state
      ? state
      : {
        ...patch,
        ...getRelockPatch(state, patch),
      }
  })
}

const createSlice = (set: ReturnType<typeof keepingTotal>, get: () => TrailStorySlice): TrailStorySlice => ({
  ...INITIAL_STATE,
  actions: {
    setRoute: route => set(state => ({
      ...REMOVED,
      ...withSegments({
        ...state,
        segments: [],
      }, [toSegment({ route })]),
      generation: state.generation + 1,
    })),
    addRoutes: (loaded) => {
      const state = get()
      const { segments, skippedCount } = addSegments(state.segments, loaded.map(toSegment), { keepOrder: state.manualOrder })
      if (segments.length > state.segments.length) {
        set(withSegments(state, segments))
      }
      return { skippedCount }
    },
    removeSegment: id => set((state) => {
      const segments = state.segments.filter(segment => segment.id !== id)
      return segments.length === state.segments.length ? state : withSegments(state, segments)
    }),
    moveSegment: (id, toIndex) => set((state) => {
      const segments = moveSegment(state.segments, id, toIndex)
      return segments === state.segments
        ? state
        : {
          ...withSegments(state, segments),
          manualOrder: true,
        }
    }),
    renameSegment: (id, name) => set(state => ({
      segments: state.segments.map(segment => (segment.id === id
        ? {
          ...segment,
          customName: sanitizeRouteName(name) || null,
        }
        : segment)),
    })),
    updateSegment: (id, patch) => set((state) => {
      const { travelSeconds } = patch
      const style = travelSeconds
        ? {
          ...patch,
          travelSeconds: Math.min(getMaxTravelSeconds(state.segments, id, state.timelineParts), Math.max(FLYOVER_SEGMENT_MIN_SECONDS, travelSeconds)),
        }
        : patch
      const segments = state.segments.map(segment => (segment.id === id
        ? {
          ...segment,
          ...style,
        }
        : segment))
      if (travelSeconds === undefined) {
        return { segments }
      }
      // With the total held, one route has to stay free to give way.
      if (state.lockedTotalMs !== null && hasPickedLength(segments)) {
        return state
      }
      const baseDurationMs = getNextBaseDurationMs({
        baseDurationMs: state.baseDurationMs,
        durationMs: state.durationMs,
        before: state.segments,
        after: segments,
      })
      return {
        segments,
        baseDurationMs,
        durationMs: fitDurationMs({
          ...state,
          baseDurationMs,
        }, segments, state.data),
      }
    }),
    clearSegmentColors: () => set(state => ({
      segments: state.segments.map(segment => ({
        ...segment,
        color: null,
      })),
    })),
    removeRoute: () => set(state => ({
      ...REMOVED,
      photos: unplaceMissing(state.photos, []),
      notes: unplaceMissing(state.notes, []),
      noteDraft: unplaceDraft(state.noteDraft, []),
    })),
    setActiveStep: activeStep => set({ activeStep }),
    toggleStep: step => set(state => ({ activeStep: state.activeStep === step ? null : step })),
    setInfoOpen: infoOpen => set({ infoOpen }),
    updateSettings: patch => set((state) => {
      const next: Partial<TrailStoryData> = sanitize(patch)
      // The route follows from a held total.
      if (state.lockedTotalMs !== null) {
        delete next.durationMs
      }
      if (next.durationMs !== undefined || next.timelineParts) {
        // A new length was picked: not the current one again, and not while the segments decide it.
        const picked = next.durationMs !== undefined && next.durationMs !== state.durationMs && !hasPickedLength(state.segments)
        next.durationMs = fitDurationMs({
          ...state,
          ...next,
          baseDurationMs: picked ? next.durationMs! : state.baseDurationMs,
        }, state.segments, state.data)
        if (picked) {
          next.baseDurationMs = next.durationMs
        }
      }
      if (next.travelPacing && state.segments.length) {
        return {
          ...next,
          cameraViews: repaceSegmentViews(
            next.cameraViews ?? state.cameraViews,
            state.segments.map(segment => ({
              id: segment.id,
              data: segment.route.data,
            })),
            state.travelPacing,
            next.travelPacing,
          ),
        }
      }
      return next
    }),
    setTotalLocked: (locked) => {
      const state = get()
      if (!locked) {
        // The route stays as long as it is now.
        set({
          lockedTotalMs: null,
          ...(state.lockedTotalMs !== null && { baseDurationMs: state.durationMs }),
        })
      } else if (state.data && !hasPickedLength(state.segments)) {
        set({ lockedTotalMs: state.durationMs + getExtraMs(state, state.durationMs) })
      }
    },
    setTotalMs: (totalMs) => {
      const state = get()
      if (state.lockedTotalMs === null) {
        // Solved for: what the notes add changes with the length of the route.
        get().actions.updateSettings({ durationMs: solveRouteMs(state, totalMs) })
        return
      }
      const extraMs = getExtraMs(state, state.durationMs)
      const { minMs, maxMs } = getRouteBoundsMs(state)
      set({ lockedTotalMs: Math.min(maxMs + extraMs, Math.max(minMs + extraMs, totalMs)) })
    },
    selectCameraView: selectedCameraViewId => set({ selectedCameraViewId }),
    setCameraTimelineOpen: cameraTimelineOpen => set({
      cameraTimelineOpen,
      cameraTimelineFlash: 0,
    }),
    flashCameraTimeline: () => set(state => ({
      cameraTimelineOpen: true,
      cameraTimelineFlash: state.cameraTimelineFlash + 1,
    })),
    endCameraTimelineFlash: () => set({ cameraTimelineFlash: 0 }),
    reset: () => {
      get().photos.forEach(photo => photo.image.release())
      get().actions.discardRemovedPhotos()
      set(state => ({
        ...INITIAL_STATE,
        generation: state.generation + 1,
      }))
    },
    addPhotos: (files) => {
      const room = Math.max(0, PHOTO_MAX_COUNT - get().photos.length)
      files.slice(room).forEach(({ image }) => image.release())
      const added = files.slice(0, room).map(({ name, image }): TrailPhoto => {
        photoCount += 1
        return {
          id: `photo-${photoCount}`,
          name,
          image,
          seconds: get().photoSeconds,
          caption: '',
          crop: DEFAULT_PHOTO_CROP,
          position: null,
        }
      })
      const { photos, removedPhotos } = get()
      // The last deleted are restored first: the earliest ones give way.
      const gone = Math.max(0, photos.length + added.length + removedPhotos.length - PHOTO_MAX_COUNT)
      set({
        photos: [...photos, ...added],
        removedPhotos: removedPhotos.slice(gone),
      })
      removedPhotos.slice(0, gone).forEach(({ photo }) => photo.image.release())
      return added.map(photo => photo.id)
    },
    removePhoto: (id) => {
      const index = get().photos.findIndex(photo => photo.id === id)
      if (index >= 0) {
        set(state => ({
          photos: state.photos.filter(photo => photo.id !== id),
          removedPhotos: [...state.removedPhotos, {
            photo: state.photos[index],
            index,
          }],
          ...(state.selectedPhotoId === id && { selectedPhotoId: null }),
        }))
      }
    },
    restorePhoto: () => {
      const { photos, notes, segments, removedPhotos } = get()
      const last = removedPhotos.at(-1)
      if (!last) {
        return NOT_FOUND
      }
      // Its route may be gone by now.
      const [kept] = unplaceMissing([last.photo], segments)
      const photo = rejoined(kept, [...photos, ...notes], segments)
      const restored = [...photos.slice(0, last.index), photo, ...photos.slice(last.index)]
      const limit = photo.position ? getLengthLimit(get(), { photos: restored }, get().lockedTotalMs) : null
      set({
        photos: limit
          ? restored.map(item => (item === photo
            ? {
              ...item,
              position: null,
            }
            : item))
          : restored,
        removedPhotos: removedPhotos.slice(0, -1),
        selectedPhotoId: photo.id,
        mediaKind: 'photos',
      })
      return limit ? refused(limit) : DONE
    },
    discardRemovedPhotos: () => {
      const { removedPhotos } = get()
      if (removedPhotos.length) {
        set({ removedPhotos: [] })
        removedPhotos.forEach(({ photo }) => photo.image.release())
      }
    },
    updatePhoto: (id, patch) => {
      const { photos } = get()
      const current = photos.find(photo => photo.id === id)
      if (!current) {
        return NOT_FOUND
      }
      const next: TrailPhoto = {
        ...current,
        ...(patch.seconds !== undefined && { seconds: clampPhotoSeconds(patch.seconds) }),
        ...(patch.caption !== undefined && { caption: sanitizeCaption(patch.caption) }),
        ...(patch.crop && {
          crop: sanitizeCrop({
            ...current.crop,
            ...patch.crop,
          }),
        }),
      }
      const updated = photos.map(photo => (photo.id === id ? next : photo))
      const limit = getLengthLimit(get(), { photos: updated }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      set({ photos: updated })
      return DONE
    },
    placePhoto: (id, position) => {
      const { photos, notes, segments } = get()
      const current = photos.find(photo => photo.id === id)
      if (!current) {
        return NOT_FOUND
      }
      const place = position && snapPhotoPosition([...photos, ...notes], segments, position, id)
      if (position && !place) {
        return NOT_FOUND
      }
      if (place && current.position && isSamePlace(place, current.position)) {
        return DONE
      }
      // To the end of the list: it plays after what is already there.
      const placed = [...photos.filter(photo => photo.id !== id), {
        ...current,
        position: place,
      }]
      const limit = getLengthLimit(get(), { photos: placed }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      set({ photos: placed })
      return DONE
    },
    movePhoto: (id, toIndex) => set(state => ({ photos: movePhotoInPlace(state.photos, id, toIndex) })),
    // A photo picked anywhere brings its tab up.
    selectPhoto: selectedPhotoId => set({
      selectedPhotoId,
      ...(selectedPhotoId && { mediaKind: 'photos' }),
    }),
    setPhotoSeconds: seconds => set({ photoSeconds: clampPhotoSeconds(seconds) }),
    setKeepPhotoPins: keep => set({ keepPhotoPins: keep }),
    setCaptionPlacement: captionPlacement => set({ captionPlacement }),
    applyPhotoSecondsToAll: () => {
      const { photos, photoSeconds } = get()
      // A photo that has the time already stays the same object: the video only changes with what it shows.
      const updated = photos.map(photo => (photo.seconds === photoSeconds
        ? photo
        : {
          ...photo,
          seconds: photoSeconds,
        }))
      const limit = getLengthLimit(get(), { photos: updated }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      set({ photos: updated })
      return DONE
    },
    setMediaKind: mediaKind => set({ mediaKind }),
    startNoteDraft: (position) => {
      const { photos, notes, segments, noteDraft } = get()
      if (!noteDraft) {
        set({
          noteDraft: {
            ...DEFAULT_NOTE_FIELDS,
            position: position && snapPhotoPosition([...photos, ...notes], segments, position),
          },
        })
      }
    },
    updateNoteDraft: ({ position, ...fields }) => {
      const { photos, notes, segments, noteDraft } = get()
      if (!noteDraft) {
        return
      }
      const place = position && snapPhotoPosition([...photos, ...notes], segments, position)
      set({
        noteDraft: {
          ...noteDraft,
          ...sanitizeNotePatch(fields),
          ...(place && { position: place }),
        },
      })
    },
    discardNoteDraft: () => set({ noteDraft: null }),
    addNote: (draft) => {
      const { photos, notes, segments, removedNotes } = get()
      if (notes.length >= NOTE_MAX_COUNT) {
        return {
          ok: false,
          reason: 'count-limit',
        }
      }
      const { position, ...fields } = draft
      const sanitized = sanitizeNotePatch(fields)
      if (!position || !sanitized.title?.trim()) {
        return {
          ok: false,
          reason: 'incomplete',
        }
      }
      const place = snapPhotoPosition([...photos, ...notes], segments, position)
      if (!place) {
        return NOT_FOUND
      }
      const id = `note-${noteCount + 1}`
      const added = [...notes, {
        ...DEFAULT_NOTE_FIELDS,
        ...sanitized,
        id,
        position: place,
      }]
      const limit = getLengthLimit(get(), { notes: added }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      noteCount += 1
      // The last deleted are restored first: the earliest ones give way.
      set({
        notes: added,
        removedNotes: removedNotes.slice(Math.max(0, added.length + removedNotes.length - NOTE_MAX_COUNT)),
      })
      return {
        ok: true,
        id,
      }
    },
    updateNote: (id, patch) => {
      const { notes } = get()
      const current = notes.find(note => note.id === id)
      if (!current) {
        return NOT_FOUND
      }
      const changes = sanitizeNotePatch(patch)
      if (changes.title !== undefined && !changes.title.trim()) {
        return {
          ok: false,
          reason: 'incomplete',
        }
      }
      // The same objects for the same values: a new one rebuilds the video.
      if (Object.entries(changes).every(([key, value]) => current[key as keyof NotePatch] === value)) {
        return DONE
      }
      const updated = notes.map(note => (note === current
        ? {
          ...current,
          ...changes,
        }
        : note))
      const limit = getLengthLimit(get(), { notes: updated }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      set({ notes: updated })
      return DONE
    },
    placeNote: (id, position) => {
      const { photos, notes, segments } = get()
      const current = notes.find(note => note.id === id)
      if (!current) {
        return NOT_FOUND
      }
      const place = position && snapPhotoPosition([...photos, ...notes], segments, position, id)
      if (position && !place) {
        return NOT_FOUND
      }
      if (place && current.position && isSamePlace(place, current.position)) {
        return DONE
      }
      // To the end of the list: it plays after what is already there.
      const placed = [...notes.filter(note => note.id !== id), {
        ...current,
        position: place,
      }]
      const limit = getLengthLimit(get(), { notes: placed }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      set({ notes: placed })
      return DONE
    },
    moveNote: (id, toIndex) => set(state => ({ notes: movePhotoInPlace(state.notes, id, toIndex) })),
    removeNote: id => set((state) => {
      const index = state.notes.findIndex(note => note.id === id)
      return index < 0
        ? state
        : {
          notes: state.notes.filter(note => note.id !== id),
          removedNotes: [...state.removedNotes, {
            note: state.notes[index],
            index,
          }],
        }
    }),
    restoreNote: () => {
      const { photos, notes, segments, removedNotes } = get()
      const last = removedNotes.at(-1)
      if (!last) {
        return NOT_FOUND
      }
      // Its route may be gone by now.
      const [kept] = unplaceMissing([last.note], segments)
      const note = rejoined(kept, [...photos, ...notes], segments)
      const restored = [...notes.slice(0, last.index), note, ...notes.slice(last.index)]
      const limit = note.position ? getLengthLimit(get(), { notes: restored }, get().lockedTotalMs) : null
      set({
        notes: limit
          ? restored.map(item => (item === note
            ? {
              ...item,
              position: null,
            }
            : item))
          : restored,
        removedNotes: removedNotes.slice(0, -1),
      })
      return limit ? refused(limit) : DONE
    },
    discardRemovedNotes: () => {
      if (get().removedNotes.length) {
        set({ removedNotes: [] })
      }
    },
    updateNoteSettings: (patch) => {
      const current = get().noteSettings
      const next = sanitizeNoteSettings({
        ...current,
        ...patch,
      })
      if (Object.entries(next).every(([key, value]) => current[key as keyof NoteSettings] === value)) {
        return DONE
      }
      const limit = getLengthLimit(get(), { noteSettings: next }, get().lockedTotalMs)
      if (limit) {
        return refused(limit)
      }
      set({ noteSettings: next })
      return DONE
    },
  },
})

export const createTrailStorySlice: StateCreator<TrailStorySlice> = (set, get) => createSlice(keepingTotal(set), get)
