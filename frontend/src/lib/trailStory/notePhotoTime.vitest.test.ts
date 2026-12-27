import { describe, expect, it, vi } from 'vitest'
import { remapVideoMs } from '@/hooks/trailStory/usePhotoPlayhead'
import { withPhotos } from './photoRenderer'
import { makeNote, makePhoto, makePhotoSegment } from './photoTestData'
import { buildPhotoSchedule, createRouteClock, getPhotoStartMs, toContentMs } from './photoTimeline'
import { getPhotoBlocks, getPhotoDropPosition, getPhotoResize } from './photoTrack'
import { getTrailTimeline } from './segments'
import { DEFAULT_TRAIL_STORY_SETTINGS } from './settings'

const params = {
  segments: [makePhotoSegment(0)],
  durationMs: 60_000,
  timelineParts: DEFAULT_TRAIL_STORY_SETTINGS.timelineParts,
  travelPacing: 'distance' as const,
}
const at = (share: number) => ({
  segmentId: 's0',
  share,
})
const notes = [makeNote('n', at(0.2))]
const photos = [makePhoto('p', at(0.6))]
const schedule = buildPhotoSchedule({
  ...params,
  photos,
  notes,
})

describe('photo time with notes', () => {
  it('starts the photos later by what the notes before them add', () => {
    const stopMs = createRouteClock(params).positionToContentMs(at(0.6))! + 2800

    expect(getPhotoStartMs(schedule, 'p')).toBeCloseTo(stopMs)
    expect(getPhotoBlocks(schedule)[0].startMs).toBeCloseTo(stopMs)
    expect(toContentMs(schedule, stopMs + 3000)).toBeCloseTo(stopMs - 2800)
  })

  it('keeps the playhead at its place of the route when a note appears', () => {
    const before = buildPhotoSchedule({
      ...params,
      photos,
    })

    expect(remapVideoMs(before, schedule, 40_000)).toBeCloseTo(42_800)
    expect(remapVideoMs(schedule, before, 42_800)).toBeCloseTo(40_000)
  })

  it('joins a dragged photo to a note it is dropped on', () => {
    const clock = createRouteClock(params)
    const context = {
      photos,
      notes,
      segments: params.segments,
      schedule,
      clock,
      travels: getTrailTimeline(params.segments, params.durationMs, params.timelineParts).travels,
    }
    const dropMs = clock.positionToContentMs(at(0.203))!
    // Video time of that moment: in the slowdown of the note.
    const videoMs = dropMs + 1400

    expect(toContentMs(schedule, videoMs)).toBeLessThan(clock.positionToContentMs(at(0.21))!)
    expect(getPhotoDropPosition(context, 'p', videoMs)).toEqual(at(0.2))
  })

  it('counts the slowing notes when a photo is stretched', () => {
    const many = Array.from({ length: 12 }, (_, i) => makePhoto(`p${i}`, at(0.5), i ? 10 : 6))

    expect(getPhotoResize(many, 'p0', 7).overLimit).toBe(false)
    expect(getPhotoResize(many, 'p0', 7, [makeNote('n', at(0.2))]).overLimit).toBe(true)
  })

  it('wraps the renderer for notes alone, on content time', () => {
    const renderer = {
      durationMs: 60_000,
      drawFrame: vi.fn(),
    }
    const only = buildPhotoSchedule({
      ...params,
      photos: [],
      notes,
    })
    const wrapped = withPhotos(renderer, only, {
      options: {} as Parameters<typeof withPhotos>[2]['options'],
      size: {
        width: 1080,
        height: 1920,
      },
    })

    expect(wrapped.durationMs).toBeCloseTo(62_800)
    wrapped.drawFrame({} as CanvasRenderingContext2D, 50_000)
    expect(renderer.drawFrame.mock.lastCall?.[1]).toBeCloseTo(47_200)
  })
})
