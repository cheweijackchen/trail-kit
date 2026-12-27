/** A click on the map to a point of a route, and a place on a route to its coordinate. */
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { PhotoPosition } from './photos'
import type { TrailSegment } from './segments'
import { measureTrack } from './trackMeasure'
import type { GeoPoint } from '../shareImage/types'

export type Projector = (lng: number, lat: number) => { x: number; y: number; } | null

interface ScreenPoint {
  geo: GeoPoint;
  /** Share (0..1) of its segment's distance. */
  share: number;
  /** Null when it is not in the picture. */
  at: { x: number; y: number; } | null;
}

/** The routes as they are drawn now. */
export interface ScreenRoute {
  segmentId: string;
  points: ScreenPoint[];
}

export interface RouteSnap {
  point: GeoPoint;
  position: PhotoPosition;
}

/**
 * The track points on screen. With `maxPoints` (over all segments) a long route is thinned out, for what has to be
 * fast rather than exact.
 */
export function projectRoutes(segments: readonly TrailSegment[], project: Projector, maxPoints = Infinity): ScreenRoute[] {
  const total = segments.reduce((sum, segment) => sum + segment.route.data.trackPoints.length, 0)
  const step = Math.max(1, Math.ceil(total / maxPoints))
  return segments.map((segment) => {
    const { trackPoints } = segment.route.data
    const { distance, totalM } = measureTrack(segment.route.data)
    return {
      segmentId: segment.id,
      points: trackPoints.flatMap((geo, i) => (i % step === 0 || i === trackPoints.length - 1
        ? [{
          geo,
          share: totalM > 0 ? distance[i] / totalM : 0,
          at: project(geo.lng, geo.lat),
        }]
        : [])),
    }
  })
}

/** The point of a route that is drawn closest to `at`; null when none is within `maxDistancePx`. */
export function snapToRoutes(routes: readonly ScreenRoute[], at: { x: number; y: number; }, maxDistancePx: number): RouteSnap | null {
  let best: RouteSnap | null = null
  let bestPx = maxDistancePx
  for (const { segmentId, points } of routes) {
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1]
      const to = points[i]
      if (!from.at || !to.at) {
        continue
      }
      const dx = to.at.x - from.at.x
      const dy = to.at.y - from.at.y
      const lengthSq = (dx * dx) + (dy * dy)
      const f = lengthSq > 0 ? clamp01((((at.x - from.at.x) * dx) + ((at.y - from.at.y) * dy)) / lengthSq) : 0
      const distance = Math.hypot(at.x - (from.at.x + (f * dx)), at.y - (from.at.y + (f * dy)))
      if (distance <= bestPx) {
        bestPx = distance
        best = {
          point: {
            lat: from.geo.lat + (f * (to.geo.lat - from.geo.lat)),
            lng: from.geo.lng + (f * (to.geo.lng - from.geo.lng)),
          },
          position: {
            segmentId,
            share: from.share + (f * (to.share - from.share)),
          },
        }
      }
    }
  }
  return best
}

/** The coordinate of a place; null when its segment is not there. */
export function getPositionPoint(segments: readonly TrailSegment[], { segmentId, share }: PhotoPosition): GeoPoint | null {
  const segment = segments.find(item => item.id === segmentId)
  if (!segment) {
    return null
  }
  const { trackPoints } = segment.route.data
  const { distance, totalM } = measureTrack(segment.route.data)
  const target = clamp01(share) * totalM
  const next = distance.findIndex(value => value >= target)
  const i = Math.max(1, next < 0 ? trackPoints.length - 1 : next)
  const from = trackPoints[i - 1]
  const to = trackPoints[i] ?? from
  const length = (distance[i] ?? 0) - (distance[i - 1] ?? 0)
  const f = length > 0 ? clamp01((target - distance[i - 1]) / length) : 0
  return {
    lat: from.lat + (f * (to.lat - from.lat)),
    lng: from.lng + (f * (to.lng - from.lng)),
  }
}
