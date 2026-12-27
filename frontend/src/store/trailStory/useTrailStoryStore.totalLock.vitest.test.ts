import { beforeEach, describe, expect, it } from 'vitest'
import { makePhotoImage, makePhotoSegment } from '@/lib/trailStory/photoTestData'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { getTrailMinimumDurationMs } from '@/lib/trailStory/segments'
import { useTrailStoryStore } from './useTrailStoryStore'

const get = () => useTrailStoryStore.getState()
const actions = () => get().actions
const at = (share: number, segment = 0) => ({
  segmentId: get().segments[segment].id,
  share,
})
const LOCKED = {
  ok: false,
  reason: 'lock-limit',
}

/** The length of the video as it plays. */
function totalMs() {
  const { photos, notes, noteSettings, segments, durationMs, timelineParts, travelPacing } = get()
  return buildPhotoSchedule({
    photos,
    notes,
    slowdown: noteSettings.slowdown,
    leadSeconds: noteSettings.leadSeconds,
    segments,
    durationMs,
    timelineParts,
    travelPacing,
  }).durationMs
}

function addPhoto(seconds: number, share = 0.5) {
  const [id] = actions().addPhotos([{
    name: 'a.jpg',
    image: makePhotoImage(),
  }])
  actions().updatePhoto(id, { seconds })
  return {
    id,
    result: actions().placePhoto(id, at(share)),
  }
}

const addNote = (share: number, seconds = 5) => actions().addNote({
  title: 'Peak',
  seconds,
  position: at(share),
})

function setup(routes = 1, seconds = 40) {
  actions().reset()
  actions().addRoutes(Array.from({ length: routes }, (_, i) => ({ route: makePhotoSegment(i).route })))
  actions().updateSettings({ durationMs: seconds * 1000 })
}

describe('total length, not locked', () => {
  beforeEach(() => setup())

  it('grows with photos and notes while the route keeps its length', () => {
    const route = get().durationMs
    expect(totalMs()).toBe(route)

    addPhoto(3)
    addNote(0.2)

    expect(get().durationMs).toBe(route)
    expect(totalMs()).toBeCloseTo(route + 3000 + 3800)
  })

  it('sets the route from the total that is picked', () => {
    addPhoto(3)
    actions().setTotalMs(50_000)

    expect(get().durationMs).toBe(47_000)
    expect(totalMs()).toBe(50_000)
  })

  // From a short route, where the notes are crowded and add less than they will.
  it.each([[15, 10], [30, 5]])('reaches the total picked from %i seconds with notes of %i seconds', (start, seconds) => {
    setup(1, start)
    for (const share of [0.18, 0.21, 0.28]) {
      addNote(share, seconds)
    }
    actions().setTotalMs(95_000)

    expect(Math.abs(totalMs() - 95_000)).toBeLessThanOrEqual(1)
  })
})

describe('total length, locked', () => {
  beforeEach(() => {
    setup()
    actions().setTotalLocked(true)
  })

  it('takes what photos and notes add out of the route, and gives it back', () => {
    const { id } = addPhoto(3)
    expect(get().durationMs).toBe(37_000)
    const note = addNote(0.2)
    expect(totalMs()).toBeCloseTo(40_000, -1)
    expect(get().durationMs).toBeCloseTo(33_200, -1)

    actions().updateNote(note.id!, { seconds: 8 })
    expect(totalMs()).toBeCloseTo(40_000, -1)
    expect(get().durationMs).toBeLessThan(33_000)

    actions().updateNote(note.id!, { pacing: 'pass' })
    expect(get().durationMs).toBe(37_000)
    actions().removeNote(note.id!)
    actions().removePhoto(id)
    expect(get().durationMs).toBe(40_000)
  })

  it('lands on the same route however it got there, and stays there', () => {
    addPhoto(3)
    addNote(0.2)
    addNote(0.8)
    const route = get().durationMs

    actions().updateNoteSettings({ markerSizeLevel: 5 })
    actions().updateSettings({ durationMs: 90_000 })
    expect(get().durationMs).toBe(route)
    actions().updateNoteSettings({ slowdown: 'light' })
    actions().updateNoteSettings({ slowdown: 'medium' })
    expect(get().durationMs).toBe(route)
  })

  it('refuses what would leave the route under 15 seconds', () => {
    expect(addPhoto(10, 0.2).result).toEqual({ ok: true })
    expect(addPhoto(10, 0.4).result).toEqual({ ok: true })
    const third = addPhoto(10, 0.6)

    expect(third.result).toEqual(LOCKED)
    expect(get().durationMs).toBe(20_000)
    expect(get().photos.find(photo => photo.id === third.id)!.position).toBeNull()
    expect(addNote(0.8, 10)).toEqual(LOCKED)
    expect(get().notes).toEqual([])
    expect(actions().updatePhoto(get().photos[0].id, { seconds: 2 })).toEqual({ ok: true })
    expect(get().durationMs).toBe(28_000)
  })

  it('brings a deleted photo back unplaced when it no longer fits', () => {
    const { id } = addPhoto(10, 0.2)
    addPhoto(10, 0.4)
    actions().removePhoto(id)
    addPhoto(10, 0.6)

    expect(actions().restorePhoto()).toEqual(LOCKED)
    expect(get().photos.find(photo => photo.id === id)!.position).toBeNull()
    expect(get().durationMs).toBe(20_000)
  })

  it('changes the held total from the slider, within the route bounds', () => {
    addPhoto(5)
    actions().setTotalMs(60_000)
    expect(get().durationMs).toBe(55_000)
    actions().setTotalMs(1000)
    expect(get().lockedTotalMs).toBe(20_000)
    expect(get().durationMs).toBe(15_000)
  })

  it('keeps the route where it is when unlocked, and lets photos add to it again', () => {
    addPhoto(5)
    actions().setTotalLocked(false)
    expect(get().durationMs).toBe(35_000)
    addPhoto(5, 0.8)

    expect(get().durationMs).toBe(35_000)
    expect(totalMs()).toBe(45_000)
  })

  it('lets go when the routes are removed', () => {
    actions().removeRoute()

    expect(get().lockedTotalMs).toBeNull()
  })
})

describe('total length, several routes', () => {
  beforeEach(() => {
    setup(2)
    actions().setTotalLocked(true)
  })

  it('does not go under the shortest the routes allow', () => {
    const min = getTrailMinimumDurationMs(get().segments, get().timelineParts)
    actions().setTotalMs(0)
    expect(get().durationMs).toBe(min)

    expect(addPhoto(3).result).toEqual(LOCKED)
  })

  it('keeps one route free to give way', () => {
    const [first, second] = get().segments
    actions().updateSegment(first.id, { travelSeconds: 10 })
    actions().updateSegment(second.id, { travelSeconds: 10 })

    expect(get().segments[0].travelSeconds).toBe(10)
    expect(get().segments[1].travelSeconds).toBeNull()
    expect(get().lockedTotalMs).not.toBeNull()
  })

  it('cannot be held once every route has its length', () => {
    actions().setTotalLocked(false)
    get().segments.forEach(({ id }) => actions().updateSegment(id, { travelSeconds: 10 }))
    actions().setTotalLocked(true)

    expect(get().lockedTotalMs).toBeNull()
  })
})
