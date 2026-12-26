import {
  FLYOVER_BLACKOUT, FLYOVER_FLIGHT_MARGIN, FLYOVER_FLIGHT_PITCH, FLYOVER_TRANSITION_CLEARANCE_M, FLYOVER_TRANSITION_MARKER_FADE,
  FLYOVER_TRANSITION_MAX_DISTANCE_M, type FlyoverTransitionKind, MAP_VERTICAL_FOV_RAD,
} from './constants'
import type { ElevationSampler } from './demSampler'
import type { FlyoverCameraState, FlyoverFrame } from './flyoverCamera'
import { distanceBetweenM, lerp, lerpLog, normalizeDegrees } from './geo'
import { toCameraPose } from './mapCamera'
import { clamp01, easeInOutCubic } from '../timeline'

const DEG = Math.PI / 180
const TAN_HALF_V = Math.tan(MAP_VERTICAL_FOV_RAD / 2)
/** Moments of a transition at which its height above the ground is checked. */
const CLEARANCE_STEPS = 120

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

  /** Height of the camera above the ground right under it; null where that is unknown. */
  function heightAt(u: number): number | null {
    const camera = moveAt(u)
    const pose = toCameraPose(camera, camera.target.altM)
    const ground = groundAt(pose.lng, pose.lat)
    return ground === null ? null : pose.altitudeM - ground
  }

  /**
   * One smooth rise and fall over the whole transition, as high as its worst moment needs. The clearance asked for
   * never exceeds that of the two ends, so the rise can start from nothing there.
   */
  function neededLift(): number {
    const [startM, endM] = [heightAt(0), heightAt(1)].map(height => Math.min(height ?? Infinity, FLYOVER_TRANSITION_CLEARANCE_M))
    let liftM = 0
    for (let i = 1; i < CLEARANCE_STEPS; i++) {
      const u = i / CLEARANCE_STEPS
      const height = heightAt(u)
      if (height !== null) {
        liftM = Math.max(liftM, (lerp(startM, endM, easeInOutCubic(u)) - height) / bump(u))
      }
    }
    return liftM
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
      camera: kind === 'fade' || fromEnd === 0 ? near.camera : lifted(moveAt(u), liftM * bump(u)),
      groundFromTerrain: from.groundFromTerrain && to.groundFromTerrain,
      markerAlpha: near.markerAlpha * (1 - easeInOutCubic(fromEnd / FLYOVER_TRANSITION_MARKER_FADE)),
      segment: {
        index: arrived ? index + 1 : index,
        inTransition: true,
        blackout: kind === 'fade' ? clamp01(Math.min(u / blackStart, (1 - u) / (1 - blackEnd))) : 0,
      },
    }
  }
}
