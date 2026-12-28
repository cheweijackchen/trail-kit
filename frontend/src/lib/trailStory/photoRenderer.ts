import { getMarkerReach } from '@/lib/shareVideo/flyover/markerDraw'
import type { ShareVideoOptions, VideoForeground, VideoFrameRenderer, VideoStage } from '@/lib/shareVideo/types'
import type { VideoSize } from '@/lib/shareVideo/videoSize'
import { drawNoteCard } from './noteCardDraw'
import { clearNoteCardCache } from './noteCardLayout'
import { arrangeNotePins, faded, getNotePlaces, type NoteMarker } from './notePins'
import { DEFAULT_NOTE_SETTINGS, type NoteSettings, type TrailNote } from './notes'
import { getMarkerEntryAlpha, getNoteCardAlpha, getNoteMarkerAlpha } from './noteStyle'
import { getNoteCardAt } from './noteTimeline'
import { CAPTION_WEIGHT, drawPhoto } from './photoDraw'
import type { Rect } from './photoLayout'
import { createPhotoPins, getPinCircle } from './photoPins'
import type { CaptionPlacement, PhotoPosition } from './photos'
import { type PhotoMoment, type PhotoSchedule, toVideoMoment, toVideoMs } from './photoTimeline'
import type { TrailSegment } from './segments'

/** Of the time a card is up: how many moments its side is decided from. */
const PATH_SAMPLES = 8
/** Around the place of a note being written, which has no card time yet. */
const DRAFT_SPAN_MS = 2500

// Set text is kept between frames; a font arriving later measures differently.
if (typeof document !== 'undefined') {
  document.fonts?.addEventListener?.('loadingdone', clearNoteCardCache)
}

/** Caption glyphs may not be loaded yet (CJK fonts come in slices); a failure only means a fallback font. */
export async function loadCaptionFonts({ stops }: PhotoSchedule, family: string): Promise<void> {
  const text = stops.flatMap(stop => stop.photos.map(photo => photo.caption)).join('')
  if (text && typeof document !== 'undefined' && document.fonts) {
    await document.fonts.load(`${CAPTION_WEIGHT} 32px ${family}`, text).catch((error: unknown) => console.error(error))
  }
}

/** The same for the text cards of the notes, in every weight they are set in. */
export async function loadNoteFonts(notes: readonly TrailNote[], family: string): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) {
    return
  }
  await Promise.all(([[600, 'subtitle'], [700, 'title'], [400, 'description']] as const).map(async ([weight, field]) => {
    const text = notes.map(note => note[field]).join('')
    if (text) {
      await document.fonts.load(`${weight} 32px ${family}`, text).catch((error: unknown) => console.error(error))
    }
  }))
}

interface Video {
  options: ShareVideoOptions;
  size: VideoSize;
  /** The routes the places of the photos are on; absent = no markers on the route. */
  segments?: readonly TrailSegment[];
  /** A marker stays after its photos have been shown. */
  keepPins?: boolean;
  captionPlacement?: CaptionPlacement;
  /** The placed notes. */
  notes?: readonly TrailNote[];
  noteSettings?: Pick<NoteSettings, 'markerSizeLevel' | 'markerStyle' | 'textSizeLevel'>;
  /** Content time at which the first travel begins, where all markers come up; absent = they are there from the start. */
  travelStartMs?: number;
  /** Content time at which the last travel ends, where the markers of the notes go; absent = they stay. */
  travelEndMs?: number;
  /** A note being written, shown whatever the time; for the preview only. */
  draft?: TrailNote | null;
  /** Content time at which the moving point passes a place. */
  getPlaceMs?: (position: PhotoPosition) => number | null;
}

/**
 * The renderer in video time: the given one runs on content time, the markers of the photos and notes are drawn on its
 * map, the photos and text cards over its overlay (under the source line). Without a placed photo or note it is the
 * given renderer itself.
 */
export function withPhotos(
  renderer: VideoFrameRenderer,
  schedule: PhotoSchedule,
  {
    options, size, segments = [], keepPins = false, captionPlacement,
    notes = [], noteSettings = DEFAULT_NOTE_SETTINGS, travelStartMs = 0, travelEndMs, draft = null, getPlaceMs,
  }: Video,
): VideoFrameRenderer {
  const shownNotes = draft ? [...notes.filter(note => note.id !== draft.id), draft] : notes
  if (!schedule.stops.length && !schedule.slows?.length && !schedule.cards?.length && !shownNotes.length) {
    return renderer
  }
  const pins = createPhotoPins(schedule.stops, segments, options, size)
  const photoPlaces = new Map(schedule.stops.map(stop => [stop.photos[0].id, stop.position]))
  const placed = (list: typeof pins) => list.map(pin => ({
    pin,
    position: photoPlaces.get(pin.id)!,
  }))
  const notePlaces = getNotePlaces(shownNotes, segments)
  const entryMs = toVideoMs(schedule, travelStartMs)
  const fadeStartMs = travelEndMs === undefined || travelEndMs >= schedule.contentDurationMs
    ? Infinity
    : toVideoMs(schedule, travelEndMs, { after: true })
  /** The card of a photo or a note in the last stage draw, which covers the pins under it. */
  let card: { rect: Rect; stage: VideoStage; } | null = null
  const at = (videoMs: number) => {
    const clamped = Math.min(schedule.durationMs, Math.max(0, videoMs))
    const moment = toVideoMoment(schedule, clamped)
    const { contentMs } = moment
    // The draft is what is being looked at: no photo over it.
    const photo = draft ? null : moment.photo
    const due = draft ? null : getNoteCardAt(schedule, clamped)
    const note = draft
      ? {
        note: draft,
        alpha: 1,
      }
      : due && {
        note: due.note,
        alpha: getNoteCardAlpha(clamped - due.startMs, due.durationMs),
      }
    // By video time: content time stands still while the photos are up.
    const entryAlpha = draft ? 1 : getMarkerEntryAlpha(clamped, entryMs)
    const standing = (entryAlpha > 0 ? pins : [])
      .filter(pin => keepPins || clamped < pin.endMs)
      .map(pin => (entryAlpha < 1
        ? {
          ...pin,
          draw: (...[ctx, x, y]: Parameters<typeof pin.draw>) => faded(ctx, entryAlpha, () => pin.draw(ctx, x, y)),
        }
        : pin))
    const arrange = (photoPins: typeof pins) => arrangeNotePins({
      notes: shownNotes,
      photoPins: placed(photoPins),
      segments,
      places: notePlaces,
      size,
      level: noteSettings.markerSizeLevel,
      alpha: Math.min(entryAlpha, draft ? 1 : getNoteMarkerAlpha(clamped, fadeStartMs)),
      pointReach: getMarkerReach(options.markerStyle, options.markerScale),
      activeId: note?.note.id,
      markerStyle: noteSettings.markerStyle,
    })
    const all = arrange(standing)
    /** Without the one its card is out of. */
    const others = photo ? arrange(standing.filter(pin => pin.id !== photo.stop.photos[0].id)) : all
    return {
      contentMs,
      photo,
      note,
      /** The video times the card is up for. */
      cardTimes: due && {
        startMs: due.startMs,
        durationMs: due.durationMs,
      },
      all,
      others,
    }
  }
  /**
   * Where the place of a marker is on the screen while its card is up. It comes from the camera alone, never from what
   * was drawn before, so the preview and the export take the same side.
   */
  const pathOf = (marker: NoteMarker, note: TrailNote, times: { startMs: number; durationMs: number; } | null) => {
    const { screenPointAt } = renderer
    if (note.display !== 'place' || !screenPointAt) {
      return []
    }
    const placeMs = times ? null : note.position && getPlaceMs?.(note.position)
    if (!times && (placeMs === null || placeMs === undefined)) {
      return []
    }
    return Array.from({ length: PATH_SAMPLES + 1 }, (_, i) => i / PATH_SAMPLES).flatMap((share) => {
      const contentMs = times
        ? toVideoMoment(schedule, times.startMs + (times.durationMs * share)).contentMs
        : placeMs! + (DRAFT_SPAN_MS * ((2 * share) - 1))
      const point = screenPointAt(contentMs, marker.lng, marker.lat)
      return point && point.x >= 0 && point.x <= size.width && point.y >= 0 && point.y <= size.height ? [point] : []
    })
  }
  /** The photo, coming out of the marker of its place. */
  const foregroundOf = (photo: PhotoMoment, onDrawn?: (rect: Rect) => void): VideoForeground => (ctx, locate) => {
    const pin = pins.find(item => item.id === photo.stop.photos[0].id)
    const tip = pin && locate(pin.lng, pin.lat)
    const origin = tip ? getPinCircle(tip, size) : null
    const rect = drawPhoto(ctx, photo, options, size, origin, captionPlacement)
    onDrawn?.(rect)
  }
  /** The text card, beside the marker or across the top of the frame. */
  const noteForegroundOf = (
    { note, alpha }: { note: TrailNote; alpha: number; },
    marker: NoteMarker | null,
    times: { startMs: number; durationMs: number; } | null,
    onDrawn?: (rect: Rect) => void,
  ): VideoForeground => (ctx, locate, occupied) => {
    const rect = drawNoteCard(ctx, {
      note,
      alpha,
      level: noteSettings.textSizeLevel,
      options,
      size,
      marker,
      path: marker ? pathOf(marker, note, times) : [],
      locate,
      occupied: occupied?.(),
    })
    if (rect) {
      onDrawn?.(rect)
    }
  }
  const cardOf = ({ photo, note, cardTimes, all }: ReturnType<typeof at>, onDrawn?: (rect: Rect) => void): VideoForeground | undefined => {
    if (photo) {
      return foregroundOf(photo, onDrawn)
    }
    return note ? noteForegroundOf(note, all.markers.get(note.note.id) ?? null, cardTimes, onDrawn) : undefined
  }
  const { drawStage, prepareFrame, viewAt, viewValuesAt, viewCameraAt, stagePinAt } = renderer
  return {
    ...renderer,
    durationMs: schedule.durationMs,
    drawFrame(ctx, tMs) {
      const moment = at(tMs)
      renderer.drawFrame(ctx, moment.contentMs, cardOf(moment), moment.others.pins)
    },
    ...(drawStage && {
      drawStage: (ctx, tMs, stage) => {
        const moment = at(tMs)
        const { contentMs, photo, all, others } = moment
        card = null
        // A free or adjusted view draws no card, so its marker stays.
        const withCard = !!photo && !stage.view && !stage.adjust
        return drawStage(ctx, contentMs, {
          ...stage,
          pins: withCard ? others.pins : all.pins,
          foreground: cardOf(moment, (rect) => {
            card = {
              rect,
              stage,
            }
          }),
        })
      },
    }),
    ...(stagePinAt && {
      stagePinAt: (x, y, slack) => {
        if (card) {
          const { rect, stage } = card
          const unitX = (((x * stage.width) - stage.frame.x) / stage.frame.width) * size.width
          const unitY = (((y * stage.height) - stage.frame.y) / stage.frame.height) * size.height
          if (unitX >= rect.x && unitX <= rect.x + rect.width && unitY >= rect.y && unitY <= rect.y + rect.height) {
            return null
          }
        }
        return stagePinAt(x, y, slack)
      },
    }),
    ...(prepareFrame && {
      prepareFrame: async (tMs) => {
        await loadCaptionFonts(schedule, options.fonts.text)
        await loadNoteFonts(shownNotes, options.fonts.text)
        await prepareFrame(at(tMs).contentMs)
      },
    }),
    ...(viewAt && { viewAt: tMs => viewAt(at(tMs).contentMs) }),
    ...(viewValuesAt && { viewValuesAt: (tMs, orbit, current) => viewValuesAt(at(tMs).contentMs, orbit, current) }),
    ...(viewCameraAt && { viewCameraAt: (tMs, views) => viewCameraAt(at(tMs).contentMs, views) }),
  }
}
