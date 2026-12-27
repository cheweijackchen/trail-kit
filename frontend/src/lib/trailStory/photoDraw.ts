import { canvasScale } from '@/lib/shareVideo/flyover/flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from '@/lib/shareVideo/flyover/flyoverStatsText'
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { ShareVideoOptions, VideoContext2D } from '@/lib/shareVideo/types'
import type { VideoSize } from '@/lib/shareVideo/videoSize'
import { getCaptionFontSize, getCropRect, layoutPhotoCard, type Rect } from './photoLayout'
import type { CaptionPlacement } from './photos'
import type { PhotoMoment } from './photoTimeline'

/**
 * The card grows out of its marker at the start of a stop and shrinks back into it at the end; both are part of the
 * display time.
 */
export const PHOTO_POP_MS = 400
/** A short photo gives at most this much of its time to each of the two. */
const POP_MAX_SHARE = 0.25
/** The bounce at the end of the growth: this value overshoots by about 2%. */
const POP_OVERSHOOT = 0.8
/** How much the photo has grown, inside its frame, when its time is up. */
const PHOTO_GROWTH = 0.06
const DIM_ALPHA = 0.45
const SHADOW_ALPHA = 0.45
const SHADOW_BLUR = 40
export const CAPTION_WEIGHT = 700

/** Fast first, a slight bounce at the end; 0 at 0 and 1 at 1. */
function easeOutBack(t: number): number {
  const u = t - 1
  return 1 + ((POP_OVERSHOOT + 1) * u * u * u) + (POP_OVERSHOOT * u * u)
}

const popMsOf = (seconds: number) => Math.min(PHOTO_POP_MS, seconds * 1000 * POP_MAX_SHARE)

/**
 * `pop`: where the card is on its way from the marker (0) to its full size (1). Only the first photo of a stop comes
 * out of the marker and only the last goes back; in between they follow each other at full size. `zoom`: how far the
 * photo has grown.
 */
export function getPhotoMotion({ photo, index, elapsedMs, stop, stopElapsedMs }: PhotoMoment) {
  const entering = index === 0 ? clamp01(stopElapsedMs / popMsOf(photo.seconds)) : 1
  const leaving = index === stop.photos.length - 1 ? clamp01((stop.durationMs - stopElapsedMs) / popMsOf(photo.seconds)) : 1
  const t = Math.min(entering, leaving)
  return {
    pop: t >= 1 ? 1 : easeOutBack(t),
    zoom: 1 + (PHOTO_GROWTH * clamp01(elapsedMs / (photo.seconds * 1000))),
  }
}

/** The circle of a marker on screen, which the card comes out of. */
export interface PhotoOrigin {
  x: number;
  y: number;
  radius: number;
}

function roundedPath(ctx: VideoContext2D, { x, y, width, height }: Rect, radius: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
}

/**
 * Dims the frame and draws the framed photo over it; `ctx` is in video units. The card grows out of `origin`, kept
 * inside the frame, or out of its own place without one; a caption below it moves and grows along. Returns where the
 * white frame is.
 */
export function drawPhoto(
  ctx: VideoContext2D,
  moment: PhotoMoment,
  options: ShareVideoOptions,
  size: VideoSize,
  origin: PhotoOrigin | null = null,
  captionPlacement: CaptionPlacement = 'photo',
): Rect {
  const { image, crop, caption } = moment.photo
  const { pop, zoom } = getPhotoMotion(moment)
  const source = getCropRect(image.width, image.height, crop)
  const white = overlayTextColor(options)
  const black = options.backgroundColors.dark

  ctx.save()
  ctx.fillStyle = overlayShadeColor(options, DIM_ALPHA * clamp01(pop))
  ctx.fillRect(0, 0, size.width, size.height)

  setFont(ctx, CAPTION_WEIGHT, getCaptionFontSize(size), options.fonts.text)
  const layout = layoutPhotoCard(size, source.width / source.height, caption, text => ctx.measureText(text).width, captionPlacement)
  // Opaque all the way: only its size and place change. A caption below moves the card up from the middle.
  const middle = {
    x: size.width / 2,
    y: layout.caption.below ? layout.card.y + (layout.card.height / 2) : size.height / 2,
  }
  const radiusFrom = origin?.radius ?? 0
  const within = (value: number, max: number) => (
    Number.isFinite(value) ? Math.min(max - radiusFrom, Math.max(radiusFrom, value)) : max / 2
  )
  const from = origin
    ? {
      x: within(origin.x, size.width),
      y: within(origin.y, size.height),
    }
    : middle
  const smallest = (2 * radiusFrom) / Math.max(layout.card.width, layout.card.height)
  const scale = Math.max(0, smallest + ((1 - smallest) * pop))
  const x = from.x + ((middle.x - from.x) * pop)
  const y = from.y + ((middle.y - from.y) * pop)
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.translate(-middle.x, -middle.y)

  const { card, ink, photo, radius } = layout
  ctx.save()
  ctx.shadowColor = overlayShadeColor(options, SHADOW_ALPHA)
  ctx.shadowBlur = SHADOW_BLUR * canvasScale(ctx, size.width)
  ctx.fillStyle = white
  roundedPath(ctx, card, radius.card)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = black
  roundedPath(ctx, ink, radius.ink)
  ctx.fill()

  // The photo grows inside the frame's opening, where a caption on it lies too.
  ctx.save()
  roundedPath(ctx, photo, radius.photo)
  ctx.clip()
  const width = source.width / zoom
  const height = source.height / zoom
  ctx.drawImage(
    image.source,
    source.x + ((source.width - width) / 2), source.y + ((source.height - height) / 2), width, height,
    photo.x, photo.y, photo.width, photo.height,
  )

  const { below, lines, lineHeight, fontSize, strokeWidth, maxWidth, ...first } = layout.caption
  // Under the frame it is outside the opening.
  if (below) {
    ctx.restore()
  }
  setFont(ctx, CAPTION_WEIGHT, fontSize, options.fonts.text)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = strokeWidth
  ctx.strokeStyle = black
  ctx.fillStyle = white
  lines.forEach((line, i) => {
    ctx.strokeText(line, first.x, first.y + (i * lineHeight), maxWidth)
    ctx.fillText(line, first.x, first.y + (i * lineHeight), maxWidth)
  })
  if (!below) {
    ctx.restore()
  }
  ctx.restore()
  return {
    x: x + ((card.x - middle.x) * scale),
    y: y + ((card.y - middle.y) * scale),
    width: card.width * scale,
    height: card.height * scale,
  }
}
