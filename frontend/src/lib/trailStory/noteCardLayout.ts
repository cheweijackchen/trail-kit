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
const LEVEL_SCALES = [1, 1.375, 1.75, 2.125, 2.5]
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
/** An icon in lines has no square around it: what its lines cover, to weigh about as much as the square. */
const LINE_ICON_BOX = 88
/** The widest a card across the frame gets, at the first text size: it widens with the text as far as the frame goes. */
const BOTTOM_WIDTH = 968
/** Beside its place, the longest line, in characters of the description's size: 12 Chinese ones, about 25 Latin ones. */
const BESIDE_LINE_EMS = 12
/** On a portrait frame, where that would not fit between a marker in the middle and the edge at the standard size. */
const BESIDE_LINE_EMS_PORTRAIT = 9
/** Around text with no card under it: room for its outline. */
const PLAIN_PAD = 8
/**
 * With less than this many characters beside the icon, the description goes under it instead, and the title too when
 * it would need a second line there.
 */
const STACK_BELOW_EMS = 12
/** From the sides of the frame. */
const BOTTOM_SIDE = 56
/** Over the source line at the very bottom, and under whatever the template has there. */
const SOURCE_GAP = 24
const AREA_GAP = 24
/** Between a card beside its marker and the marker's head: at least this, and this share of the clearance. */
const MARKER_GAP = 14
const MARKER_GAP_SHARE = 0.4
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
/** Of the width: a marker further right than this has its card on the left. */
const LEFT_FROM = 0.52
/** How many set cards are kept. */
const CACHE_LIMIT = 200
const SHRINK = 0.92
/** Text smaller than this share of its size is too small to read. */
const MIN_SHRINK = 0.7
/** A card at the top shrinks only when it is taller than the frame, and then as far as this. */
const MIN_TOP_SHRINK = 0.5

export type NoteCardContent = Pick<TrailNote, 'subtitle' | 'title' | 'description'>
export type MeasureNoteText = (text: string, size: number, weight: number) => number

export interface NoteCardLine {
  role: NoteTextRole;
  text: string;
  /** Middle of the line, from the top of the card. */
  y: number;
  size: number;
  weight: number;
  /** Where it starts and how wide it may be, when not as the rest of the text. */
  x?: number;
  width?: number;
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

/** How a card is set: `fill` makes it as wide as it may be, `plain` is text alone, with nothing to pad it from. */
interface Style {
  withIcon?: boolean;
  /** The icon is drawn in lines: its box is what they cover, centered on the title. */
  lineIcon?: boolean;
  fill?: boolean;
  plain?: boolean;
  /** Of the description: the rest is cut off and the last line says so. */
  maxDescriptionLines?: number;
}

/** `lines` with the last one ending in an ellipsis that still fits. */
function cutShort(lines: readonly string[], maxWidth: number, width: (text: string) => number): string[] {
  const last = [...lines.at(-1) ?? '']
  while (last.length && width(`${last.join('')}…`) > maxWidth) {
    last.pop()
  }
  return lines.length ? [...lines.slice(0, -1), `${last.join('').trimEnd()}…`] : []
}

/** `setLines`, once for the same card when `cacheKey` says what `measure` measures with. */
function setCard(
  content: NoteCardContent, scale: number, maxWidth: number, style: Style, measure: MeasureNoteText, cacheKey?: string,
): Unplaced {
  if (cacheKey === undefined) {
    return setLines(content, scale, maxWidth, style, measure)
  }
  const key = JSON.stringify([cacheKey, content.subtitle, content.title, content.description, scale, maxWidth, style])
  let card = cardCache.get(key)
  if (!card) {
    if (cardCache.size >= CACHE_LIMIT) {
      cardCache.clear()
    }
    card = setLines(content, scale, maxWidth, style, measure)
    cardCache.set(key, card)
  }
  return card
}

/** The card at `scale`, no wider than `maxWidth`, fitting its text unless it is to fill that. */
function setLines(content: NoteCardContent, scale: number, maxWidth: number, { withIcon, lineIcon, fill, plain, maxDescriptionLines = Infinity }: Style, measure: MeasureNoteText): Unplaced {
  const padX = (plain ? PLAIN_PAD : PAD_X) * scale
  const padY = (plain ? PLAIN_PAD : PAD_Y) * scale
  const side = withIcon ? (lineIcon ? LINE_ICON_BOX : ICON_BOX) * scale : 0
  const textX = padX + (withIcon ? side + (ICON_GAP * scale) : 0)
  const room = Math.max(1, maxWidth - textX - padX)
  const stacked = !!withIcon && room < STACK_BELOW_EMS * TEXT.description.size * scale
  const lines: NoteCardLine[] = []
  let height = padY
  let widest = 0
  for (const role of ['subtitle', 'title', 'description'] as const) {
    const { weight, lineHeight } = TEXT[role]
    const size = TEXT[role].size * scale
    const width = (text: string) => measure(text, size, weight)
    // A description with nothing over it stays beside the icon: the icon is level with the first line.
    const under = stacked && ((role === 'description' && lines.length > 0) || (role === 'title' && width(content.title) > room))
    const lineRoom = under ? Math.max(1, maxWidth - (2 * padX)) : room
    let wrapped = content[role].split('\n').flatMap(part => wrapCaption(part, lineRoom, width))
    if (role === 'description' && wrapped.length > maxDescriptionLines) {
      wrapped = cutShort(wrapped.slice(0, maxDescriptionLines), lineRoom, width)
    }
    if (wrapped.length && under) {
      height = Math.max(height, padY + side)
    }
    if (wrapped.length && (lines.length || under)) {
      height += LINE_GAP * scale
    }
    for (const text of wrapped) {
      lines.push({
        role,
        text,
        y: height + ((size * lineHeight) / 2),
        size,
        weight,
        ...(under && {
          x: padX,
          width: lineRoom,
        }),
      })
      height += size * lineHeight
      widest = Math.max(widest, under ? width(text) - (textX - padX) : width(text))
    }
  }
  // An icon in lines is centered on the first line of the title (of the text, without one), moving the text down where
  // it would stick out on top.
  const beside = lineIcon && withIcon ? lines.filter(line => line.x === undefined) : []
  const title = beside.find(line => line.role === 'title') ?? (content.title.trim() ? undefined : beside[0])
  const shift = title ? Math.max(0, padY + (side / 2) - title.y) : 0
  const iconY = title ? title.y + shift - (side / 2) : padY
  // A title alone is shorter than the icon: the two are centered on each other.
  const spare = title ? 0 : Math.max(0, padY + side - height)
  height = Math.max(height + shift + spare, iconY + side) + padY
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
        y: iconY,
        side,
      },
    }),
    lines: lines.map(line => ({
      ...line,
      y: line.y + shift + (spare / 2),
    })),
  }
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

interface IconParams {
  withIcon: boolean;
  lineIcon?: boolean;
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
export function placeBottomCard({ size, content, level, occupied = [], measure, cacheKey, withIcon, lineIcon }: CardParams & IconParams): NoteCardBox {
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
      const card = setCard(content, scaleOf(size, level) * shrink, width, {
        withIcon,
        lineIcon,
        fill: true,
      }, measure, cacheKey)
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
  const card = setCard(content, scaleOf(size, level) * MIN_SHRINK, full, {
    withIcon,
    lineIcon,
    fill: true,
  }, measure, cacheKey)
  return {
    ...card,
    x: centered.x,
    y: Math.max(0, bottomsOver(lower).at(-1)! - card.height),
  }
}

/**
 * The card across the top of the frame, under what heads it, narrower to pass between columns at the sides. It keeps
 * the text size that was picked: what there is no room for it covers, but never the source line.
 */
export function placeTopCard({ size, content, level, occupied = [], measure, cacheKey, withIcon, lineIcon }: CardParams & IconParams): NoteCardBox {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const gap = AREA_GAP * unit
  const full = Math.min(size.width - (2 * BOTTOM_SIDE * unit), BOTTOM_WIDTH * scaleOf(size, level))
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
  const set = (shrink: number, width: number, maxDescriptionLines?: number) => setCard(content, scaleOf(size, level) * shrink, width, {
    withIcon,
    lineIcon,
    fill: true,
    maxDescriptionLines,
  }, measure, cacheKey)
  for (const { x, width } of spans) {
    const card = set(1, width)
    const y = under(x, card.width)
    if (y + card.height <= floor && isClearOf(occupied, x, y, card)) {
      return {
        ...card,
        x,
        y,
      }
    }
  }
  let shrink = 1
  let card = set(shrink, full)
  while (card.height > floor && shrink > MIN_TOP_SHRINK) {
    shrink = Math.max(MIN_TOP_SHRINK, shrink * SHRINK)
    card = set(shrink, full)
  }
  // At the smallest size and still too tall: the description gives way, the title and subtitle stay.
  let kept = card.lines.filter(line => line.role === 'description').length
  while (card.height > floor && kept > 0) {
    kept--
    card = set(shrink, full, kept)
  }
  return {
    ...card,
    x: centered.x,
    y: Math.max(0, Math.min(under(centered.x, full), floor - card.height)),
  }
}

/** The card of a note shown on the screen, at the edge that is set for all of them. */
export function placeScreenCard({ edge = NOTE_SCREEN_EDGE, ...params }: CardParams & IconParams & { edge?: NoteScreenEdge; }): NoteCardBox {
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
}

/**
 * On which side of its marker a card stays for as long as it is up, from where the marker is through that time
 * (none = not known): the right, unless the marker is mostly right of the middle.
 */
export function chooseBesideSide(points: readonly { x: number; }[], size: VideoSize): BesidePlacement {
  const mean = points.length ? points.reduce((sum, point) => sum + point.x, 0) / points.length : size.width / 2
  return { side: mean > size.width * LEFT_FROM ? 'left' : 'right' }
}

/**
 * The text beside its marker. Its width, lines and side do not depend on where the marker is, and nothing holds it in
 * the frame: it goes wherever the marker goes, out of the picture with it.
 */
export function placeBesideCard({
  size, content, level, measure, cacheKey, anchor, side,
}: CardParams & BesidePlacement & { anchor: NoteAnchor; }): NoteCardBox {
  const unit = frameUnit(size, DESIGN_SHORT_SIDE)
  const scale = scaleOf(size, level)
  const reach = anchor.clearance + Math.max(MARKER_GAP * unit, anchor.clearance * MARKER_GAP_SHARE)
  const lineEms = size.height > size.width ? BESIDE_LINE_EMS_PORTRAIT : BESIDE_LINE_EMS
  const card = setCard(content, scale, ((lineEms * TEXT.description.size) + (2 * PLAIN_PAD)) * scale, { plain: true }, measure, cacheKey)
  return {
    ...card,
    x: side === 'right' ? anchor.x + reach : anchor.x - reach - card.width,
    y: anchor.y - (card.height / 2),
  }
}
