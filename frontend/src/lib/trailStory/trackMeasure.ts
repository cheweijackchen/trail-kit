import { createLocalFrame, type LocalFrame, type LocalPoint, toLocal } from '@/lib/shareVideo/flyover/geo'
import type { ShareRenderData } from '../shareImage/types'

export interface TrackMeasure {
  frame: LocalFrame;
  /** Track points in local meters. */
  points: LocalPoint[];
  /** Meters walked up to every point. */
  distance: number[];
  totalM: number;
}

const cache = new WeakMap<ShareRenderData['trackPoints'], TrackMeasure>()

/** The same local meters as the camera route and the travel pacing, so a share of the distance is the same place. */
export function measureTrack({ trackPoints }: Pick<ShareRenderData, 'trackPoints'>): TrackMeasure {
  const cached = cache.get(trackPoints)
  if (cached) {
    return cached
  }
  const lats = trackPoints.map(p => p.lat)
  const lngs = trackPoints.map(p => p.lng)
  const frame = createLocalFrame((Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2)
  const points = trackPoints.map(p => toLocal(p.lat, p.lng, frame))
  const distance = [0]
  for (let i = 1; i < points.length; i++) {
    distance.push(distance[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y))
  }
  const measure = {
    frame,
    points,
    distance,
    totalM: distance[distance.length - 1] ?? 0,
  }
  cache.set(trackPoints, measure)
  return measure
}
