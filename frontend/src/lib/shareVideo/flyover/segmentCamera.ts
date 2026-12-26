import { type TimeRange, viewsOfSegment } from './cameraViews'
import { FLYOVER_FLAT_MARGIN, FLYOVER_OVERVIEW_MIN_SHARE, FLYOVER_PITCH, MAP_VERTICAL_FOV_RAD } from './constants'
import { boundsAround, type ElevationSampler } from './demSampler'
import {
  createFlyoverCamera, distanceToFitSafeArea, type FlyoverCamera, type FlyoverCameraParams, type FlyoverFrame, type FlyoverOverview,
} from './flyoverCamera'
import type { FlyoverSegments } from './flyoverTimeline'
import { createLocalFrame, lerp, toLocal } from './geo'
import { buildFlyoverRoute, type FlyoverTrackPoint } from './route'
import { locateOnTimeline, type SegmentTimeline } from './segmentTimeline'
import { createTransition } from './segmentTransition'
import { TERRAIN_EXAGGERATION } from '../../mapTiles'

/** One independent route of the video. */
export interface SegmentCameraInput {
  /** What custom views name it by. */
  id?: string;
  points: readonly FlyoverTrackPoint[];
  /** As in `FlyoverCameraParams`, for this segment's own travel. */
  travelProgressAt?: (tau: number) => number;
  /** Terrain heights around this segment; absent = no avoidance. */
  terrain?: ElevationSampler | null;
}

interface Params extends Omit<FlyoverCameraParams, 'durationMs' | 'parts' | 'timing' | 'overview' | 'travelProgressAt' | 'terrain' | 'keepsPointInFrame'> {
  /** At least two, in playing order. */
  segments: readonly SegmentCameraInput[];
  /** Has as many travels as there are `segments`. */
  timeline: SegmentTimeline;
  /** Kept by a caller that builds again and again: segments whose views and terrain are unchanged are not rebuilt. */
  cache?: SegmentCameraCache;
}

/** The cameras of the segments from the last build, for the next one with the same timeline and settings. */
export type SegmentCameraCache = Map<number, { key: string; terrain: ElevationSampler | null | undefined; camera: FlyoverCamera; }>

/** The part of the video each segment's own camera covers: its travel, plus the intro or the closing parts. */
function ownRange({ durationMs, travels }: SegmentTimeline, index: number): TimeRange {
  return {
    startMs: index === 0 ? 0 : travels[index].startMs,
    endMs: index === travels.length - 1 ? durationMs : travels[index].endMs,
  }
}

/** The parts of a segment's own camera, on its own clock. */
function ownTiming(timeline: SegmentTimeline, index: number): FlyoverSegments {
  const { travels, parts } = timeline
  const { startMs, endMs } = ownRange(timeline, index)
  const isLast = index === travels.length - 1
  return {
    introEnd: travels[index].startMs - startMs,
    travelEnd: travels[index].endMs - startMs,
    outroEnd: (isLast ? parts.outroEnd : endMs) - startMs,
    flatTransitionEnd: (isLast ? parts.flatTransitionEnd : endMs) - startMs,
    holdEnd: endMs - startMs,
  }
}

/** Everything the closing shots frame; undefined = only the last segment, the others being too far away to be seen. */
function overviewOf({ segments, aspect, safeArea, terrainExaggeration = TERRAIN_EXAGGERATION }: Params): FlyoverOverview | undefined {
  const { west, east, south, north } = boundsAround(segments.flatMap(({ points }) => points), 0)
  const middle = {
    lng: (west + east) / 2,
    lat: (south + north) / 2,
  }
  const frame = createLocalFrame(middle.lat, middle.lng)
  const shapes = segments.map(({ points, terrain }) => {
    const route = buildFlyoverRoute(points)
    const count = route.samples.length
    return route.samples.map((_, k) => {
      const at = route.pointAt((k / (count - 1)) * route.totalM)
      return {
        ...toLocal(at.lat, at.lng, frame),
        altM: terrain?.(at.lng, at.lat) ?? (at.altM * terrainExaggeration),
      }
    })
  })
  const samples = shapes.flat()
  const centerAltM = samples.reduce((sum, { altM }) => sum + altM, 0) / samples.length
  const overview: FlyoverOverview = {
    center: {
      ...middle,
      altM: centerAltM,
    },
    samples,
    riseM: samples.map(({ altM }) => altM - centerAltM),
  }
  const distanceM = distanceToFitSafeArea(overview, {
    bearingDeg: 0,
    pitchDeg: FLYOVER_PITCH.flat,
    aspect,
    margin: FLYOVER_FLAT_MARGIN,
  }, safeArea)
  const shortSideM = 2 * distanceM * Math.tan(MAP_VERTICAL_FOV_RAD / 2) * Math.min(1, aspect)
  const sizes = shapes.map((shape) => {
    const xs = shape.map(({ x }) => x)
    const ys = shape.map(({ y }) => y)
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  })
  return Math.max(...sizes) < shortSideM * FLYOVER_OVERVIEW_MIN_SHARE ? undefined : overview
}

/** The higher of the two heights, so that a transition clears both; null where neither knows. */
function highestOf(a: ElevationSampler | null | undefined, b: ElevationSampler | null | undefined): ElevationSampler {
  return (lng, lat) => {
    const heights = [a?.(lng, lat) ?? null, b?.(lng, lat) ?? null].filter(height => height !== null)
    return heights.length ? Math.max(...heights) : null
  }
}

/**
 * The camera of a video with several routes: every segment has a camera of its own, joined by transitions. It answers
 * like the camera of a single route, with `segment` in every frame.
 *
 * Custom views go to the camera of their segment; their times are reported, and asked for, on the clock of the whole
 * video.
 */
export function createSegmentCamera(params: Params): FlyoverCamera {
  const { segments, timeline, views = [], cache, ...shared } = params
  const { durationMs, transitions } = timeline
  const last = segments.length - 1
  const overview = overviewOf(params)

  const cameras = segments.map(({ id, points, travelProgressAt, terrain }, i) => {
    const timing = ownTiming(timeline, i)
    const ownViews = viewsOfSegment(views, id, i)
    const key = JSON.stringify(ownViews)
    const built = cache?.get(i)
    if (built && built.key === key && built.terrain === terrain) {
      return built.camera
    }
    const camera = createFlyoverCamera(points, {
      ...shared,
      durationMs: timing.holdEnd,
      timing,
      overview: i === last ? overview : undefined,
      travelProgressAt,
      terrain,
      keepsPointInFrame: true,
      views: ownViews,
    })
    cache?.set(i, {
      key,
      terrain,
      camera,
    })
    return camera
  })

  const crossings = transitions.map(({ kind }, i) => createTransition({
    kind,
    index: i,
    from: cameras[i].frameAt(cameras[i].durationMs),
    to: cameras[i + 1].frameAt(0),
    aspect: params.aspect,
    groundAt: highestOf(segments[i].terrain, segments[i + 1].terrain),
  }))

  function frameAt(rawMs: number): FlyoverFrame {
    const tMs = Math.min(durationMs, Math.max(0, Number.isFinite(rawMs) ? rawMs : 0))
    const { index, inTransition } = locateOnTimeline(timeline, tMs)
    if (inTransition) {
      const { startMs, endMs } = transitions[index]
      return crossings[index]((tMs - startMs) / (endMs - startMs))
    }
    return {
      ...cameras[index].frameAt(tMs - ownRange(timeline, index).startMs),
      segment: {
        index,
        inTransition: false,
        blackout: 0,
      },
    }
  }

  const offsets = segments.map((_, i) => ownRange(timeline, i).startMs)
  const layout = {
    placed: cameras.flatMap((camera, i) => camera.views.placed.map(view => ({
      ...view,
      startMs: view.startMs + offsets[i],
      endMs: view.endMs + offsets[i],
    }))),
    unplaced: cameras.flatMap(camera => camera.views.unplaced),
  }

  /** The segment travelled at `tMs`; -1 in the transitions and the fixed parts. */
  const travelAt = (tMs: number) => timeline.travels.findIndex(({ startMs, endMs }) => tMs >= startMs && tMs <= endMs)

  return {
    ...cameras[last],
    durationMs,
    segments: cameras.flatMap(camera => camera.segments),
    frameAt,
    views: layout,
    viewValuesAt: (tMs, orbit, current) => {
      const i = travelAt(tMs)
      return i < 0 ? null : cameras[i].viewValuesAt(tMs - offsets[i], orbit, current)
    },
    viewCameraAt: (tMs, list) => {
      const i = travelAt(tMs)
      return i < 0 ? null : cameras[i].viewCameraAt(tMs - offsets[i], viewsOfSegment(list, segments[i].id, i))
    },
  }
}

/** Times (ms) at which the preload stops to load tiles: every `stepMs`, and closer together in the transitions. */
export function preloadStops(durationMs: number, stepMs: number, transitions: readonly TimeRange[] = [], transitionStepMs = stepMs): number[] {
  const even = Array.from({ length: Math.ceil(durationMs / stepMs) + 1 }, (_, i) => Math.min(durationMs, i * stepMs))
  const fine = transitions.flatMap(({ startMs, endMs }) => {
    const count = Math.max(1, Math.ceil((endMs - startMs) / transitionStepMs))
    return Array.from({ length: count + 1 }, (_, i) => lerp(startMs, endMs, i / count))
  })
  return fine.length ? [...new Set([...even, ...fine])].sort((a, b) => a - b) : even
}
