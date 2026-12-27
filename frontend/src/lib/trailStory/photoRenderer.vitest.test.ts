import { describe, expect, it, vi } from 'vitest'
import { OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from '@/lib/shareVideo/flyover/overlayTestContext'
import { withPhotos } from './photoRenderer'
import { makePhoto } from './photoTestData'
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
    expect(renderer.drawFrame).toHaveBeenLastCalledWith(ctx, 2000, undefined)
    wrapped.drawFrame(ctx, 6500)
    expect(renderer.drawFrame).toHaveBeenLastCalledWith(ctx, 4000, expect.any(Function))
    wrapped.drawFrame(ctx, 8000)
    expect(renderer.drawFrame).toHaveBeenLastCalledWith(ctx, 5000, undefined)
    await wrapped.prepareFrame?.(13_000)
    expect(renderer.prepareFrame).toHaveBeenLastCalledWith(10_000)
  })
})
