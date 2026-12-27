import { describe, expect, it } from 'vitest'
import {
  CROP_HANDLES,
  CROP_MIN_SHARE,
  createCrop,
  getPlainRatio,
  moveCropRect,
  resizeCropRect,
  setCropRatio,
} from './photoCrop'
import { getCropRect, type Rect } from './photoLayout'
import { DEFAULT_PHOTO_CROP, PHOTO_RATIOS, type PhotoCrop, type PhotoRatio, sanitizeCrop } from './photos'

const PHOTO = {
  width: 4000,
  height: 3000,
}
/** Landscape, portrait, panorama and very narrow. */
const PHOTOS = [PHOTO, {
  width: 3000,
  height: 4000,
}, {
  width: 6000,
  height: 1000,
}, {
  width: 500,
  height: 3000,
}]
const RATIOS = Object.keys(PHOTO_RATIOS) as PhotoRatio[]
const MIDDLE: Rect = {
  x: 1000,
  y: 750,
  width: 2000,
  height: 1500,
}

const rectOf = (crop: PhotoCrop, photo = PHOTO) => getCropRect(photo.width, photo.height, crop)

function expectInside(rect: Rect, { width, height }: typeof PHOTO) {
  expect(rect.x).toBeGreaterThanOrEqual(-1e-6)
  expect(rect.y).toBeGreaterThanOrEqual(-1e-6)
  expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1e-6)
  expect(rect.y + rect.height).toBeLessThanOrEqual(height + 1e-6)
}

describe('resizeCropRect, free', () => {
  it.each([
    ['nw', 900, 650, 2100, 1600],
    ['n', 1000, 650, 2000, 1600],
    ['ne', 1000, 650, 1900, 1600],
    ['w', 900, 750, 2100, 1500],
    ['e', 1000, 750, 1900, 1500],
    ['sw', 900, 750, 2100, 1400],
    ['s', 1000, 750, 2000, 1400],
    ['se', 1000, 750, 1900, 1400],
  ] as const)('moves only the sides the %s handle holds', (handle, x, y, width, height) => {
    expect(resizeCropRect(MIDDLE, handle, -100, -100, PHOTO, 'free')).toEqual({
      x,
      y,
      width,
      height,
    })
  })

  it('stops at the edges of the photo and at the minimum size', () => {
    expect(resizeCropRect(MIDDLE, 'se', 9999, 9999, PHOTO, 'free')).toEqual({
      x: 1000,
      y: 750,
      width: 3000,
      height: 2250,
    })
    const smallest = resizeCropRect(MIDDLE, 'se', -9999, -9999, PHOTO, 'free')
    expect(smallest.width).toBeCloseTo(PHOTO.width * CROP_MIN_SHARE)
    expect(smallest.height).toBeCloseTo(PHOTO.height * CROP_MIN_SHARE)
  })
})

describe('resizeCropRect with a ratio', () => {
  it('keeps the ratio, the minimum and the photo for every handle', () => {
    for (const photo of PHOTOS) {
      for (const ratio of RATIOS.filter(item => item !== 'free')) {
        const aspect = PHOTO_RATIOS[ratio] ?? photo.width / photo.height
        const start = rectOf(setCropRatio(DEFAULT_PHOTO_CROP, ratio, photo), photo)
        const largest = Math.min(photo.width, photo.height * aspect)
        for (const handle of CROP_HANDLES) {
          for (const delta of [-9999, -123, 123, 9999]) {
            const rect = resizeCropRect(start, handle, delta, delta, photo, ratio)
            expectInside(rect, photo)
            expect(rect.width / rect.height).toBeCloseTo(aspect)
            // The minimum, or the largest box where the photo cannot hold the minimum.
            const min = Math.min(largest, CROP_MIN_SHARE * Math.max(photo.width, photo.height * aspect))
            expect(rect.width).toBeGreaterThanOrEqual(min - 1e-6)
          }
        }
      }
    }
  })

  it('keeps the opposite corner for a corner and the middle for a side', () => {
    expect(resizeCropRect(MIDDLE, 'nw', 400, 0, PHOTO, 'original')).toEqual({
      x: 1400,
      y: 1050,
      width: 1600,
      height: 1200,
    })
    expect(resizeCropRect(MIDDLE, 'e', -400, 0, PHOTO, 'original')).toEqual({
      x: 1000,
      y: 900,
      width: 1600,
      height: 1200,
    })
  })

  it('locks a box that cannot keep the minimum, as a 3:4 one on a panorama', () => {
    const panorama = PHOTOS[2]
    const start = rectOf(setCropRatio(DEFAULT_PHOTO_CROP, '3:4', panorama), panorama)
    expect(start).toMatchObject({
      width: 750,
      height: 1000,
    })
    for (const handle of CROP_HANDLES) {
      expect(resizeCropRect(start, handle, -500, -500, panorama, '3:4').width).toBeCloseTo(750)
    }
  })
})

describe('moveCropRect', () => {
  it('keeps the box inside the photo', () => {
    expect(moveCropRect(MIDDLE, -9999, 9999, PHOTO)).toEqual({
      ...MIDDLE,
      x: 0,
      y: 1500,
    })
  })
})

describe('setCropRatio', () => {
  it('takes about the same area around the same middle', () => {
    const crop = createCrop('free', {
      x: 200,
      y: 300,
      width: 1600,
      height: 1600,
    }, PHOTO)
    const rect = rectOf(setCropRatio(crop, '16:9', PHOTO))

    expect(rect.width / rect.height).toBeCloseTo(16 / 9)
    expect(rect.width * rect.height).toBeCloseTo(1600 * 1600)
    expect(rect.x + (rect.width / 2)).toBeCloseTo(1067, 0)
    expect(rect.y + (rect.height / 2)).toBeCloseTo(1100)
  })

  it('stays inside every photo', () => {
    for (const photo of PHOTOS) {
      for (const ratio of RATIOS) {
        expectInside(rectOf(setCropRatio(DEFAULT_PHOTO_CROP, ratio, photo), photo), photo)
      }
    }
  })

  it('keeps the box when it is set free', () => {
    const crop = setCropRatio(DEFAULT_PHOTO_CROP, '1:1', PHOTO)
    expect(setCropRatio(crop, 'free', PHOTO)).toEqual({
      ...crop,
      ratio: 'free',
    })
  })
})

describe('getPlainRatio', () => {
  it('names the ratio only while the box is where the ratio puts it', () => {
    const square = setCropRatio(DEFAULT_PHOTO_CROP, '1:1', PHOTO)

    expect(getPlainRatio(square, PHOTO)).toBe('1:1')
    expect(getPlainRatio({
      ...square,
      x: 0,
    }, PHOTO)).toBeNull()
    expect(getPlainRatio(DEFAULT_PHOTO_CROP, PHOTO)).toBe('original')
    expect(getPlainRatio({
      ...DEFAULT_PHOTO_CROP,
      ratio: 'free',
    }, PHOTO)).toBe('original')
    expect(getPlainRatio({
      ...square,
      ratio: 'free',
    }, PHOTO)).toBeNull()
  })
})

describe('sanitizeCrop', () => {
  it('replaces what is no number and pulls the box into the photo', () => {
    expect(sanitizeCrop({
      ratio: 'nope' as PhotoRatio,
      x: Number.NaN,
      y: Number.POSITIVE_INFINITY,
      width: Number.NaN,
      height: -1,
    })).toEqual(DEFAULT_PHOTO_CROP)
    expect(sanitizeCrop({
      ratio: 'free',
      x: 0.9,
      y: -0.5,
      width: 0.5,
      height: 3,
    })).toEqual({
      ratio: 'free',
      x: 0.5,
      y: 0,
      width: 0.5,
      height: 1,
    })
  })
})
