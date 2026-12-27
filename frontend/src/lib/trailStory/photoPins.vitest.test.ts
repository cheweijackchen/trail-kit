import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRecordingContext, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from '@/lib/shareVideo/flyover/overlayTestContext'
import { createPhotoPins, getRoutePoint, getThumbnailRect } from './photoPins'
import { DEFAULT_PHOTO_CROP } from './photos'
import { makePhoto, makePhotoSegment } from './photoTestData'

const segment = makePhotoSegment(0)
const position = {
  segmentId: segment.id,
  share: 0.5,
}
const stop = (count: number) => ({
  position,
  photos: Array.from({ length: count }, (_, i) => makePhoto(`p${i}`, position)),
  contentMs: 1000,
  startMs: 1000,
  durationMs: count * 3000,
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getRoutePoint', () => {
  it('is on the track at the ends and in between', () => {
    const points = segment.route.data.trackPoints

    expect(getRoutePoint(segment, 0)).toEqual({
      lng: points[0].lng,
      lat: points[0].lat,
    })
    expect(getRoutePoint(segment, 1).lat).toBeCloseTo(points[points.length - 1].lat)
    const middle = getRoutePoint(segment, 0.5).lat
    expect(middle).toBeGreaterThan(points[0].lat)
    expect(middle).toBeLessThan(points[points.length - 1].lat)
  })
})

describe('getThumbnailRect', () => {
  it('is the middle square of the crop', () => {
    expect(getThumbnailRect(4000, 3000, DEFAULT_PHOTO_CROP)).toEqual({
      x: 500,
      y: 0,
      width: 3000,
      height: 3000,
    })
  })
})

describe('createPhotoPins', () => {
  it('makes none for a segment that is gone', () => {
    expect(createPhotoPins([stop(1)], [], OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE)).toEqual([])
  })

  it('writes the number of photos only when a place has several', () => {
    const [one] = createPhotoPins([stop(1)], [segment], OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE)
    const [three] = createPhotoPins([stop(3)], [segment], OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE)
    const single = createRecordingContext()
    const several = createRecordingContext()
    one.draw(single.ctx, 500, 900)
    three.draw(several.ctx, 500, 900)

    expect(single.texts()).toEqual([])
    expect(several.texts()).toEqual(['3'])
    expect(one.contains(0, -70, 0)).toBe(true)
    expect(one.contains(0, 40, 0)).toBe(false)
  })

  it('scales the photo once, however many frames are drawn', () => {
    const scale = vi.fn()
    vi.stubGlobal('OffscreenCanvas', class {
      getContext() {
        return { drawImage: scale }
      }
    })
    const [pin] = createPhotoPins([stop(1)], [segment], OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE)
    const { ctx } = createRecordingContext()
    pin.draw(ctx, 0, 0)
    pin.draw(ctx, 10, 10)

    expect(scale).toHaveBeenCalledTimes(1)
  })
})
