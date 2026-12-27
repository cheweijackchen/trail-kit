import { CROP_MIN_SHARE } from './photoCrop'
import type { PhotoImage } from './photos'

/**
 * A photo is shown at most about 1000 video pixels wide; cropped to the smallest box, a third of it, that needs about three times as many.
 * The pixel cap keeps a long list of photos in memory.
 */
export const PHOTO_MAX_SIDE = 1100 / CROP_MIN_SHARE
export const PHOTO_MAX_PIXELS = 6_000_000

export function getPhotoDecodeSize(width: number, height: number): { width: number; height: number; } {
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(width, height), Math.sqrt(PHOTO_MAX_PIXELS / (width * height)))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Decodes and scales a picked file (EXIF rotation applied); rejects when the browser cannot open it (e.g. HEIC). */
export async function loadPhotoImage(file: Blob): Promise<PhotoImage> {
  let bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const size = getPhotoDecodeSize(bitmap.width, bitmap.height)
  if (size.width !== bitmap.width || size.height !== bitmap.height) {
    const full = bitmap
    try {
      bitmap = await createImageBitmap(full, {
        resizeWidth: size.width,
        resizeHeight: size.height,
        resizeQuality: 'high',
      })
    } finally {
      full.close()
    }
  }
  const url = URL.createObjectURL(file)
  return {
    source: bitmap,
    width: bitmap.width,
    height: bitmap.height,
    url,
    release() {
      bitmap.close()
      URL.revokeObjectURL(url)
    },
  }
}
