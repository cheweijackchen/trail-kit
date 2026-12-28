import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAP_VERTICAL_FOV_RAD } from './constants'
import { loadElevationSampler } from './demSampler'
import { createFlyoverMap, type FlyoverMapHandle } from './flyoverMap'
import type { FlyoverOverlayFactory } from './flyoverOverlay'
import { createFlyoverRenderer } from './flyoverRenderer'
import { toCameraPose } from './mapCamera'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { freeViewCamera, isAheadOfCamera, stageVerticalFovRad, projectFromPose } from './stageView'
import { flyoverTemplate } from '../templates/flyover'
import { flyoverBroadcastTemplate } from '../templates/flyoverBroadcast'
import { flyoverElevationTemplate } from '../templates/flyoverElevation'
import { flyoverHudTemplate } from '../templates/flyoverHud'
import { flyoverPulseTemplate } from '../templates/flyoverPulse'
import { flyoverStatsTemplate } from '../templates/flyoverStats'
import type { ShareVideoOptions, VideoForeground, VideoStage } from '../types'

vi.mock('./flyoverMap', () => ({ createFlyoverMap: vi.fn() }))
vi.mock('./demSampler', () => ({ loadElevationSampler: vi.fn() }))

const STAGE: VideoStage = {
  width: 1200,
  height: 1000,
  frame: {
    x: 375,
    y: 100,
    width: 450,
    height: 800,
  },
}

const RENDER_OPTIONS = {
  ...OVERLAY_TEST_OPTIONS,
  baseRouteColors: {
    light: 'gray',
    dark: 'gray',
    image: 'gray',
  },
} as ShareVideoOptions

describe('stageVerticalFovRad', () => {
  it.each([
    [1200, 1000, 800],
    [400, 900, 700],
    [2560, 1300, 400],
    [800, 3000, 500],
  ])('projects like a frame-sized map inside the frame (%i x %i stage, %i px frame)', (width, height, frameHeight) => {
    const stage: VideoStage = {
      width,
      height,
      frame: {
        x: (width - (frameHeight * 9 / 16)) / 2,
        y: (height - frameHeight) / 2,
        width: frameHeight * 9 / 16,
        height: frameHeight,
      },
    }
    const focal = (mapHeight: number, fov: number) => (mapHeight / 2) / Math.tan(fov / 2)
    const frameFocal = focal(frameHeight, MAP_VERTICAL_FOV_RAD)
    const stageFocal = focal(height, stageVerticalFovRad(stage))
    // A point in camera coordinates, seen on both maps (both centered on the same canvas point).
    for (const [x, y, z] of [[0, 0, 5], [1, -1.5, 5], [-2, 3, 9]]) {
      expect((width / 2) + ((stageFocal * x) / z) - stage.frame.x).toBeCloseTo((stage.frame.width / 2) + ((frameFocal * x) / z), 6)
      expect((height / 2) + ((stageFocal * y) / z) - stage.frame.y).toBeCloseTo((frameHeight / 2) + ((frameFocal * y) / z), 6)
    }
  })

  it('is exactly the default when the frame is as tall as the stage', () => {
    expect(stageVerticalFovRad({
      ...STAGE,
      height: 800,
    })).toBe(MAP_VERTICAL_FOV_RAD)
  })
})

const VIEW = {
  target: {
    lng: 121,
    lat: 24,
  },
  distanceM: 1000,
  bearingDeg: 0,
  pitchDeg: 70,
  aimOffsetDeg: 0,
}

describe('freeViewCamera', () => {
  it('uses the ground under the target and keeps a clear view as it is', () => {
    const free = freeViewCamera(VIEW, () => 500, 0)
    expect(free.groundFromTerrain).toBe(true)
    expect(free.camera).toMatchObject({
      pitchDeg: 70,
      target: { altM: 500 },
    })
  })

  it('falls back to the given height while the ground is unknown', () => {
    const free = freeViewCamera(VIEW, () => null, 42)
    expect(free.groundFromTerrain).toBe(false)
    expect(free.camera.target.altM).toBe(42)
  })

  it('raises the camera out of the terrain', () => {
    // A wall south of the target, where the camera would sit.
    const groundAt = (_lng: number, lat: number) => lat < 23.995 ? 800 : 0
    const { camera } = freeViewCamera(VIEW, groundAt, 0)
    const pose = toCameraPose(camera, camera.target.altM)
    expect(camera.pitchDeg).toBeLessThan(70)
    expect(pose.altitudeM).toBeGreaterThan(groundAt(pose.lng, pose.lat))
  })

  it('limits the view direction below the horizon', () => {
    const { camera } = freeViewCamera({
      ...VIEW,
      pitchDeg: 89,
      aimOffsetDeg: 5,
    }, () => null, 0)
    expect(camera.pitchDeg + camera.aimOffsetDeg).toBe(84)
  })

  it('knows what is behind the camera', () => {
    const pose = toCameraPose(freeViewCamera(VIEW, () => 0, 0).camera, 0)
    expect(isAheadOfCamera(pose, {
      ...VIEW.target,
      altM: 0,
    })).toBe(true)
    expect(isAheadOfCamera(pose, {
      lng: 121,
      lat: 23.9,
      altM: 0,
    })).toBe(false)
  })
})

function fakeHandle() {
  return {
    canvas: {
      width: 1200,
      height: 1000,
    } as HTMLCanvasElement,
    setColors: vi.fn(),
    setRouteStyle: vi.fn(),
    setSky: vi.fn(),
    setBaseMap: vi.fn(),
    shownBaseMap: vi.fn(() => 'satellite' as const),
    setTerrain: vi.fn(),
    setBaseMapErrorListener: vi.fn(),
    isHolding: vi.fn(() => false),
    setContours: vi.fn(),
    setBaseLabelsHidden: vi.fn(),
    setOverlayErrorListener: vi.fn(),
    setSize: vi.fn(),
    setVerticalFov: vi.fn(),
    groundAt: vi.fn(() => 0),
    render: vi.fn(),
    settle: vi.fn(() => Promise.resolve()),
    project: vi.fn(() => ({
      x: 600,
      y: 500,
    })),
    dispose: vi.fn(),
  } satisfies FlyoverMapHandle
}

describe('flyover stage drawing', () => {
  const overlayDraw = vi.fn()
  const createOverlay: FlyoverOverlayFactory = () => ({ draw: overlayDraw })
  let handle: ReturnType<typeof fakeHandle>

  beforeEach(() => {
    overlayDraw.mockClear()
    handle = fakeHandle()
    vi.mocked(createFlyoverMap).mockResolvedValue(handle)
    vi.mocked(loadElevationSampler).mockResolvedValue({
      sampler: () => 0,
      zoom: 12,
      tileCount: 1,
    })
  })
  afterEach(() => {
    vi.clearAllMocks()
  })

  function setup() {
    const renderer = createFlyoverRenderer({
      data: makeOverlayTestData({
        timeline: true,
        heartRate: false,
      }),
      options: RENDER_OPTIONS,
      size: OVERLAY_TEST_SIZE,
      createOverlay,
    })
    return {
      renderer,
      ...createRecordingContext(STAGE.width),
    }
  }

  async function ready() {
    const context = setup()
    await context.renderer.prepareFrame?.(0)
    vi.mocked(handle.setSize).mockClear()
    handle.setVerticalFov.mockClear()
    return context
  }

  it('draws a placeholder in the frame and returns false while there is no map', () => {
    const { renderer, ctx, calls } = setup()
    expect(renderer.drawStage?.(ctx, 1000, STAGE)).toBe(false)
    expect(calls).toContainEqual({
      name: 'translate',
      args: [375, 100],
    })
    expect(overlayDraw).toHaveBeenCalledTimes(1)
    renderer.dispose?.()
  })

  it('sizes the map to the stage and draws the overlay scaled and clipped into the frame', async () => {
    const { renderer, ctx, calls } = await ready()
    expect(renderer.drawStage?.(ctx, 1000, STAGE)).toBe(true)
    expect(handle.setSize).toHaveBeenLastCalledWith(1200, 1000, 800)
    expect(handle.setVerticalFov).toHaveBeenLastCalledWith(stageVerticalFovRad(STAGE))
    const names = calls.map(call => call.name)
    expect(calls).toContainEqual({
      name: 'scale',
      args: [450 / 1080, 800 / 1920],
    })
    expect(calls).toContainEqual({
      name: 'rect',
      args: [0, 0, 1080, 1920],
    })
    expect(names).toContain('clip')
    expect(overlayDraw).toHaveBeenCalledTimes(1)
    renderer.dispose?.()
  })

  it('looks from the given view without an overlay', async () => {
    const { renderer, ctx } = await ready()
    const view = renderer.viewAt?.(10_000)
    renderer.drawStage?.(ctx, 10_000, {
      ...STAGE,
      view,
    })
    expect(overlayDraw).not.toHaveBeenCalled()
    const [frame] = handle.render.mock.lastCall as Parameters<FlyoverMapHandle['render']>
    expect(frame.markerAlpha).toBe(1)
    expect(frame.camera).toMatchObject({
      distanceM: view?.distanceM,
      bearingDeg: view?.bearingDeg,
      pitchDeg: view?.pitchDeg,
      aimOffsetDeg: view?.aimOffsetDeg,
      target: view?.target,
    })
    renderer.dispose?.()
  })

  it.each(['prepareFrame', 'drawFrame'] as const)('restores the video viewport in %s after a stage draw', async (step) => {
    const { renderer, ctx } = await ready()
    renderer.drawStage?.(ctx, 0, STAGE)
    if (step === 'prepareFrame') {
      await renderer.prepareFrame?.(0)
    } else {
      renderer.drawFrame(createRecordingContext(1080).ctx, 0)
    }
    expect(handle.setSize.mock.lastCall?.[0]).toBe(1080)
    expect(handle.setVerticalFov).toHaveBeenLastCalledWith(MAP_VERTICAL_FOV_RAD)
    renderer.dispose?.()
  })

  it.each([
    flyoverTemplate,
    flyoverStatsTemplate,
    flyoverElevationTemplate,
    flyoverHudTemplate,
    flyoverPulseTemplate,
    flyoverBroadcastTemplate,
  ])('$id offers the stage preview', (template) => {
    const renderer = template.createRenderer(makeOverlayTestData({
      timeline: true,
      heartRate: true,
    }), RENDER_OPTIONS)
    expect(renderer.drawStage).toBeTypeOf('function')
    expect(renderer.viewAt).toBeTypeOf('function')
  })

  function pin(id: string, lat: number) {
    return {
      id,
      lng: 121,
      lat,
      draw: vi.fn(),
      contains: vi.fn(() => true),
    }
  }

  it('draws the pins in front of the camera, far ones first and under the moving point', async () => {
    const { renderer, ctx, calls } = await ready()
    const view = renderer.viewAt!(0)
    // Looking north, tilted: a place further north is further away, one far south is behind the camera.
    const north = {
      ...view,
      bearingDeg: 0,
      pitchDeg: 60,
    }
    const near = pin('near', view.target.lat)
    const far = pin('far', view.target.lat + 0.01)
    const behind = pin('behind', view.target.lat - 1)
    const order: string[] = []
    near.draw.mockImplementation(() => order.push('near'))
    far.draw.mockImplementation(() => {
      order.push('far')
      expect(calls.some(call => call.name === 'arc')).toBe(false)
    })

    renderer.drawStage?.(ctx, 0, {
      ...STAGE,
      view: north,
      pins: [near, behind, far],
    })

    expect(order).toEqual(['far', 'near'])
    expect(behind.draw).not.toHaveBeenCalled()
    expect(calls.some(call => call.name === 'arc')).toBe(true)
    // The nearest of the pins under the pointer.
    expect(renderer.stagePinAt?.(0.5, 0.5, 0)).toBe('near')
    renderer.drawStage?.(ctx, 0, STAGE)
    expect(renderer.stagePinAt?.(0.5, 0.5, 0)).toBeNull()
    renderer.dispose?.()
  })

  it.each(['drawStage', 'drawFrame'] as const)('draws the pins that ask for it over the moving point in %s', async (step) => {
    const { renderer } = await ready()
    const view = renderer.viewAt!(0)
    const { ctx, calls } = createRecordingContext(step === 'drawStage' ? STAGE.width : 1080)
    const order: string[] = []
    // The moving point is the only thing drawn here with an arc.
    const marked = () => calls.some(call => call.name === 'arc')
    const under = pin('under', view.target.lat)
    const over = {
      ...pin('over', view.target.lat + 0.001),
      overPoint: true,
    }
    under.draw.mockImplementation(() => order.push(`under, point drawn: ${marked()}`))
    over.draw.mockImplementation(() => order.push(`over, point drawn: ${marked()}`))

    if (step === 'drawStage') {
      renderer.drawStage?.(ctx, 0, {
        ...STAGE,
        view,
        pins: [over, under],
      })
    } else {
      renderer.drawFrame(ctx, 0, undefined, [over, under])
    }

    expect(order).toEqual(['under, point drawn: false', 'over, point drawn: true'])
    if (step === 'drawStage') {
      // A click goes to the one on top, though the other is nearer the camera.
      expect(renderer.stagePinAt?.(0.5, 0.5, 0)).toBe('over')
    }
    renderer.dispose?.()
  })

  it('draws the pins of an exported frame, but not on a held picture', async () => {
    const { renderer } = await ready()
    const view = renderer.viewAt!(0)
    const here = pin('here', view.target.lat)
    const { ctx } = createRecordingContext(1080)

    renderer.drawFrame(ctx, 0, undefined, [here])
    expect(here.draw).toHaveBeenCalledTimes(1)
    handle.isHolding.mockReturnValue(true)
    renderer.drawFrame(ctx, 0, undefined, [here])
    expect(here.draw).toHaveBeenCalledTimes(1)
    renderer.dispose?.()
  })
})

describe('flyover foreground locator', () => {
  it('gives video units, the same in the preview and the export', async () => {
    const handle = fakeHandle()
    vi.mocked(createFlyoverMap).mockResolvedValue(handle)
    vi.mocked(loadElevationSampler).mockResolvedValue({
      sampler: () => 0,
      zoom: 12,
      tileCount: 1,
    })
    const renderer = createFlyoverRenderer({
      data: makeOverlayTestData({
        timeline: true,
        heartRate: false,
      }),
      options: RENDER_OPTIONS,
      size: OVERLAY_TEST_SIZE,
    })
    await renderer.prepareFrame?.(0)
    const { target } = renderer.viewAt!(0)
    const found: unknown[] = []
    const foreground: VideoForeground = (_ctx, locate) => {
      found.push(locate(target.lng, target.lat), locate(target.lng, target.lat - 1))
    }

    // The same place in the middle of the picture: of the export canvas, then of the stage.
    handle.project.mockReturnValue({
      x: 270,
      y: 480,
    })
    renderer.drawFrame(createRecordingContext(540).ctx, 0, foreground)
    handle.project.mockReturnValue({
      x: STAGE.frame.x + (STAGE.frame.width / 2),
      y: STAGE.frame.y + (STAGE.frame.height / 2),
    })
    renderer.drawStage?.(createRecordingContext(STAGE.width).ctx, 0, {
      ...STAGE,
      foreground,
    })

    const middle = {
      x: 540,
      y: 960,
    }
    expect(found[0]).toEqual(middle)
    expect(found[2]).toEqual(middle)
    renderer.dispose?.()
    vi.clearAllMocks()
  })
})

describe('projectFromPose', () => {
  const target = {
    lng: 121,
    lat: 23.5,
    altM: 1000,
  }
  const pose = toCameraPose({
    target,
    distanceM: 800,
    bearingDeg: 40,
    pitchDeg: 55,
    aimOffsetDeg: 0,
  }, target.altM)

  it('puts the target in the middle of the frame', () => {
    const at = projectFromPose(pose, target, 9 / 16)!
    expect(at.x).toBeCloseTo(0.5, 3)
    expect(at.y).toBeCloseTo(0.5, 3)
  })

  it('has higher ground higher up the frame, and nothing behind the camera', () => {
    expect(projectFromPose(pose, {
      ...target,
      altM: 1100,
    }, 9 / 16)!.y).toBeLessThan(0.5)
    expect(projectFromPose(pose, {
      lng: pose.lng - 0.05,
      lat: pose.lat - 0.05,
      altM: pose.altitudeM,
    }, 9 / 16)).toBeNull()
  })
})
