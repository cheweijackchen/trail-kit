import { act, renderHook } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import { makeNote, makePhoto, makePhotoSegment } from '@/lib/trailStory/photoTestData'
import { buildPhotoSchedule, createRouteClock, type PhotoSchedule, toVideoMs } from '@/lib/trailStory/photoTimeline'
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

describe('usePhotoPlayhead with the total locked', () => {
  const segments = [makePhotoSegment(0)]
  const at = (share: number) => ({
    segmentId: 's0',
    share,
  })
  const notes = [makeNote('n70', at(0.7)), makeNote('n90', at(0.9))]
  const photos = [makePhoto('p90', at(0.9))]
  const params = (durationMs: number) => ({
    segments,
    durationMs,
    timelineParts: DEFAULT_TRAIL_STORY_SETTINGS.timelineParts,
    travelPacing: 'distance' as const,
  })
  const build = (durationMs: number) => buildPhotoSchedule({
    ...params(durationMs),
    photos,
    notes,
  })
  const before = build(60_000)
  const after = build(60_000 - (before.durationMs - 60_000))
  const contentMs = (schedule: PhotoSchedule, share: number) =>
    createRouteClock(params(schedule.contentDurationMs)).positionToContentMs(at(share))!
  const onCard = (schedule: PhotoSchedule, id: string, tMs: number) => {
    const card = schedule.cards!.find(item => item.note.id === id)!
    return tMs > card.startMs && tMs < card.startMs + card.durationMs
  }

  function setup(lockedTotalMs: number | null) {
    const state = { time: 0 }
    const player = {
      getTime: () => state.time,
      seek: vi.fn((tMs: number) => {
        state.time = tMs
      }),
      pause: vi.fn(),
    }
    const route = {
      segments,
      timelineParts: DEFAULT_TRAIL_STORY_SETTINGS.timelineParts,
      travelPacing: 'distance' as const,
      lockedTotalMs,
    }
    const view = renderHook(
      ({ schedule }) => {
        // As the player, which cuts its time to the length of a new video before the hook looks again.
        useEffect(() => {
          state.time = Math.min(state.time, schedule.durationMs)
        }, [schedule])
        return usePhotoPlayhead(schedule, photos, player, notes, undefined, route)
      },
      { initialProps: { schedule: before } },
    )
    return {
      state,
      player,
      view,
    }
  }

  it.each(['n70', 'n90'])('goes to the note %s again once the route got shorter', (id) => {
    const { state, view } = setup(60_000)
    const share = id === 'n70' ? 0.7 : 0.9

    act(() => view.result.current(id, contentMs(before, share)))
    expect(onCard(before, id, state.time)).toBe(true)
    view.rerender({ schedule: after })

    expect(onCard(after, id, state.time)).toBe(true)
  })

  it('goes to the photo again once the route got shorter', () => {
    const { state, view } = setup(60_000)

    act(() => view.result.current('p90'))
    view.rerender({ schedule: after })

    expect(state.time).toBe(after.stops[0].startMs + PHOTO_POP_MS)
  })

  it('keeps a playhead the user moved at the same place of the route', () => {
    const { state, view } = setup(60_000)

    act(() => view.result.current('n90', contentMs(before, 0.9)))
    state.time = toVideoMs(before, contentMs(before, 0.3))
    view.rerender({ schedule: after })

    expect(state.time).toBeCloseTo(toVideoMs(after, contentMs(after, 0.3)), 0)
  })

  it('keeps the opening and the ending where they are', () => {
    const { state, view } = setup(60_000)

    state.time = 1000
    view.rerender({ schedule: after })
    expect(state.time).toBe(1000)

    view.rerender({ schedule: before })
    state.time = before.durationMs - 500
    view.rerender({ schedule: after })
    expect(state.time).toBeCloseTo(after.durationMs - 500, 0)
  })

  it('leaves the time alone when the length was picked and the total is not locked', () => {
    const { player, view } = setup(null)

    act(() => view.result.current('n90', contentMs(before, 0.9)))
    player.seek.mockClear()
    view.rerender({ schedule: after })

    expect(player.seek).not.toHaveBeenCalled()
  })
})
