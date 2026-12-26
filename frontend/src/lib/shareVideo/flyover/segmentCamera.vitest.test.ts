import { describe, expect, it } from 'vitest'
import { FLYOVER_DEFAULT_PART_SECONDS, MAP_VERTICAL_FOV_RAD } from './constants'
import type { ElevationSampler } from './demSampler'
import { createFlyoverCamera, type FlyoverCamera, type FlyoverFrame, segmentOfFrame } from './flyoverCamera'
import { computeFlyoverSegments } from './flyoverTimeline'
import { distanceBetweenM } from './geo'
import { projectPoint } from './labelLayout'
import { toCameraPose } from './mapCamera'
import type { FlyoverTrackPoint } from './route'
import { createSegmentCamera, preloadStops, type SegmentCameraCache } from './segmentCamera'
import { computeSegmentTimeline, getMinimumDurationMs } from './segmentTimeline'
import type { FlyoverPartSeconds } from '../types'

const ASPECT = 9 / 16
const M_PER_DEG = 111_195
const NO_PARTS: FlyoverPartSeconds = {
  intro: 0,
  outro: 0,
  flat: 0,
  hold: 0,
}

/** A winding climb of about 5 km that starts `northM` north and `eastM` east of the base. */
function makeTrack(northM: number, eastM = 0, reverse = false): FlyoverTrackPoint[] {
  const points = Array.from({ length: 121 }, (_, i) => ({
    lat: 24 + ((northM + (i * 40)) / M_PER_DEG),
    lng: 121 + ((eastM + (Math.sin(i / 9) * 150)) / (M_PER_DEG * Math.cos(24 * Math.PI / 180))),
    altitudeM: 1000 + (i * 5),
  }))
  return reverse ? points.reverse() : points
}

/** Rolling mountains, as the map draws them. */
const hills: ElevationSampler = (lng, lat) => 1800
  + (450 * Math.sin(lat * 260) * Math.cos(lng * 240))
  + (60 * Math.sin(lat * 1300))

interface Options {
  parts?: Partial<FlyoverPartSeconds>;
  durationMs?: number;
  terrain?: ElevationSampler;
  cameraMode?: 'auto' | 'overhead';
  aspect?: number;
}

function setup(tracks: FlyoverTrackPoint[][], { parts, durationMs, terrain, cameraMode, aspect = ASPECT }: Options = {}) {
  const extents = tracks.map(points => ({
    distanceKm: 5,
    start: points[0],
    end: points[points.length - 1],
  }))
  const timeline = computeSegmentTimeline({
    durationMs: durationMs ?? getMinimumDurationMs(extents, parts),
    parts,
    segments: extents,
  })
  const camera = createSegmentCamera({
    segments: tracks.map(points => ({
      points,
      terrain,
    })),
    timeline,
    aspect,
    cameraMode,
  })
  return {
    camera,
    timeline,
  }
}

function angleBetween(a: number, b: number): number {
  return Math.abs(((((b - a) % 360) + 540) % 360) - 180)
}

/** No visible jump around `tMs`; how far the target may move depends on how far away it is seen from. */
function expectContinuous(camera: FlyoverCamera, tMs: number) {
  const before = camera.frameAt(tMs - 0.01).camera
  const after = camera.frameAt(tMs + 0.01).camera
  expect(distanceBetweenM(before.target, after.target) / after.distanceM).toBeLessThan(0.001)
  expect(Math.abs(after.target.altM - before.target.altM)).toBeLessThan(0.1)
  expect(angleBetween(before.bearingDeg, after.bearingDeg)).toBeLessThan(0.01)
  expect(Math.abs(after.pitchDeg - before.pitchDeg)).toBeLessThan(0.01)
  expect(Math.abs(after.aimOffsetDeg - before.aimOffsetDeg)).toBeLessThan(0.01)
  expect(Math.abs(Math.log(after.distanceM / before.distanceM))).toBeLessThan(0.001)
}

/** Where the start and the end of every track are in the frame (shares of its width and height). */
function shownEnds(frame: FlyoverFrame, tracks: FlyoverTrackPoint[][], aspect = ASPECT) {
  const view = {
    pose: toCameraPose(frame.camera, frame.camera.target.altM),
    focal: 0.5 / Math.tan(MAP_VERTICAL_FOV_RAD / 2),
    center: {
      x: 0.5 * aspect,
      y: 0.5,
    },
  }
  return tracks.map(points => [points[0], points[points.length - 1]].every(({ lng, lat }) => {
    const at = projectPoint(view, lng, lat, frame.camera.target.altM)
    return at !== null && at.x >= 0 && at.x <= aspect && at.y >= 0 && at.y <= 1
  }))
}

const APART = {
  pan: 5500,
  fly: 40_000,
  fade: 200_000,
}

describe('createSegmentCamera', () => {
  it.each([
    ['pan', 2, 'auto', undefined],
    ['fly', 2, 'auto', undefined],
    ['pan', 10, 'auto', undefined],
    ['fly', 10, 'auto', undefined],
    ['pan', 3, 'overhead', undefined],
    ['fly', 3, 'overhead', undefined],
    ['pan', 2, 'auto', hills],
    ['fly', 2, 'auto', hills],
    ['fly', 3, 'auto', undefined],
  ] as const)('%s between %i segments (%s) never jumps', (kind, count, cameraMode, terrain) => {
    const { camera, timeline } = setup(Array.from({ length: count }, (_, i) => makeTrack(i * APART[kind])), {
      cameraMode,
      terrain,
    })
    expect(timeline.transitions.map(transition => transition.kind)).toEqual(Array.from({ length: count - 1 }, () => kind))
    for (const { startMs, endMs } of timeline.transitions) {
      expectContinuous(camera, startMs)
      expectContinuous(camera, (startMs + endMs) / 2)
      expectContinuous(camera, endMs)
    }
    expectContinuous(camera, timeline.parts.introEnd)
    expectContinuous(camera, timeline.parts.travelEnd)
    expectContinuous(camera, timeline.parts.outroEnd)
    expectContinuous(camera, timeline.parts.flatTransitionEnd)
  })

  it.each([undefined, hills])('changes place only in the dark when segments are far apart', (terrain) => {
    const { camera, timeline } = setup([makeTrack(0), makeTrack(APART.fade)], { terrain })
    const [{ kind, startMs, endMs }] = timeline.transitions
    expect(kind).toBe('fade')
    expectContinuous(camera, startMs)
    expectContinuous(camera, endMs)
    for (let tMs = 1; tMs <= timeline.durationMs; tMs++) {
      const before = camera.frameAt(tMs - 1)
      const after = camera.frameAt(tMs)
      if (distanceBetweenM(before.camera.target, after.camera.target) > 1000 && tMs < timeline.parts.travelEnd) {
        expect(after.segment?.blackout).toBe(1)
      }
    }
  })

  it('starts the next segment where the last one ended without moving, only turning', () => {
    const { camera, timeline } = setup([makeTrack(0), makeTrack(0, 0, true)])
    const [{ kind, startMs, endMs }] = timeline.transitions
    expect(kind).toBe('pan')
    const from = camera.frameAt(startMs).camera
    for (let u = 0; u <= 1; u += 0.05) {
      const { target, distanceM } = camera.frameAt(startMs + (u * (endMs - startMs))).camera
      expect(distanceBetweenM(from.target, target)).toBeLessThan(1)
      expect(distanceM).toBeCloseTo(from.distanceM, 0)
    }
    expectContinuous(camera, startMs)
    expectContinuous(camera, endMs)
  })

  it('travels every segment from its start to its end, with the parts at their picked length', () => {
    const tracks = Array.from({ length: 10 }, (_, i) => makeTrack(i * APART.pan))
    const { camera, timeline } = setup(tracks)
    expect(timeline.parts.introEnd).toBeCloseTo(FLYOVER_DEFAULT_PART_SECONDS.intro * 1000, 6)
    // The intro moves: the camera did not shorten it on its own.
    expect(camera.frameAt(1000).camera.distanceM).not.toBeCloseTo(camera.frameAt(1900).camera.distanceM, 0)
    timeline.travels.forEach(({ startMs, endMs }, i) => {
      for (const [tMs, point] of [[startMs, tracks[i][0]], [endMs - 0.001, tracks[i][120]]] as const) {
        const frame = camera.frameAt(tMs)
        expect(frame.segment).toEqual({
          index: i,
          inTransition: false,
          blackout: 0,
        })
        const { route, totalM } = segmentOfFrame(camera, frame)
        const at = route.pointAt(frame.progress * totalM)
        expect(distanceBetweenM(at, {
          lat: point.lat,
          lng: point.lng,
        })).toBeLessThan(5)
      }
    })
  })

  it('follows a segment as the camera of that route alone would', () => {
    const track = makeTrack(APART.fly)
    const { camera, timeline } = setup([makeTrack(0), track], { terrain: hills })
    const [, { startMs, endMs }] = timeline.travels
    const travelMs = endMs - startMs
    const alone = createFlyoverCamera(track, {
      durationMs: travelMs,
      aspect: ASPECT,
      terrain: hills,
      parts: NO_PARTS,
    })
    for (let u = 0; u < 1; u += 0.1) {
      const { target, bearingDeg, pitchDeg, distanceM } = camera.frameAt(startMs + (u * travelMs)).camera
      const own = alone.frameAt(u * travelMs).camera
      expect(distanceBetweenM(target, own.target)).toBeLessThan(0.01)
      expect(bearingDeg).toBeCloseTo(own.bearingDeg, 5)
      expect(pitchDeg).toBeCloseTo(own.pitchDeg, 5)
      expect(distanceM).toBeCloseTo(own.distanceM, 5)
    }
  })

  it.each([[ASPECT, 'auto'], [1, 'auto'], [16 / 9, 'overhead']] as const)('closes on all segments (aspect %f, %s)', (aspect, cameraMode) => {
    const tracks = [makeTrack(0), makeTrack(6000, 3000), makeTrack(12_000, -4000)]
    const { camera, timeline } = setup(tracks, {
      aspect,
      cameraMode,
    })
    expect(shownEnds(camera.frameAt(timeline.parts.outroEnd), tracks, aspect)).toEqual([true, true, true])
    expect(shownEnds(camera.frameAt(timeline.durationMs), tracks, aspect)).toEqual([true, true, true])
    expect(camera.frameAt(timeline.durationMs).camera.pitchDeg).toBe(0)
  })

  it('closes on the last segment when the others would shrink to dots', () => {
    const tracks = [makeTrack(0), makeTrack(APART.fade)]
    const { camera, timeline } = setup(tracks)
    expect(shownEnds(camera.frameAt(timeline.durationMs), tracks)).toEqual([false, true])
    const alone = createFlyoverCamera(tracks[1], {
      durationMs: 30_000,
      aspect: ASPECT,
    })
    expect(camera.flatDistanceM).toBeCloseTo(alone.flatDistanceM, 6)
  })

  it('keeps the last segment in sight while it backs off to show the others', () => {
    const tracks = [makeTrack(0), makeTrack(30_000)]
    const { camera, timeline: { parts } } = setup(tracks)
    for (let u = 0; u <= 1; u += 0.02) {
      const { target, distanceM } = camera.frameAt(parts.travelEnd + (u * (parts.outroEnd - parts.travelEnd))).camera
      const end = tracks[1][120]
      expect(distanceBetweenM(target, end)).toBeLessThan(distanceM)
    }
  })

  it('works without any fixed part', () => {
    const { camera, timeline } = setup([makeTrack(0), makeTrack(APART.fly)], { parts: NO_PARTS })
    expect(timeline.travels[0].startMs).toBe(0)
    expect(timeline.travels[1].endMs).toBe(timeline.durationMs)
    expect(camera.frameAt(0).progress).toBe(0)
    expect(camera.frameAt(timeline.durationMs)).toMatchObject({
      progress: 1,
      segment: { index: 1 },
    })
  })

  it('looks straight down through travels and transitions when overhead', () => {
    const { camera, timeline } = setup([makeTrack(0), makeTrack(APART.pan), makeTrack(APART.pan + APART.fly), makeTrack(APART.fade * 2)], {
      cameraMode: 'overhead',
      terrain: hills,
    })
    expect(timeline.transitions.map(({ kind }) => kind)).toEqual(['pan', 'fly', 'fade'])
    for (let tMs = timeline.parts.introEnd; tMs <= timeline.parts.travelEnd; tMs += 50) {
      const { pitchDeg, aimOffsetDeg, bearingDeg } = camera.frameAt(tMs).camera
      expect([pitchDeg, aimOffsetDeg, bearingDeg]).toEqual([0, 0, 0])
    }
  })

  it.each(['pan', 'fly'] as const)('stays above the terrain in a %s, and while backing off at the end', (kind) => {
    const tracks = Array.from({ length: 4 }, (_, i) => makeTrack(i * APART[kind], i * 700))
    const { camera, timeline } = setup(tracks, { terrain: hills })
    const height = (tMs: number) => {
      const { camera: state } = camera.frameAt(tMs)
      const pose = toCameraPose(state, state.target.altM)
      return pose.altitudeM - hills(pose.lng, pose.lat)!
    }
    for (const { startMs, endMs } of [...timeline.transitions, {
      startMs: timeline.parts.travelEnd,
      endMs: timeline.durationMs,
    }]) {
      for (let tMs = startMs; tMs <= endMs; tMs += 20) {
        expect(height(tMs)).toBeGreaterThan(0)
      }
    }
  })
})

describe('createSegmentCamera with custom views', () => {
  const view = (id: string, segmentId: string, arrivalShare: number) => ({
    id,
    segmentId,
    arrivalShare,
    holdMs: 1500,
    bearingOffsetDeg: 120,
    pitchDeg: 30,
    distanceRatio: 2,
  })
  const tracks = [makeTrack(0), makeTrack(APART.fly), makeTrack(APART.fly + APART.pan)]
  const views = [view('b', 's1', 1), view('a', 's0', 1), view('c', 's2', 0)]

  function viewed(list = views, cameraMode?: 'auto' | 'overhead', terrain?: ElevationSampler) {
    const { camera: plain, timeline } = setup(tracks, {
      durationMs: 45_000,
      cameraMode,
      terrain,
    })
    const camera = createSegmentCamera({
      segments: tracks.map((points, i) => ({
        id: `s${i}`,
        points,
        terrain,
      })),
      timeline,
      aspect: ASPECT,
      cameraMode,
      views: list,
    })
    return {
      camera,
      plain,
      timeline,
    }
  }

  it('places the views of every segment on the time of the whole video', () => {
    const { camera, timeline: { travels } } = viewed()
    const { placed, unplaced } = camera.views
    expect(unplaced).toEqual([])
    expect(placed.map(item => item.id)).toEqual(['a', 'b', 'c'])
    placed.forEach((item, i) => {
      expect(item.startMs).toBeGreaterThan(travels[i].startMs)
      expect(item.endMs).toBeLessThan(travels[i].endMs)
    })
  })

  it('shows each view as the camera of that route alone would', () => {
    const { camera, timeline: { travels } } = viewed()
    const { startMs, endMs } = travels[1]
    const alone = createFlyoverCamera(tracks[1], {
      durationMs: endMs - startMs,
      aspect: ASPECT,
      parts: NO_PARTS,
      views: [views[0]],
    })
    for (let u = 0; u < 1; u += 0.05) {
      const tMs = startMs + (u * (endMs - startMs))
      const got = camera.frameAt(tMs).camera
      const own = alone.frameAt(tMs - startMs).camera
      expect(got.pitchDeg).toBeCloseTo(own.pitchDeg, 5)
      expect(angleBetween(got.bearingDeg, own.bearingDeg)).toBeLessThan(1e-4)
      expect(got.distanceM).toBeCloseTo(own.distanceM, 3)
    }
  })

  it.each([undefined, hills])('never jumps where a segment with views meets its transitions', (terrain) => {
    const { camera, timeline } = viewed(views, 'auto', terrain)
    for (const { startMs, endMs } of timeline.travels) {
      expectContinuous(camera, startMs)
      expectContinuous(camera, endMs)
    }
  })

  it('answers about views only during a travel, for the segment being travelled', () => {
    const { camera, timeline: { travels, transitions } } = viewed()
    const [, placed] = camera.views.placed
    const orbit = camera.viewCameraAt(placed.startMs, views)!
    expect(orbit.pitchDeg).toBeCloseTo(30, 5)
    const values = camera.viewValuesAt(placed.startMs, orbit)!
    expect(values.bearingOffsetDeg).toBeCloseTo(120, 5)
    expect(values.distanceRatio).toBeCloseTo(2, 5)
    for (const tMs of [0, (transitions[0].startMs + transitions[0].endMs) / 2, travels[2].endMs + 100]) {
      expect(camera.viewCameraAt(tMs, views)).toBeNull()
      expect(camera.viewValuesAt(tMs, orbit)).toBeNull()
    }
  })

  it('builds again only the segments whose views or terrain changed', () => {
    const { timeline } = viewed()
    const cache: SegmentCameraCache = new Map()
    const build = (list: typeof views) => createSegmentCamera({
      segments: tracks.map((points, i) => ({
        id: `s${i}`,
        points,
        terrain: hills,
      })),
      timeline,
      aspect: ASPECT,
      views: list,
      cache,
    })
    build(views)
    const before = [0, 1, 2].map(i => cache.get(i)!.camera)
    const changed = [view('b', 's1', 0.5), views[1], views[2]]
    const again = build(changed)

    expect([0, 1, 2].map(i => cache.get(i)!.camera === before[i])).toEqual([true, false, true])
    const fresh = viewed(changed, 'auto', hills).camera
    for (let tMs = 0; tMs <= timeline.durationMs; tMs += 500) {
      expect(again.frameAt(tMs)).toEqual(fresh.frameAt(tMs))
    }
  })

  it('takes no views from overhead', () => {
    const { camera, plain, timeline } = viewed(views, 'overhead')
    expect(camera.views).toEqual({
      placed: [],
      unplaced: [],
    })
    for (let tMs = 0; tMs <= timeline.durationMs; tMs += 500) {
      expect(camera.frameAt(tMs)).toEqual(plain.frameAt(tMs))
    }
  })
})

describe('createFlyoverCamera with computed times', () => {
  it('is the same camera when given the times it would compute', () => {
    const params = {
      durationMs: 30_000,
      aspect: ASPECT,
      terrain: hills,
    }
    const usual = createFlyoverCamera(makeTrack(0), params)
    const timed = createFlyoverCamera(makeTrack(0), {
      ...params,
      timing: computeFlyoverSegments(30_000),
    })
    for (let tMs = 0; tMs <= 30_000; tMs += 333) {
      expect(timed.frameAt(tMs)).toEqual(usual.frameAt(tMs))
    }
  })

  it('does not shorten the parts of a short video by itself', () => {
    const camera = createFlyoverCamera(makeTrack(0), {
      durationMs: 6000,
      aspect: ASPECT,
      timing: {
        introEnd: 2000,
        travelEnd: 6000,
        outroEnd: 6000,
        flatTransitionEnd: 6000,
        holdEnd: 6000,
      },
    })
    expect(camera.frameAt(1999).progress).toBe(0)
    expect(camera.frameAt(2500).progress).toBeGreaterThan(0)
  })
})

describe('preloadStops', () => {
  it('keeps the even walk of a single route', () => {
    expect(preloadStops(1200, 500)).toEqual([0, 500, 1000, 1200])
  })

  it('adds closer stops in the transitions, both ends included', () => {
    expect(preloadStops(2000, 1000, [{
      startMs: 300,
      endMs: 800,
    }], 250)).toEqual([0, 300, 550, 800, 1000, 2000])
  })
})
