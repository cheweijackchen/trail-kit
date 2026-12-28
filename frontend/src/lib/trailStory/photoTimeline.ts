/**
 * Two clocks. "Content time" is the video without photos and notes: every part of the engine runs on it. "Video time"
 * adds the stops for the photos, during which content time stands still, and the slowdowns for the notes, during which
 * it runs slower; the playbar, the length and the export use it.
 */
import type { TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { DEFAULT_NOTE_SETTINGS, getSlowdownRate, hasNoteText, type NoteSlowdown, type TrailNote } from './notes'
import { getSlowElapsedMs, getSlowLostMs, layoutNoteWindow, type NoteCard, type SlowShape, type WindowGroup } from './noteTimeline'
import { groupByPlace, groupPhotos, isSamePlace, type PhotoPosition, type TrailPhoto } from './photos'
import type { PlaybarSection, TrailElevationProfile } from './playbar'
import { getTrailTimeline, resolveSegmentsTravelPacing, type TrailSegment } from './segments'
import type { TrailStoryTimelineParts } from './settings'

/** Times that are the same moment can differ by rounding. */
const ROUNDING_MS = 1e-6

export interface RouteClockParams {
  segments: readonly TrailSegment[];
  /** Content time. */
  durationMs: number;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
}

/** Where the moving point is when, in content time. */
export interface RouteClock {
  /** When the point first gets there; null for a segment that is not there. */
  positionToContentMs: (position: PhotoPosition) => number | null;
  /** The place a photo put at `contentMs` gets: the intro is the first start, a transition the end before it. */
  contentMsToPosition: (contentMs: number) => PhotoPosition | null;
}

export interface PhotoStop {
  position: PhotoPosition;
  photos: readonly TrailPhoto[];
  /** Where the content stands still. */
  contentMs: number;
  /** In video time. */
  startMs: number;
  durationMs: number;
}

export interface SlowZone extends SlowShape {
  /** Content time at which it begins. */
  contentMs: number;
  /** In video time. */
  startMs: number;
  /** What it adds to the video. */
  extraMs: number;
}

export interface PhotoSchedule {
  contentDurationMs: number;
  /** Video time: the content plus every stop and slowdown. */
  durationMs: number;
  /** In playing order. */
  stops: readonly PhotoStop[];
  /** In playing order; absent without notes, like the two below. */
  slows?: readonly SlowZone[];
  /** When every text card shown is up, in video time and playing order. */
  cards?: readonly NoteCard[];
  /** Notes too close together for their cards to be shown; they do not slow the video either. */
  hiddenNoteIds?: readonly string[];
}

/** The photo on screen. */
export interface PhotoMoment {
  stop: PhotoStop;
  photo: TrailPhoto;
  /** Which of the stop's photos. */
  index: number;
  /** Since this photo came up. */
  elapsedMs: number;
  stopElapsedMs: number;
}

export interface VideoMoment {
  contentMs: number;
  photo: PhotoMoment | null;
}

export function createRouteClock({ segments, durationMs, timelineParts, travelPacing }: RouteClockParams): RouteClock {
  const travels: TimeRange[] = segments.length ? getTrailTimeline(segments, durationMs, timelineParts).travels : []
  const mode = resolveSegmentsTravelPacing(travelPacing, segments)
  const pacings = new Map<number, ReturnType<typeof createTravelPacing>>()
  const pacingOf = (i: number) => {
    const pacing = pacings.get(i) ?? createTravelPacing(segments[i].route.data, mode)
    pacings.set(i, pacing)
    return pacing
  }
  return {
    positionToContentMs({ segmentId, share }) {
      const i = segments.findIndex(segment => segment.id === segmentId)
      if (i < 0) {
        return null
      }
      const { startMs, endMs } = travels[i]
      return startMs + (pacingOf(i).tauAt(share) * (endMs - startMs))
    },
    contentMsToPosition(contentMs) {
      if (!segments.length) {
        return null
      }
      const next = travels.findIndex(({ startMs }) => contentMs < startMs)
      const i = next < 0 ? travels.length - 1 : Math.max(0, next - 1)
      const { startMs, endMs } = travels[i]
      const tau = clamp01((contentMs - startMs) / Math.max(1, endMs - startMs))
      return {
        segmentId: segments[i].id,
        share: clamp01(pacingOf(i).progressAt(tau)),
      }
    },
  }
}

/**
 * The same moment of the route when its length changes: the same place while travelling, else as far into (or from the
 * end of) the opening, transition or ending, which last the same.
 */
export function mapContentMs(from: RouteClockParams, to: RouteClockParams, contentMs: number): number {
  const before = getTrailTimeline(from.segments, from.durationMs, from.timelineParts).travels
  const after = getTrailTimeline(to.segments, to.durationMs, to.timelineParts).travels
  const i = before.findLastIndex(({ startMs }) => contentMs >= startMs)
  if (i < 0) {
    return contentMs
  }
  if (contentMs >= before[i].endMs) {
    return after[i].endMs + (contentMs - before[i].endMs)
  }
  const position = createRouteClock(from).contentMsToPosition(contentMs)
  return (position && createRouteClock(to).positionToContentMs(position)) ?? contentMs
}

export function emptyPhotoSchedule(contentDurationMs: number): PhotoSchedule {
  return {
    contentDurationMs,
    durationMs: contentDurationMs,
    stops: [],
  }
}

type ScheduleParams = RouteClockParams & {
  photos: readonly TrailPhoto[];
  notes?: readonly TrailNote[];
  slowdown?: NoteSlowdown;
  leadSeconds?: number;
}

export function buildPhotoSchedule({
  photos,
  notes = [],
  slowdown = DEFAULT_NOTE_SETTINGS.slowdown,
  leadSeconds = DEFAULT_NOTE_SETTINGS.leadSeconds,
  ...params
}: ScheduleParams): PhotoSchedule {
  const { segments, durationMs, timelineParts } = params
  const segmentIds = segments.map(segment => segment.id)
  const groups = groupPhotos(photos, segmentIds)
  // A note without text has no card: it takes no part in the layout.
  const noteGroups = groupByPlace(notes.filter(hasNoteText), segmentIds)
  if (!groups.length && !noteGroups.length) {
    return emptyPhotoSchedule(durationMs)
  }
  const clock = createRouteClock(params)
  const places = groups
    .map(group => ({
      ...group,
      contentMs: clock.positionToContentMs(group.position)!,
    }))
    // Stable: places reached at the same moment keep their order along the route.
    .sort((a, b) => a.contentMs - b.contentMs)
  const travels = getTrailTimeline(segments, durationMs, timelineParts).travels
  const stops: PhotoStop[] = []
  const slows: SlowZone[] = []
  const cards: NoteCard[] = []
  const hiddenNoteIds: string[] = []
  /** What the stops and slowdowns so far add. */
  let added = 0

  segments.forEach((segment, i) => {
    const own = places.filter(place => place.position.segmentId === segment.id)
    const ownNotes = noteGroups.filter(group => group.position.segmentId === segment.id)
    /** Notes of the last photo's place that follow it. */
    let deferred: TrailNote[] = []
    let deferredShared = false
    const rate = getSlowdownRate(slowdown)
    const leadMs = leadSeconds * 1000
    const departure = (notesAfter: readonly TrailNote[], shared: boolean): WindowGroup => ({
      notes: notesAfter,
      kind: 'departure',
      contentMs: 0,
      shared,
    })
    /** Content time of window `j`, and whether a photo stop ends it. */
    const windowAt = (j: number) => {
      const fromMs = own[j - 1]?.contentMs ?? travels[i].startMs
      const toMs = own[j]?.contentMs ?? travels[i].endMs
      return {
        fromMs,
        lengthMs: Math.max(0, toMs - fromMs),
        photoAfter: !!own[j],
      }
    }
    // One window before every photo stop of the segment, and one after the last.
    for (let j = 0; j <= own.length; j++) {
      const before = own[j - 1]
      const after = own[j]
      const { fromMs, lengthMs, photoAfter } = windowAt(j)
      const arrival = ownNotes.find(({ position }) => after && isSamePlace(position, after.position))
      const arrivalShared = (arrival?.items.length ?? 0) > 1
      const windowGroups: WindowGroup[] = [
        ...(deferred.length ? [departure(deferred, deferredShared)] : []),
        ...ownNotes
          .filter(({ position }) => (!before || position.share > before.position.share) && (!after || position.share < after.position.share))
          .map(({ position, items }) => ({
            notes: items,
            kind: 'place' as const,
            contentMs: clock.positionToContentMs(position)! - fromMs,
            shared: items.length > 1,
          })),
        ...(arrival
          ? [{
            notes: arrival.items,
            kind: 'arrival' as const,
            contentMs: lengthMs,
            shared: arrivalShared,
          }]
          : []),
      ]
      const layout = layoutNoteWindow(windowGroups, {
        lengthMs,
        photoAfter,
        rate,
        leadMs,
        ...(after && {
          holds: (rest: readonly TrailNote[]) => {
            const next = windowAt(j + 1)
            return !layoutNoteWindow([departure(rest, arrivalShared)], {
              ...next,
              rate,
              leadMs,
            }).hidden.length
          },
        }),
      })
      deferredShared = arrivalShared
      deferred = layout.deferred
      hiddenNoteIds.push(...layout.hidden.map(note => note.id))
      const windowStartMs = fromMs + added
      cards.push(...layout.cards.map(({ note, startMs, durationMs: shownMs }) => ({
        note,
        startMs: windowStartMs + startMs,
        durationMs: shownMs,
      })))
      let lost = 0
      for (const zone of layout.zones) {
        const extraMs = getSlowLostMs(zone, zone.durationMs)
        slows.push({
          ...zone,
          contentMs: fromMs + zone.startMs - lost,
          startMs: windowStartMs + zone.startMs,
          extraMs,
        })
        lost += extraMs
      }
      added += lost
      if (after) {
        const stopMs = after.photos.reduce((total, photo) => total + (photo.seconds * 1000), 0)
        stops.push({
          ...after,
          startMs: after.contentMs + added,
          durationMs: stopMs,
        })
        added += stopMs
      }
    }
    // Nowhere left to show them.
    hiddenNoteIds.push(...deferred.map(note => note.id))
  })

  return {
    contentDurationMs: durationMs,
    durationMs: durationMs + added,
    stops,
    ...(noteGroups.length && {
      slows,
      cards,
      hiddenNoteIds,
    }),
  }
}

/** What the video shows at `videoMs`. A stop begins with its first photo and ends before the content goes on. */
export function toVideoMoment({ stops, slows = [] }: PhotoSchedule, videoMs: number): VideoMoment {
  let stopped = 0
  /** Where the content stood at the last stop that is over. */
  let passedMs = -Infinity
  for (const stop of stops) {
    if (videoMs < stop.startMs) {
      break
    }
    const stopElapsedMs = videoMs - stop.startMs
    if (stopElapsedMs < stop.durationMs - ROUNDING_MS) {
      let before = 0
      let index = 0
      while (index < stop.photos.length - 1 && stopElapsedMs >= before + (stop.photos[index].seconds * 1000)) {
        before += stop.photos[index].seconds * 1000
        index++
      }
      return {
        contentMs: stop.contentMs,
        photo: {
          stop,
          photo: stop.photos[index],
          index,
          elapsedMs: stopElapsedMs - before,
          stopElapsedMs,
        },
      }
    }
    stopped += stop.durationMs
    passedMs = stop.contentMs
  }
  for (const zone of slows) {
    if (videoMs < zone.startMs) {
      break
    }
    stopped += getSlowLostMs(zone, videoMs - zone.startMs)
  }
  return {
    // Never short of a stop that is over: rounding would put it before the stop, a whole photo earlier.
    contentMs: Math.max(passedMs, videoMs - stopped),
    photo: null,
  }
}

export function toContentMs(schedule: PhotoSchedule, videoMs: number): number {
  return toVideoMoment(schedule, videoMs).contentMs
}

/** At the moment of a stop this is where the stop begins; with `after`, where it has ended. */
export function toVideoMs({ stops, slows = [] }: PhotoSchedule, contentMs: number, { after = false }: { after?: boolean; } = {}): number {
  const stopped = stops.reduce(
    (videoMs, stop) => (stop.contentMs < contentMs || (after && stop.contentMs === contentMs) ? videoMs + stop.durationMs : videoMs),
    contentMs,
  )
  return slows.reduce((videoMs, zone) => {
    const into = contentMs - zone.contentMs
    if (into <= 0) {
      return videoMs
    }
    return videoMs + (into >= zone.durationMs - zone.extraMs ? zone.extraMs : getSlowElapsedMs(zone, into) - into)
  }, stopped)
}

/** Where a photo put at the playhead goes: onto the photos on screen, else where the moving point is. */
export function getPhotoPositionAt(schedule: PhotoSchedule, clock: RouteClock, videoMs: number): PhotoPosition | null {
  const { contentMs, photo } = toVideoMoment(schedule, videoMs)
  return photo?.stop.position ?? clock.contentMsToPosition(contentMs)
}

/** Video time at which the photo `id` comes up; null when it is not played. */
export function getPhotoStartMs({ stops }: PhotoSchedule, id: string): number | null {
  for (const stop of stops) {
    let startMs = stop.startMs
    for (const photo of stop.photos) {
      if (photo.id === id) {
        return startMs
      }
      startMs += photo.seconds * 1000
    }
  }
  return null
}

/** Whether video time differs from content time anywhere. */
function changesTime({ stops, slows }: PhotoSchedule): boolean {
  return stops.length > 0 || !!slows?.length
}

/** Playbar parts in video time. Photos at the end of a travel belong to it. */
export function toVideoSections(sections: readonly PlaybarSection[], schedule: PhotoSchedule): PlaybarSection[] {
  if (!changesTime(schedule)) {
    return [...sections]
  }
  const ends = sections.map(({ id, endMs }, i) => (
    i === sections.length - 1 ? schedule.durationMs : toVideoMs(schedule, endMs, { after: id === 'travel' })
  ))
  return sections.map((section, i) => {
    const startMs = i === 0 ? 0 : ends[i - 1]
    return {
      ...section,
      startMs,
      endMs: ends[i],
      ratio: (ends[i] - startMs) / schedule.durationMs,
    }
  })
}

/** The profile of a travel over its part in video time: level while photos are shown, wider where slowed. */
export function toVideoProfile(profile: TrailElevationProfile, section: TimeRange, schedule: PhotoSchedule): TrailElevationProfile {
  if (!changesTime(schedule)) {
    return profile
  }
  const length = Math.max(1, section.endMs - section.startMs)
  return {
    ...profile,
    points: profile.points.flatMap((point) => {
      const before = toVideoMs(schedule, point.timeMs)
      const after = toVideoMs(schedule, point.timeMs, { after: true })
      return (after > before ? [before, after] : [before]).map(timeMs => ({
        ...point,
        timeMs,
        ratio: clamp01((timeMs - section.startMs) / length),
      }))
    }),
  }
}
