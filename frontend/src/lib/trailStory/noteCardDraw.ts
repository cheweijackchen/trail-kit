import { setFont } from '@/lib/shareVideo/flyover/flyoverStatsText'
import type { Rect } from '@/lib/shareVideo/flyover/labelLayout'
import { MAP_ATTRIBUTION_RESERVE } from '@/lib/shareVideo/flyover/mapAttribution'
import type { ShareVideoOptions, VideoContext2D, VideoLocator } from '@/lib/shareVideo/types'
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import { type MeasureNoteText, type NoteAnchor, type NoteCardBox, chooseBesideSide, placeBesideCard, placeScreenCard } from './noteCardLayout'
import { drawNoteIcon } from './noteIconDraw'
import { getNoteIcon } from './noteIcons'
import { hasNoteText, type TrailNote } from './notes'
import {
  getNoteIconColor, getSubtitleOutline, NOTE_CARD_FILL, NOTE_DESCRIPTION_COLOR, NOTE_INK, NOTE_SHADOW_COLOR, NOTE_WHITE,
} from './noteStyle'

/** Of the icon's square. */
const ICON_RADIUS = 0.25
const ICON_SIZE = 0.64
/** The lines of an icon leave a margin in its grid: drawn this much larger, they fill their box. */
const LINE_ICON_SIZE = 1.2
/** Of the text's size: the outline that lets text without a card read on any map, and its shadow. */
const OUTLINE = 0.16
const SHADOW = 0.25
const DESIGN_SHORT_SIDE = 1080

interface Params {
  note: TrailNote;
  alpha: number;
  /** Text size level 1..5. */
  level: number;
  options: ShareVideoOptions;
  size: VideoSize;
  /** Where its marker is; null = it has none in the picture. */
  marker: { lng: number; lat: number; dx: number; dy: number; clearance: number; } | null;
  /** Where on the screen that place is through the time the card is up: they decide its side. */
  path?: readonly { x: number; y: number; }[];
  locate: VideoLocator;
  occupied?: readonly Rect[];
}

/** `plain` is the text alone, outlined; else it is on a dark card. */
function paint(ctx: VideoContext2D, box: NoteCardBox, note: TrailNote, options: ShareVideoOptions, plain: boolean) {
  const { x, y, width, height, radius, textX, textWidth, icon, lines } = box
  if (!plain) {
    ctx.fillStyle = NOTE_CARD_FILL
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, radius)
    ctx.fill()
  }

  const glyph = getNoteIcon(note.icon)
  if (icon && glyph && note.iconStyle === 'outline') {
    drawNoteIcon(ctx, glyph, x + icon.x + (icon.side / 2), y + icon.y + (icon.side / 2), icon.side * LINE_ICON_SIZE, note.color)
  } else if (icon && glyph) {
    ctx.fillStyle = note.color
    ctx.beginPath()
    ctx.roundRect(x + icon.x, y + icon.y, icon.side, icon.side, icon.side * ICON_RADIUS)
    ctx.fill()
    drawNoteIcon(ctx, glyph, x + icon.x + (icon.side / 2), y + icon.y + (icon.side / 2), icon.side * ICON_SIZE, getNoteIconColor(note.color))
  }

  const colors = {
    subtitle: note.color,
    title: NOTE_WHITE,
    description: plain ? NOTE_WHITE : NOTE_DESCRIPTION_COLOR,
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (const line of lines) {
    setFont(ctx, line.weight, line.size, options.fonts.text)
    ctx.fillStyle = colors[line.role]
    // Glyphs sit off the middle of their line: a line on its own is centered by what is really drawn.
    const ink = lines.length === 1 ? ctx.measureText(line.text) : null
    const shift = ((ink?.actualBoundingBoxAscent ?? 0) - (ink?.actualBoundingBoxDescent ?? 0)) / 2
    const left = x + (line.x ?? textX)
    const maxWidth = line.width ?? textWidth
    if (plain) {
      ctx.save()
      ctx.strokeStyle = line.role === 'subtitle' ? getSubtitleOutline(note.color) : NOTE_INK
      ctx.lineWidth = line.size * OUTLINE
      ctx.lineJoin = 'round'
      ctx.shadowColor = NOTE_SHADOW_COLOR
      ctx.shadowBlur = line.size * SHADOW
      ctx.strokeText(line.text, left, y + line.y + shift, maxWidth)
      ctx.restore()
    }
    ctx.fillText(line.text, left, y + line.y + shift, maxWidth)
  }
}

/** Draws the text card of a note where its display says; returns where, or null when there is nothing to draw. */
export function drawNoteCard(ctx: VideoContext2D, { note, alpha, level, options, size, marker, path = [], locate, occupied }: Params): NoteCardBox | null {
  if (alpha <= 0 || !hasNoteText(note)) {
    return null
  }
  ctx.save()
  const measure: MeasureNoteText = (text, fontSize, weight) => {
    setFont(ctx, weight, fontSize, options.fonts.text)
    return ctx.measureText(text).width
  }
  const params = {
    size,
    content: note,
    level,
    occupied,
    measure,
    cacheKey: options.fonts.text,
  }
  let box: NoteCardBox | null = null
  if (note.display === 'screen') {
    box = placeScreenCard({
      ...params,
      withIcon: !!getNoteIcon(note.icon),
      lineIcon: note.iconStyle === 'outline',
    })
  } else {
    const tip = marker && locate(marker.lng, marker.lat)
    const anchor: NoteAnchor | null = marker && tip && {
      x: tip.x + marker.dx,
      y: tip.y + marker.dy,
      clearance: marker.clearance,
    }
    box = anchor && placeBesideCard({
      ...params,
      anchor,
      ...chooseBesideSide(path.map(point => ({ x: point.x + anchor.x - tip!.x })), size),
    })
    if (box) {
      // The text goes wherever its marker goes, but never over the source line.
      ctx.beginPath()
      ctx.rect(0, 0, size.width, size.height - (MAP_ATTRIBUTION_RESERVE * frameUnit(size, DESIGN_SHORT_SIDE)))
      ctx.clip()
    }
  }
  if (box) {
    ctx.globalAlpha = alpha
    paint(ctx, box, note, options, note.display === 'place')
  }
  ctx.restore()
  return box
}
