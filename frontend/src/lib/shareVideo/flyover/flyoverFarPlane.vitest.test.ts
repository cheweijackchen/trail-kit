import { describe, expect, it, vi } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import type { FlyoverFrame } from './flyoverCamera'
import { createFlyoverMap } from './flyoverMap'
import { TERRAIN_EXAGGERATION } from '../../mapTiles'

interface Transform {
  farZ: number;
  nearZ: number;
  pixelsPerMeter: number;
  autoCalculateNearFarZ: boolean;
  resize: (width: number, height: number) => void;
  setFov: (deg: number) => void;
  setZoom: (zoom: number) => void;
  setCenter: (center: unknown) => void;
  setElevation: (elevation: number) => void;
  setPitch: (pitch: number) => void;
  setMaxPitch: (pitch: number) => void;
  clone: () => Transform;
  apply: (from: Transform, constrain: boolean) => void;
  getCameraAltitude: () => number;
  calculateCenterFromCameraLngLatAlt: (lngLat: unknown, altitude: number, bearing: number, pitch: number) => { center: unknown; elevation: number; zoom: number; };
}

const { transforms, load } = vi.hoisted(() => ({
  transforms: [] as unknown[],
  // Not literals, so tsc does not type check MapLibre's sources.
  load: async () => {
    const transformPath = 'maplibre-gl/src/geo/projection/mercator_transform'
    const lngLatPath = 'maplibre-gl/src/geo/lng_lat'
    const { MercatorTransform }: { MercatorTransform: new () => unknown; } = await import(/* @vite-ignore */ transformPath)
    const { LngLat }: { LngLat: { convert: (at: unknown) => unknown; }; } = await import(/* @vite-ignore */ lngLatPath)
    return {
      MercatorTransform,
      LngLat,
    }
  },
}))

/** A map without WebGL that places MapLibre's own transform as the real one does. */
vi.mock('maplibre-gl', async () => {
  const { MercatorTransform, LngLat } = await load()
  class Map {
    transform = new MercatorTransform() as Transform
    constructor() {
      this.transform.resize(1080, 1920)
      this.transform.setMaxPitch(85)
      transforms.push(this.transform)
    }

    on() {}
    once(_type: string, listener: () => void) {
      listener()
    }

    calculateCameraOptionsFromCameraLngLatAltRotation(at: unknown, altitude: number, bearing: number, pitch: number) {
      return {
        ...this.transform.calculateCenterFromCameraLngLatAlt(LngLat.convert(at), altitude, bearing, pitch),
        pitch,
      }
    }

    jumpTo({ center, zoom, elevation, pitch }: { center: unknown; zoom: number; elevation: number; pitch: number; }) {
      const next = this.transform.clone()
      next.setPitch(pitch)
      next.setElevation(elevation)
      next.setZoom(zoom)
      next.setCenter(center)
      this.transform.apply(next, false)
    }

    redraw() {}
    setPaintProperty() {}
    remove() {}
  }
  return { Map }
})

const frameAt = (distanceM: number, pitchDeg: number, segment: boolean): FlyoverFrame => ({
  camera: {
    target: {
      lng: 121.1,
      lat: 23.8,
      altM: 3000,
    },
    distanceM,
    bearingDeg: 90,
    pitchDeg,
    aimOffsetDeg: 0,
  },
  groundFromTerrain: true,
  progress: 0,
  markerAlpha: 0,
  ...(segment && {
    segment: {
      index: 0,
      inTransition: true,
      blackout: 0,
    },
  }),
})

async function render(frame: FlyoverFrame) {
  const handle = await createFlyoverMap({
    route: [],
    colors: {
      track: '',
      base: '',
    },
    withoutRoute: true,
    initial: frame,
    width: 1080,
    height: 1920,
  })
  handle.render(frame)
  return transforms.at(-1) as Transform
}

/** Depth in pixels of the ground at `altitudeM` that the top edge of the frame shows. */
function depthAtTop(transform: Transform, pitchDeg: number, altitudeM: number) {
  const half = MAP_VERTICAL_FOV_RAD / 2
  const slantM = (transform.getCameraAltitude() - altitudeM) / Math.cos((pitchDeg * Math.PI / 180) + half)
  return slantM * Math.cos(half) * transform.pixelsPerMeter
}

/** About the depth of the sea east of Taiwan. */
const SEA_FLOOR_M = -6000 * TERRAIN_EXAGGERATION

describe('far plane of the flyover map', () => {
  it.each([[148_833, 21.9], [60_000, 30], [40_000, 0]])('reaches the sea floor in a video of several segments (%i m, %f deg)', async (distanceM, pitchDeg) => {
    const transform = await render(frameAt(distanceM, pitchDeg, true))
    expect(transform.farZ).toBeGreaterThan(depthAtTop(transform, pitchDeg, SEA_FLOOR_M))
  })

  it('leaves the planes to MapLibre for a single route', async () => {
    const single = await render(frameAt(148_833, 21.9, false))
    expect(single.autoCalculateNearFarZ).toBe(true)
    // This is why the override is needed: when it no longer holds, the override can go.
    expect(single.farZ).toBeLessThan(depthAtTop(single, 21.9, SEA_FLOOR_M))
  })

  it('leaves them alone where the horizon is in or near the frame', async () => {
    const transform = await render(frameAt(1000, 65, true))
    expect(transform.autoCalculateNearFarZ).toBe(true)
  })
})
