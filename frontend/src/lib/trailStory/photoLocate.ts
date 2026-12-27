/** From a coordinate (typed, or picked on the map) to places on the routes. */
import { toLocal } from '@/lib/shareVideo/flyover/geo'
import { clamp01 } from '@/lib/shareVideo/timeline'
import type { PhotoPosition } from './photos'
import type { TrailSegment } from './segments'
import { measureTrack } from './trackMeasure'
import type { GeoPoint } from '../shareImage/types'

export const PHOTO_LOCATE_MAX_M = 1000
/** Passes this much farther than the nearest one are still offered. */
const PASS_TOLERANCE_M = 50

export interface RouteCandidate {
  position: PhotoPosition;
  /** Mileage along its segment, by the segment's official total. */
  distanceKm: number;
  /** From the coordinate to the route. */
  offsetM: number;
}

/** "latitude, longitude" (comma, full-width comma or spaces); null when it is not one. */
export function parseLatLng(text: string): GeoPoint | null {
  const match = /^\s*([+-]?\d+(?:\.\d+)?)(?:\s*[,，]\s*|\s+)([+-]?\d+(?:\.\d+)?)\s*$/.exec(text)
  if (!match) {
    return null
  }
  const lat = Number(match[1])
  const lng = Number(match[2])
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    ? {
      lat,
      lng,
    }
    : null
}

/** The nearest point of every edge of the segment's track. */
function projectOnEdges(segment: TrailSegment, point: GeoPoint) {
  const { frame, points, distance, totalM } = measureTrack(segment.route.data)
  const at = toLocal(point.lat, point.lng, frame)
  return points.slice(1).map((to, i) => {
    const from = points[i]
    const dx = to.x - from.x
    const dy = to.y - from.y
    const lengthSq = (dx * dx) + (dy * dy)
    const f = lengthSq > 0 ? clamp01((((at.x - from.x) * dx) + ((at.y - from.y) * dy)) / lengthSq) : 0
    return {
      offsetM: Math.hypot(at.x - (from.x + (f * dx)), at.y - (from.y + (f * dy))),
      share: totalM > 0 ? clamp01((distance[i] + (f * (distance[i + 1] - distance[i]))) / totalM) : 0,
    }
  })
}

/**
 * One candidate for every time a route passes the coordinate (there and back give two), in playing order.
 * Empty when every route is farther than `maxDistanceM`.
 */
export function findRouteCandidates(segments: readonly TrailSegment[], point: GeoPoint, maxDistanceM = PHOTO_LOCATE_MAX_M): RouteCandidate[] {
  const projected = segments.map(segment => ({
    segment,
    edges: projectOnEdges(segment, point),
  }))
  const nearest = projected.reduce((best, { edges }) => edges.reduce((min, edge) => Math.min(min, edge.offsetM), best), Infinity)
  if (nearest > maxDistanceM) {
    return []
  }
  const reach = Math.min(maxDistanceM, nearest + PASS_TOLERANCE_M)
  return projected.flatMap(({ segment, edges }) => {
    const passes: (typeof edges[number])[] = []
    let inPass = false
    for (const edge of edges) {
      if (edge.offsetM > reach) {
        inPass = false
        continue
      }
      if (!inPass) {
        passes.push(edge)
      } else if (edge.offsetM < passes[passes.length - 1].offsetM) {
        passes[passes.length - 1] = edge
      }
      inPass = true
    }
    return passes.map(({ share, offsetM }) => ({
      position: {
        segmentId: segment.id,
        share,
      },
      distanceKm: share * segment.route.data.stats.distanceKm,
      offsetM,
    }))
  })
}
