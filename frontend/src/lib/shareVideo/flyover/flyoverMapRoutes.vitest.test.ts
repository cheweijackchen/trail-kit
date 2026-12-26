import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FLYOVER_FLIGHT_HIGHLIGHT } from './constants'
import type { FlyoverFrame } from './flyoverCamera'
import { buildStyle, createFlyoverMap, type FlyoverMapParams, progressGradient } from './flyoverMap'

const setPaintProperty = vi.fn()
const addLayer = vi.fn()

vi.mock('maplibre-gl', () => ({
  Map: class {
    on() {}
    off() {}
    once(_event: string, done: () => void) {
      done()
    }

    setPaintProperty = setPaintProperty
    addLayer = addLayer
    removeLayer() {}
    removeSource() {}
    addSource() {}
    setTerrain() {}
    setCenterElevation() {}
    areTilesLoaded() {
      return true
    }

    isSourceLoaded() {
      return true
    }

    getCanvas() {
      return document.createElement('canvas')
    }

    calculateCameraOptionsFromCameraLngLatAltRotation() {
      return {}
    }

    jumpTo() {}
    redraw() {}
    remove() {}
  },
}))

const LINES = [0, 1, 2].map(i => [[121 + i, 24], [121.01 + i, 24]] as [number, number][])
const COLORS = ['red', 'green', 'blue'].map(track => ({
  track,
  base: `${track}-base`,
}))

function frameOf(index: number, progress: number): FlyoverFrame {
  return {
    progress,
    markerAlpha: 1,
    groundFromTerrain: true,
    segment: {
      index,
      inTransition: false,
      blackout: 0,
    },
    camera: {
      target: {
        lng: 121,
        lat: 24,
        altM: 0,
      },
      distanceM: 500,
      bearingDeg: 0,
      pitchDeg: 0,
      aimOffsetDeg: 0,
    },
  }
}

const PARAMS: FlyoverMapParams = {
  route: LINES[0],
  routes: LINES,
  colors: COLORS,
  initial: frameOf(0, 0),
  width: 1080,
  height: 1920,
}

const gradients = () => Object.fromEntries(setPaintProperty.mock.calls.filter(([, name]) => name === 'line-gradient').map(([layer, , value]) => [layer, value]))

describe('several routes on the map', () => {
  beforeEach(() => vi.clearAllMocks())

  it('gives each a source of its own, with all travelled parts above all remaining ones', () => {
    const { sources, layers } = buildStyle(PARAMS)
    expect(layers.map(({ id }) => id)).toEqual([
      'flyover-satellite',
      'flyover-route-base', 'flyover-route-base-1', 'flyover-route-base-2',
      'flyover-route-progress', 'flyover-route-progress-1', 'flyover-route-progress-2',
    ])
    expect(['flyover-route', 'flyover-route-1', 'flyover-route-2'].map(id => (sources[id] as { data: { geometry: { coordinates: unknown; }; }; }).data.geometry.coordinates)).toEqual(LINES)
    expect(layers.slice(1, 4).map(({ paint }) => (paint as Record<string, unknown>)['line-color'])).toEqual(['red-base', 'green-base', 'blue-base'])
  })

  it('finishes the routes before the current one and leaves the later ones untouched', async () => {
    const map = await createFlyoverMap(PARAMS)
    setPaintProperty.mockClear()
    map.render(frameOf(1, 0.4))
    expect(gradients()).toEqual({
      'flyover-route-progress': progressGradient(1, 'red'),
      'flyover-route-progress-1': progressGradient(0.4, 'green'),
    })
    // Seeking back undoes it.
    setPaintProperty.mockClear()
    map.render(frameOf(0, 0.2))
    expect(gradients()).toEqual({
      'flyover-route-progress': progressGradient(0.2, 'red'),
      'flyover-route-progress-1': progressGradient(0, 'green'),
    })
    map.dispose()
  })

  it('recolors only the route whose colors changed', async () => {
    const map = await createFlyoverMap(PARAMS)
    setPaintProperty.mockClear()
    map.setColors(COLORS.map(color => ({ ...color })))
    expect(setPaintProperty).not.toHaveBeenCalled()
    map.setColors(COLORS.map((color, i) => (i === 1
      ? {
        track: 'pink',
        base: 'pink-base',
      }
      : color)))
    map.render(frameOf(0, 0))
    expect(setPaintProperty.mock.calls).toEqual([
      ['flyover-route-base-1', 'line-color', 'pink-base'],
      ['flyover-route-progress-1', 'line-gradient', progressGradient(0, 'pink')],
    ])
    map.dispose()
  })

  it.each([true, false])('makes the next route stand out during a flight and puts it back (remaining route shown: %s)', async (showRemaining) => {
    const map = await createFlyoverMap(PARAMS)
    map.setRouteStyle({
      widthScale: 1,
      showRemaining,
    })
    const paintOf = (layer: string, name: string) => setPaintProperty.mock.calls.filter(call => call[0] === layer && call[1] === name).at(-1)?.[2] as number
    const flying = (strength: number) => ({
      ...frameOf(0, 1),
      segment: {
        index: 0,
        inTransition: true,
        blackout: 0,
        upcoming: {
          index: 1,
          strength,
        },
      },
    })
    const plain = showRemaining ? 0.55 : 0
    const width = paintOf('flyover-route-base-1', 'line-width')
    map.render(flying(1))
    expect(paintOf('flyover-route-base-1', 'line-width')).toBeCloseTo(width * FLYOVER_FLIGHT_HIGHLIGHT.widthScale)
    expect(paintOf('flyover-route-base-1', 'line-opacity')).toBe(FLYOVER_FLIGHT_HIGHLIGHT.opacity)
    expect(paintOf('flyover-route-base-2', 'line-width')).toBe(width)
    map.render(flying(0.5))
    expect(paintOf('flyover-route-base-1', 'line-opacity')).toBeCloseTo((plain + FLYOVER_FLIGHT_HIGHLIGHT.opacity) / 2)
    // Also when seeking out of the flight.
    map.render(frameOf(1, 0))
    expect(paintOf('flyover-route-base-1', 'line-width')).toBe(width)
    expect(paintOf('flyover-route-base-1', 'line-opacity')).toBe(plain)
    map.dispose()
  })

  it('styles all of them alike, and keeps the imagery below the lowest line', async () => {
    const map = await createFlyoverMap(PARAMS)
    setPaintProperty.mockClear()
    map.setRouteStyle({
      widthScale: 1,
      showRemaining: false,
    })
    expect(setPaintProperty.mock.calls).toEqual(['', '-1', '-2'].map(suffix => [`flyover-route-base${suffix}`, 'line-opacity', 0]))
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    map.setTerrain(0)
    expect(addLayer).toHaveBeenCalledWith(expect.objectContaining({ id: 'flyover-satellite' }), 'flyover-route-base')
    getContext.mockRestore()
    map.dispose()
  })
})
