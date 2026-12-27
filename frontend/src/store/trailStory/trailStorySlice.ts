import type { StateCreator } from 'zustand'
import type { TrailRoute } from '@/lib/routeFile/buildRoute'
import type { LoadedSegment } from '@/lib/routeFile/loadSegments'
import { sanitizeRouteName } from '@/lib/routeFile/sanitizeRoute'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { FLYOVER_SEGMENT_MIN_SECONDS } from '@/lib/shareVideo/flyover/constants'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import { repaceSegmentViews } from '@/lib/trailStory/cameraTimeline'
import {
  type CaptionPlacement,
  clampPhotoSeconds,
  DEFAULT_PHOTO_CROP,
  exceedsStopLimit,
  isSamePlace,
  movePhotoInPlace,
  PHOTO_MAX_COUNT,
  PHOTO_SECONDS,
  type PhotoImage,
  type PhotoPatch,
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

export const TRAIL_STORY_STEPS = ['route', 'time', 'style', 'map', 'camera', 'media', 'export'] as const
export type TrailStoryStep = typeof TRAIL_STORY_STEPS[number]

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
    /** Refused ('stop-limit') when a longer time would take the stops past their limit. */
    updatePhoto: (id: string, patch: PhotoPatch) => PhotoResult;
    /** null takes it off the route. A place close to other photos joins them, after them. */
    placePhoto: (id: string, position: PhotoPosition | null) => PhotoResult;
    /** Order among the photos of its place. */
    movePhoto: (id: string, toIndex: number) => void;
    selectPhoto: (id: string | null) => void;
    setPhotoSeconds: (seconds: number) => void;
    setKeepPhotoPins: (keep: boolean) => void;
    setCaptionPlacement: (placement: CaptionPlacement) => void;
    /** Gives every photo the default display time, or none of them when that is over the limit. */
    applyPhotoSecondsToAll: () => PhotoResult;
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

const DONE: PhotoResult = { ok: true }
const OVER_LIMIT: PhotoResult = {
  ok: false,
  reason: 'stop-limit',
}
const NOT_FOUND: PhotoResult = {
  ok: false,
  reason: 'not-found',
}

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

/** Everything that follows from a new list of segments. */
function withSegments(state: TrailStorySlice, segments: readonly TrailSegment[]): Partial<TrailStoryData> {
  const photos = unplaceMissing(state.photos, segments)
  if (segments.length === 0) {
    return {
      ...REMOVED,
      photos,
    }
  }
  const data = mergeSegmentData(segments)
  const first = state.segments.length === 0
  return {
    photos,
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

export const createTrailStorySlice: StateCreator<TrailStorySlice> = (set, get) => ({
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
    })),
    setActiveStep: activeStep => set({ activeStep }),
    toggleStep: step => set(state => ({ activeStep: state.activeStep === step ? null : step })),
    setInfoOpen: infoOpen => set({ infoOpen }),
    updateSettings: patch => set((state) => {
      const next: Partial<TrailStoryData> = sanitize(patch)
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
      const { photos, segments, removedPhotos } = get()
      const last = removedPhotos.at(-1)
      if (!last) {
        return NOT_FOUND
      }
      // Its route may be gone by now.
      const [photo] = unplaceMissing([last.photo], segments)
      const restored = [...photos.slice(0, last.index), photo, ...photos.slice(last.index)]
      const over = !!photo.position && exceedsStopLimit(restored)
      set({
        photos: over
          ? restored.map(item => (item === photo
            ? {
              ...item,
              position: null,
            }
            : item))
          : restored,
        removedPhotos: removedPhotos.slice(0, -1),
        selectedPhotoId: photo.id,
      })
      return over ? OVER_LIMIT : DONE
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
      if (next.seconds > current.seconds && exceedsStopLimit(updated)) {
        return OVER_LIMIT
      }
      set({ photos: updated })
      return DONE
    },
    placePhoto: (id, position) => {
      const { photos, segments } = get()
      const current = photos.find(photo => photo.id === id)
      if (!current) {
        return NOT_FOUND
      }
      const place = position && snapPhotoPosition(photos, segments, position, id)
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
      if (place && !current.position && exceedsStopLimit(placed)) {
        return OVER_LIMIT
      }
      set({ photos: placed })
      return DONE
    },
    movePhoto: (id, toIndex) => set(state => ({ photos: movePhotoInPlace(state.photos, id, toIndex) })),
    selectPhoto: selectedPhotoId => set({ selectedPhotoId }),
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
      if (exceedsStopLimit(updated)) {
        return OVER_LIMIT
      }
      set({ photos: updated })
      return DONE
    },
  },
})
