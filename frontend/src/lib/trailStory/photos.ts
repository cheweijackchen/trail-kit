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
/** All photos, placed or not. */
export const PHOTO_MAX_COUNT = 30
/** All placed photos together. */
export const PHOTO_STOP_MAX_SECONDS = 120
export const PHOTO_CAPTION_MAX_LENGTH = 100
/** Width / height of the fixed ratios; 'original' keeps the photo's own, 'free' keeps none. */
export const PHOTO_RATIOS = {
  'free': null,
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

/** Where a caption is drawn: over the bottom of its photo, or under the frame. */
export const CAPTION_PLACEMENTS = ['photo', 'below'] as const
export type CaptionPlacement = typeof CAPTION_PLACEMENTS[number]

export interface PhotoCrop {
  ratio: PhotoRatio;
  /** The part that is kept, as shares (0..1) of the photo's width (`x`, `width`) and height (`y`, `height`). */
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DEFAULT_PHOTO_CROP: PhotoCrop = {
  ratio: 'original',
  x: 0,
  y: 0,
  width: 1,
  height: 1,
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

/** What can be put on the route: a photo or a note. */
export interface Placeable {
  id: string;
  /** null = not placed: not played and not counted. */
  position: PhotoPosition | null;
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
  | { ok: false; reason: 'stop-limit' | 'lock-limit' | 'not-found'; }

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

/** A crop that lies inside its photo, whatever it was given. */
export function sanitizeCrop(crop: PhotoCrop): PhotoCrop {
  const size = (value: number) => (Number.isFinite(value) && value > 0 ? Math.min(1, value) : 1)
  const start = (value: number, taken: number) => (Number.isFinite(value) ? Math.min(1 - taken, Math.max(0, value)) : 0)
  const width = size(crop.width)
  const height = size(crop.height)
  return {
    ratio: Object.hasOwn(PHOTO_RATIOS, crop.ratio) ? crop.ratio : 'original',
    x: start(crop.x, width),
    y: start(crop.y, height),
    width,
    height,
  }
}

/** Seconds all placed photos stop the video for. */
export function getPhotoStopSeconds(photos: readonly TrailPhoto[]): number {
  return photos.reduce((total, photo) => total + (photo.position ? photo.seconds : 0), 0)
}

export function isSamePlace(a: PhotoPosition, b: PhotoPosition): boolean {
  return a.segmentId === b.segmentId && a.share === b.share
}

/** Placed items by place, ordered by segment and then along it; unplaced ones are left out. */
export function groupByPlace<T extends Placeable>(items: readonly T[], segmentIds: readonly string[]): { position: PhotoPosition; items: T[]; }[] {
  const groups: { position: PhotoPosition; items: T[]; }[] = []
  for (const item of items) {
    const { position } = item
    if (!position || !segmentIds.includes(position.segmentId)) {
      continue
    }
    const group = groups.find(other => isSamePlace(other.position, position))
    if (group) {
      group.items.push(item)
    } else {
      groups.push({
        position,
        items: [item],
      })
    }
  }
  return groups.sort((a, b) => (
    segmentIds.indexOf(a.position.segmentId) - segmentIds.indexOf(b.position.segmentId) || a.position.share - b.position.share
  ))
}

export function groupPhotos(photos: readonly TrailPhoto[], segmentIds: readonly string[]): PhotoGroup[] {
  return groupByPlace(photos, segmentIds).map(({ position, items }) => ({
    position,
    photos: items,
  }))
}

/** `position`, or the place of a photo or note so close to it that they are shown together. */
export function snapPhotoPosition(
  items: readonly Placeable[],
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
  const [nearest] = items
    .flatMap(item => (item.id !== excludedId && item.position?.segmentId === segment.id ? [item.position.share] : []))
    .filter(other => Math.abs(other - share) <= reach)
    .sort((a, b) => Math.abs(a - share) - Math.abs(b - share))
  return {
    segmentId: segment.id,
    share: nearest ?? share,
  }
}

/** The list with the item `id` moved to `toIndex` among those of its place; the same list when nothing changes. */
export function movePhotoInPlace<T extends Placeable>(items: readonly T[], id: string, toIndex: number): readonly T[] {
  const position = items.find(item => item.id === id)?.position
  if (!position) {
    return items
  }
  const slots = items.flatMap((item, i) => (item.position && isSamePlace(item.position, position) ? [i] : []))
  const group = slots.map(i => items[i])
  const from = group.findIndex(item => item.id === id)
  if (from === toIndex || toIndex < 0 || toIndex >= group.length) {
    return items
  }
  const rest = group.filter(item => item.id !== id)
  const ordered = [...rest.slice(0, toIndex), group[from], ...rest.slice(toIndex)]
  return items.map((item, i) => (slots.includes(i) ? ordered[slots.indexOf(i)] : item))
}

/** Photos or notes of segments that are gone become unplaced. */
export function unplaceMissing<T extends Placeable>(items: readonly T[], segments: readonly TrailSegment[]): readonly T[] {
  const ids = new Set(segments.map(segment => segment.id))
  const isGone = (item: T) => !!item.position && !ids.has(item.position.segmentId)
  return items.some(isGone)
    ? items.map(item => (isGone(item)
      ? {
        ...item,
        position: null,
      }
      : item))
    : items
}
