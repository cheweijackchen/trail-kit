/** The photos of a video: what one is, and the rules of changing, placing and ordering them. */
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { TrailSegment } from './segments'
import { measureTrack } from './trackMeasure'

export const PHOTO_SECONDS = {
  min: 1,
  max: 10,
  step: 0.5,
  default: 3,
} as const
/** All placed photos together. */
export const PHOTO_STOP_MAX_SECONDS = 120
export const PHOTO_CAPTION_MAX_LENGTH = 100
export const PHOTO_ZOOM = {
  min: 1,
  max: 3,
} as const
/** Width / height of the fixed ratios; 'original' keeps the photo's own. */
export const PHOTO_RATIOS = {
  'original': null,
  '1:1': 1,
  '4:3': 4 / 3,
  '3:4': 3 / 4,
  '16:9': 16 / 9,
} as const
/** A place this close to another one (share of the segment, and in meters; the larger counts) joins it. */
const MERGE_SHARE = 0.01
const MERGE_MIN_M = 50

export type PhotoRatio = keyof typeof PHOTO_RATIOS

export interface PhotoCrop {
  ratio: PhotoRatio;
  zoom: number;
  /** Center of the crop as shares (0..1) of the photo's width and height. */
  centerX: number;
  centerY: number;
}

export const DEFAULT_PHOTO_CROP: PhotoCrop = {
  ratio: 'original',
  zoom: 1,
  centerX: 0.5,
  centerY: 0.5,
}

/** The decoded picture, scaled down to what the video can show. */
export interface PhotoImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Object URL of the picked file, for thumbnails and the crop dialog. */
  url: string;
  release: () => void;
}

export interface PhotoPosition {
  segmentId: string;
  /** Share (0..1) of the segment's distance. */
  share: number;
}

export interface TrailPhoto {
  id: string;
  name: string;
  image: PhotoImage;
  seconds: number;
  caption: string;
  crop: PhotoCrop;
  /** null = not placed: not played and not counted. */
  position: PhotoPosition | null;
}

export interface PhotoPatch {
  seconds?: number;
  caption?: string;
  crop?: Partial<PhotoCrop>;
}

export type PhotoResult =
  | { ok: true; }
  | { ok: false; reason: 'stop-limit' | 'not-found'; }

/** Photos of one place, in playing order. */
export interface PhotoGroup {
  position: PhotoPosition;
  photos: TrailPhoto[];
}

export function clampPhotoSeconds(seconds: number): number {
  const { min, max, step } = PHOTO_SECONDS
  if (!Number.isFinite(seconds)) {
    return PHOTO_SECONDS.default
  }
  return Math.min(max, Math.max(min, Math.round(seconds / step) * step))
}

/** One line of at most `PHOTO_CAPTION_MAX_LENGTH` characters. */
export function sanitizeCaption(caption: string): string {
  return Array.from(caption.replace(/[\p{Cc}\u2028\u2029]+/gu, ' ')).slice(0, PHOTO_CAPTION_MAX_LENGTH).join('')
}

export function sanitizeCrop(crop: PhotoCrop): PhotoCrop {
  const finite = (value: number, fallback: number) => (Number.isFinite(value) ? value : fallback)
  return {
    ratio: Object.hasOwn(PHOTO_RATIOS, crop.ratio) ? crop.ratio : 'original',
    zoom: Math.min(PHOTO_ZOOM.max, Math.max(PHOTO_ZOOM.min, finite(crop.zoom, 1))),
    centerX: clamp01(finite(crop.centerX, 0.5)),
    centerY: clamp01(finite(crop.centerY, 0.5)),
  }
}

/** Seconds all placed photos stop the video for. */
export function getPhotoStopSeconds(photos: readonly TrailPhoto[]): number {
  return photos.reduce((total, photo) => total + (photo.position ? photo.seconds : 0), 0)
}

export function exceedsStopLimit(photos: readonly TrailPhoto[]): boolean {
  return getPhotoStopSeconds(photos) > PHOTO_STOP_MAX_SECONDS + 1e-9
}

export function isSamePlace(a: PhotoPosition, b: PhotoPosition): boolean {
  return a.segmentId === b.segmentId && a.share === b.share
}

/** Placed photos by place, ordered by segment and then along it; unplaced ones are left out. */
export function groupPhotos(photos: readonly TrailPhoto[], segmentIds: readonly string[]): PhotoGroup[] {
  const groups: PhotoGroup[] = []
  for (const photo of photos) {
    const { position } = photo
    if (!position || !segmentIds.includes(position.segmentId)) {
      continue
    }
    const group = groups.find(item => isSamePlace(item.position, position))
    if (group) {
      group.photos.push(photo)
    } else {
      groups.push({
        position,
        photos: [photo],
      })
    }
  }
  return groups.sort((a, b) => (
    segmentIds.indexOf(a.position.segmentId) - segmentIds.indexOf(b.position.segmentId) || a.position.share - b.position.share
  ))
}

/** `position`, or the place of a photo so close to it that they are shown together. */
export function snapPhotoPosition(
  photos: readonly TrailPhoto[],
  segments: readonly TrailSegment[],
  position: PhotoPosition,
  excludedId?: string,
): PhotoPosition | null {
  const segment = segments.find(item => item.id === position.segmentId)
  if (!segment || !Number.isFinite(position.share)) {
    return null
  }
  const share = clamp01(position.share)
  const { totalM } = measureTrack(segment.route.data)
  const reach = totalM > 0 ? Math.max(MERGE_SHARE, MERGE_MIN_M / totalM) : MERGE_SHARE
  const [nearest] = photos
    .flatMap(photo => (photo.id !== excludedId && photo.position?.segmentId === segment.id ? [photo.position.share] : []))
    .filter(other => Math.abs(other - share) <= reach)
    .sort((a, b) => Math.abs(a - share) - Math.abs(b - share))
  return {
    segmentId: segment.id,
    share: nearest ?? share,
  }
}

/** The list with the photo `id` moved to `toIndex` among the photos of its place; the same list when nothing changes. */
export function movePhotoInPlace(photos: readonly TrailPhoto[], id: string, toIndex: number): readonly TrailPhoto[] {
  const position = photos.find(photo => photo.id === id)?.position
  if (!position) {
    return photos
  }
  const slots = photos.flatMap((photo, i) => (photo.position && isSamePlace(photo.position, position) ? [i] : []))
  const group = slots.map(i => photos[i])
  const from = group.findIndex(photo => photo.id === id)
  if (from === toIndex || toIndex < 0 || toIndex >= group.length) {
    return photos
  }
  const rest = group.filter(photo => photo.id !== id)
  const ordered = [...rest.slice(0, toIndex), group[from], ...rest.slice(toIndex)]
  return photos.map((photo, i) => (slots.includes(i) ? ordered[slots.indexOf(i)] : photo))
}

/** Photos of segments that are gone become unplaced. */
export function unplaceMissing(photos: readonly TrailPhoto[], segments: readonly TrailSegment[]): readonly TrailPhoto[] {
  const ids = new Set(segments.map(segment => segment.id))
  const isGone = (photo: TrailPhoto) => !!photo.position && !ids.has(photo.position.segmentId)
  return photos.some(isGone)
    ? photos.map(photo => (isGone(photo)
      ? {
        ...photo,
        position: null,
      }
      : photo))
    : photos
}
