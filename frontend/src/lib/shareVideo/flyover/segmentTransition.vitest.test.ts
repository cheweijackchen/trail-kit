import { describe, expect, it } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import type { FlyoverFrame } from './flyoverCamera'
import { projectPoint } from './labelLayout'
import { toCameraPose } from './mapCamera'
import { createTransition, transitionKindFor } from './segmentTransition'

const M_PER_DEG = 111_195
const ASPECT = 9 / 16

function frameAt(northM: number, camera: Partial<FlyoverFrame['camera']> = {}, altM = 1000): FlyoverFrame {
  return {
    progress: 0,
    markerAlpha: 1,
    groundFromTerrain: true,
    camera: {
      target: {
        lng: 121,
        lat: 24 + (northM / M_PER_DEG),
        altM,
      },
      distanceM: 800,
      bearingDeg: 350,
      pitchDeg: 65,
      aimOffsetDeg: 5,
      ...camera,
    },
  }
}

const STEPS = Array.from({ length: 201 }, (_, i) => i / 200)

describe('transitionKindFor', () => {
  it.each([
    [0, 'pan'],
    [2000, 'pan'],
    [2001, 'fly'],
    [100_000, 'fly'],
    [100_001, 'fade'],
  ] as const)('%i m apart: %s', (distanceM, kind) => {
    expect(transitionKindFor(distanceM)).toBe(kind)
  })
})

describe('createTransition', () => {
  const setup = (kind: 'pan' | 'fly' | 'fade', northM: number, extra: Partial<Parameters<typeof createTransition>[0]> = {}) => createTransition({
    kind,
    index: 2,
    from: {
      ...frameAt(0),
      progress: 1,
    },
    to: frameAt(northM, {
      bearingDeg: 20,
      distanceM: 1600,
      pitchDeg: 50,
    }, 1400),
    aspect: ASPECT,
    groundAt: () => null,
    ...extra,
  })

  it.each([['pan', 1500], ['fly', 30_000], ['fade', 300_000]] as const)('%s starts and ends exactly at the poses it joins', (kind, northM) => {
    const at = setup(kind, northM)
    expect(at(0).camera).toEqual(frameAt(0).camera)
    expect(at(1).camera.target.lat).toBeCloseTo(frameAt(northM).camera.target.lat, 9)
    expect(at(1).camera).toMatchObject({
      bearingDeg: expect.closeTo(20, 6),
      distanceM: expect.closeTo(1600, 6),
      pitchDeg: expect.closeTo(50, 6),
      aimOffsetDeg: expect.closeTo(5, 6),
    })
  })

  it.each(['pan', 'fly'] as const)('%s turns the short way', (kind) => {
    const at = setup(kind, 1500)
    for (const u of STEPS) {
      const { bearingDeg } = at(u).camera
      expect(bearingDeg >= 350 - 1e-9 || bearingDeg <= 20 + 1e-9).toBe(true)
    }
  })

  it('leaves the finished segment and then enters the next one, with no moving point between', () => {
    const at = setup('fly', 30_000)
    expect(at(0)).toMatchObject({
      progress: 1,
      markerAlpha: 1,
      segment: {
        index: 2,
        inTransition: true,
      },
    })
    expect(at(0.5).markerAlpha).toBe(0)
    expect(at(1)).toMatchObject({
      progress: 0,
      markerAlpha: 1,
      segment: { index: 3 },
    })
  })

  it('points out the next route during a flight only, easing in and out', () => {
    const at = setup('fly', 30_000)
    const strengths = STEPS.map(u => at(u).segment!.upcoming?.strength ?? 0)
    expect(strengths[0]).toBe(0)
    expect(strengths[strengths.length - 1]).toBe(0)
    expect(strengths[100]).toBe(1)
    expect(Math.max(...strengths.slice(1).map((strength, i) => Math.abs(strength - strengths[i])))).toBeLessThan(0.07)
    // Still the same route after the change of segment halfway.
    expect(new Set(STEPS.slice(1, -1).map(u => at(u).segment!.upcoming?.index))).toEqual(new Set([3]))
    for (const kind of ['pan', 'fade'] as const) {
      const other = setup(kind, 1500)
      expect(STEPS.every(u => other(u).segment!.upcoming === undefined)).toBe(true)
    }
  })

  it.each([[5000, 9 / 16], [30_000, 9 / 16], [100_000, 1], [100_000, 16 / 9]])('sees both ends halfway through a flight of %i m (aspect %f)', (northM, aspect) => {
    for (const bearingDeg of [0, 45, 90]) {
      const from = frameAt(0, { bearingDeg })
      const to = frameAt(northM, { bearingDeg })
      const { camera } = createTransition({
        kind: 'fly',
        index: 0,
        from,
        to,
        aspect,
        groundAt: () => null,
      })(0.5)
      const view = {
        pose: toCameraPose(camera, camera.target.altM),
        focal: 0.5 / Math.tan(MAP_VERTICAL_FOV_RAD / 2),
        center: {
          x: aspect / 2,
          y: 0.5,
        },
        bounds: {
          left: 0,
          top: 0,
          right: aspect,
          bottom: 1,
        },
        reserved: [],
        terrain: null,
      }
      for (const { camera: { target } } of [from, to]) {
        const point = projectPoint(view, target.lng, target.lat, target.altM)
        expect(point).not.toBeNull()
        expect(point!.x).toBeGreaterThan(0)
        expect(point!.x).toBeLessThan(aspect)
        expect(point!.y).toBeGreaterThan(0)
        expect(point!.y).toBeLessThan(1)
      }
    }
  })

  it('changes place in a fade only while the picture is fully black', () => {
    const at = setup('fade', 300_000)
    let switches = 0
    let peak = 0
    STEPS.slice(1).forEach((u, i) => {
      const before = at(STEPS[i])
      const after = at(u)
      peak = Math.max(peak, after.segment?.blackout ?? 0)
      if (before.camera.target.lat !== after.camera.target.lat) {
        switches++
        expect(after.segment?.blackout).toBe(1)
      }
    })
    expect(switches).toBe(1)
    expect(peak).toBe(1)
    expect(at(0).segment?.blackout).toBe(0)
    expect(at(1).segment?.blackout).toBe(0)
  })

  it('never darkens a pan or a flight', () => {
    for (const kind of ['pan', 'fly'] as const) {
      const at = setup(kind, 1500)
      expect(STEPS.every(u => at(u).segment?.blackout === 0)).toBe(true)
    }
  })

  it('stays straight down when both ends do', () => {
    const down = {
      pitchDeg: 0,
      aimOffsetDeg: 0,
      bearingDeg: 0,
    }
    // A ridge between the two, high enough to need avoiding.
    const at = createTransition({
      kind: 'pan',
      index: 0,
      from: frameAt(0, down),
      to: frameAt(1800, down),
      aspect: ASPECT,
      groundAt: (_lng, lat) => (Math.abs(((lat - 24) * M_PER_DEG) - 900) < 200 ? 2500 : 900),
    })
    for (const u of STEPS) {
      expect(at(u).camera).toMatchObject(down)
    }
    expect(toCameraPose(at(0.5).camera, 1000).altitudeM).toBeGreaterThan(2500)
  })

  it.each([['pan', 1800], ['fly', 3000], ['fly', 20_000]] as const)('%s over %i m rises over a ridge instead of flying into it', (kind, northM) => {
    const from = frameAt(0, { bearingDeg: 0 })
    const to = frameAt(northM, { bearingDeg: 0 })
    // The camera trails about 725 m south of its target, which is on the near side of this ridge at both ends.
    const groundAt = (_lng: number, lat: number) => 1000 + (1800 * Math.exp(-((((lat - 24) * M_PER_DEG) - (northM * 0.3)) ** 2) / (2 * (150 ** 2))))
    const at = createTransition({
      kind,
      index: 0,
      from,
      to,
      aspect: ASPECT,
      groundAt,
    })
    for (const u of STEPS) {
      const { camera } = at(u)
      const pose = toCameraPose(camera, camera.target.altM)
      expect(pose.altitudeM).toBeGreaterThan(groundAt(pose.lng, pose.lat))
    }
    expect(at(0).camera).toEqual(from.camera)
    expect(at(1).camera.pitchDeg).toBeCloseTo(to.camera.pitchDeg, 6)
  })

  it('crosses the date line the short way', () => {
    const at = createTransition({
      kind: 'pan',
      index: 0,
      from: frameAt(0, {
        target: {
          lng: 179.995,
          lat: 0,
          altM: 0,
        },
      }),
      to: frameAt(0, {
        target: {
          lng: -179.995,
          lat: 0,
          altM: 0,
        },
      }),
      aspect: ASPECT,
      groundAt: () => null,
    })
    expect(Math.abs(at(0.5).camera.target.lng)).toBeCloseTo(180, 6)
  })
})
