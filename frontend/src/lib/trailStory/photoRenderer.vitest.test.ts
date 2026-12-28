import { describe, expect, it, vi } from 'vitest'
import { createRecordingContext, OVERLAY_TEST_OPTIONS, OVERLAY_TEST_SIZE } from '@/lib/shareVideo/flyover/overlayTestContext'
import type { VideoContext2D, VideoForeground, VideoFrameRenderer, VideoPin, VideoStage } from '@/lib/shareVideo/types'
import { DEFAULT_NOTE_FIELDS, DEFAULT_NOTE_SETTINGS, type TrailNote } from './notes'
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

describe('withPhotos with notes', () => {
  const note: TrailNote = {
    ...DEFAULT_NOTE_FIELDS,
    title: 'Peak',
    display: 'place',
    id: 'note-1',
    position,
  }
  const notes = {
    ...video,
    segments: [makePhotoSegment(0)],
    notes: [note],
  }
  const carded: PhotoSchedule = {
    ...emptyPhotoSchedule(10_000),
    cards: [{
      note,
      startMs: 2000,
      durationMs: 5000,
    }],
  }
  const middle = {
    x: OVERLAY_TEST_SIZE.width / 2,
    y: OVERLAY_TEST_SIZE.height / 2,
  }

  /** The pins and the foreground that the wrapped renderer is given. */
  function record(extra: Partial<VideoFrameRenderer> = {}) {
    const calls: { foreground?: VideoForeground; pins: readonly VideoPin[]; }[] = []
    const renderer: VideoFrameRenderer = {
      durationMs: 10_000,
      drawFrame: (_, __, foreground, pins = []) => {
        calls.push({
          foreground,
          pins,
        })
      },
      ...extra,
    }
    return {
      calls,
      renderer,
    }
  }

  /** Where the box of the card is when the marker is at `at`. */
  function cardAt(wrapped: VideoFrameRenderer, calls: ReturnType<typeof record>['calls'], tMs: number, at: { x: number; y: number; }) {
    wrapped.drawFrame({} as VideoContext2D, tMs)
    const { ctx } = createRecordingContext()
    const fillText = vi.fn()
    Object.assign(ctx, { fillText })
    calls.at(-1)!.foreground?.(ctx, () => at)
    return fillText.mock.calls[0]
  }

  it('marks the place all along and draws the card only while it is up', () => {
    const { calls, renderer } = record()
    const wrapped = withPhotos(renderer, carded, notes)

    wrapped.drawFrame({} as VideoContext2D, 1000)
    wrapped.drawFrame({} as VideoContext2D, 3000)

    expect(calls.map(call => call.pins.map(pin => pin.id))).toEqual([['note-1'], ['note-1']])
    expect(calls.map(call => !!call.foreground)).toEqual([false, true])
  })

  it('keeps the opening free of the markers of photos and notes, but for a draft', () => {
    const { calls, renderer } = record()
    const both = {
      ...notes,
      notes: [{
        ...note,
        position: {
          ...position,
          share: 0.8,
        },
      }],
      keepPins: true,
      travelStartMs: 2000,
    }
    const wrapped = withPhotos(renderer, schedule, both)
    const pinsAt = (video: VideoFrameRenderer, tMs: number) => {
      video.drawFrame({} as VideoContext2D, tMs)
      return calls.at(-1)!.pins.map(pin => pin.id)
    }

    expect([0, 1999].map(tMs => pinsAt(wrapped, tMs))).toEqual([[], []])
    expect(pinsAt(wrapped, 2100)).toEqual(['note-1', 'a'])
    expect(pinsAt(wrapped, 12_000)).toEqual(['note-1', 'a'])
    expect(pinsAt(withPhotos(renderer, schedule, {
      ...both,
      draft: note,
    }), 0)).toContain('note-1')
  })

  it('stands the notes on the map in the marker style of the settings', () => {
    const { calls, renderer } = record()
    const iconNotes = {
      ...notes,
      notes: [{
        ...note,
        icon: 'mountain',
      }],
    }
    withPhotos(renderer, emptyPhotoSchedule(10_000), iconNotes).drawFrame({} as VideoContext2D, 0)
    withPhotos(renderer, emptyPhotoSchedule(10_000), {
      ...iconNotes,
      noteSettings: {
        ...DEFAULT_NOTE_SETTINGS,
        markerStyle: 'model',
      },
    }).drawFrame({} as VideoContext2D, 0)

    // The board of the model reaches under the place, where a pin has nothing.
    expect(calls.map(call => call.pins[0].contains(0, 10, 0))).toEqual([false, true])
  })

  it('takes the side from the camera, the same whatever was drawn before', () => {
    const right = {
      x: OVERLAY_TEST_SIZE.width * 0.8,
      y: middle.y,
    }
    const screenPointAt = vi.fn(() => right)
    const first = record({ screenPointAt })
    const second = record({ screenPointAt })
    const played = withPhotos(first.renderer, carded, notes)
    const sought = withPhotos(second.renderer, carded, notes)

    cardAt(played, first.calls, 2500, middle)
    const afterPlaying = cardAt(played, first.calls, 4000, middle)

    expect(cardAt(sought, second.calls, 4000, middle)).toEqual(afterPlaying)
    // Left of the marker, though the marker is in the middle now.
    expect(afterPlaying[1]).toBeLessThan(middle.x)
  })

  it('shows a draft whatever the time, without the card of the schedule', () => {
    const { calls, renderer } = record()
    const wrapped = withPhotos(renderer, emptyPhotoSchedule(10_000), {
      ...video,
      segments: [makePhotoSegment(0)],
      draft: {
        ...note,
        id: 'note-draft',
      },
    })

    wrapped.drawFrame({} as VideoContext2D, 9000)

    expect(calls[0].pins.map(pin => pin.id)).toEqual(['note-draft'])
    expect(calls[0].foreground).toBeDefined()
  })
})
