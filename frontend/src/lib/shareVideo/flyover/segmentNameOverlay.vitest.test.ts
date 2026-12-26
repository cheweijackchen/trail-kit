import { describe, expect, it, vi } from 'vitest'
import type { FlyoverOverlay } from './flyoverOverlay'
import type { Rect } from './labelLayout'
import { createRecordingContext } from './overlayTestContext'
import { withSegmentNames } from './segmentNameOverlay'
import { makeTestVideo } from './segmentTestData'
import { computeSegmentTimeline, segmentExtent } from './segmentTimeline'
import type { FlyoverPartSeconds, ShareVideoOptions } from '../types'

const SIZE = {
  width: 1080,
  height: 1920,
}
const FRAME = {
  progress: 0,
  bearingDeg: 0,
  markerAlpha: 1,
}

function setup(parts?: Partial<FlyoverPartSeconds>, base?: FlyoverOverlay, names?: string[]) {
  const { options } = makeTestVideo([{}, {}, {}], { flyoverParts: parts })
  const segments = options.segments!.map((segment, i) => ({
    ...segment,
    name: names?.[i] ?? segment.name,
  }))
  const timeline = computeSegmentTimeline({
    durationMs: options.durationMs,
    parts,
    segments: segments.map(({ data }) => segmentExtent(data)),
  })
  const overlay = withSegmentNames(base, {
    options: {
      ...options,
      segments,
    } as ShareVideoOptions,
    size: SIZE,
    timeline,
    markerScreenY: 0.65,
  })
  /** The names drawn at `tMs`, with their opacity. */
  const drawnAt = (tMs: number) => {
    const { ctx } = createRecordingContext()
    const drawn: { text: string; alpha: number; }[] = []
    Object.assign(ctx, {
      fillText: (text: string) => drawn.push({
        text,
        alpha: ctx.globalAlpha,
      }),
    })
    overlay?.draw(ctx, tMs, FRAME)
    return drawn
  }
  return {
    overlay,
    timeline,
    drawnAt,
  }
}

const middle = ({ startMs, endMs }: { startMs: number; endMs: number; }) => (startMs + endMs) / 2

describe('segment names', () => {
  it('shows the first name in the intro and the next one in every transition', () => {
    const { timeline, drawnAt } = setup()
    expect(drawnAt(timeline.parts.introEnd / 2)).toEqual([{
      text: 'Day 1',
      alpha: 1,
    }])
    timeline.transitions.forEach((transition, i) => {
      expect(drawnAt(middle(transition))).toEqual([{
        text: `Day ${i + 2}`,
        alpha: 1,
      }])
    })
    for (const travel of timeline.travels) {
      expect(drawnAt(middle(travel))).toEqual([])
    }
    expect(drawnAt(timeline.durationMs)).toEqual([])
  })

  it('fades in and out', () => {
    const { timeline, drawnAt } = setup()
    const [{ startMs, endMs }] = timeline.transitions
    expect(drawnAt(startMs)).toEqual([])
    expect(drawnAt(startMs + 100)[0].alpha).toBeLessThan(1)
    expect(drawnAt(endMs - 100)[0].alpha).toBeLessThan(1)
  })

  it('has no first name without an intro', () => {
    const { drawnAt, timeline } = setup({ intro: 0 })
    expect(drawnAt(0)).toEqual([])
    expect(drawnAt(100)).toEqual([])
    expect(drawnAt(middle(timeline.transitions[0]))).toHaveLength(1)
  })

  it('reports its area, below what the other overlay covers, and keeps drawing that one', () => {
    const title: Rect = {
      left: 0,
      top: 0,
      right: 1080,
      bottom: 700,
    }
    const draw = vi.fn()
    const { overlay, timeline } = setup(undefined, {
      draw,
      occupied: () => [title],
    })
    const { ctx } = createRecordingContext()
    const tMs = middle(timeline.transitions[0])
    const areas = overlay!.occupied!(ctx, tMs)
    expect(areas).toHaveLength(2)
    expect(areas[1].top).toBeGreaterThanOrEqual(title.bottom)
    expect(overlay!.occupied!(ctx, middle(timeline.travels[0]))).toEqual([title])
    overlay!.draw(ctx, tMs, FRAME)
    expect(draw).toHaveBeenCalledOnce()
    expect(draw.mock.calls[0][0]).toBe(ctx)
  })

  it('cuts a name that is too long', () => {
    const long = 'A very long route name '.repeat(20)
    const { drawnAt, overlay, timeline } = setup(undefined, undefined, [long])
    expect(drawnAt(timeline.parts.introEnd / 2)[0].text.endsWith('…')).toBe(true)
    const { ctx } = createRecordingContext()
    const [area] = overlay!.occupied!(ctx, timeline.parts.introEnd / 2)
    expect(area.left).toBeGreaterThanOrEqual(0)
    expect(area.right).toBeLessThanOrEqual(SIZE.width)
  })

  it('narrows a long name to fit between things at the sides', () => {
    const sides: Rect[] = [{
      left: 0,
      top: 0,
      right: 260,
      bottom: 1920,
    }, {
      left: 820,
      top: 0,
      right: 1080,
      bottom: 1920,
    }]
    const { overlay, timeline } = setup(undefined, {
      draw: vi.fn(),
      occupied: () => sides,
    }, ['A very long route name '.repeat(20)])
    const { ctx } = createRecordingContext()
    const area = overlay!.occupied!(ctx, timeline.parts.introEnd / 2)[2]
    expect(area.left).toBeGreaterThanOrEqual(260)
    expect(area.right).toBeLessThanOrEqual(820)
  })

  it('leaves the overlay alone without names to show', () => {
    const base: FlyoverOverlay = { draw: vi.fn() }
    expect(setup(undefined, base, ['', '', '']).overlay).toBe(base)
  })
})
