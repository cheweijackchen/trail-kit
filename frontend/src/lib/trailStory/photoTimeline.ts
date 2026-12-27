/**
 * Two clocks. "Content time" is the video without photos: every part of the engine runs on it. "Video time" adds the
 * stops for the photos, during which content time stands still; the playbar, the length and the export use it.
 */
import type { TimeRange } from '@/lib/shareVideo/flyover/cameraViews'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { groupPhotos, type PhotoPosition, type TrailPhoto } from './photos'
import type { PlaybarSection, TrailElevationProfile } from './playbar'
import { getTrailTimeline, resolveSegmentsTravelPacing, type TrailSegment } from './segments'
import type { TrailStoryTimelineParts } from './settings'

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

export interface PhotoSchedule {
  contentDurationMs: number;
  /** Video time: the content plus every stop. */
  durationMs: number;
  /** In playing order. */
  stops: readonly PhotoStop[];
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

export function emptyPhotoSchedule(contentDurationMs: number): PhotoSchedule {
  return {
    contentDurationMs,
    durationMs: contentDurationMs,
    stops: [],
  }
}

export function buildPhotoSchedule({ photos, ...params }: RouteClockParams & { photos: readonly TrailPhoto[]; }): PhotoSchedule {
  const groups = groupPhotos(photos, params.segments.map(segment => segment.id))
  if (!groups.length) {
    return emptyPhotoSchedule(params.durationMs)
  }
  const clock = createRouteClock(params)
  let stopped = 0
  const stops = groups
    .map(group => ({
      ...group,
      contentMs: clock.positionToContentMs(group.position)!,
    }))
    // Stable: places reached at the same moment keep their order along the route.
    .sort((a, b) => a.contentMs - b.contentMs)
    .map((stop) => {
      const durationMs = stop.photos.reduce((total, photo) => total + (photo.seconds * 1000), 0)
      const startMs = stop.contentMs + stopped
      stopped += durationMs
      return {
        ...stop,
        startMs,
        durationMs,
      }
    })
  return {
    contentDurationMs: params.durationMs,
    durationMs: params.durationMs + stopped,
    stops,
  }
}

/** What the video shows at `videoMs`. A stop begins with its first photo and ends before the content goes on. */
export function toVideoMoment({ stops }: PhotoSchedule, videoMs: number): VideoMoment {
  let stopped = 0
  for (const stop of stops) {
    if (videoMs < stop.startMs) {
      break
    }
    const stopElapsedMs = videoMs - stop.startMs
    if (stopElapsedMs < stop.durationMs) {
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
  }
  return {
    contentMs: videoMs - stopped,
    photo: null,
  }
}

export function toContentMs(schedule: PhotoSchedule, videoMs: number): number {
  return toVideoMoment(schedule, videoMs).contentMs
}

/** At the moment of a stop this is where the stop begins; with `after`, where it has ended. */
export function toVideoMs({ stops }: PhotoSchedule, contentMs: number, { after = false }: { after?: boolean; } = {}): number {
  return stops.reduce(
    (videoMs, stop) => (stop.contentMs < contentMs || (after && stop.contentMs === contentMs) ? videoMs + stop.durationMs : videoMs),
    contentMs,
  )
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

/** Playbar parts in video time. Photos at the end of a travel belong to it. */
export function toVideoSections(sections: readonly PlaybarSection[], schedule: PhotoSchedule): PlaybarSection[] {
  if (!schedule.stops.length) {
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

/** The profile of a travel over its part in video time: level while photos are shown. */
export function toVideoProfile(profile: TrailElevationProfile, section: TimeRange, schedule: PhotoSchedule): TrailElevationProfile {
  if (!schedule.stops.length) {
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
