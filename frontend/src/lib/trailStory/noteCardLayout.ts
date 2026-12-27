/** How the text card of a note is set and where it goes in the frame. Lengths are video units. */
import type { Rect } from '@/lib/shareVideo/flyover/labelLayout'
import { MAP_ATTRIBUTION_RESERVE } from '@/lib/shareVideo/flyover/mapAttribution'
import { frameUnit, type VideoSize } from '@/lib/shareVideo/videoSize'
import type { TrailNote } from './notes'
import { NOTE_SCREEN_EDGE, type NoteScreenEdge } from './noteStyle'
import { wrapCaption } from './photoLayout'

/** Lengths are for a frame with a 1080 short side and scale with it. */
const DESIGN_SHORT_SIDE = 1080
/** Of the text sizes 1..5. */
const LEVEL_SCALES = [0.76, 0.88, 1, 1.14, 1.3]
const TEXT = {
  subtitle: {
    size: 31,
    weight: 600,
    lineHeight: 1.35,
  },
  title: {
    size: 46,
    weight: 700,
    lineHeight: 1.3,
  },
  description: {
    size: 33,
    weight: 400,
    lineHeight: 1.5,
  },
} as const
export type NoteTextRole = keyof typeof TEXT
/** At the full text size; they shrink and grow with the text. */
const PAD_X = 40
const PAD_Y = 34
const RADIUS = 32
const LINE_GAP = 6
const ICON_BOX = 104
const ICON_GAP = 32
/** The widest a card gets: at the bottom it always does, beside its place only as far as its text needs. */
const BOTTOM_WIDTH = 968
const BESIDE_WIDTH = 500
/** From the sides of the frame. */
const BOTTOM_SIDE = 56
const BESIDE_SIDE = 24
/** Over the source line at the very bottom, and under whatever the template has there. */
const SOURCE_GAP = 24
const AREA_GAP = 24
const MARKER_GAP = 14
/** Over a card at the top of a frame with nothing there. */
const TOP_MARGIN = 56
/** What is centered above this share of the height heads the frame: a card at the top goes under it. */
const HEADER_UNTIL = 0.3
/** A card at the bottom stays under this share of the height, shrinking its text for that down to `MIN_SHRINK`. */
const BOTTOM_HIGHEST = 0.35
/**
 * What is centered below this share of the height counts as standing in the lower half: the side columns of the 1:1
 * and 16:9 overlays are centered just above the middle.
 */
const LOWER_FROM = 0.45
/** What reaches down past this share of the height is data along the bottom. */
const BOTTOM_DATA = 0.8
/** Of the width of the frame: no narrower than this to pass between the sides. */
const MIN_WIDTH_SHARE = 0.4
const BESIDE_MAX_HEIGHT = 0.35
/** Of the room beside a marker in the middle of the frame: the width of a card there. */
const BESIDE_ROOM_SHARE = 0.85
/** How far before the frame pushes a card onto its marker it starts to move over or under it. */
const BESIDE_EASE = 70
/** Of the width: a marker further right than this has its card on the left. */
const LEFT_FROM = 0.52
/** How many set cards are kept. */
const CACHE_LIMIT = 200
const SHRINK = 0.92
/** Text smaller than this share of its size is too small to read. */
const MIN_SHRINK = 0.7

export type NoteCardContent = Pick<TrailNote, 'subtitle' | 'title' | 'description'>
export type MeasureNoteText = (text: string, size: number, weight: number) => number

export interface NoteCardLine {
  role: NoteTextRole;
  text: string;
  /** Middle of the line, from the top of the card. */
  y: number;
  size: number;
  weight: number;
}

export interface NoteCardBox {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  /** Left edge of the text, from that of the card. */
  textX: number;
  textWidth: number;
  /** The square with the icon, from the card's corner; absent without one. */
  icon?: { x: number; y: number; side: number; };
  lines: NoteCardLine[];
}

type Unplaced = Omit<NoteCardBox, 'x' | 'y'>

const cardCache = new Map<string, Unplaced>()

/** To be called when fonts have loaded: the text measures differently then. */
export function clearNoteCardCache() {
  cardCache.clear()
}

/** `setLines`, once for the same card when `cacheKey` says what `measure` measures with. */
function setCard(
  content: NoteCardContent, scale: number, maxWidth: number, withIcon: boolean, fill: boolean, measure: MeasureNoteText, cacheKey?: string,
): Unplaced {
  if (cacheKey === undefined) {
    return setLines(content, scale, maxWidth, withIcon, fill, measure)
  }
  const key = JSON.stringify([cacheKey, content.subtitle, content.title, content.description, scale, maxWidth, withIcon, fill])
  let card = cardCache.get(key)
  if (!card) {
    if (cardCache.size >= CACHE_LIMIT) {
      cardCache.clear()
    }
    card = setLines(content, scale, maxWidth, withIcon, fill, measure)
    cardCache.set(key, card)
  }
  return card
}

/** The card at `scale`, no wider than `maxWidth`; `fill` makes it that wide, else it fits its text. */
function setLines(content: NoteCardContent, scale: number, maxWidth: number, withIcon: boolean, fill: boolean, measure: MeasureNoteText): Unplaced {
  const padX = PAD_X * scale
  const padY = PAD_Y * scale
  const side = withIcon ? ICON_BOX * scale : 0
  const textX = padX + (withIcon ? side + (ICON_GAP * scale) : 0)
  const room = Math.max(1, maxWidth - textX - padX)
  const lines: NoteCardLine[] = []
  let height = padY
  let widest = 0
  for (const role of ['subtitle', 'title', 'description'] as const) {
    const { weight, lineHeight } = TEXT[role]
    const size = TEXT[role].size * scale
    const width = (text: string) => measure(text, size, weight)
    const wrapped = content[role].split('\n').flatMap(part => wrapCaption(part, room, width))
    if (wrapped.length && lines.length) {
      height += LINE_GAP * scale
    }
    for (const text of wrapped) {
      lines.push({
        role,
        text,
        y: height + ((size * lineHeight) / 2),
        size,
        weight,
      })
      height += size * lineHeight
      widest = Math.max(widest, width(text))
    }
  }
  // A title alone is shorter than the icon: the two are centered on each other.
  const spare = Math.max(0, padY + side - height)
  height += spare + padY
  const textWidth = fill ? room : Math.min(room, widest)
  return {
    width: textX + textWidth + padX,
    height,
    radius: RADIUS * scale,
    textX,
    textWidth,
    ...(withIcon && {
      icon: {
        x: padX,
        y: padY,
        side,
      },
    }),
    lines: lines.map(line => ({
      ...line,
      y: line.y + (spare / 2),
    })),
  }
}

/** The first card from the full size down that is no taller than `maxHeight`, or the smallest one. */
function shrinkToFit(set: (shrink: number) => Unplaced, maxHeight: number): Unplaced {
  let shrink = 1
  let card = set(shrink)
  while (card.height > maxHeight && shrink > MIN_SHRINK) {
    shrink = Math.max(MIN_SHRINK, shrink * SHRINK)
    card = set(shrink)
  }
  return card
}

const scaleOf = (size: VideoSize, level: number) => frameUnit(size, DESIGN_SHORT_SIDE) * (LEVEL_SCALES[level - 1] ?? 1)

interface CardParams {
  size: VideoSize;
  content: NoteCardContent;
  /** Text size level 1..5. */
  level: number;
  /** What the template draws over the map. */
  occupied?: readonly Rect[];
  measure: MeasureNoteText;
  /** What `measure` measures with; absent = nothing is kept. */
  cacheKey?: string;
}

/** Whether nothing in `areas` is in the box from (`x`, `y`). */
function isClearOf(areas: readonly Rect[], x: number, y: number, { width, height }: { width: number; height: number; }): boolean {
  return areas.every(area => area.right <= x || area.left >= x + width || area.bottom <= y || area.top >= y + height)
}

/** A stretch of the width a card can take, as wide as it may be there. */
interface Span {
  x: number;
  width: number;
}

/** As near the middle as it goes between what stands entirely in one half of the frame. */
function spanBetweenSides(areas: readonly Rect[], size: VideoSize, full: number, margin: number, gap: number): Span {
  const from = areas.reduce((edge, { right }) => (right <= size.width / 2 ? Math.max(edge, right + gap) : edge), margin)
  const to = areas.reduce((edge, { left }) => (left >= size.width / 2 ? Math.min(edge, left - gap) : edge), size.width - margin)
  const width = Math.min(full, to - from)
  return {
    x: Math.max(from, Math.min(to - width, (size.width - width) / 2)),
    width,
  }
}

/**
 * The card across the bottom of the frame, clear of the source line and of what the template has in the lower half: as
 * low as it goes above the data across the bottom. To stay in the lower half it first gets past columns at the sides,
 * narrower or off center, then smaller.
 */
export function placeBottomCard({ size, content, level, occupied = [], measure, cacheKey, withIcon }: CardParams & { withIcon: boolean; }): NoteCardBox {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const gap = AREA_GAP * unit
  const full = Math.min(size.width - (2 * BOTTOM_SIDE * unit), BOTTOM_WIDTH * unit)
  const lower = occupied.filter(area => (area.top + area.bottom) / 2 > size.height * LOWER_FROM)
  const centered = {
    x: (size.width - full) / 2,
    width: full,
  }
  const between = spanBetweenSides(lower, size, full, BOTTOM_SIDE * unit, gap)
  const spans = between.width >= size.width * MIN_WIDTH_SHARE && (between.x !== centered.x || between.width !== full)
    ? [centered, between]
    : [centered]
  // Never under the data that runs across the bottom.
  const floor = lower
    .filter(area => area.bottom > size.height * BOTTOM_DATA && area.left < size.width / 2 && area.right > size.width / 2)
    .reduce((lowest, area) => Math.min(lowest, area.top - gap), size.height - ((MAP_ATTRIBUTION_RESERVE + SOURCE_GAP) * unit))
  /** Where a card clear of `areas` can end, lowest first. */
  const bottomsOver = (areas: readonly Rect[]) => [floor, ...areas.map(area => area.top - gap).filter(bottom => bottom < floor).sort((a, b) => b - a)]
  /** The card at `shrink` in the first span that has room for it no higher than `highest`. */
  const fit = (shrink: number, highest: number, areas: readonly Rect[]): NoteCardBox | null => {
    for (const { x, width } of spans) {
      const card = setCard(content, scaleOf(size, level) * shrink, width, withIcon, true, measure, cacheKey)
      const bottom = bottomsOver(areas).find(edge => edge - card.height >= highest && isClearOf(areas, x, edge - card.height, card))
      if (bottom !== undefined) {
        return {
          ...card,
          x,
          y: bottom - card.height,
        }
      }
    }
    return null
  }
  for (let shrink = 1; ; shrink = Math.max(MIN_SHRINK, shrink * SHRINK)) {
    const box = fit(shrink, size.height * BOTTOM_HIGHEST, lower)
    if (box) {
      return box
    }
    if (shrink <= MIN_SHRINK) {
      break
    }
  }
  // No room that low: higher up then, and at the very top of what is there if nothing is free.
  const higher = fit(MIN_SHRINK, 0, occupied)
  if (higher) {
    return higher
  }
  const card = setCard(content, scaleOf(size, level) * MIN_SHRINK, full, withIcon, true, measure, cacheKey)
  return {
    ...card,
    x: centered.x,
    y: Math.max(0, bottomsOver(lower).at(-1)! - card.height),
  }
}

/**
 * The card across the top of the frame, under what heads it and clear of everything else the template draws, narrower
 * between columns at the sides and then smaller. What there is no room for even then it covers, but never the source line.
 */
export function placeTopCard({ size, content, level, occupied = [], measure, cacheKey, withIcon }: CardParams & { withIcon: boolean; }): NoteCardBox {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const gap = AREA_GAP * unit
  const full = Math.min(size.width - (2 * BOTTOM_SIDE * unit), BOTTOM_WIDTH * unit)
  const floor = size.height - ((MAP_ATTRIBUTION_RESERVE + SOURCE_GAP) * unit)
  const header = occupied.filter(area => (area.top + area.bottom) / 2 < size.height * HEADER_UNTIL)
  const centered = {
    x: (size.width - full) / 2,
    width: full,
  }
  const between = spanBetweenSides(occupied.filter(area => !header.includes(area)), size, full, BOTTOM_SIDE * unit, gap)
  const spans = between.width >= size.width * MIN_WIDTH_SHARE && (between.x !== centered.x || between.width !== full)
    ? [centered, between]
    : [centered]
  const under = (x: number, width: number) => header.reduce(
    (y, area) => (area.right > x && area.left < x + width ? Math.max(y, area.bottom + gap) : y),
    TOP_MARGIN * unit,
  )
  for (let shrink = 1; ; shrink = Math.max(MIN_SHRINK, shrink * SHRINK)) {
    for (const { x, width } of spans) {
      const card = setCard(content, scaleOf(size, level) * shrink, width, withIcon, true, measure, cacheKey)
      const y = under(x, card.width)
      if (y + card.height <= floor && isClearOf(occupied, x, y, card)) {
        return {
          ...card,
          x,
          y,
        }
      }
    }
    if (shrink <= MIN_SHRINK) {
      break
    }
  }
  const card = setCard(content, scaleOf(size, level) * MIN_SHRINK, full, withIcon, true, measure, cacheKey)
  return {
    ...card,
    x: centered.x,
    y: Math.max(0, Math.min(under(centered.x, full), floor - card.height)),
  }
}

/** The card of a note shown on the screen, at the edge that is set for all of them. */
export function placeScreenCard({ edge = NOTE_SCREEN_EDGE, ...params }: CardParams & { withIcon: boolean; edge?: NoteScreenEdge; }): NoteCardBox {
  return edge === 'top' ? placeTopCard(params) : placeBottomCard(params)
}

export interface NoteAnchor {
  /** Middle of the marker. */
  x: number;
  y: number;
  /** How far from it the card stays, to either side. */
  clearance: number;
}

export interface BesidePlacement {
  side: 'left' | 'right';
  /** Where the card goes when the frame pushes it onto its marker. */
  lift: 'above' | 'below';
}

/**
 * On which side of its marker a card stays for as long as it is up, from where the marker is through that time
 * (none = not known): the right, unless the marker is mostly right of the middle.
 */
export function chooseBesideSide(points: readonly { x: number; y: number; }[], size: VideoSize): BesidePlacement {
  const mean = (values: number[], fallback: number) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : fallback)
  return {
    side: mean(points.map(point => point.x), size.width / 2) > size.width * LEFT_FROM ? 'left' : 'right',
    lift: mean(points.map(point => point.y), size.height) > size.height / 2 ? 'above' : 'below',
  }
}

const smoothstep = (value: number) => {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - (2 * t))
}

/**
 * The card beside its marker. Its width, lines and side do not depend on where the marker is, so it only follows it:
 * held inside the frame, and sliding over or under the marker where that would put it on the marker's head. Null when
 * the marker is not inside the frame.
 */
export function placeBesideCard({
  size, content, level, occupied = [], measure, cacheKey, anchor, side, lift,
}: CardParams & BesidePlacement & { anchor: NoteAnchor; }): NoteCardBox | null {
  if (!(anchor.x >= 0 && anchor.x <= size.width && anchor.y >= 0 && anchor.y <= size.height)) {
    return null
  }
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const margin = BESIDE_SIDE * unit
  const gap = MARKER_GAP * unit
  const reach = anchor.clearance + gap
  // Some short of the room beside a marker in the middle, so that it can move a little before the card is pushed.
  const widest = Math.min(BESIDE_WIDTH * scaleOf(size, level), ((size.width / 2) - margin - reach) * BESIDE_ROOM_SHARE)
  const card = shrinkToFit(
    shrink => setCard(content, scaleOf(size, level) * shrink, widest, false, false, measure, cacheKey),
    size.height * BESIDE_MAX_HEIGHT,
  )
  const right = side === 'right'
  const x = Math.max(margin, Math.min(size.width - margin - card.width, right ? anchor.x + reach : anchor.x - reach - card.width))
  // How far the marker is past where the card still fits beside it.
  const past = right
    ? anchor.x - (size.width - margin - card.width - reach)
    : margin + card.width + reach - anchor.x
  const ease = BESIDE_EASE * unit
  // All the way by the time the card would touch the head.
  const lifted = smoothstep((past + ease) / (ease + gap))

  const lowest = size.height - ((MAP_ATTRIBUTION_RESERVE + SOURCE_GAP) * unit) - card.height
  // What the template has at the top and the bottom of that half: the same all through, unlike the card's own place.
  const own = occupied.filter(area => (right ? area.right > size.width / 2 : area.left < size.width / 2))
  const middleOf = (area: Rect) => (area.top + area.bottom) / 2
  const top = own.filter(area => middleOf(area) < size.height * HEADER_UNTIL)
    .reduce((edge, area) => Math.max(edge, area.bottom + (AREA_GAP * unit)), margin)
  const bottom = own.filter(area => middleOf(area) > size.height * (1 - HEADER_UNTIL))
    .reduce((edge, area) => Math.min(edge, area.top - (AREA_GAP * unit) - card.height), lowest)
  const beside = Math.max(Math.min(top, bottom), Math.min(bottom, anchor.y - (card.height / 2)))
  const away = lift === 'above' ? anchor.y - reach - card.height : anchor.y + reach
  const y = beside + ((Math.max(margin, Math.min(lowest, away)) - beside) * lifted)
  return {
    ...card,
    x,
    y,
  }
}
