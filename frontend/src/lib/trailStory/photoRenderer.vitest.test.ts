import { describe, expect, it, vi } from 'vitest'
import { createRecordingContext, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from '@/lib/shareVideo/flyover/overlayTestContext'
import type { VideoContext2D, VideoFrameRenderer, VideoPin, VideoStage } from '@/lib/shareVideo/types'
import { withPhotos } from './photoRenderer'
import { makePhoto, makePhotoSegment } from './photoTestData'
import { emptyPhotoSchedule, type PhotoSchedule } from './photoTimeline'

const video = {
  options: OVERLAY_TEST_OPTIONS,
  size: OVERLAY_TEST_SIZE,
}
const position = {
  segmentId: 's0',
  share: 0.5,
}
const schedule: PhotoSchedule = {
  contentDurationMs: 10_000,
  durationMs: 13_000,
  stops: [{
    position,
    photos: [makePhoto('a', position)],
    contentMs: 4000,
    startMs: 4000,
    durationMs: 3000,
  }],
}

describe('withPhotos', () => {
  it('is the renderer itself without a photo', () => {
    const renderer = {
      durationMs: 10_000,
      drawFrame: vi.fn(),
    }

    expect(withPhotos(renderer, emptyPhotoSchedule(10_000), video)).toBe(renderer)
  })

  it('draws content time and adds the photo only during a stop', async () => {
    const renderer = {
      durationMs: 10_000,
      drawFrame: vi.fn(),
      prepareFrame: vi.fn(async () => {}),
    }
    const wrapped = withPhotos(renderer, schedule, video)
    const ctx = {} as CanvasRenderingContext2D

    expect(wrapped.durationMs).toBe(13_000)
    wrapped.drawFrame(ctx, 2000)
    expect(renderer.drawFrame).toHaveBeenLastCalledWith(ctx, 2000, undefined, [])
    wrapped.drawFrame(ctx, 6500)
    expect(renderer.drawFrame).toHaveBeenLastCalledWith(ctx, 4000, expect.any(Function), [])
    wrapped.drawFrame(ctx, 8000)
    expect(renderer.drawFrame).toHaveBeenLastCalledWith(ctx, 5000, undefined, [])
    await wrapped.prepareFrame?.(13_000)
    expect(renderer.prepareFrame).toHaveBeenLastCalledWith(10_000)
  })

  it('has a marker for every place until its photos have been shown, unless they are kept', () => {
    const segment = makePhotoSegment(0)
    const at = (share: number) => ({
      segmentId: segment.id,
      share,
    })
    const stop = (id: string, share: number, startMs: number, count: number) => ({
      position: at(share),
      photos: Array.from({ length: count }, (_, i) => makePhoto(`${id}${i}`, at(share))),
      contentMs: startMs,
      startMs,
      durationMs: count * 3000,
    })
    const two: PhotoSchedule = {
      contentDurationMs: 20_000,
      durationMs: 29_000,
      stops: [stop('a', 0.25, 4000, 1), stop('b', 0.75, 12_000, 2)],
    }
    const renderer = {
      durationMs: 20_000,
      drawFrame: vi.fn(),
    }
    const pinsAt = (wrapped: VideoFrameRenderer, tMs: number) => {
      wrapped.drawFrame({} as CanvasRenderingContext2D, tMs)
      return (renderer.drawFrame.mock.lastCall?.[3] as VideoPin[]).map(pin => pin.id)
    }
    const passing = withPhotos(renderer, two, {
      ...video,
      segments: [segment],
    })

    expect(pinsAt(passing, 0)).toEqual(['a0', 'b0'])
    // The card is out of it: it is not drawn under the card as well.
    expect(pinsAt(passing, 4000)).toEqual(['b0'])
    expect(pinsAt(passing, 6999)).toEqual(['b0'])
    expect(pinsAt(passing, 7000)).toEqual(['b0'])
    expect(pinsAt(passing, 29_000)).toEqual([])
    // Back again when the playhead goes back.
    expect(pinsAt(passing, 1000)).toEqual(['a0', 'b0'])

    const kept = withPhotos(renderer, two, {
      ...video,
      segments: [segment],
      keepPins: true,
    })
    expect(pinsAt(kept, 5000)).toEqual(['b0'])
    expect(pinsAt(kept, 7000)).toEqual(['a0', 'b0'])
    expect(pinsAt(kept, 29_000)).toEqual(['a0', 'b0'])
  })

  it('does not pick a marker under the framed photo', () => {
    const renderer = {
      durationMs: 10_000,
      drawFrame: vi.fn(),
      drawStage: vi.fn((ctx: VideoContext2D, _tMs: number, stage: VideoStage) => {
        stage.foreground?.(ctx, () => null)
        return true
      }),
      stagePinAt: vi.fn(() => 'a'),
    }
    const wrapped = withPhotos(renderer, schedule, video)
    const stage: VideoStage = {
      ...video.size,
      frame: {
        x: 0,
        y: 0,
        ...video.size,
      },
    }

    wrapped.drawStage?.(createRecordingContext().ctx, 5000, stage)
    expect(wrapped.stagePinAt?.(0.5, 0.5, 0)).toBeNull()
    expect(wrapped.stagePinAt?.(0.02, 0.02, 0)).toBe('a')
    wrapped.drawStage?.(createRecordingContext().ctx, 0, stage)
    expect(wrapped.stagePinAt?.(0.5, 0.5, 0)).toBe('a')
  })
})
