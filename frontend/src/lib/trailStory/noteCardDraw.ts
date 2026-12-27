import { setFont } from '@/lib/shareVideo/flyover/flyoverStatsText'
import type { Rect } from '@/lib/shareVideo/flyover/labelLayout'
import type { ShareVideoOptions, VideoContext2D, VideoLocator } from '@/lib/shareVideo/types'
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import { type MeasureNoteText, type NoteAnchor, type NoteCardBox, chooseBesideSide, placeBesideCard, placeScreenCard } from './noteCardLayout'
import { drawNoteIcon } from './noteIconDraw'
import { getNoteIcon } from './noteIcons'
import type { TrailNote } from './notes'
import { getNoteIconColor, getNoteSubtitleColor, NOTE_CARD_FILL, NOTE_DESCRIPTION_COLOR, NOTE_WHITE } from './noteStyle'

/** Of the icon's square. */
const ICON_RADIUS = 0.25
const ICON_SIZE = 0.64
/** Of a frame with a 1080 short side: a card beside its marker fades as the marker gets this near an edge. */
const EDGE_FADE = 120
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

function paint(ctx: VideoContext2D, box: NoteCardBox, note: TrailNote, options: ShareVideoOptions) {
  const { x, y, width, height, radius, textX, textWidth, icon, lines } = box
  ctx.fillStyle = NOTE_CARD_FILL
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fill()

  const glyph = getNoteIcon(note.icon)
  if (icon && glyph) {
    ctx.fillStyle = note.color
    ctx.beginPath()
    ctx.roundRect(x + icon.x, y + icon.y, icon.side, icon.side, icon.side * ICON_RADIUS)
    ctx.fill()
    drawNoteIcon(ctx, glyph, x + icon.x + (icon.side / 2), y + icon.y + (icon.side / 2), icon.side * ICON_SIZE, getNoteIconColor(note.color))
  }

  const colors = {
    subtitle: getNoteSubtitleColor(note.color),
    title: NOTE_WHITE,
    description: NOTE_DESCRIPTION_COLOR,
  }
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  for (const line of lines) {
    setFont(ctx, line.weight, line.size, options.fonts.text)
    ctx.fillStyle = colors[line.role]
    // Glyphs sit off the middle of their line: a line on its own is centered by what is really drawn.
    const ink = lines.length === 1 ? ctx.measureText(line.text) : null
    const shift = ((ink?.actualBoundingBoxAscent ?? 0) - (ink?.actualBoundingBoxDescent ?? 0)) / 2
    ctx.fillText(line.text, x + textX, y + line.y + shift, textWidth)
  }
}

/** Draws the text card of a note where its display says; returns where, or null when there is nothing to draw. */
export function drawNoteCard(ctx: VideoContext2D, { note, alpha, level, options, size, marker, path = [], locate, occupied }: Params): NoteCardBox | null {
  if (alpha <= 0) {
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
  let opacity = alpha
  let box: NoteCardBox | null = null
  if (note.display === 'screen') {
    box = placeScreenCard({
      ...params,
      withIcon: !!getNoteIcon(note.icon),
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
      ...chooseBesideSide(path.map(point => ({
        x: point.x + anchor.x - tip!.x,
        y: point.y + anchor.y - tip!.y,
      })), size),
    })
    if (anchor) {
      const inside = Math.min(anchor.x, size.width - anchor.x, anchor.y, size.height - anchor.y)
      opacity *= Math.min(1, Math.max(0, inside / (EDGE_FADE * frameUnit(size, DESIGN_SHORT_SIDE))))
    }
  }
  if (box) {
    ctx.globalAlpha = opacity
    paint(ctx, box, note, options)
  }
  ctx.restore()
  return box
}
