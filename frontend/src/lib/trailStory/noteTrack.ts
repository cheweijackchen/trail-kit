/** The note track of the timeline: what is drawn for each placed note, and where moving one takes it. */
import type { TrailNote } from './notes'
import { isSamePlace, type PhotoPosition, snapPhotoPosition } from './photos'
import { type PhotoSchedule, type RouteClock, toVideoMs } from './photoTimeline'
import { clampToTravels, type PhotoDragContext } from './photoTrack'

const EPSILON_MS = 1e-3

export interface NoteTrackItem {
  note: TrailNote;
  /** In video time: when its card is up; without a card, when the point gets to its place. */
  startMs: number;
  durationMs: number;
  /** What its slowdown adds to the video. */
  extraMs: number;
  /** Without a card, drawn as a point: too crowded for one, or without text. */
  hidden: boolean;
}

/** One item for every placed note, in playing order. Cards that share a slowdown share its time by their lengths. */
export function getNoteTrackItems(schedule: PhotoSchedule, notes: readonly TrailNote[], clock: RouteClock): NoteTrackItem[] {
  const { cards = [], slows = [] } = schedule
  const slowed = cards.filter(card => card.note.pacing === 'slow')
  const extras = new Map<string, number>()
  for (const zone of slows) {
    const inside = slowed.filter(card => (
      card.startMs >= zone.startMs - EPSILON_MS && card.startMs < zone.startMs + zone.durationMs - EPSILON_MS
    ))
    const total = inside.reduce((sum, card) => sum + card.durationMs, 0)
    for (const card of inside) {
      extras.set(card.note.id, (zone.extraMs * card.durationMs) / total)
    }
  }
  return notes.flatMap((note): NoteTrackItem[] => {
    const card = cards.find(item => item.note.id === note.id)
    if (card) {
      return [{
        note,
        startMs: card.startMs,
        durationMs: card.durationMs,
        extraMs: extras.get(note.id) ?? 0,
        hidden: false,
      }]
    }
    const contentMs = note.position && clock.positionToContentMs(note.position)
    return typeof contentMs === 'number'
      ? [{
        note,
        startMs: toVideoMs(schedule, contentMs),
        durationMs: 0,
        extraMs: 0,
        hidden: true,
      }]
      : []
  }).sort((a, b) => a.startMs - b.startMs)
}

export type NoteDragContext = Omit<PhotoDragContext, 'schedule'> & { notes: readonly TrailNote[]; }

/** The place `contentMs` gives the note `id`, joined with close ones; null when it would stay where it is. */
export function getNoteMovePosition({ photos, notes, segments, clock, travels }: NoteDragContext, id: string, contentMs: number): PhotoPosition | null {
  const current = notes.find(note => note.id === id)?.position
  const target = clock.contentMsToPosition(clampToTravels(travels, contentMs))
  const snapped = current && target && snapPhotoPosition([...photos, ...notes], segments, target, id)
  return snapped && !isSamePlace(snapped, current) ? snapped : null
}

/** Where an arrow key takes the note `id`; a step that would not get it anywhere is taken further. */
export function getNoteStepPosition(context: NoteDragContext, id: string, stepMs: number, endMs: number): PhotoPosition | null {
  const current = context.notes.find(note => note.id === id)?.position
  const fromMs = current && context.clock.positionToContentMs(current)
  if (typeof fromMs !== 'number' || !stepMs) {
    return null
  }
  for (let ms = fromMs + stepMs; ms > -Math.abs(stepMs) && ms < endMs + Math.abs(stepMs); ms += stepMs) {
    const position = getNoteMovePosition(context, id, Math.min(endMs, Math.max(0, ms)))
    const reachedMs = position && context.clock.positionToContentMs(position)
    if (position && typeof reachedMs === 'number' && (reachedMs - fromMs) * stepMs > 0) {
      return position
    }
  }
  return null
}
