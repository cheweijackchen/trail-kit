import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FLYOVER_BLACKOUT_COLOR } from './constants'
import type * as DemSampler from './demSampler'
import { loadElevationSampler } from './demSampler'
import { createFlyoverMap, type FlyoverMapHandle } from './flyoverMap'
import type { FlyoverOverlayFactory } from './flyoverOverlay'
import { createFlyoverRenderer } from './flyoverRenderer'
import type * as MapLabelData from './mapLabelData'
import { loadOsmFeatures } from './mapLabelData'
import { createRecordingContext, makeOverlayTestData, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from './overlayTestContext'
import { computeSegmentTimeline, segmentExtent } from './segmentTimeline'
import type { ShareRenderData } from '../../shareImage/types'
import { flyoverTemplate } from '../templates/flyover'
import { flyoverBroadcastTemplate } from '../templates/flyoverBroadcast'
import { flyoverElevationTemplate } from '../templates/flyoverElevation'
import { flyoverHudTemplate } from '../templates/flyoverHud'
import { flyoverPulseTemplate } from '../templates/flyoverPulse'
import { flyoverStatsTemplate } from '../templates/flyoverStats'
import type { ShareVideoOptions, VideoStage } from '../types'

vi.mock('./flyoverMap', () => ({ createFlyoverMap: vi.fn() }))
vi.mock('./demSampler', async importOriginal => ({
  ...await importOriginal<typeof DemSampler>(),
  loadElevationSampler: vi.fn(),
}))
vi.mock('./mapLabelData', async importOriginal => ({
  ...await importOriginal<typeof MapLabelData>(),
  loadOsmFeatures: vi.fn(),
}))

const DURATION_MS = 40_000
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

function makeSegment(id: string, latOffset: number): { id: string; name: string; data: ShareRenderData; } {
  const data = makeOverlayTestData({
    timeline: true,
    heartRate: true,
  })
  return {
    id,
    name: `Day ${id}`,
    data: {
      ...data,
      trackPoints: data.trackPoints.map(({ lat, lng }) => ({
        lat: lat + latOffset,
        lng,
      })),
    },
  }
}

/** Near each other, then 30 km, then 200 km away. */
const makeSegments = () => [makeSegment('1', 0), makeSegment('2', 0.021), makeSegment('3', 0.3), makeSegment('4', 2.2)]

function totalOf(segments: ReturnType<typeof makeSegments>): ShareRenderData {
  const [first] = segments
  return {
    ...first.data,
    stats: {
      ...first.data.stats,
      distanceKm: 4 * segments.length,
    },
    trackPoints: segments.flatMap(({ data }) => data.trackPoints),
    timeline: segments.flatMap(({ data }) => data.timeline ?? []),
    elevationSamples: segments.flatMap(({ data }) => data.elevationSamples),
  }
}

function makeOptions(options: Partial<ShareVideoOptions>): ShareVideoOptions {
  return {
    ...OVERLAY_TEST_OPTIONS,
    baseRouteColors: {
      light: 'gray',
      dark: 'gray',
      image: 'gray',
    },
    durationMs: DURATION_MS,
    ...options,
  }
}

function fakeHandle() {
  return {
    canvas: {
      width: 1080,
      height: 1920,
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

describe('flyover renderer with several segments', () => {
  const overlayDraw = vi.fn()
  const createOverlay: FlyoverOverlayFactory = () => ({ draw: overlayDraw })
  let handle: ReturnType<typeof fakeHandle>

  beforeEach(() => {
    handle = fakeHandle()
    vi.mocked(createFlyoverMap).mockResolvedValue(handle)
    vi.mocked(loadElevationSampler).mockImplementation(points => Promise.resolve({
      sampler: (_lng, lat) => (Math.abs(lat - points[0].lat) < 0.08 ? 1000 : null),
      zoom: 12,
      tileCount: 1,
    }))
    vi.mocked(loadOsmFeatures).mockResolvedValue([])
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  function setup(segments = makeSegments(), options: Partial<ShareVideoOptions> = {}) {
    return {
      segments,
      timeline: computeSegmentTimeline({
        durationMs: DURATION_MS,
        segments: segments.map(({ data }) => segmentExtent(data)),
      }),
      renderer: createFlyoverRenderer({
        data: totalOf(segments),
        options: makeOptions({
          segments,
          ...options,
        }),
        size: OVERLAY_TEST_SIZE,
        createOverlay,
      }),
    }
  }

  it('loads terrain and names around each route, never around their total', async () => {
    const { renderer, segments } = setup(undefined, {
      peakLabels: true,
      contourLines: true,
    })
    await renderer.prepareFrame?.(0)
    await renderer.prepareFrame?.(33)
    expect(vi.mocked(loadElevationSampler).mock.calls.map(([points]) => [points.length, points[0].lat])).toEqual(segments.map(({ data }) => [data.trackPoints.length, data.trackPoints[0].lat]))
    expect(vi.mocked(loadOsmFeatures).mock.calls.map(([route]) => route)).toEqual(segments.map(({ data }) => data.trackPoints))
    renderer.drawFrame(createRecordingContext().ctx, 0)
    renderer.dispose?.()
  })

  it('gives the map one line and one set of colors per segment', async () => {
    const { renderer, segments } = setup()
    await renderer.prepareFrame?.(0)
    const [params] = vi.mocked(createFlyoverMap).mock.calls[0]
    expect(params.routes).toHaveLength(segments.length)
    expect(params.routes?.[3][0]).toEqual([segments[3].data.trackPoints[0].lng, segments[3].data.trackPoints[0].lat])
    expect(handle.setColors.mock.lastCall?.[0]).toHaveLength(segments.length)
    renderer.dispose?.()
  })

  it('draws a segment in its own color, and the others in that of the video', async () => {
    const segments = makeSegments().map((segment, i) => (i === 1
      ? {
        ...segment,
        trackColor: '#ff0000',
      }
      : segment))
    const { renderer } = setup(segments)
    await renderer.prepareFrame?.(0)
    const track = OVERLAY_TEST_OPTIONS.trackColor
    expect(handle.setColors.mock.lastCall?.[0]).toMatchObject([{ track }, { track: '#ff0000' }, { track }, { track }])
    renderer.dispose?.()
  })

  it('tells the map and the overlay which segment is shown', async () => {
    const { renderer, timeline } = setup()
    await renderer.prepareFrame?.(0)
    const { ctx } = createRecordingContext()
    for (const [i, { startMs, endMs }] of timeline.travels.entries()) {
      renderer.drawFrame(ctx, (startMs + endMs) / 2)
      const segment = {
        index: i,
        inTransition: false,
        blackout: 0,
      }
      expect(handle.render.mock.lastCall).toMatchObject([{ segment }])
      expect(overlayDraw.mock.lastCall?.[2]).toMatchObject({ segment })
    }
    renderer.dispose?.()
  })

  it.each(['drawFrame', 'drawStage'] as const)('%s covers the map with black halfway through a fade, below the overlay', async (method) => {
    const { renderer, timeline } = setup()
    expect(timeline.transitions.map(({ kind }) => kind)).toEqual(['pan', 'fly', 'fade'])
    await renderer.prepareFrame?.(0)
    const { startMs, endMs } = timeline.transitions[2]
    const { ctx, calls } = createRecordingContext()
    const fills: { alpha: number; args: unknown[]; }[] = []
    Object.assign(ctx, {
      fillRect: (...args: unknown[]) => {
        if (ctx.fillStyle === FLYOVER_BLACKOUT_COLOR) {
          fills.push({
            alpha: ctx.globalAlpha,
            args,
          })
        }
      },
    })
    overlayDraw.mockImplementationOnce(() => expect(fills).toHaveLength(1))
    if (method === 'drawFrame') {
      renderer.drawFrame(ctx, (startMs + endMs) / 2)
    } else {
      renderer.drawStage?.(ctx, (startMs + endMs) / 2, STAGE)
    }
    expect(fills).toEqual([{
      alpha: 1,
      args: method === 'drawFrame' ? [0, 0, 1080, 1920] : [0, 0, STAGE.width, STAGE.height],
    }])
    expect(overlayDraw).toHaveBeenCalledOnce()
    // The moving point is gone between two segments.
    expect(handle.project).not.toHaveBeenCalled()
    expect(calls.length).toBeGreaterThan(0)
    renderer.dispose?.()
  })

  it('walks both ends of every transition in the preload', async () => {
    const { renderer, timeline } = setup()
    const progress: number[] = []
    await renderer.preload?.({
      size: {
        width: 270,
        height: 480,
      },
      signal: new AbortController().signal,
      onProgress: ratio => progress.push(ratio),
    })
    const walked = handle.render.mock.calls.map(([frame]) => frame as Parameters<FlyoverMapHandle['render']>[0])
    timeline.transitions.forEach((_, i) => {
      expect(walked.filter(({ segment }) => segment?.inTransition && segment.index === i).length).toBeGreaterThan(1)
      expect(walked.filter(({ segment }) => segment?.inTransition && segment.index === i + 1).length).toBeGreaterThan(1)
    })
    expect(progress.at(-1)).toBe(1)
    renderer.dispose?.()
  })

  it('draws a single segment exactly like the route without segments', async () => {
    const segment = makeSegment('1', 0)
    const framesOf = async (options: Partial<ShareVideoOptions>) => {
      handle.render.mockClear()
      const renderer = createFlyoverRenderer({
        data: segment.data,
        options: makeOptions(options),
        size: OVERLAY_TEST_SIZE,
      })
      for (let tMs = 0; tMs <= DURATION_MS; tMs += 500) {
        await renderer.prepareFrame?.(tMs)
      }
      renderer.dispose?.()
      return handle.render.mock.calls.map(([frame]) => frame as unknown)
    }
    const without = await framesOf({})
    expect(await framesOf({ segments: [segment] })).toEqual(without)
    expect(await framesOf({ segments: [] })).toEqual(without)
    expect(without[0]).not.toHaveProperty('segment')
  })

  it.each([
    flyoverTemplate,
    flyoverStatsTemplate,
    flyoverElevationTemplate,
    flyoverHudTemplate,
    flyoverPulseTemplate,
    flyoverBroadcastTemplate,
  ])('$id draws a whole video of ten segments without failing', async (template) => {
    vi.stubGlobal('Path2D', class {})
    const segments = Array.from({ length: 10 }, (_, i) => makeSegment(String(i), i * 0.3))
    const renderer = template.createRenderer(totalOf(segments), makeOptions({
      segments,
      durationMs: 100_000,
      peakLabels: true,
      contourLines: true,
      markerStyle: 'arrow',
    }))
    const { ctx } = createRecordingContext()
    renderer.drawThumbnail?.(ctx)
    renderer.drawFrame(ctx, 0)
    await renderer.prepareFrame?.(0)
    for (let tMs = 0; tMs <= renderer.durationMs; tMs += 1000) {
      renderer.drawFrame(ctx, tMs)
      renderer.drawStage?.(ctx, tMs, STAGE)
      renderer.drawStage?.(ctx, tMs, {
        ...STAGE,
        view: renderer.viewAt?.(tMs),
      })
    }
    renderer.setCameraViews?.([])
    renderer.dispose?.()
  })
})
