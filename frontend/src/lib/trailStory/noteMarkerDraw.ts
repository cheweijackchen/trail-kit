/** Draws the marker of a note that shows its icon: a small model, a cut-out sticker or a sewn patch. */
import type { VideoContext2D } from '@/lib/shareVideo/types'
import { paintNoteIcon } from './noteIconDraw'
import { type NoteIcon, OPEN_NOTE_ICON_IDS } from './noteIcons'
import { ellipsePath, MODEL_BASE, type ModelPaint, type ModelShape, NOTE_MODELS } from './noteMarkerModels'
import type { NoteMarkerShape } from './noteMarkerShape'
import type { NoteMarkerStyle } from './notes'
import { getContrast, getNoteIconColor, MARKER_ART as ART, mixColor, NOTE_INK, NOTE_WHITE } from './noteStyle'

/** A patch this light takes a plain dark icon: the contrast with black of a luminance of 0.5. */
const LIGHT_PATCH_CONTRAST = 11

// Path2D is a browser API: built on the first draw, and kept.
const paths = new Map<string, Path2D>()

function pathOf(d: string): Path2D {
  const built = paths.get(d) ?? new Path2D(d)
  paths.set(d, built)
  return built
}

function fillPath(ctx: VideoContext2D, d: string, color: string) {
  ctx.fillStyle = color
  ctx.fill(pathOf(d))
}

function strokePath(ctx: VideoContext2D, d: string, color: string, width: number) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke(pathOf(d))
}

function drawShapes(ctx: VideoContext2D, shapes: readonly ModelShape[], color: string) {
  const shades: Record<string, string> = {
    main: color,
    dark: mixColor(color, ART.deep, 0.32),
    light: mixColor(color, NOTE_WHITE, 0.28),
  }
  const paint = (value: ModelPaint) => shades[value] ?? value
  for (const { d, fill, stroke, width = 1 } of shapes) {
    if (fill) {
      fillPath(ctx, d, paint(fill))
    }
    if (stroke) {
      strokePath(ctx, d, paint(stroke), width)
    }
  }
}

interface Cutout {
  y: number;
  side: number;
  /** Of the white edge, on the icon's grid. */
  edge: number;
}

/**
 * The white backing of an icon, and on it the icon in its color and ink lines. The backing has no holes in any icon;
 * the color fills only closed ones.
 */
function drawCutout(ctx: VideoContext2D, icon: NoteIcon, color: string, { y, side, edge }: Cutout) {
  const fill = !OPEN_NOTE_ICON_IDS.has(icon.id)
  const paint = (ink: string, width: number, filled = false) => paintNoteIcon(ctx, icon, {
    x: 0,
    y,
    side,
    color: ink,
    width,
    fill: filled,
  })
  paint(NOTE_WHITE, edge, true)
  if (fill) {
    paint(color, 1.9, true)
    paint(NOTE_INK, 1.5)
  } else {
    // Lines only: the color runs inside an ink outline.
    paint(NOTE_INK, 3.4)
    paint(color, 1.5)
  }
}

/** The icon as a thick slab standing on the board, for those without a model. */
function drawSlab(ctx: VideoContext2D, icon: NoteIcon, color: string) {
  const [y, side, edge] = [-70, 104, 5.4]
  const depth = mixColor(color, ART.deep, 0.32)
  for (const offset of [9, 6, 3]) {
    paintNoteIcon(ctx, icon, {
      x: offset,
      y: y - (offset / 2),
      side,
      color: depth,
      width: edge,
      fill: true,
    })
  }
  drawCutout(ctx, icon, color, {
    y,
    side,
    edge,
  })
}

function drawModel(ctx: VideoContext2D, icon: NoteIcon, color: string) {
  drawShapes(ctx, MODEL_BASE, color)
  const model = NOTE_MODELS[icon.id]
  if (model) {
    drawShapes(ctx, model, color)
  } else {
    drawSlab(ctx, icon, color)
  }
}

/** `lift` is how high the middle of the sticker is, in design units. */
function drawSticker(ctx: VideoContext2D, icon: NoteIcon, color: string, lift: number) {
  const [side, edge] = [118, 6.2]
  // The dot on the place.
  fillPath(ctx, ellipsePath(0, 4, 17, 7), ART.shadow)
  fillPath(ctx, ellipsePath(0, 0, 11), color)
  strokePath(ctx, ellipsePath(0, 0, 11), NOTE_WHITE, 5)
  ctx.translate(0, -lift)
  ctx.rotate((-6 * Math.PI) / 180)
  paintNoteIcon(ctx, icon, {
    x: 3,
    y: 7,
    side,
    color: ART.softShadow,
    width: edge,
    fill: true,
    asOne: true,
  })
  drawCutout(ctx, icon, color, {
    y: 0,
    side,
    edge,
  })
}

/** Two ridges across the foot of the round field. */
function drawRidges(ctx: VideoContext2D, color: string) {
  const dark = mixColor(color, ART.deep, 0.35)
  const field = ellipsePath(0, 0, 57)
  ctx.save()
  ctx.clip(pathOf(field))
  fillPath(ctx, field, color)
  fillPath(ctx, 'M-70 34L-40 12L-18 28L10 4L34 26L48 16L70 34V70H-70Z', mixColor(color, dark, 0.55))
  fillPath(ctx, 'M-70 46L-30 30L4 46L36 32L70 48V70H-70Z', dark)
  ctx.restore()
}

/** Dark on a light patch; elsewhere cream with a dark edge. */
function drawPatchIcon(ctx: VideoContext2D, icon: NoteIcon, color: string) {
  const paint = (ink: string, width: number) => paintNoteIcon(ctx, icon, {
    x: 0,
    y: -3,
    side: 70,
    color: ink,
    width,
  })
  if (getNoteIconColor(color) === NOTE_INK && getContrast(color, '#000000') > LIGHT_PATCH_CONTRAST) {
    paint(NOTE_INK, 2.3)
    return
  }
  paint(mixColor(color, ART.deep, 0.35), 4.6)
  paint(ART.cream, 2.2)
}

/** `lift` as in `drawSticker`. */
function drawPatch(ctx: VideoContext2D, icon: NoteIcon, color: string, lift: number) {
  fillPath(ctx, ellipsePath(0, 0, 18, 7), ART.shadow)
  // The tail, from under the round part down to the place.
  fillPath(ctx, `M-18 ${62 - lift}L0 0L18 ${62 - lift}Z`, ART.cream)
  ctx.translate(0, -lift)
  fillPath(ctx, ellipsePath(2, 7, 70), ART.softShadow)
  fillPath(ctx, ellipsePath(0, 0, 70), ART.cream)
  // The stitches.
  ctx.save()
  ctx.setLineDash([7, 5])
  strokePath(ctx, ellipsePath(0, 0, 64), mixColor(color, ART.deep, 0.35), 2.6)
  ctx.restore()
  drawRidges(ctx, color)
  drawPatchIcon(ctx, icon, color)
}

export type IconMarkerStyle = Exclude<NoteMarkerStyle, 'pin'>

interface Marker {
  style: IconMarkerStyle;
  icon: NoteIcon;
  color: string;
  shape: NoteMarkerShape;
}

/** The marker of a note standing on its place at (`x`, `y`). */
export function drawIconMarker(ctx: VideoContext2D, x: number, y: number, { style, icon, color, shape }: Marker) {
  const lift = shape.lift / shape.scale
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(shape.scale, shape.scale)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (style === 'model') {
    drawModel(ctx, icon, color)
  } else if (style === 'sticker') {
    drawSticker(ctx, icon, color, lift)
  } else {
    drawPatch(ctx, icon, color, lift)
  }
  ctx.restore()
}
