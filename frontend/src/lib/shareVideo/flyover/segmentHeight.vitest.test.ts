import { describe, expect, it } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import type { ElevationSampler } from './demSampler'
import { projectPoint } from './labelLayout'
import { toCameraPose } from './mapCamera'
import type { FlyoverTrackPoint } from './route'
import { createSegmentCamera } from './segmentCamera'
import { computeSegmentTimeline, getMinimumDurationMs, segmentExtent } from './segmentTimeline'
import type { ShareRenderData } from '../../shareImage/types'

const ASPECT = 9 / 16
const M_PER_DEG = 111_195

/** A straight route of 10 km to the north. */
const track = (eastDeg: number): FlyoverTrackPoint[] => Array.from({ length: 201 }, (_, i) => ({
  lat: 24 + ((i * 50) / M_PER_DEG),
  lng: 121 + eastDeg,
  altitudeM: 0,
}))

/** Up 2000 m (as drawn) and down again along the route, as a day over a high pass. */
const pass: ElevationSampler = (_lng, lat) => 1500 + (2000 * Math.sin(Math.PI * Math.min(1, Math.max(0, (lat - 24) * M_PER_DEG / 10_000))))

function setup(count: number, terrain: ElevationSampler) {
  const tracks = Array.from({ length: count }, (_, i) => track(i * 0.05))
  const segments = tracks.map(points => segmentExtent({
    trackPoints: points,
    stats: { distanceKm: 10 },
  } as unknown as ShareRenderData))
  const timeline = computeSegmentTimeline({
    durationMs: getMinimumDurationMs(segments),
    segments,
  })
  return {
    timeline,
    camera: createSegmentCamera({
      timeline,
      aspect: ASPECT,
      segments: tracks.map(points => ({
        points,
        terrain,
      })),
    }),
  }
}

describe('height of the camera in short segments', () => {
  it.each([2, 10])('keeps the moving point in the frame over a high pass (%i segments)', (count) => {
    const { camera, timeline } = setup(count, pass)
    for (const { startMs, endMs } of timeline.travels) {
      for (let tMs = startMs; tMs < endMs; tMs += 50) {
        const frame = camera.frameAt(tMs)
        const { route, totalM } = camera.segments[frame.segment!.index]
        const at = route.pointAt(frame.progress * totalM)
        const shown = projectPoint({
          pose: toCameraPose(frame.camera, frame.camera.target.altM),
          // Results are shares of the frame height.
          focal: 0.5 / Math.tan(MAP_VERTICAL_FOV_RAD / 2),
          center: {
            x: ASPECT / 2,
            y: 0.5,
          },
        }, at.lng, at.lat, pass(at.lng, at.lat)!)
        expect(shown).not.toBeNull()
        expect(shown!.y).toBeGreaterThan(0.1)
        expect(shown!.y).toBeLessThan(0.9)
      }
    }
  })

  it('moves without jolts', () => {
    const { camera, timeline } = setup(2, pass)
    const { startMs, endMs } = timeline.travels[0]
    const heights = Array.from({ length: Math.floor((endMs - startMs) / 20) }, (_, i) => camera.frameAt(startMs + (i * 20)).camera.target.altM)
    const steps = heights.slice(1).map((height, i) => height - heights[i])
    const changes = steps.slice(1).map((step, i) => Math.abs(step - steps[i]))
    // The pass itself makes up to 33 m per step of 20 ms, and changes that by up to 3.3 m.
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan(50)
    expect(Math.max(...changes)).toBeLessThan(6.6)
  })
})
