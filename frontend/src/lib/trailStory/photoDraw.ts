import { canvasScale } from '@/lib/shareVideo/flyover/flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from '@/lib/shareVideo/flyover/flyoverStatsText'
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { ShareVideoOptions, VideoContext2D } from '@/lib/shareVideo/types'
import type { VideoSize } from '@/lib/shareVideo/videoSize'
import { getCaptionFontSize, getCropRect, layoutPhotoCard } from './photoLayout'
import type { PhotoMoment } from './photoTimeline'

/** The card pops in at the start of a stop and out at its end; both are part of the display time. */
export const PHOTO_FADE_MS = 300
/** How much the photo has grown, inside its frame, when its time is up. */
const PHOTO_GROWTH = 0.06
const POP_SCALE = 0.92
const DIM_ALPHA = 0.45
const SHADOW_ALPHA = 0.45
const SHADOW_BLUR = 40
const CAPTION_WEIGHT = 500

/** How far the card is in (0..1) and how far the photo has grown. */
export function getPhotoMotion({ photo, elapsedMs, stop, stopElapsedMs }: PhotoMoment) {
  const shown = clamp01(Math.min(stopElapsedMs, stop.durationMs - stopElapsedMs) / PHOTO_FADE_MS)
  return {
    // Eased out, so it pops rather than slides.
    shown: 1 - ((1 - shown) ** 3),
    zoom: 1 + (PHOTO_GROWTH * clamp01(elapsedMs / (photo.seconds * 1000))),
  }
}

/** Dims the frame and draws the photo card over it; `ctx` is in video units. */
export function drawPhoto(ctx: VideoContext2D, moment: PhotoMoment, options: ShareVideoOptions, size: VideoSize) {
  const { image, crop, caption } = moment.photo
  const { shown, zoom } = getPhotoMotion(moment)
  const source = getCropRect(image.width, image.height, crop)
  const ink = options.backgroundColors.dark

  ctx.save()
  ctx.fillStyle = overlayShadeColor(options, DIM_ALPHA * shown)
  ctx.fillRect(0, 0, size.width, size.height)

  setFont(ctx, CAPTION_WEIGHT, getCaptionFontSize(size), options.fonts.text)
  const layout = layoutPhotoCard(size, source.width / source.height, caption, text => ctx.measureText(text).width)
  const scale = POP_SCALE + ((1 - POP_SCALE) * shown)
  ctx.translate(size.width / 2, size.height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-size.width / 2, -size.height / 2)
  ctx.globalAlpha = shown

  const { card, photo } = layout
  ctx.save()
  ctx.shadowColor = overlayShadeColor(options, SHADOW_ALPHA)
  ctx.shadowBlur = SHADOW_BLUR * canvasScale(ctx, size.width)
  ctx.fillStyle = overlayTextColor(options)
  ctx.fillRect(card.x, card.y, card.width, card.height)
  ctx.restore()

  const width = source.width / zoom
  const height = source.height / zoom
  ctx.drawImage(
    image.source,
    source.x + ((source.width - width) / 2), source.y + ((source.height - height) / 2), width, height,
    photo.x, photo.y, photo.width, photo.height,
  )

  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const { lines, x, y, lineHeight, maxWidth } = layout.caption
  lines.forEach((line, i) => ctx.fillText(line, x, y + (i * lineHeight), maxWidth))
  ctx.restore()
}
