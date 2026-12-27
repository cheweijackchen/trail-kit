import { describe, expect, it } from 'vitest'
import { FRAME_SIZES, VIDEO_ASPECTS } from '@/lib/shareVideo/videoSize'
import { getCaptionFontSize, getCropRect, layoutPhotoCard, wrapCaption } from './photoLayout'
import { DEFAULT_PHOTO_CROP, PHOTO_RATIOS, type PhotoRatio } from './photos'

const PHOTOS = [[4000, 3000], [3000, 4000], [6000, 1000], [500, 3000]]

describe('getCropRect', () => {
  it('stays inside the photo with the picked ratio', () => {
    for (const [width, height] of PHOTOS) {
      for (const ratio of Object.keys(PHOTO_RATIOS) as PhotoRatio[]) {
        for (const [zoom, center] of [[1, 0.5], [3, 0], [2, 1]]) {
          const rect = getCropRect(width, height, {
            ratio,
            zoom,
            centerX: center,
            centerY: center,
          })
          expect(rect.x).toBeGreaterThanOrEqual(0)
          expect(rect.y).toBeGreaterThanOrEqual(0)
          expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1e-6)
          expect(rect.y + rect.height).toBeLessThanOrEqual(height + 1e-6)
          expect(rect.width / rect.height).toBeCloseTo(PHOTO_RATIOS[ratio] ?? width / height)
        }
      }
    }
  })

  it('is the whole photo by default', () => {
    expect(getCropRect(4000, 3000, DEFAULT_PHOTO_CROP)).toEqual({
      x: 0,
      y: 0,
      width: 4000,
      height: 3000,
    })
  })
})

describe('wrapCaption', () => {
  const measure = (text: string) => text.length

  it('keeps Latin words whole, breaks CJK anywhere and cuts an overlong word', () => {
    expect(wrapCaption('over the ridge', 8, measure)).toEqual(['over the', 'ridge'])
    expect(wrapCaption('稜線上的雲海很美', 3, measure)).toEqual(['稜線上', '的雲海', '很美'])
    expect(wrapCaption('abcdefghij', 4, measure)).toEqual(['abcd', 'efgh', 'ij'])
    expect(wrapCaption('雲海很美，真的。', 4, measure)).toEqual(['雲海很', '美，真', '的。'])
    expect(wrapCaption('  ', 4, measure)).toEqual([])
  })
})

describe('layoutPhotoCard', () => {
  it.each(VIDEO_ASPECTS)('keeps the card and every caption line inside a %s frame', (aspect) => {
    const size = FRAME_SIZES[aspect]
    const measure = (text: string) => text.length * getCaptionFontSize(size)
    for (const [width, height] of PHOTOS) {
      for (const caption of ['', '雲'.repeat(100), 'ridge '.repeat(16)]) {
        const { card, photo, caption: text } = layoutPhotoCard(size, width / height, caption, measure)

        expect(card.x).toBeGreaterThanOrEqual(0)
        expect(card.y).toBeGreaterThanOrEqual(0)
        expect(card.x + card.width).toBeLessThanOrEqual(size.width)
        expect(card.y + card.height).toBeLessThanOrEqual(size.height)
        expect(photo.width / photo.height).toBeCloseTo(width / height)
        expect(photo.width).toBeLessThanOrEqual(card.width)
        expect(text.lines.join('').replaceAll(' ', '')).toBe(caption.replaceAll(' ', ''))
        const lastLine = text.y + ((text.lines.length - 0.5) * text.lineHeight)
        expect(lastLine).toBeLessThanOrEqual(card.y + card.height)
        expect(text.lines.every(line => measure(line) <= text.maxWidth)).toBe(true)
      }
    }
  })
})
