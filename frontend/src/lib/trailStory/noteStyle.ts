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

/** Text of the subtitle's size needs this much contrast with the card. */
const SUBTITLE_MIN_CONTRAST = 4.5

/** Both are part of the card's display time. */
export const NOTE_CARD_FADE_MS = 300
/** How long the markers take to go once the last travel is over. */
export const NOTE_MARKER_FADE_MS = 500

/** The edge of the frame the 'screen' cards are set at; not something the user picks. */
export type NoteScreenEdge = 'top' | 'bottom'
export const NOTE_SCREEN_EDGE: NoteScreenEdge = 'top'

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

/** The subtitle, and an icon drawn in lines, take the note's color unless that is too dark to read on the card. */
export function getNoteSubtitleColor(color: string): string {
  return getContrast(color, NOTE_INK) >= SUBTITLE_MIN_CONTRAST ? color : NOTE_WHITE
}

/** How a note's icon is shown in the panel; without an icon the color is always behind. */
export function getNoteSwatchStyle(color: string, iconStyle: NoteIconStyle, icon: string | null): { backgroundColor: string; color: string; } {
  // Lines of a light color need the card's dark surface to be seen.
  return iconStyle === 'outline' && icon !== null
    ? {
      backgroundColor: NOTE_INK,
      color: getNoteSubtitleColor(color),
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

/** Opacity of the markers at `videoMs`, when they begin to go at `fadeStartMs`. */
export function getNoteMarkerAlpha(videoMs: number, fadeStartMs: number): number {
  return Math.min(1, Math.max(0, 1 - ((videoMs - fadeStartMs) / NOTE_MARKER_FADE_MS)))
}
