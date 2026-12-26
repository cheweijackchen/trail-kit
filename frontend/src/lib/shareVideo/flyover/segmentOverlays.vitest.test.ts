import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFlyoverBroadcastOverlay } from './broadcastOverlay'
import { createElevationRibbonOverlay } from './elevationRibbonOverlay'
import type { FlyoverOverlayFactory } from './flyoverOverlay'
import { createFlyoverStatsOverlay } from './flyoverStatsOverlay'
import { createFlyoverHudOverlay } from './hudOverlay'
import { createRecordingContext } from './overlayTestContext'
import { createFlyoverPulseOverlay } from './pulseOverlay'
import { createSegmentActivity } from './segmentActivity'
import { makeTestVideo, type TestSegmentSpec } from './segmentTestData'

const SIZE = {
  width: 1080,
  height: 1920,
}

function setup(factory: FlyoverOverlayFactory, specs: TestSegmentSpec[]) {
  const { data, options } = makeTestVideo(specs, { statKeys: ['distance', 'duration', 'ascent', 'pace', 'avgHeartRate'] })
  const activity = createSegmentActivity({
    segments: options.segments!,
    durationMs: options.durationMs,
  })
  const overlay = factory({
    data,
    options,
    size: SIZE,
    durationMs: options.durationMs,
  })
  const textsAt = (tMs: number) => {
    const { ctx, texts } = createRecordingContext()
    const index = activity.shown(tMs).index
    overlay.draw(ctx, tMs, {
      progress: activity.localProgress(index, tMs),
      bearingDeg: 0,
      markerAlpha: 1,
      segment: {
        index,
        inTransition: activity.locate(tMs).inTransition,
        blackout: 0,
      },
    })
    return texts()
  }
  return {
    timeline: activity.timeline,
    textsAt,
  }
}

const middle = ({ startMs, endMs }: { startMs: number; endMs: number; }) => (startMs + endMs) / 2

describe('overlays of several segments', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', class {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    ['stats', createFlyoverStatsOverlay()],
    ['broadcast', createFlyoverBroadcastOverlay()],
  ])('%s holds the total of the finished segments in a transition and ends on the sum', (_, factory) => {
    const { timeline, textsAt } = setup(factory, [{}, {}, {}])
    expect(textsAt(middle(timeline.transitions[0]))).toContain('4.00')
    expect(textsAt(middle(timeline.transitions[1]))).toContain('8.00')
    expect(textsAt(timeline.durationMs)).toContain('12.00')
  })

  it('pulse shows no heart rate in a transition or in a segment without it', () => {
    const { timeline, textsAt } = setup(createFlyoverPulseOverlay(), [{}, { heartRate: false }])
    const heartAt = (tMs: number) => textsAt(tMs).filter(text => /^\d{3}$/.test(text))
    expect(heartAt(middle(timeline.travels[0]))).toHaveLength(1)
    for (const tMs of [middle(timeline.transitions[0]), middle(timeline.travels[1])]) {
      expect(textsAt(tMs)).toContain('--')
      expect(heartAt(tMs)).toEqual([])
    }
    expect(heartAt(timeline.durationMs)).toHaveLength(1)
  })

  it('elevation draws the profile of the current segment and "--" without one', () => {
    const { timeline, textsAt } = setup(createElevationRibbonOverlay(), [{}, { elevation: false }])
    expect(textsAt(middle(timeline.travels[0]))).not.toContain('--')
    const texts = textsAt(middle(timeline.travels[1]))
    expect(texts.filter(text => text === '--')).toHaveLength(2)
    // The axis is the profile's own, the walked distance the total of the video.
    expect(textsAt(middle(timeline.transitions[0]))).toContain(' / 8.00 km')
  })

  it('hud keeps the altitude readout with "--" without an altitude', () => {
    const { timeline, textsAt } = setup(createFlyoverHudOverlay(), [{}, { elevation: false }])
    expect(textsAt(middle(timeline.travels[0]))).not.toContain('--')
    expect(textsAt(middle(timeline.travels[1]))).toContain('--')
    expect(textsAt(middle(timeline.transitions[0]))).toContain('--')
  })
})
