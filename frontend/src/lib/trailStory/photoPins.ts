/** The markers of the photos on the route: where they stand, what they look like and how long they stay. */
import { canvasScale } from '@/lib/shareVideo/flyover/flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from '@/lib/shareVideo/flyover/flyoverStatsText'
import type { ShareVideoOptions, VideoContext2D, VideoPin } from '@/lib/shareVideo/types'
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import { getCropRect, type Rect } from './photoLayout'
import type { PhotoCrop, PhotoImage } from './photos'
import type { PhotoStop } from './photoTimeline'
import type { TrailSegment } from './segments'
import { measureTrack } from './trackMeasure'

/** Lengths are for a frame with a 1080 short side and scale with it. */
const DESIGN_SHORT_SIDE = 1080
const THUMBNAIL_RADIUS = 46
/** The photo frame's two layers, black inside white. */
const INK_RING = 4
const WHITE_RING = 6
const RADIUS = THUMBNAIL_RADIUS + INK_RING + WHITE_RING
const POINTER_HEIGHT = 21
const POINTER_HALF_WIDTH = 15
/** How far the circle reaches down over the pointer. */
const POINTER_OVERLAP = 4
/** From the tip up to the middle of the circle. */
const CENTER_HEIGHT = POINTER_HEIGHT - POINTER_OVERLAP + RADIUS
const BADGE_RADIUS = 21
const BADGE_BORDER = 4
const BADGE_FONT_SIZE = 23
const SHADOW_ALPHA = 0.4
const SHADOW_BLUR = 14
const SHADOW_DROP = 6
/** Side of a cached thumbnail: sharp for the largest export. */
export const PIN_THUMBNAIL_PX = 192

export interface PhotoPin extends VideoPin {
  /** Video time at which the last photo of the place has been shown. */
  endMs: number;
}

/** The coordinate a share (0..1) of the segment's distance is at. */
export function getRoutePoint(segment: TrailSegment, share: number): { lng: number; lat: number; } {
  const { trackPoints } = segment.route.data
  const { distance, totalM } = measureTrack(segment.route.data)
  const target = share * totalM
  const after = distance.findIndex(meters => meters >= target)
  const i = after < 0 ? trackPoints.length - 1 : Math.max(1, after)
  const from = trackPoints[i - 1] ?? trackPoints[0]
  const to = trackPoints[i] ?? from
  const length = (distance[i] ?? 0) - (distance[i - 1] ?? 0)
  const ratio = length > 0 ? Math.min(1, Math.max(0, (target - distance[i - 1]) / length)) : 0
  return {
    lng: from.lng + ((to.lng - from.lng) * ratio),
    lat: from.lat + ((to.lat - from.lat) * ratio),
  }
}

/** The middle square of what the crop keeps. */
export function getThumbnailRect(width: number, height: number, crop: PhotoCrop): Rect {
  const rect = getCropRect(width, height, crop)
  const side = Math.min(rect.width, rect.height)
  return {
    x: rect.x + ((rect.width - side) / 2),
    y: rect.y + ((rect.height - side) / 2),
    width: side,
    height: side,
  }
}

const thumbnails = new WeakMap<PhotoImage, Map<string, OffscreenCanvas>>()

/** The thumbnail scaled once per picture and crop, so that no frame scales the full photo; null without canvases. */
function getThumbnail(image: PhotoImage, crop: PhotoCrop): OffscreenCanvas | null {
  const byCrop = thumbnails.get(image) ?? new Map<string, OffscreenCanvas>()
  thumbnails.set(image, byCrop)
  const key = `${crop.x} ${crop.y} ${crop.width} ${crop.height}`
  const cached = byCrop.get(key)
  if (cached) {
    return cached
  }
  if (typeof OffscreenCanvas === 'undefined') {
    return null
  }
  const canvas = new OffscreenCanvas(PIN_THUMBNAIL_PX, PIN_THUMBNAIL_PX)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return null
  }
  const { x, y, width, height } = getThumbnailRect(image.width, image.height, crop)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image.source, x, y, width, height, 0, 0, PIN_THUMBNAIL_PX, PIN_THUMBNAIL_PX)
  // Only the crop on screen is kept: dragging the crop would pile them up.
  byCrop.clear()
  byCrop.set(key, canvas)
  return canvas
}

function circle(ctx: VideoContext2D, x: number, y: number, radius: number, color: string) {
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function drawPin(ctx: VideoContext2D, x: number, y: number, stop: PhotoStop, options: ShareVideoOptions, size: VideoSize) {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const [{ image, crop }] = stop.photos
  const white = overlayTextColor(options)
  const black = options.backgroundColors.dark
  const radius = RADIUS * unit
  const centerY = y - (CENTER_HEIGHT * unit)
  const base = y - (POINTER_HEIGHT * unit)

  ctx.save()
  ctx.save()
  const scale = canvasScale(ctx, size.width)
  ctx.shadowColor = overlayShadeColor(options, SHADOW_ALPHA)
  ctx.shadowBlur = SHADOW_BLUR * unit * scale
  ctx.shadowOffsetY = SHADOW_DROP * unit * scale
  ctx.beginPath()
  ctx.moveTo(x - (POINTER_HALF_WIDTH * unit), base)
  ctx.lineTo(x + (POINTER_HALF_WIDTH * unit), base)
  ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fillStyle = white
  ctx.fill()
  circle(ctx, x, centerY, radius, white)
  ctx.restore()
  circle(ctx, x, centerY, (THUMBNAIL_RADIUS + INK_RING) * unit, black)

  ctx.save()
  const inner = THUMBNAIL_RADIUS * unit
  ctx.beginPath()
  ctx.arc(x, centerY, inner, 0, Math.PI * 2)
  ctx.clip()
  const thumbnail = getThumbnail(image, crop)
  const source = thumbnail
    ? {
      x: 0,
      y: 0,
      width: PIN_THUMBNAIL_PX,
      height: PIN_THUMBNAIL_PX,
    }
    : getThumbnailRect(image.width, image.height, crop)
  ctx.drawImage(
    thumbnail ?? image.source,
    source.x, source.y, source.width, source.height,
    x - inner, centerY - inner, 2 * inner, 2 * inner,
  )
  ctx.restore()

  if (stop.photos.length > 1) {
    // On the upper right of the white ring.
    const badgeX = x + radius - ((BADGE_RADIUS - 9) * unit)
    const badgeY = centerY - radius + ((BADGE_RADIUS - 9) * unit)
    circle(ctx, badgeX, badgeY, BADGE_RADIUS * unit, white)
    circle(ctx, badgeX, badgeY, (BADGE_RADIUS - BADGE_BORDER) * unit, black)
    setFont(ctx, 700, BADGE_FONT_SIZE * unit, options.fonts.text)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = white
    ctx.fillText(String(stop.photos.length), badgeX, badgeY)
  }
  ctx.restore()
}

/** The circle of a marker whose tip is at `tip`. */
export function getPinCircle(tip: { x: number; y: number; }, size: VideoSize): { x: number; y: number; radius: number; } {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  return {
    x: tip.x,
    y: tip.y - (CENTER_HEIGHT * unit),
    radius: RADIUS * unit,
  }
}

/** One marker for every place with photos; a place on a segment that is not there has none. */
export function createPhotoPins(
  stops: readonly PhotoStop[],
  segments: readonly TrailSegment[],
  options: ShareVideoOptions,
  size: VideoSize,
): PhotoPin[] {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  return stops.flatMap((stop) => {
    const segment = segments.find(item => item.id === stop.position.segmentId)
    if (!segment) {
      return []
    }
    return [{
      id: stop.photos[0].id,
      ...getRoutePoint(segment, stop.position.share),
      endMs: stop.startMs + stop.durationMs,
      draw: (ctx: VideoContext2D, x: number, y: number) => drawPin(ctx, x, y, stop, options, size),
      contains: (dx: number, dy: number, slack: number) => Math.hypot(dx, dy + (CENTER_HEIGHT * unit)) <= Math.max(RADIUS * unit, slack),
    }]
  })
}
