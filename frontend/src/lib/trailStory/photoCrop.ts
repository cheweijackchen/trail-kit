/** Changing the crop box of a photo. Boxes are in the photo's pixels. */
import { getCropRect, type Rect } from './photoLayout'
import { DEFAULT_PHOTO_CROP, PHOTO_RATIOS, type PhotoCrop, type PhotoRatio, sanitizeCrop } from './photos'

/** Neither side of a box gets shorter than this share of the photo's, so that the video does not get blurry. */
export const CROP_MIN_SHARE = 1 / 3

export const CROP_HANDLES = ['nw', 'n', 'ne', 'w', 'e', 'sw', 's', 'se'] as const
export type CropHandle = typeof CROP_HANDLES[number]

interface Size {
  width: number;
  height: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Width / height a box of this ratio keeps; null = any. */
function getRatioAspect(ratio: PhotoRatio, photo: Size): number | null {
  if (ratio === 'free') {
    return null
  }
  return PHOTO_RATIOS[ratio] ?? photo.width / photo.height
}

/**
 * The widths a box with `aspect` may have. A photo so flat or narrow that no box of it can keep the minimum only has
 * the largest one that fits.
 */
function getWidthLimits(photo: Size, aspect: number): { min: number; max: number; } {
  const max = Math.min(photo.width, photo.height * aspect)
  const min = CROP_MIN_SHARE * Math.max(photo.width, photo.height * aspect)
  return {
    min: Math.min(min, max),
    max,
  }
}

export function createCrop(ratio: PhotoRatio, rect: Rect, photo: Size): PhotoCrop {
  return sanitizeCrop({
    ratio,
    x: rect.x / photo.width,
    y: rect.y / photo.height,
    width: rect.width / photo.width,
    height: rect.height / photo.height,
  })
}

/** The crop with another ratio: about as large as before and around the same middle, as far as the photo lets it. */
export function setCropRatio(crop: PhotoCrop, ratio: PhotoRatio, photo: Size): PhotoCrop {
  const aspect = getRatioAspect(ratio, photo)
  if (aspect === null) {
    return {
      ...crop,
      ratio,
    }
  }
  const rect = getCropRect(photo.width, photo.height, crop)
  const limits = getWidthLimits(photo, aspect)
  const width = clamp(Math.sqrt(rect.width * rect.height * aspect), limits.min, limits.max)
  const height = width / aspect
  return createCrop(ratio, moveCropRect({
    x: rect.x + ((rect.width - width) / 2),
    y: rect.y + ((rect.height - height) / 2),
    width,
    height,
  }, 0, 0, photo), photo)
}

/** The box moved, kept inside the photo. */
export function moveCropRect(rect: Rect, dx: number, dy: number, photo: Size): Rect {
  return {
    ...rect,
    x: clamp(rect.x + dx, 0, photo.width - rect.width),
    y: clamp(rect.y + dy, 0, photo.height - rect.height),
  }
}

/** Without a ratio every side the handle holds goes its own way. */
function resizeFree(rect: Rect, handle: CropHandle, dx: number, dy: number, photo: Size): Rect {
  const minWidth = photo.width * CROP_MIN_SHARE
  const minHeight = photo.height * CROP_MIN_SHARE
  let left = rect.x
  let top = rect.y
  let right = rect.x + rect.width
  let bottom = rect.y + rect.height
  if (handle.includes('w')) {
    left = clamp(left + dx, 0, right - minWidth)
  }
  if (handle.includes('e')) {
    right = clamp(right + dx, left + minWidth, photo.width)
  }
  if (handle.includes('n')) {
    top = clamp(top + dy, 0, bottom - minHeight)
  }
  if (handle.includes('s')) {
    bottom = clamp(bottom + dy, top + minHeight, photo.height)
  }
  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  }
}

/**
 * The box after its handle was pulled by (`dx`, `dy`). The opposite corner or side stays; with an `aspect`, a side
 * handle grows the box evenly to both sides of the other direction.
 */
export function resizeCropRect(
  rect: Rect,
  handle: CropHandle,
  dx: number,
  dy: number,
  photo: Size,
  ratio: PhotoRatio,
): Rect {
  const aspect = getRatioAspect(ratio, photo)
  if (aspect === null) {
    return resizeFree(rect, handle, dx, dy, photo)
  }
  // -1 / 1: the side the handle holds; 0: none in that direction.
  const sideX = handle.includes('w') ? -1 : Number(handle.includes('e'))
  const sideY = handle.includes('n') ? -1 : Number(handle.includes('s'))
  const fromX = rect.width + (sideX * dx)
  const fromY = (rect.height + (sideY * dy)) * aspect
  // A corner follows whichever direction was pulled further.
  const useX = sideX !== 0 && (sideY === 0 || Math.abs(fromX - rect.width) >= Math.abs(fromY - rect.width))
  const right = rect.x + rect.width
  const bottom = rect.y + rect.height
  const spaceX = sideX === 0 ? photo.width : sideX > 0 ? photo.width - rect.x : right
  const spaceY = sideY === 0 ? photo.height : sideY > 0 ? photo.height - rect.y : bottom
  const limits = getWidthLimits(photo, aspect)
  const max = Math.min(limits.max, spaceX, spaceY * aspect)
  const width = clamp(useX ? fromX : fromY, Math.min(limits.min, max), max)
  const height = width / aspect
  const startOf = (side: number, start: number, size: number, next: number) => (
    side > 0 ? start : side < 0 ? start + size - next : start + ((size - next) / 2)
  )
  return moveCropRect({
    x: startOf(sideX, rect.x, rect.width, width),
    y: startOf(sideY, rect.y, rect.height, height),
    width,
    height,
  }, 0, 0, photo)
}

const isSame = (a: PhotoCrop, b: PhotoCrop) => (
  (['x', 'y', 'width', 'height'] as const).every(key => Math.abs(a[key] - b[key]) < 1e-6)
)

/** The ratio that is all there is to the crop; null once the box was made or moved by hand. */
export function getPlainRatio(crop: PhotoCrop, photo: Size): PhotoRatio | null {
  if (isSame(crop, DEFAULT_PHOTO_CROP)) {
    return 'original'
  }
  if (crop.ratio === 'free') {
    return null
  }
  return isSame(crop, setCropRatio(DEFAULT_PHOTO_CROP, crop.ratio, photo)) ? crop.ratio : null
}
