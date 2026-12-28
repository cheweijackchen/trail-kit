/** How much room the marker of a note takes, in every style: for its drawing, its clicks and the card beside it. */
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import type { NoteMarkerStyle } from './notes'

/** Lengths are for a frame with a 1080 short side and scale with it. */
export const DESIGN_SHORT_SIDE = 1080
/** Of the round head of a pin. */
const RADIUS = 38
/** Of the sizes 1..7. */
export const LEVEL_SCALES = [0.72, 0.86, 1, 1.18, 1.38, 1.68, 2.05]
/** From the tip up to the middle of the head, in radii, at the least. */
const HEIGHT = 1.65
/** Between the moving point at the place and what is raised above it. */
const POINT_GAP = 2

/** At the middle size; the place is at 0, `lift` and `top` count up from it and `bottom` down. */
const MODEL = {
  lift: 60,
  top: 158,
  bottom: 31,
  halfWidth: 70,
}
/** `lift` is the least the middle is raised; `half` is from the middle to the edge. */
const STICKER = {
  lift: 92,
  half: 66,
  /** The dot on the place. */
  dot: 14,
}
const PATCH = {
  lift: 104,
  half: 70,
  /** The tail: its half width, and how far under the middle it starts. */
  tail: 18,
  neck: 62,
}

/** The head of a pin and how high over its tip it is; the moving point reaches `pointReach` around the tip. */
export function getNotePinShape(size: VideoSize, level: number, pointReach = 0): { radius: number; height: number; } {
  const radius = RADIUS * frameUnit(size, DESIGN_SHORT_SIDE) * (LEVEL_SCALES[level - 1] ?? 1)
  return {
    radius,
    height: Math.max(radius * HEIGHT, radius + pointReach + POINT_GAP),
  }
}

export interface NoteMarkerShape {
  /** Video units per design unit. */
  scale: number;
  /** How high over the place the middle of the marker is, where a card beside it is set. */
  lift: number;
  /** How far it reaches over and under its place. */
  top: number;
  bottom: number;
  halfWidth: number;
  /** How far from its middle a card beside it stays. */
  clearance: number;
  /** Whether a point (from the place) is on the marker; `slack` widens it for fingers. */
  contains: (x: number, y: number, slack: number) => boolean;
}

/** A triangle from the place up to `height`, `halfWidth` wide at either side there. */
function inTail(x: number, y: number, halfWidth: number, height: number): boolean {
  return y <= 0 && y >= -height && Math.abs(x) <= halfWidth * (-y / height)
}

function pinShape(size: VideoSize, level: number, pointReach: number, scale: number): NoteMarkerShape {
  const { radius, height } = getNotePinShape(size, level, pointReach)
  return {
    scale,
    lift: height,
    top: height + radius,
    bottom: 0,
    halfWidth: radius,
    clearance: radius,
    // The head, and the tail narrowing down to the tip.
    contains: (x, y, slack) => Math.hypot(x, y + height) <= Math.max(radius, slack) || inTail(x, y, radius, height),
  }
}

/** It stands on its place, and is drawn over the moving point as that passes. */
function modelShape(scale: number): NoteMarkerShape {
  const [lift, top, bottom, halfWidth] = [MODEL.lift, MODEL.top, MODEL.bottom, MODEL.halfWidth].map(value => value * scale)
  return {
    scale,
    lift,
    top,
    bottom,
    halfWidth,
    clearance: halfWidth,
    contains: (x, y, slack) => Math.hypot(x, y + lift) <= slack || (Math.abs(x) <= halfWidth && y >= -top && y <= bottom),
  }
}

/** Raised so that the moving point stays clear of its lower edge. */
const liftOf = (lift: number, half: number, scale: number, pointReach: number) => Math.max(lift * scale, (half * scale) + pointReach + POINT_GAP)

function stickerShape(scale: number, pointReach: number): NoteMarkerShape {
  const lift = liftOf(STICKER.lift, STICKER.half, scale, pointReach)
  const half = STICKER.half * scale
  const dot = STICKER.dot * scale
  return {
    scale,
    lift,
    top: lift + half,
    bottom: dot,
    halfWidth: half,
    clearance: half,
    // The sticker, and the way down to its dot.
    contains: (x, y, slack) => Math.hypot(x, y + lift) <= Math.max(half, slack)
      || (Math.abs(x) <= dot && y >= -lift && y <= dot),
  }
}

function patchShape(scale: number, pointReach: number): NoteMarkerShape {
  const lift = liftOf(PATCH.lift, PATCH.half, scale, pointReach)
  const half = PATCH.half * scale
  return {
    scale,
    lift,
    top: lift + half,
    bottom: 0,
    halfWidth: half,
    clearance: half,
    contains: (x, y, slack) => Math.hypot(x, y + lift) <= Math.max(half, slack)
      || inTail(x, y, PATCH.tail * scale, lift - (PATCH.neck * scale)),
  }
}

export function getNoteMarkerShape(style: NoteMarkerStyle, size: VideoSize, level: number, pointReach = 0): NoteMarkerShape {
  const scale = frameUnit(size, DESIGN_SHORT_SIDE) * (LEVEL_SCALES[level - 1] ?? 1)
  switch (style) {
    case 'model': return modelShape(scale)
    case 'sticker': return stickerShape(scale, pointReach)
    case 'patch': return patchShape(scale, pointReach)
    default: return pinShape(size, level, pointReach, scale)
  }
}
