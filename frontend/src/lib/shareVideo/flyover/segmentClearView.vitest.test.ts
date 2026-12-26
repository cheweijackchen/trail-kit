import { describe, expect, it } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import type { ElevationSampler } from './demSampler'
import type { FlyoverCameraState, FlyoverFrame } from './flyoverCamera'
import { toCameraPose } from './mapCamera'
import { createTransition } from './segmentTransition'

const M_PER_DEG = 111_195
const ASPECT = 9 / 16
const BASE_M = 3000
const DEG = Math.PI / 180

const frameAt = (northM: number): FlyoverFrame => ({
  progress: 0,
  markerAlpha: 1,
  groundFromTerrain: true,
  camera: {
    target: {
      lng: 121,
      lat: 24 + (northM / M_PER_DEG),
      altM: BASE_M,
    },
    distanceM: 480,
    bearingDeg: 0,
    pitchDeg: 65,
    aimOffsetDeg: 5,
  },
})

/** A ridge across the way at `ridgeM`, with steep sides. */
const ridge = (ridgeM: number, heightM: number, widthM: number): ElevationSampler => (_lng, lat) => (
  BASE_M + (heightM * Math.max(0, 1 - (Math.abs(((lat - 24) * M_PER_DEG) - ridgeM) / widthM)))
)

/** Depth of the nearest ground anywhere in the frame, up to `reachM`. */
function nearestGroundM(camera: FlyoverCameraState, groundAt: ElevationSampler, reachM: number): number {
  const pose = toCameraPose(camera, camera.target.altM)
  const tan = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
  const pitch = pose.pitchDeg * DEG
  for (let depth = 0; depth < reachM; depth += 5) {
    for (let up = -1; up <= 1; up += 0.25) {
      // North up, and the ridge runs east to west: only the rows of the picture matter.
      const north = depth * (Math.sin(pitch) + (up * tan * Math.cos(pitch)))
      const rise = depth * ((up * tan * Math.sin(pitch)) - Math.cos(pitch))
      if (pose.altitudeM + rise < groundAt(pose.lng, pose.lat + (north / M_PER_DEG))!) {
        return depth
      }
    }
  }
  return reachM
}

/** MapLibre cuts away everything closer than this (its near plane, for a map centered at sea level). */
const nearPlaneM = (camera: FlyoverCameraState) => {
  const pose = toCameraPose(camera, camera.target.altM)
  return pose.altitudeM / Math.cos(pose.pitchDeg * DEG) / 75
}

describe('view during a transition over a ridge', () => {
  it.each([
    ['pan', 1000, 300, 500, 250],
    ['pan', 2000, 1000, 600, 300],
    ['pan', 2000, 600, 900, 300],
    ['fly', 2500, 1500, 700, 350],
  ] as const)('%s of %i m, ridge at %i m, %i m high', (kind, northM, ridgeM, heightM, widthM) => {
    const groundAt = ridge(ridgeM, heightM, widthM)
    const at = createTransition({
      kind,
      index: 0,
      from: frameAt(0),
      to: frameAt(northM),
      aspect: ASPECT,
      groundAt,
    })
    for (let i = 0; i <= 200; i++) {
      const { camera } = at(i / 200)
      expect(nearestGroundM(camera, groundAt, 300), `at ${i / 200}`).toBeGreaterThan(Math.min(nearPlaneM(camera), 300))
    }
    // The poses it joins stay, and nothing jumps on the way.
    expect(at(0).camera).toEqual(frameAt(0).camera)
    expect(at(1).camera).toEqual(frameAt(northM).camera)
    const altitudes = Array.from({ length: 201 }, (_, i) => toCameraPose(at(i / 200).camera, BASE_M).altitudeM)
    const steps = altitudes.slice(1).map((altitude, i) => altitude - altitudes[i])
    expect(Math.abs(steps[0])).toBeLessThan(8)
    expect(Math.abs(steps[steps.length - 1])).toBeLessThan(8)
  })

  it('takes the plain way where nothing stands in it', () => {
    const plain = createTransition({
      kind: 'pan',
      index: 0,
      from: frameAt(0),
      to: frameAt(2000),
      aspect: ASPECT,
      groundAt: () => null,
    })
    const level = createTransition({
      kind: 'pan',
      index: 0,
      from: frameAt(0),
      to: frameAt(2000),
      aspect: ASPECT,
      groundAt: () => BASE_M,
    })
    for (const u of [0.1, 0.5, 0.8]) {
      expect(level(u).camera).toEqual(plain(u).camera)
    }
  })
})
