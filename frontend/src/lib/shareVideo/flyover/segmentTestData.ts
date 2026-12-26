import { makeOverlayTestData, OVERLAY_TEST_OPTIONS } from './overlayTestContext'
import { mergeSegmentData } from '../../trailStory/segments'
import type { ShareVideoOptions, ShareVideoSegment } from '../types'

export interface TestSegmentSpec {
  heartRate?: boolean;
  elevation?: boolean;
  time?: boolean;
  timeline?: boolean;
}

/** The 4 km test walk, moved north by `index` so that the segments do not overlap. */
export function makeTestSegment(index: number, { heartRate = true, elevation = true, time = true, timeline = true }: TestSegmentSpec = {}): ShareVideoSegment {
  const data = makeOverlayTestData({
    timeline,
    heartRate,
    elevation,
  })
  return {
    id: `s${index}`,
    name: `Day ${index + 1}`,
    data: {
      ...data,
      stats: {
        ...data.stats,
        ...(!elevation && {
          ascentM: null,
          descentM: null,
          maxElevationM: null,
        }),
        ...(!time && {
          durationSec: 0,
          avgPaceSecPerKm: null,
          avgSpeedKmh: null,
        }),
      },
      trackPoints: data.trackPoints.map(({ lat, lng }) => ({
        lat: lat + (index * 0.05),
        lng,
      })),
      timeline: data.timeline?.map(point => ({
        ...point,
        elapsedSec: time ? point.elapsedSec : null,
        altitudeM: elevation ? point.altitudeM : null,
      })),
    },
  }
}

/** The merged data and the options a video of these segments is built with. */
export function makeTestVideo(specs: readonly TestSegmentSpec[], options: Partial<ShareVideoOptions> = {}) {
  const segments = specs.map((spec, i) => makeTestSegment(i, spec))
  const data = mergeSegmentData(segments.map(({ id, data }) => ({
    id,
    route: {
      name: id,
      data,
    } as never,
    customName: null,
    color: null,
    travelSeconds: null,
  })))
  return {
    data,
    options: {
      ...OVERLAY_TEST_OPTIONS,
      durationMs: 30000,
      segments,
      ...options,
    } as ShareVideoOptions,
  }
}
