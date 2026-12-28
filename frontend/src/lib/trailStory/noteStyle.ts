/** What the markers and text cards of the notes look like: their colors, and how they come and go. */
import type { NoteIconStyle } from './notes'

/** The card's background without its transparency; also the dark icon color. */
export const NOTE_INK = '#2B2724'
export const NOTE_WHITE = '#FFFFFF'
export const NOTE_CARD_FILL = 'rgba(43, 39, 36, 0.86)'
export const NOTE_DESCRIPTION_COLOR = '#EAE7DF'
export const NOTE_SHADOW_COLOR = 'rgba(0, 0, 0, 0.35)'
/** Around the white parts of a marker, which a light note color would swallow. */
export const NOTE_HOLE_EDGE = 'rgba(43, 39, 36, 0.45)'

/** Both are part of the card's display time. */
export const NOTE_CARD_FADE_MS = 300
/** How long the markers take to come once the first travel begins, and to go once the last one is over. */
export const NOTE_MARKER_FADE_MS = 500

/** The edge of the frame the 'screen' cards are set at; not something the user picks. */
export type NoteScreenEdge = 'top' | 'bottom'
export const NOTE_SCREEN_EDGE: NoteScreenEdge = 'top'

/** The colors of the drawings the markers are made of; a note's own color goes with them as it is. */
export const MARKER_ART = {
  shadow: 'rgba(0, 0, 0, 0.32)',
  softShadow: 'rgba(0, 0, 0, 0.3)',
  needleShadow: 'rgba(43, 39, 36, 0.35)',
  /** What a note color is darkened with. */
  deep: '#1B1512',
  cream: '#F6EEDC',
  grass: '#B9C48A',
  grassLight: '#CBD49F',
  rockShade: '#5C6A61',
  rockSide: '#5F6E65',
  rock: '#93A08F',
  rockBack: '#7E8C80',
  snowShade: '#CFDAE0',
  water: '#5FA3C7',
  waterRing: 'rgba(255, 255, 255, 0.8)',
  wall: '#E9D9BC',
  wallShade: '#B99A73',
  door: '#6B4A33',
  window: '#FFE08A',
  chimney: '#7A6A5C',
  wood: '#6B5A4C',
  woodLight: '#8A7461',
  trunk: '#7A5638',
  lens: '#BFE0EA',
  lensDeep: '#4F87A8',
  steel: '#8C8C8C',
  steelEdge: '#5D5D5D',
  shine: 'rgba(255, 255, 255, 0.85)',
  gleam: 'rgba(255, 255, 255, 0.6)',
  coffee: '#5A3A26',
  cameraSide: '#1F1B19',
  cameraFace: '#EDEDED',
} as const

/** `share` of the way from one `#rrggbb` color to another. */
export function mixColor(from: string, to: string, share: number): string {
  return `#${[1, 3, 5].map((i) => {
    const start = parseInt(from.slice(i, i + 2), 16)
    const end = parseInt(to.slice(i, i + 2), 16)
    return Math.round(start + ((end - start) * share)).toString(16).padStart(2, '0')
  }).join('')}`
}

/** WCAG relative luminance of a `#rrggbb` color. */
function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(color.slice(i, i + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return (0.2126 * r) + (0.7152 * g) + (0.0722 * b)
}

/** WCAG contrast ratio of two `#rrggbb` colors, 1..21. */
export function getContrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

/** The color of an icon on `fill`: dark or white, whichever reads better. */
export function getNoteIconColor(fill: string): string {
  return getContrast(fill, NOTE_INK) >= getContrast(fill, NOTE_WHITE) ? NOTE_INK : NOTE_WHITE
}

/** Under this contrast a color can't be told from a white outline. */
const MIN_WHITE_OUTLINE_CONTRAST = 1.25

/** The outline of a subtitle without a card: white, which brings its color out on any map. */
export function getSubtitleOutline(color: string): string {
  return getContrast(color, NOTE_WHITE) >= MIN_WHITE_OUTLINE_CONTRAST ? NOTE_WHITE : NOTE_INK
}

/** How a note's icon is shown in the panel; without an icon the color is always behind. */
export function getNoteSwatchStyle(color: string, iconStyle: NoteIconStyle, icon: string | null): { backgroundColor: string; color: string; } {
  // Lines of a light color need the card's dark surface to be seen.
  return iconStyle === 'outline' && icon !== null
    ? {
      backgroundColor: NOTE_INK,
      color,
    }
    : {
      backgroundColor: color,
      color: getNoteIconColor(color),
    }
}

/** Opacity of a card `elapsedMs` into its `durationMs`. */
export function getNoteCardAlpha(elapsedMs: number, durationMs: number): number {
  return Math.min(1, Math.max(0, Math.min(elapsedMs, durationMs - elapsedMs) / NOTE_CARD_FADE_MS))
}

/** Opacity of the markers of photos and notes at `videoMs`: none in the opening, which ends at `startMs`. */
export function getMarkerEntryAlpha(videoMs: number, startMs: number): number {
  return startMs <= 0 ? 1 : Math.min(1, Math.max(0, (videoMs - startMs) / NOTE_MARKER_FADE_MS))
}

/** Opacity of the markers at `videoMs`, when they begin to go at `fadeStartMs`. */
export function getNoteMarkerAlpha(videoMs: number, fadeStartMs: number): number {
  return Math.min(1, Math.max(0, 1 - ((videoMs - fadeStartMs) / NOTE_MARKER_FADE_MS)))
}
