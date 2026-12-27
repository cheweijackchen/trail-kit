import { act, renderHook } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import { makePhoto, makePhotoSegment } from '@/lib/trailStory/photoTestData'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { DEFAULT_TRAIL_STORY_SETTINGS } from '@/lib/trailStory/settings'
import { remapVideoMs, usePhotoPlayhead } from './usePhotoPlayhead'

const schedule = (...shares: number[]) => buildPhotoSchedule({
  segments: [makePhotoSegment(0)],
  durationMs: 60_000,
  timelineParts: DEFAULT_TRAIL_STORY_SETTINGS.timelineParts,
  travelPacing: 'distance',
  photos: shares.map(share => makePhoto(`p${share}`, {
    segmentId: 's0',
    share,
  })),
})

describe('remapVideoMs', () => {
  const none = schedule()
  const one = schedule(0.2)
  const two = schedule(0.2, 0.6)
  const late = one.stops[0].contentMs + 10_000

  it('stays at the same place of the route when a stop appears or goes before it', () => {
    expect(remapVideoMs(none, one, late)).toBe(late + 3000)
    expect(remapVideoMs(one, none, late + 3000)).toBe(late)
  })

  it('stays on the photo on screen', () => {
    const inSecond = two.stops[1].startMs + 1000

    expect(remapVideoMs(two, schedule(0.6), inSecond)).toBe(inSecond - 3000)
  })

  it('goes to where the route stood when the photo on screen is gone', () => {
    expect(remapVideoMs(one, none, one.stops[0].startMs + 1000)).toBe(one.stops[0].contentMs)
  })
})

describe('usePhotoPlayhead', () => {
  function setup() {
    const state = { time: 50_000 }
    const player = {
      getTime: () => state.time,
      seek: vi.fn((tMs: number) => {
        state.time = tMs
      }),
      pause: vi.fn(),
    }
    const photos = [makePhoto('p0.2', {
      segmentId: 's0',
      share: 0.2,
    })]
    const view = renderHook((props) => {
      // Stands for the photo track, whose own effect runs first.
      useEffect(() => {
        if (props.seekTo !== undefined) {
          state.time = props.seekTo
        }
      }, [props.seekTo])
      return usePhotoPlayhead(props.schedule, props.photos, player)
    }, {
      initialProps: {
        schedule: schedule(),
        photos: photos.slice(1),
        seekTo: undefined as number | undefined,
      },
    })
    return {
      state,
      player,
      view,
      placed: {
        schedule: schedule(0.2),
        photos,
        seekTo: undefined as number | undefined,
      },
    }
  }

  it('moves the playhead along with the stops', () => {
    const { player, view, placed } = setup()

    view.rerender(placed)

    expect(player.seek).toHaveBeenCalledExactlyOnceWith(53_000)
  })

  it('leaves a playhead that someone else moved', () => {
    const { player, view, placed } = setup()

    view.rerender({
      ...placed,
      seekTo: 1000,
    })

    expect(player.seek).not.toHaveBeenCalled()
  })

  it('goes to a photo that was asked for', () => {
    const { player, view, placed } = setup()

    act(() => view.result.current('p0.2'))
    // Not in the schedule yet: nothing to go to.
    expect(player.seek).not.toHaveBeenCalled()
    view.rerender(placed)

    expect(player.seek).toHaveBeenCalledExactlyOnceWith(placed.schedule.stops[0].startMs + PHOTO_POP_MS)
  })
})
