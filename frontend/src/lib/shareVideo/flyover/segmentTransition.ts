import {
  FLYOVER_BLACKOUT, FLYOVER_FLIGHT_HIGHLIGHT, FLYOVER_FLIGHT_MARGIN, FLYOVER_FLIGHT_PITCH, FLYOVER_TRANSITION_CLEARANCE_M, FLYOVER_TRANSITION_MARKER_FADE,
  FLYOVER_TRANSITION_MAX_DISTANCE_M, FLYOVER_TRANSITION_MAX_LIFT_M, type FlyoverTransitionKind, MAP_VERTICAL_FOV_RAD,
} from './constants'
import type { ElevationSampler } from './demSampler'
import type { FlyoverCameraState, FlyoverFrame } from './flyoverCamera'
import { distanceBetweenM, lerp, lerpLog, normalizeDegrees } from './geo'
import { type FlyoverCameraPose, toCameraPose } from './mapCamera'
import { clamp01, easeInOutCubic } from '../timeline'

const DEG = Math.PI / 180
const TAN_HALF_V = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
/** Moments of a transition at which the way is checked. */
const CLEARANCE_STEPS = 60
/** Slack for rounding when a moment is compared with the ends. */
const TOLERANCE = 1e-6
const LIFT_STEP_M = 50
/** The way is only checked where the rise has reached this share of its height. */
const LIFT_SHAPE_MIN = 0.1
/** Where the frame is checked for ground, as shares of its half width / height from the middle. */
const VIEW_COLUMNS = [-1, 0, 1]
const VIEW_ROWS = [-1, -0.5, 0, 0.5, 1]
const VIEW_DEPTH_STEPS = 8
const NEAR_PLANE_ROOM = 1.5
const METERS_PER_DEG = DEG * 6_371_008.8

/** How to get to a segment that starts `distanceM` from where the one before it ended. */
export function transitionKindFor(distanceM: number): FlyoverTransitionKind {
  if (distanceM <= FLYOVER_TRANSITION_MAX_DISTANCE_M.pan) {
    return 'pan'
  }
  return distanceM <= FLYOVER_TRANSITION_MAX_DISTANCE_M.fly ? 'fly' : 'fade'
}

interface Params {
  kind: FlyoverTransitionKind;
  /** The segment left behind; the transition leads to `index + 1`. */
  index: number;
  /** The last frame of that segment's travel. */
  from: FlyoverFrame;
  /** The first frame of the next one's. */
  to: FlyoverFrame;
  /** Frame width / height. */
  aspect: number;
  /** Ground height as the map draws it; null where unknown. */
  groundAt: ElevationSampler;
}

/** Shortest signed turn (degrees) between two angles. */
function turnBetween(from: number, to: number): number {
  return normalizeDegrees(to - from + 180) - 180
}

/** 0 at both ends, 1 halfway, with no slope at either. */
function bump(u: number): number {
  return Math.sin(Math.PI * u) ** 2
}

/** The rise over the terrain: as `bump`, but up sooner, as mountains near the ends would ask for a far higher one. */
function liftShape(u: number): number {
  return easeInOutCubic(clamp01(Math.min(u, 1 - u) / 0.4))
}

/** Depth (meters) of MapLibre's near plane, 1 / 75 of the way to the map center, which lies at sea level (see `render`). */
function nearPlaneM({ altitudeM, pitchDeg }: FlyoverCameraPose): number {
  return Math.max(0, altitudeM) / Math.cos(Math.min(pitchDeg, 85) * DEG) / 75
}

/** Depth of the nearest ground anywhere in the frame, at most `reachM`. */
function nearestGroundM(pose: FlyoverCameraPose, aspect: number, groundAt: ElevationSampler, reachM: number): number {
  const sinPitch = Math.sin(pose.pitchDeg * DEG)
  const cosPitch = Math.cos(pose.pitchDeg * DEG)
  const sinBearing = Math.sin(pose.bearingDeg * DEG)
  const cosBearing = Math.cos(pose.bearingDeg * DEG)
  const lngScale = METERS_PER_DEG * Math.cos(pose.lat * DEG)
  for (let i = 1; i <= VIEW_DEPTH_STEPS; i++) {
    const depth = (reachM * i) / VIEW_DEPTH_STEPS
    for (const row of VIEW_ROWS) {
      const up = row * TAN_HALF_V
      const along = depth * (sinPitch + (up * cosPitch))
      const altitudeM = pose.altitudeM + (depth * ((up * sinPitch) - cosPitch))
      for (const column of VIEW_COLUMNS) {
        const right = depth * column * TAN_HALF_V * aspect
        const ground = groundAt(
          pose.lng + (((along * sinBearing) + (right * cosBearing)) / lngScale),
          pose.lat + (((along * cosBearing) - (right * sinBearing)) / METERS_PER_DEG),
        )
        if (ground !== null && altitudeM < ground) {
          return (reachM * (i - 1)) / VIEW_DEPTH_STEPS
        }
      }
    }
  }
  return reachM
}

/** Camera distance at which two points `apartM` from each other fit the frame whichever way they lie. */
function distanceToSeeBoth(apartM: number, aspect: number): number {
  return (apartM * FLYOVER_FLIGHT_MARGIN) / (2 * TAN_HALF_V * Math.min(1, aspect))
}

/** Moves the camera straight up by `liftM`, still aiming at its target. */
function lifted(camera: FlyoverCameraState, liftM: number): FlyoverCameraState {
  if (liftM <= 0) {
    return camera
  }
  const out = camera.distanceM * Math.sin(camera.pitchDeg * DEG)
  const up = (camera.distanceM * Math.cos(camera.pitchDeg * DEG)) + liftM
  return {
    ...camera,
    distanceM: Math.hypot(out, up),
    pitchDeg: Math.atan2(out, up) / DEG,
  }
}

/**
 * The frames between two segments, by the share `u` (0..1) of the transition. They start exactly at `from` and end
 * exactly at `to`, where the travels stand still, so nothing jumps.
 */
export function createTransition({ kind, index, from, to, aspect, groundAt }: Params): (u: number) => FlyoverFrame {
  const a = from.camera
  const b = to.camera
  const turn = turnBetween(a.bearingDeg, b.bearingDeg)
  const eastDeg = turnBetween(a.target.lng, b.target.lng)
  const peakM = kind === 'fly' ? distanceToSeeBoth(distanceBetweenM(a.target, b.target), aspect) : 0

  /** The move without regard to the terrain. */
  function moveAt(u: number): FlyoverCameraState {
    const e = easeInOutCubic(u)
    const distanceM = lerpLog(a.distanceM, b.distanceM, e)
    const pitchDeg = lerp(a.pitchDeg, b.pitchDeg, e)
    const aimOffsetDeg = lerp(a.aimOffsetDeg, b.aimOffsetDeg, e)
    // The rise is even in zoom, so the ground moves little while the camera is still low.
    const high = kind === 'fly' ? bump(u) : 0
    return {
      target: {
        lng: a.target.lng + (eastDeg * e),
        lat: lerp(a.target.lat, b.target.lat, e),
        altM: lerp(a.target.altM, b.target.altM, e),
      },
      distanceM: high > 0 ? lerpLog(distanceM, Math.max(distanceM, peakM), high) : distanceM,
      bearingDeg: normalizeDegrees(a.bearingDeg + (turn * e)),
      pitchDeg: lerp(pitchDeg, Math.min(pitchDeg, FLYOVER_FLIGHT_PITCH), high),
      aimOffsetDeg: aimOffsetDeg * (1 - high),
    }
  }

  /** Whether anything stands in the way of the camera at `u` when it is raised by `liftM`, compared with both ends. */
  function measure(u: number, liftM: number) {
    const camera = lifted(moveAt(u), liftM * liftShape(u))
    const pose = toCameraPose(camera, camera.target.altM)
    const ground = groundAt(pose.lng, pose.lat)
    // Whatever comes closer than MapLibre's near plane is cut open. Hills farther away may briefly hide the view.
    const viewM = nearPlaneM(pose) * NEAR_PLANE_ROOM
    return {
      heightM: Math.min(ground === null ? Infinity : pose.altitudeM - ground, FLYOVER_TRANSITION_CLEARANCE_M),
      /** 0..1: how much of the depth that should be free is. */
      view: nearestGroundM(pose, aspect, groundAt, viewM) / viewM,
    }
  }

  /**
   * One smooth rise and fall over the whole transition, as low as keeps the picture whole. What is asked for never
   * exceeds what the two ends have. Where nothing up to the limit is enough, the height that misses least.
   */
  function neededLift(): number {
    const start = measure(0, 0)
    const end = measure(1, 0)
    /** 0 = nothing is in the way. */
    const missing = (liftM: number) => {
      let sum = 0
      for (let i = 1; i < CLEARANCE_STEPS; i++) {
        const u = i / CLEARANCE_STEPS
        // Next to the ends the camera has hardly moved yet, and hardly risen.
        if (liftShape(u) >= LIFT_SHAPE_MIN) {
          const { heightM, view } = measure(u, liftM)
          const e = easeInOutCubic(u)
          sum += Math.max(0, 1 - (heightM / lerp(start.heightM, end.heightM, e))) + Math.max(0, lerp(start.view, end.view, e) - view)
        }
      }
      return sum
    }
    let best = 0
    let least = Infinity
    for (let liftM = 0; liftM <= FLYOVER_TRANSITION_MAX_LIFT_M && least > TOLERANCE; liftM += LIFT_STEP_M) {
      const now = missing(liftM)
      if (now < least) {
        best = liftM
        least = now
      }
    }
    return best
  }

  const liftM = kind === 'fade' ? 0 : neededLift()
  const { start: blackStart, end: blackEnd } = FLYOVER_BLACKOUT

  return (rawU) => {
    const u = clamp01(rawU)
    const arrived = u >= (kind === 'fade' ? blackStart : 0.5)
    const near = arrived ? to : from
    const fromEnd = Math.min(u, 1 - u)
    return {
      ...near,
      camera: kind === 'fade' || fromEnd === 0 ? near.camera : lifted(moveAt(u), liftM * liftShape(u)),
      groundFromTerrain: from.groundFromTerrain && to.groundFromTerrain,
      markerAlpha: near.markerAlpha * (1 - easeInOutCubic(fromEnd / FLYOVER_TRANSITION_MARKER_FADE)),
      segment: {
        index: arrived ? index + 1 : index,
        inTransition: true,
        blackout: kind === 'fade' ? clamp01(Math.min(u / blackStart, (1 - u) / (1 - blackEnd))) : 0,
        ...(kind === 'fly' && {
          upcoming: {
            index: index + 1,
            strength: easeInOutCubic(clamp01(Math.min(u / FLYOVER_FLIGHT_HIGHLIGHT.fadeIn, (1 - u) / FLYOVER_FLIGHT_HIGHLIGHT.fadeOut))),
          },
        }),
      },
    }
  }
}
