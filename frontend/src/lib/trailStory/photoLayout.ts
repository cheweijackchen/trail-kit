/** Where the crop of a photo is, and where its card and caption go in the frame. */
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import { PHOTO_RATIOS, type PhotoCrop } from './photos'

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The part of a `width` x `height` photo that is shown; always inside it. */
export function getCropRect(width: number, height: number, { ratio, zoom, centerX, centerY }: PhotoCrop): Rect {
  const aspect = PHOTO_RATIOS[ratio] ?? width / height
  const fitWidth = Math.min(width, height * aspect)
  const cropWidth = fitWidth / Math.max(1, zoom)
  const cropHeight = Math.min(height, cropWidth / aspect)
  const within = (center: number, size: number, max: number) => Math.min(max - size, Math.max(0, center - (size / 2)))
  return {
    x: within(centerX * width, cropWidth, width),
    y: within(centerY * height, cropHeight, height),
    width: cropWidth,
    height: cropHeight,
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
const BORDER = 24
const CAPTION_FONT_SIZE = 34
const CAPTION_LINE_HEIGHT = 48
const CAPTION_GAP = 14
/** Of the frame; the card never gets past it, so the source line under it stays visible. */
const CARD_MAX_WIDTH = 0.86
const CARD_MAX_HEIGHT = 0.78
/** A captioned card is at least this much of its widest, so narrow photos still get readable lines. */
const CAPTION_MIN_WIDTH = 0.6

export interface PhotoCardLayout {
  card: Rect;
  photo: Rect;
  caption: {
    lines: string[];
    x: number;
    /** Middle of the first line. */
    y: number;
    lineHeight: number;
    fontSize: number;
    maxWidth: number;
  };
}

export function getCaptionFontSize(size: VideoSize): number {
  return CAPTION_FONT_SIZE * frameUnit(size, DESIGN_SHORT_SIDE)
}

/**
 * The card centered in the frame: the photo with `aspect` (width / height) and the caption under it. A long caption
 * makes the photo smaller, never the other way round. `measure` uses the caption font.
 */
export function layoutPhotoCard(size: VideoSize, aspect: number, caption: string, measure: (text: string) => number): PhotoCardLayout {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const border = BORDER * unit
  const lineHeight = CAPTION_LINE_HEIGHT * unit
  const maxInnerWidth = (size.width * CARD_MAX_WIDTH) - (2 * border)
  const maxInnerHeight = (size.height * CARD_MAX_HEIGHT) - (2 * border)
  const hasCaption = caption.trim() !== ''
  const minInnerWidth = hasCaption ? maxInnerWidth * CAPTION_MIN_WIDTH : 0

  const fit = (lineCount: number) => {
    const captionHeight = lineCount ? (CAPTION_GAP * unit) + (lineCount * lineHeight) : 0
    const height = Math.min(maxInnerHeight - captionHeight, maxInnerWidth / aspect)
    const width = height * aspect
    return {
      width,
      height,
      captionHeight,
      innerWidth: Math.max(width, minInnerWidth),
    }
  }
  // Fewer lines of photo height make it wider; the count only grows, so this settles.
  let lineCount = hasCaption ? 1 : 0
  let lines = wrapCaption(caption, fit(lineCount).innerWidth, measure)
  while (lines.length > lineCount) {
    lineCount = lines.length
    lines = wrapCaption(caption, fit(lineCount).innerWidth, measure)
  }
  const { width, height, captionHeight, innerWidth } = fit(lineCount)

  const cardWidth = innerWidth + (2 * border)
  const cardHeight = height + captionHeight + (2 * border)
  const card = {
    x: (size.width - cardWidth) / 2,
    y: (size.height - cardHeight) / 2,
    width: cardWidth,
    height: cardHeight,
  }
  const photo = {
    x: (size.width - width) / 2,
    y: card.y + border,
    width,
    height,
  }
  return {
    card,
    photo,
    caption: {
      lines,
      x: size.width / 2,
      y: photo.y + height + (CAPTION_GAP * unit) + (lineHeight / 2),
      lineHeight,
      fontSize: getCaptionFontSize(size),
      maxWidth: innerWidth,
    },
  }
}
