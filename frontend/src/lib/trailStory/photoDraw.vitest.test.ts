import { describe, expect, it } from 'vitest'
import { createRecordingContext, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from '@/lib/shareVideo/flyover/overlayTestContext'
import { drawPhoto, getPhotoMotion, PHOTO_POP_MS, type PhotoOrigin } from './photoDraw'
import { makePhoto } from './photoTestData'
import type { PhotoMoment } from './photoTimeline'

const position = {
  segmentId: 's0',
  share: 0.5,
}
const { width, height } = OVERLAY_TEST_SIZE

/** `stopElapsedMs` into a stop of photos lasting `seconds` each. */
function momentAt(stopElapsedMs: number, seconds = [3]): PhotoMoment {
  const photos = seconds.map((value, i) => makePhoto(`p${i}`, position, value))
  let before = 0
  let index = 0
  while (index < photos.length - 1 && stopElapsedMs >= before + (seconds[index] * 1000)) {
    before += seconds[index] * 1000
    index++
  }
  return {
    stop: {
      position,
      photos,
      contentMs: 0,
      startMs: 0,
      durationMs: seconds.reduce((total, value) => total + (value * 1000), 0),
    },
    photo: photos[index],
    index,
    elapsedMs: stopElapsedMs - before,
    stopElapsedMs,
  }
}

const popAt = (ms: number, seconds?: number[]) => getPhotoMotion(momentAt(ms, seconds)).pop

describe('getPhotoMotion', () => {
  it('grows from nothing to full size with a slight bounce, and shrinks back at the end', () => {
    expect(popAt(0)).toBeCloseTo(0)
    expect(popAt(PHOTO_POP_MS / 4)).toBeGreaterThan(0.5)
    expect(popAt(PHOTO_POP_MS)).toBe(1)
    expect(popAt(1500)).toBe(1)
    const way = Array.from({ length: 101 }, (_, i) => popAt((PHOTO_POP_MS * i) / 100))
    expect(Math.max(...way)).toBeGreaterThan(1)
    expect(Math.max(...way)).toBeLessThanOrEqual(1.03)
    expect(popAt(3000 - PHOTO_POP_MS)).toBe(1)
    expect(popAt(3000 - 100)).toBeCloseTo(popAt(100))
    expect(popAt(2999.9)).toBeCloseTo(0, 2)
  })

  it('only pops the first photo of a stop out and the last one back', () => {
    for (const ms of [2900, 3000, 3100]) {
      expect(popAt(ms, [3, 3])).toBe(1)
    }
    expect(popAt(100, [3, 3])).toBeLessThan(1)
    expect(popAt(5900, [3, 3])).toBeLessThan(1)
  })

  it('takes at most half of a short photo for the two of them', () => {
    expect(popAt(250, [1])).toBe(1)
    expect(popAt(750, [1])).toBe(1)
    expect(popAt(200, [1])).not.toBe(1)
    expect(popAt(800, [1])).not.toBe(1)
  })
})

describe('drawPhoto', () => {
  const origin: PhotoOrigin = {
    x: 200,
    y: 1500,
    radius: 56,
  }
  const rectAt = (ms: number, from: PhotoOrigin | null = origin) => {
    const recording = createRecordingContext()
    const rect = drawPhoto(recording.ctx, momentAt(ms), OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE, from)
    return {
      rect,
      recording,
      center: {
        x: rect.x + (rect.width / 2),
        y: rect.y + (rect.height / 2),
      },
    }
  }

  it('starts as large as the marker, on it, and ends in the middle', () => {
    const start = rectAt(0)
    expect(start.center.x).toBeCloseTo(origin.x)
    expect(start.center.y).toBeCloseTo(origin.y)
    expect(Math.max(start.rect.width, start.rect.height)).toBeCloseTo(2 * origin.radius)

    const full = rectAt(1000)
    expect(full.center).toEqual({
      x: width / 2,
      y: height / 2,
    })
    expect(full.rect.width).toBeGreaterThan(start.rect.width * 5)
    expect(rectAt(2999.99).center.x).toBeCloseTo(origin.x, 0)
  })

  it('stays opaque', () => {
    expect((rectAt(50).recording.ctx as CanvasRenderingContext2D).globalAlpha).toBe(1)
  })

  it('starts inside the frame for a marker outside it, and in the middle without one', () => {
    const outside = rectAt(0, {
      x: -5000,
      y: 9000,
      radius: 56,
    })
    expect(outside.center.x).toBeCloseTo(56)
    expect(outside.center.y).toBeCloseTo(height - 56)

    for (const from of [null, {
      x: Number.NaN,
      y: Number.NaN,
      radius: 56,
    }]) {
      const { center, rect } = rectAt(0, from)
      expect(center.x).toBeCloseTo(width / 2)
      expect(center.y).toBeCloseTo(height / 2)
      expect(Object.values(rect).every(Number.isFinite)).toBe(true)
    }
  })
})

describe('drawPhoto with the caption below the frame', () => {
  const origin: PhotoOrigin = {
    x: 200,
    y: 1500,
    radius: 56,
  }
  function drawAt(stopElapsedMs: number, caption: string, placement: 'photo' | 'below' = 'below', seconds = [3]) {
    const moment = momentAt(stopElapsedMs, seconds)
    const recording = createRecordingContext()
    const rect = drawPhoto(recording.ctx, {
      ...moment,
      photo: {
        ...moment.photo,
        caption,
      },
    }, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE, origin, placement)
    const names = recording.calls.map(call => call.name)
    return {
      rect,
      calls: recording.calls,
      names,
      /** Where the text is drawn, in the units it is drawn in. */
      text: recording.calls.find(call => call.name === 'fillText')?.args.slice(1, 3) as [number, number],
    }
  }

  it('draws the text outside the clip of the photo, still under the move of the card', () => {
    const { names } = drawAt(1000, 'ridge')
    const last = (name: string) => names.lastIndexOf(name)

    expect(last('restore')).toBeGreaterThan(last('fillText'))
    // The clip of the photo is over before the text.
    expect(names.slice(names.indexOf('clip'), names.indexOf('fillText'))).toContain('restore')
    expect(names.filter(name => name === 'save')).toHaveLength(names.filter(name => name === 'restore').length)
  })

  it('leaves the text where it is while the photo grows', () => {
    const early = drawAt(500, 'ridge')
    const late = drawAt(2500, 'ridge')

    expect(late.text).toEqual(early.text)
    expect(late.rect).toEqual(early.rect)
    const image = (calls: typeof early.calls) => calls.find(call => call.name === 'drawImage')!.args[3]
    expect(image(late.calls)).toBeLessThan(image(early.calls) as number)
  })

  it('grows the card out of the marker, the text with it', () => {
    const { rect, text } = drawAt(0, 'ridge')

    expect(rect.x + (rect.width / 2)).toBeCloseTo(origin.x)
    expect(rect.y + (rect.height / 2)).toBeCloseTo(origin.y)
    expect(text).toEqual(drawAt(1000, 'ridge').text)
  })

  it('moves the card up for a caption only, also between the photos of one place', () => {
    const middle = (rect: { y: number; height: number; }) => rect.y + (rect.height / 2)

    expect(middle(drawAt(1000, 'ridge', 'below', [3, 3]).rect)).toBeLessThan(height / 2)
    expect(middle(drawAt(4000, '', 'below', [3, 3]).rect)).toBeCloseTo(height / 2)
  })

  it('draws a photo without a caption as with the captions on the photos', () => {
    for (const ms of [0, 200, 1500, 2900]) {
      expect(drawAt(ms, '').calls).toEqual(drawAt(ms, '', 'photo').calls)
    }
  })
})
