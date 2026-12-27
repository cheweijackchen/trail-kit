import { describe, expect, it } from 'vitest'
import { planMapAttribution } from '@/lib/shareVideo/flyover/mapAttribution'
import { FRAME_SIZES, VIDEO_ASPECTS, type VideoSize } from '@/lib/shareVideo/videoSize'
import { getCaptionFontSize, getCropRect, layoutPhotoCard, type Rect, wrapCaption } from './photoLayout'
import { DEFAULT_PHOTO_CROP } from './photos'

const PHOTOS = [[4000, 3000], [3000, 4000], [6000, 1000], [500, 3000]]

describe('getCropRect', () => {
  it('turns the shares of a crop into pixels of the photo', () => {
    expect(getCropRect(4000, 3000, DEFAULT_PHOTO_CROP)).toEqual({
      x: 0,
      y: 0,
      width: 4000,
      height: 3000,
    })
    expect(getCropRect(4000, 3000, {
      ratio: 'free',
      x: 0.25,
      y: 0.5,
      width: 0.5,
      height: 0.4,
    })).toEqual({
      x: 1000,
      y: 1500,
      width: 2000,
      height: 1200,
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
  const LONG = ['', '雲'.repeat(100), 'ridge '.repeat(16)]
  const measureAt = (size: VideoSize) => (text: string) => Array.from(text).length * getCaptionFontSize(size)

  it.each(VIDEO_ASPECTS)('frames the photo equally on all sides, whatever the caption, in a %s frame', (aspect) => {
    const size = FRAME_SIZES[aspect]
    for (const [width, height] of PHOTOS) {
      const bare = layoutPhotoCard(size, width / height, '', measureAt(size))
      for (const caption of LONG) {
        const { card, ink, photo } = layoutPhotoCard(size, width / height, caption, measureAt(size))

        expect({
          card,
          photo,
        }).toEqual({
          card: bare.card,
          photo: bare.photo,
        })
        const sides = (outer: Rect, inner: Rect) => [
          inner.x - outer.x,
          inner.y - outer.y,
          outer.x + outer.width - inner.x - inner.width,
          outer.y + outer.height - inner.y - inner.height,
        ]
        const white = sides(card, ink)
        const black = sides(ink, photo)
        white.forEach(side => expect(side).toBeCloseTo(white[0]))
        black.forEach(side => expect(side).toBeCloseTo(white[0] / 2))
        expect(photo.width / photo.height).toBeCloseTo(width / height)
        expect(card.x).toBeGreaterThanOrEqual(0)
        expect(card.y).toBeGreaterThanOrEqual(0)
        expect(card.x + card.width).toBeLessThanOrEqual(size.width)
        expect(card.y + card.height).toBeLessThanOrEqual(size.height)
      }
    }
  })

  it.each(VIDEO_ASPECTS)('keeps all of a long caption on the photo in a %s frame', (aspect) => {
    const size = FRAME_SIZES[aspect]
    const measure = measureAt(size)
    for (const [width, height] of PHOTOS) {
      for (const caption of LONG.slice(1)) {
        const { photo, caption: text } = layoutPhotoCard(size, width / height, caption, measure)
        const scale = text.fontSize / getCaptionFontSize(size)

        expect(text.lines.join('').replaceAll(' ', '')).toBe(caption.replaceAll(' ', ''))
        expect(text.y - (text.lineHeight / 2)).toBeGreaterThanOrEqual(photo.y)
        expect(text.y + ((text.lines.length - 0.5) * text.lineHeight)).toBeLessThanOrEqual(photo.y + photo.height)
        expect(text.maxWidth).toBeLessThan(photo.width)
        expect(text.lines.every(line => measure(line) * scale <= text.maxWidth + 1e-6)).toBe(true)
      }
    }
  })

  it('keeps the font size unless the caption cannot fit its photo', () => {
    const size = FRAME_SIZES['9:16']
    const fontSizeOf = (aspect: number) => layoutPhotoCard(size, aspect, '雲'.repeat(100), measureAt(size)).caption.fontSize

    expect(fontSizeOf(3 / 4)).toBe(getCaptionFontSize(size))
    expect(fontSizeOf(6)).toBeLessThan(getCaptionFontSize(size))
  })
})

describe('layoutPhotoCard with the caption below the frame', () => {
  const measureAt = (size: VideoSize) => (text: string) => Array.from(text).length * getCaptionFontSize(size)
  const SHAPES = [['landscape', 4 / 3], ['portrait', 3 / 4], ['very tall', 1 / 6], ['very flat', 6]] as const
  const CAPTIONS = [['short', '雲海'], ['100 characters', '雲'.repeat(100)]] as const
  const cases = VIDEO_ASPECTS.flatMap(aspect => SHAPES.flatMap(([shape, ratio]) => (
    CAPTIONS.map(([length, caption]) => ({
      aspect,
      shape,
      ratio,
      length,
      caption,
    }))
  )))

  it.each(cases)('centers a $shape photo and a $length caption in a $aspect frame', ({ aspect, ratio, caption }) => {
    const size = FRAME_SIZES[aspect]
    const measure = measureAt(size)
    const bare = layoutPhotoCard(size, ratio, '', measure, 'below')
    const { card, ink, photo, caption: text } = layoutPhotoCard(size, ratio, caption, measure, 'below')
    const textTop = text.y - (text.lineHeight / 2)
    const textBottom = textTop + (text.lines.length * text.lineHeight)

    expect(text.below).toBe(true)
    expect(text.lines.join('')).toBe(caption)
    expect(text.fontSize).toBe(getCaptionFontSize(size))
    expect(textTop).toBeGreaterThan(card.y + card.height)
    // As much room above as below, clear of the source line.
    expect(card.y).toBeCloseTo(size.height - textBottom)
    expect(card.y).toBeGreaterThan(0)
    expect(textBottom).toBeLessThan(planMapAttribution(size).top)
    expect(card.x + (card.width / 2)).toBeCloseTo(size.width / 2)
    expect(text.x).toBe(size.width / 2)
    expect(text.maxWidth).toBeLessThan(size.width)
    expect(text.lines.every(line => measure(line) <= text.maxWidth)).toBe(true)
    expect(photo.width / photo.height).toBeCloseTo(ratio)
    expect(photo.x - ink.x).toBeCloseTo((ink.x - card.x) / 2)
    // Only a photo without the room is made smaller.
    const needed = bare.card.height + (textTop - card.y - card.height) + (textBottom - textTop)
    if (needed <= size.height * 0.9) {
      expect(photo.height).toBeCloseTo(bare.photo.height)
    } else {
      expect(photo.height).toBeLessThan(bare.photo.height)
      expect(textBottom - card.y).toBeCloseTo(size.height * 0.9)
    }
  })

  it('uses the width of the video, past that of a narrow photo', () => {
    const size = FRAME_SIZES['16:9']
    const { card, caption } = layoutPhotoCard(size, 3 / 4, '雲'.repeat(100), measureAt(size), 'below')

    expect(caption.maxWidth).toBeGreaterThan(card.width)
    expect(Math.max(...caption.lines.map(measureAt(size)))).toBeGreaterThan(card.width)
  })

  it.each(VIDEO_ASPECTS)('is the layout of a caption on the photo without one, in a %s frame', (aspect) => {
    const size = FRAME_SIZES[aspect]
    for (const [width, height] of PHOTOS) {
      expect(layoutPhotoCard(size, width / height, '  ', measureAt(size), 'below'))
        .toEqual(layoutPhotoCard(size, width / height, '  ', measureAt(size)))
    }
  })
})
