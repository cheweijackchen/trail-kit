/** The map pins of the notes on the route, and their badges on the photo markers of the same places. */
import { canvasScale } from '@/lib/shareVideo/flyover/flyoverOverlayKit'
import type { VideoContext2D, VideoPin } from '@/lib/shareVideo/types'
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import type { TrailNote } from './notes'
import { NOTE_HOLE_EDGE, NOTE_SHADOW_COLOR, NOTE_WHITE } from './noteStyle'
import { getPinCircle, getRoutePoint } from './photoPins'
import { groupByPlace, isSamePlace, type PhotoPosition } from './photos'
import type { TrailSegment } from './segments'

/** Lengths are for a frame with a 1080 short side and scale with it. */
const DESIGN_SHORT_SIDE = 1080
/** Of the round head of a pin. */
const RADIUS = 38
/** Of the sizes 1..7. */
const LEVEL_SCALES = [0.72, 0.86, 1, 1.18, 1.38, 1.68, 2.05]
/** Badges on photo markers keep their size up to this level, and grow with the pins past it. */
const BADGE_GROWS_OVER = 5
/** From the tip up to the middle of the head, in radii, at the least. */
const HEIGHT = 1.65
/** Between the moving point at the tip and the head above it. */
const POINT_GAP = 2
/** Of the radius: the white outline, the hole in the head, and its edge. */
const BORDER = 0.13
const HOLE = 0.4
const HOLE_EDGE = 0.07
/** Of the radius of a badge: the head of the pin in it, and how high that is over its point. */
const BADGE_PIN_RADIUS = 0.46
const BADGE_PIN_HEIGHT = 0.75
const BADGE_RADIUS = 28
/** Of the radius of a badge: how far from its middle a click still takes it. */
const BADGE_REACH = 1.4
const SHADOW_BLUR = 12
const SHADOW_DROP = 4

/** The head of a pin and how high over its tip it is; the moving point reaches `pointReach` around the tip. */
export function getNotePinShape(size: VideoSize, level: number, pointReach = 0): { radius: number; height: number; } {
  const radius = RADIUS * frameUnit(size, DESIGN_SHORT_SIDE) * (LEVEL_SCALES[level - 1] ?? 1)
  return {
    radius,
    height: Math.max(radius * HEIGHT, radius + pointReach + POINT_GAP),
  }
}

/** A round head running smoothly into a point at (`x`, `y`). */
function tracePin(ctx: VideoContext2D, x: number, y: number, radius: number, height: number) {
  const headY = y - height
  // The sides leave the head 30 degrees under its middle, along the circle.
  const joinX = radius * Math.cos(Math.PI / 6)
  const joinY = headY + (radius / 2)
  const bendX = joinX - (radius * 0.23)
  const bendY = joinY + (radius * 0.39)
  const nearX = radius * 0.1
  const nearY = y - ((y - joinY) * 0.3)
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.bezierCurveTo(x - nearX, nearY, x - bendX, bendY, x - joinX, joinY)
  ctx.arc(x, headY, radius, (Math.PI * 5) / 6, Math.PI / 6)
  ctx.bezierCurveTo(x + bendX, bendY, x + nearX, nearY, x, y)
  ctx.closePath()
}

/** A white hole, edged so that it also shows on a light color. */
function drawHole(ctx: VideoContext2D, x: number, y: number, radius: number) {
  ctx.fillStyle = NOTE_WHITE
  ctx.strokeStyle = NOTE_HOLE_EDGE
  ctx.lineWidth = radius * HOLE_EDGE
  ctx.beginPath()
  ctx.arc(x, y, radius * HOLE, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
}

function setShadow(ctx: VideoContext2D, size: VideoSize) {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const scale = canvasScale(ctx, size.width)
  ctx.shadowColor = NOTE_SHADOW_COLOR
  ctx.shadowBlur = SHADOW_BLUR * unit * scale
  ctx.shadowOffsetY = SHADOW_DROP * unit * scale
}

/** A map pin whose tip is at (`x`, `y`). */
function drawPin(ctx: VideoContext2D, x: number, y: number, shape: { radius: number; height: number; }, note: TrailNote, size: VideoSize) {
  const { radius, height } = shape
  const border = radius * BORDER
  // Half of the outline is outside the path: its point still ends on the place.
  const tip = y - (border / 2)
  ctx.save()
  ctx.save()
  setShadow(ctx, size)
  ctx.fillStyle = NOTE_WHITE
  tracePin(ctx, x, tip, radius, height - (border / 2))
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = note.color
  ctx.fill()
  ctx.lineWidth = border
  ctx.lineJoin = 'round'
  ctx.strokeStyle = NOTE_WHITE
  ctx.stroke()
  drawHole(ctx, x, y - height, radius)
  ctx.restore()
}

/** A small white pin on a disc of the note's color, for the corner of a photo marker. */
function drawBadge(ctx: VideoContext2D, x: number, y: number, radius: number, note: TrailNote, size: VideoSize) {
  const inner = radius * (1 - BORDER)
  ctx.save()
  ctx.save()
  setShadow(ctx, size)
  ctx.fillStyle = NOTE_WHITE
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = note.color
  ctx.beginPath()
  ctx.arc(x, y, inner, 0, Math.PI * 2)
  ctx.fill()
  const pinRadius = inner * BADGE_PIN_RADIUS
  const pinHeight = inner * BADGE_PIN_HEIGHT
  // The whole pin, head and point, in the middle of the disc.
  const tip = y + ((pinHeight + pinRadius) / 2)
  ctx.fillStyle = NOTE_WHITE
  ctx.strokeStyle = NOTE_HOLE_EDGE
  ctx.lineWidth = pinRadius * HOLE_EDGE
  tracePin(ctx, x, tip, pinRadius, pinHeight)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = note.color
  ctx.beginPath()
  ctx.arc(x, tip - pinHeight, pinRadius * HOLE, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** `draw` at `alpha`. */
function faded(ctx: VideoContext2D, alpha: number, draw: () => void) {
  ctx.save()
  ctx.globalAlpha = alpha
  draw()
  ctx.restore()
}

export interface PlacedPhotoPin {
  pin: VideoPin;
  position: PhotoPosition;
}

/** Where the marker of a note is: from its place on the map, and the room a card beside it leaves. */
export interface NoteMarker {
  lng: number;
  lat: number;
  dx: number;
  dy: number;
  clearance: number;
}

interface Params {
  notes: readonly TrailNote[];
  /** The photo markers standing now. */
  photoPins: readonly PlacedPhotoPin[];
  segments: readonly TrailSegment[];
  /** `getNotePlaces` of the same notes, made once for all frames. */
  places?: readonly NotePlace[];
  size: VideoSize;
  /** Marker size level 1..7. */
  level: number;
  alpha: number;
  /** How far the moving point reaches around its place. */
  pointReach?: number;
  /** The note whose card is up: it stands for its place. */
  activeId?: string;
}

/** The notes of one place, and where that is on the map. */
export interface NotePlace {
  position: PhotoPosition;
  items: TrailNote[];
  point: { lng: number; lat: number; };
}

export function getNotePlaces(notes: readonly TrailNote[], segments: readonly TrailSegment[]): NotePlace[] {
  return groupByPlace(notes, segments.map(segment => segment.id)).map(({ position, items }) => ({
    position,
    items,
    point: getRoutePoint(segments.find(item => item.id === position.segmentId)!, position.share),
  }))
}

export interface NotePins {
  /** The pins of the notes, then the photo pins, then the badges on those. */
  pins: VideoPin[];
  /** By the id of every note of a place that has a marker, shown or not. */
  markers: ReadonlyMap<string, NoteMarker>;
}

/**
 * One marker for every place with notes: a map pin, or a badge on the photo marker where one stands. A place on a
 * segment that is not there has none.
 */
export function arrangeNotePins({
  notes, photoPins, segments, places = getNotePlaces(notes, segments), size, level, alpha, pointReach, activeId,
}: Params): NotePins {
  const notePins: VideoPin[] = []
  const badges: VideoPin[] = []
  const markers = new Map<string, NoteMarker>()
  const shape = getNotePinShape(size, level, pointReach)
  const grown = Math.max(1, (LEVEL_SCALES[level - 1] ?? 1) / LEVEL_SCALES[BADGE_GROWS_OVER - 1])
  const badge = BADGE_RADIUS * grown * frameUnit(size, DESIGN_SHORT_SIDE)
  const circle = getPinCircle({
    x: 0,
    y: 0,
  }, size)
  for (const { position, items, point } of places) {
    const note = items.find(item => item.id === activeId) ?? items[0]
    const onPhoto = photoPins.some(item => isSamePlace(item.position, position))
    // Lower right of the photo's circle.
    const dx = circle.radius * Math.SQRT1_2
    const dy = circle.y + (circle.radius * Math.SQRT1_2)
    if (alpha > 0 && onPhoto) {
      badges.push({
        id: note.id,
        ...point,
        draw: (ctx, x, y) => faded(ctx, alpha, () => drawBadge(ctx, x + dx, y + dy, badge, note, size)),
        contains: (x, y, slack) => Math.hypot(x - dx, y - dy) <= Math.max(badge, Math.min(slack, badge * BADGE_REACH)),
      })
    } else if (alpha > 0) {
      const { radius, height } = shape
      notePins.push({
        id: note.id,
        ...point,
        draw: (ctx, x, y) => faded(ctx, alpha, () => drawPin(ctx, x, y, shape, note, size)),
        // The head, and the tail narrowing down to the tip.
        contains: (x, y, slack) => Math.hypot(x, y + height) <= Math.max(radius, slack)
          || (y <= 0 && y >= -height && Math.abs(x) <= radius * (-y / height)),
      })
    }
    const marker = {
      ...point,
      ...(onPhoto
        ? {
          dx: 0,
          dy: circle.y,
          clearance: Math.max(circle.radius, dx + badge),
        }
        : {
          dx: 0,
          dy: -shape.height,
          clearance: shape.radius,
        }),
    }
    items.forEach(item => markers.set(item.id, marker))
  }
  return {
    pins: [...notePins, ...photoPins.map(({ pin }) => pin), ...badges],
    markers,
  }
}
