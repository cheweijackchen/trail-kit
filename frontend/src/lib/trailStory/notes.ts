/** The text notes of a video: what one is, the settings they share, and the time limit they share with the photos. */
import { COLOR_PALETTES } from '@/lib/colorPalettes'
import { type Placeable, type PhotoPosition, PHOTO_STOP_MAX_SECONDS, type TrailPhoto } from './photos'

export const NOTE_SECONDS = {
  min: 3,
  max: 10,
  step: 0.5,
  default: 3,
} as const
/** A card is never shown for less. */
export const NOTE_MIN_SHOWN_SECONDS = 2
/** All notes, placed or not. */
export const NOTE_MAX_COUNT = 30
export const NOTE_MAX_LENGTH = {
  subtitle: 20,
  title: 30,
  description: 100,
} as const

/** Where the card is drawn: across the video, clear of what the template draws, or beside its place. */
export const NOTE_DISPLAYS = ['screen', 'place'] as const
export type NoteDisplay = typeof NOTE_DISPLAYS[number]

/** Slowing down while the card is up, or passing at full speed. */
export const NOTE_PACINGS = ['slow', 'pass'] as const
export type NotePacing = typeof NOTE_PACINGS[number]

/** Share of the full speed. */
export const NOTE_SLOWDOWN_RATES = {
  gentle: 0.3,
  mild: 0.2,
  light: 0.1,
  medium: 0.05,
  strong: 0.02,
} as const
export type NoteSlowdown = keyof typeof NOTE_SLOWDOWN_RATES

/**
 * How a note stands on the map: a map pin, a small model, a cut-out sticker or a sewn patch. A note without an icon is
 * always a pin.
 */
export const NOTE_MARKER_STYLES = ['pin', 'model', 'sticker', 'patch'] as const
export type NoteMarkerStyle = typeof NOTE_MARKER_STYLES[number]

/** Where the color goes: a square behind the icon, or the lines of the icon itself. */
export const NOTE_ICON_STYLES = ['filled', 'outline'] as const
export type NoteIconStyle = typeof NOTE_ICON_STYLES[number]

/** The preset colors of a note: a row out of the retro palette, the first being the default. */
export const NOTE_COLORS = {
  red: COLOR_PALETTES.retro[0],
  orange: COLOR_PALETTES.retro[1],
  yellow: COLOR_PALETTES.retro[2],
  lime: COLOR_PALETTES.retro[3],
  blue: COLOR_PALETTES.retro[6],
} as const

/** How long before the point gets to the place the card comes up, in video time. */
export const NOTE_LEAD_SECONDS = {
  min: 0,
  max: 5,
  step: 0.5,
  default: 2,
} as const

/** A card never comes up earlier than this before the point gets to its place (or to the photo there), in video time. */
export const NOTE_MAX_LEAD_SECONDS = 15

export const NOTE_MARKER_SIZE_LEVELS = {
  min: 1,
  max: 7,
  default: 3,
} as const

export const NOTE_TEXT_SIZE_LEVELS = {
  min: 1,
  max: 5,
  default: 2,
} as const

export interface TrailNote extends Placeable {
  display: NoteDisplay;
  subtitle: string;
  title: string;
  description: string;
  pacing: NotePacing;
  /** Display time of the card. */
  seconds: number;
  /** Id of one of the picked icons, shown in the text card and the panel; null = none. */
  icon: string | null;
  iconStyle: NoteIconStyle;
  /** A CSS hex color. */
  color: string;
}

/** Without any text a note is only its marker on the map: no card, no slowdown, no time. */
export function hasNoteText({ subtitle, title, description }: Pick<TrailNote, 'subtitle' | 'title' | 'description'>): boolean {
  return [subtitle, title, description].some(text => !!text.trim())
}

export type NoteFields = Omit<TrailNote, 'id' | 'position'>
export type NotePatch = Partial<NoteFields>
export type NoteDraft = NotePatch & { position: PhotoPosition | null; }
/** A note being written in the panel: every field, and its place once it has one. */
export type NoteForm = NoteFields & { position: PhotoPosition | null; }
/** Stands for the note being written wherever a note or photo id is taken. */
export const NOTE_DRAFT_ID = 'note-draft'

export const DEFAULT_NOTE_FIELDS: NoteFields = {
  display: 'screen',
  subtitle: '',
  title: '',
  description: '',
  pacing: 'slow',
  seconds: NOTE_SECONDS.default,
  icon: null,
  iconStyle: 'filled',
  color: NOTE_COLORS.red,
}

/** Shared by every note. */
export interface NoteSettings {
  slowdown: NoteSlowdown;
  leadSeconds: number;
  markerSizeLevel: number;
  markerStyle: NoteMarkerStyle;
  textSizeLevel: number;
}

export const DEFAULT_NOTE_SETTINGS: NoteSettings = {
  slowdown: 'medium',
  leadSeconds: NOTE_LEAD_SECONDS.default,
  markerSizeLevel: NOTE_MARKER_SIZE_LEVELS.default,
  markerStyle: 'pin',
  textSizeLevel: NOTE_TEXT_SIZE_LEVELS.default,
}

export type NoteResult =
  | { ok: true; }
  | { ok: false; reason: 'stop-limit' | 'lock-limit' | 'count-limit' | 'incomplete' | 'not-found'; }

export function getSlowdownRate(slowdown: NoteSlowdown): number {
  return NOTE_SLOWDOWN_RATES[slowdown]
}

function clampStep(value: number, { min, max, step, default: fallback }: { min: number; max: number; step: number; default: number; }): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value / step) * step)) : fallback
}

export function clampNoteSeconds(seconds: number): number {
  return clampStep(seconds, NOTE_SECONDS)
}

function cut(text: string, length: number): string {
  return Array.from(text).slice(0, length).join('')
}

/** One line. */
function singleLine(text: string, length: number): string {
  return cut(text.replace(/[\p{Cc}\u2028\u2029]+/gu, ' '), length)
}

/** The fields of `patch`, each within its rules; those that are none of them are dropped. */
export function sanitizeNotePatch(patch: NotePatch): NotePatch {
  const { display, subtitle, title, description, pacing, seconds, icon, iconStyle, color } = patch
  return {
    ...(display !== undefined && NOTE_DISPLAYS.includes(display) && { display }),
    ...(subtitle !== undefined && { subtitle: singleLine(subtitle, NOTE_MAX_LENGTH.subtitle) }),
    ...(title !== undefined && { title: singleLine(title, NOTE_MAX_LENGTH.title) }),
    ...(description !== undefined && { description: cut(description, NOTE_MAX_LENGTH.description) }),
    ...(pacing !== undefined && NOTE_PACINGS.includes(pacing) && { pacing }),
    ...(seconds !== undefined && { seconds: clampNoteSeconds(seconds) }),
    ...(icon !== undefined && { icon }),
    ...(iconStyle !== undefined && NOTE_ICON_STYLES.includes(iconStyle) && { iconStyle }),
    ...(color !== undefined && /^#[\da-f]{6}$/i.test(color) && { color }),
  }
}

export function sanitizeNoteSettings(settings: NoteSettings): NoteSettings {
  const level = (value: number, range: typeof NOTE_MARKER_SIZE_LEVELS | typeof NOTE_TEXT_SIZE_LEVELS) => clampStep(value, {
    ...range,
    step: 1,
  })
  return {
    slowdown: Object.hasOwn(NOTE_SLOWDOWN_RATES, settings.slowdown) ? settings.slowdown : DEFAULT_NOTE_SETTINGS.slowdown,
    leadSeconds: clampStep(settings.leadSeconds, NOTE_LEAD_SECONDS),
    markerSizeLevel: level(settings.markerSizeLevel, NOTE_MARKER_SIZE_LEVELS),
    markerStyle: NOTE_MARKER_STYLES.includes(settings.markerStyle) ? settings.markerStyle : DEFAULT_NOTE_SETTINGS.markerStyle,
    textSizeLevel: level(settings.textSizeLevel, NOTE_TEXT_SIZE_LEVELS),
  }
}

/**
 * Seconds counted against the limit the photos and notes share: the stops of the placed photos and, for every placed
 * note with text that slows the video, the most it can add. It does not depend on where anything is.
 */
export function getExtraSeconds(
  photos: readonly TrailPhoto[],
  notes: readonly TrailNote[] = [],
  slowdown: NoteSlowdown = DEFAULT_NOTE_SETTINGS.slowdown,
): number {
  const lost = 1 - getSlowdownRate(slowdown)
  return photos.reduce((total, photo) => total + (photo.position ? photo.seconds : 0), 0)
    + notes.reduce((total, note) => total + (note.position && note.pacing === 'slow' && hasNoteText(note) ? note.seconds * lost : 0), 0)
}

export function exceedsExtraLimit(
  photos: readonly TrailPhoto[],
  notes: readonly TrailNote[] = [],
  slowdown: NoteSlowdown = DEFAULT_NOTE_SETTINGS.slowdown,
): boolean {
  return getExtraSeconds(photos, notes, slowdown) > PHOTO_STOP_MAX_SECONDS + 1e-9
}
