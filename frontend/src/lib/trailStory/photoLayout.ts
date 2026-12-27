/** Where the crop of a photo is, and where its frame and caption go in the frame. */
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import type { CaptionPlacement, PhotoCrop } from './photos'

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The part of a `width` x `height` photo that is shown, in its pixels. */
export function getCropRect(width: number, height: number, crop: PhotoCrop): Rect {
  return {
    x: crop.x * width,
    y: crop.y * height,
    width: crop.width * width,
    height: crop.height * height,
  }
}

/** Spaces, one CJK character with the punctuation that must not start a line, or a word. */
const CAPTION_TOKENS = /\s+|[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF][，。、！？：；）」』】》〉…]*|[^\s\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]+/gu

/** Lines no wider than `maxWidth`: Latin words are kept whole, CJK breaks between any two characters. */
export function wrapCaption(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const tokens = text.trim().match(CAPTION_TOKENS) ?? []
  const lines: string[] = []
  let line = ''
  const push = () => {
    if (line.trim()) {
      lines.push(line.trim())
    }
    line = ''
  }
  for (const token of tokens) {
    if (measure((line + token).trim()) <= maxWidth) {
      line += token
      continue
    }
    push()
    if (/^\s+$/.test(token)) {
      continue
    }
    // A word longer than a line is cut where it has to be.
    for (const char of token) {
      if (line && measure(line + char) > maxWidth) {
        push()
      }
      line += char
    }
  }
  push()
  return lines
}

/** Lengths are for a frame with a 1080 short side and scale with it. */
const DESIGN_SHORT_SIDE = 1080
/** The frame around the photo: white outside, a black line about half as wide inside, the same on all four sides. */
const WHITE_BORDER = 22
const INK_BORDER = 11
const CARD_RADIUS = 38
const INK_RADIUS = 24
const PHOTO_RADIUS = 15
const CAPTION_FONT_SIZE = 36
const CAPTION_LINE_HEIGHT = 1.45
/** Twice what shows around a glyph: the fill covers the inner half. */
const CAPTION_STROKE = 9
/** From the photo's edges, at the full font size. */
const CAPTION_SIDE = 34
const CAPTION_BOTTOM = 30
/** Each try of fitting a caption that is taller than its photo, and where it gives up. */
const CAPTION_SHRINK = 0.9
const CAPTION_MIN_SCALE = 0.2
/** Of the frame; the card never gets past it, so the source line under it stays visible. */
const CARD_MAX_WIDTH = 0.86
const CARD_MAX_HEIGHT = 0.78
/**
 * With the caption below: between the frame and the text, how wide the text may be, and how much of the frame the two
 * may take together (centered, so the rest keeps them clear of the source line).
 */
const BELOW_GAP = 18
const BELOW_MAX_WIDTH = 0.9
const BELOW_MAX_HEIGHT = 0.9

export interface PhotoCardLayout {
  /** The white frame. */
  card: Rect;
  /** The black line inside it. */
  ink: Rect;
  photo: Rect;
  radius: { card: number; ink: number; photo: number; };
  /** Lies over the bottom of the photo, or under the frame (`below`). */
  caption: {
    below: boolean;
    lines: string[];
    x: number;
    /** Middle of the first line. */
    y: number;
    lineHeight: number;
    fontSize: number;
    strokeWidth: number;
    maxWidth: number;
  };
}

export function getCaptionFontSize(size: VideoSize): number {
  return CAPTION_FONT_SIZE * frameUnit(size, DESIGN_SHORT_SIDE)
}

const inset = ({ x, y, width, height }: Rect, by: number): Rect => ({
  x: x + by,
  y: y + by,
  width: width - (2 * by),
  height: height - (2 * by),
})

type Measure = (text: string) => number

/** The photo with `aspect` (width / height) in the middle across, no taller than `maxHeight` nor too wide, at `top`. */
function placePhotoRect(size: VideoSize, aspect: number, maxHeight: number, top?: number): Rect {
  const border = (WHITE_BORDER + INK_BORDER) * frameUnit(size, DESIGN_SHORT_SIDE)
  const height = Math.min(maxHeight, ((size.width * CARD_MAX_WIDTH) - (2 * border)) / aspect)
  const width = height * aspect
  return {
    x: (size.width - width) / 2,
    y: top ?? (size.height - height) / 2,
    width,
    height,
  }
}

function frameOf(size: VideoSize, photo: Rect): Omit<PhotoCardLayout, 'caption'> {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const card = inset(photo, -(WHITE_BORDER + INK_BORDER) * unit)
  return {
    card,
    ink: inset(card, WHITE_BORDER * unit),
    photo,
    radius: {
      card: CARD_RADIUS * unit,
      ink: INK_RADIUS * unit,
      photo: PHOTO_RADIUS * unit,
    },
  }
}

/** The caption over the bottom of the photo, made smaller only when the photo is too flat or narrow to hold it. */
function captionOnPhoto(size: VideoSize, photo: Rect, caption: string, measure: Measure): PhotoCardLayout['caption'] {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const fit = (scale: number) => {
    const fontSize = getCaptionFontSize(size) * scale
    const lineHeight = fontSize * CAPTION_LINE_HEIGHT
    const maxWidth = Math.max(1, photo.width - (2 * CAPTION_SIDE * unit * scale))
    const lines = wrapCaption(caption, maxWidth, text => measure(text) * scale)
    const bottom = CAPTION_BOTTOM * unit * scale
    return {
      lines,
      fontSize,
      lineHeight,
      maxWidth,
      bottom,
      scale,
      fits: (lines.length * lineHeight) + bottom <= photo.height && lines.every(line => measure(line) * scale <= maxWidth),
    }
  }
  let text = fit(1)
  while (!text.fits && text.scale > CAPTION_MIN_SCALE) {
    text = fit(text.scale * CAPTION_SHRINK)
  }
  const { lines, fontSize, lineHeight, maxWidth, bottom, scale } = text
  return {
    below: false,
    lines,
    x: size.width / 2,
    y: photo.y + photo.height - bottom - ((lines.length - 0.5) * lineHeight),
    lineHeight,
    fontSize,
    strokeWidth: CAPTION_STROKE * unit * scale,
    maxWidth,
  }
}

/**
 * The frame and the text under it, centered together. The text keeps its size and may be wider than the photo; the
 * photo gives up height only when the two do not fit.
 */
function layoutCaptionBelow(size: VideoSize, aspect: number, lines: string[], maxWidth: number): PhotoCardLayout {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const border = (WHITE_BORDER + INK_BORDER) * unit
  const fontSize = getCaptionFontSize(size)
  const lineHeight = fontSize * CAPTION_LINE_HEIGHT
  const under = (BELOW_GAP * unit) + (lines.length * lineHeight)
  const maxHeight = Math.min(size.height * CARD_MAX_HEIGHT, (size.height * BELOW_MAX_HEIGHT) - under) - (2 * border)
  const { height } = placePhotoRect(size, aspect, maxHeight)
  const top = (size.height - height - (2 * border) - under) / 2
  const frame = frameOf(size, placePhotoRect(size, aspect, maxHeight, top + border))
  return {
    ...frame,
    caption: {
      below: true,
      lines,
      x: size.width / 2,
      y: frame.card.y + frame.card.height + (BELOW_GAP * unit) + (lineHeight / 2),
      lineHeight,
      fontSize,
      strokeWidth: CAPTION_STROKE * unit,
      maxWidth,
    },
  }
}

/**
 * The frame around the photo with `aspect` (width / height) and the caption at `placement`. With the caption on the
 * photo, or without one, the card is centered and sized by the photo alone. `measure` uses the caption font at
 * `getCaptionFontSize`. None of a caption is ever cut off.
 */
export function layoutPhotoCard(
  size: VideoSize,
  aspect: number,
  caption: string,
  measure: Measure,
  placement: CaptionPlacement = 'photo',
): PhotoCardLayout {
  if (placement === 'below') {
    const maxWidth = size.width * BELOW_MAX_WIDTH
    const lines = wrapCaption(caption, maxWidth, measure)
    if (lines.length) {
      return layoutCaptionBelow(size, aspect, lines, maxWidth)
    }
  }
  const border = (WHITE_BORDER + INK_BORDER) * frameUnit(size, DESIGN_SHORT_SIDE)
  const photo = placePhotoRect(size, aspect, (size.height * CARD_MAX_HEIGHT) - (2 * border))
  return {
    ...frameOf(size, photo),
    caption: captionOnPhoto(size, photo, caption, measure),
  }
}
