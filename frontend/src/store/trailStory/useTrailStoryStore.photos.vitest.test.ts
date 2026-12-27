import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPhotoStopSeconds, groupPhotos, PHOTO_MAX_COUNT, PHOTO_STOP_MAX_SECONDS } from '@/lib/trailStory/photos'
import { makePhotoImage, makePhotoSegment } from '@/lib/trailStory/photoTestData'
import { useTrailStoryStore } from './useTrailStoryStore'

const get = () => useTrailStoryStore.getState()
const actions = () => get().actions
const photo = (id: string) => get().photos.find(item => item.id === id)!
const segmentIds = () => get().segments.map(segment => segment.id)
const add = (count: number) => actions().addPhotos(Array.from({ length: count }, (_, i) => ({
  name: `${i}.jpg`,
  image: makePhotoImage(),
})))
const place = (id: string, share: number, segment = 0) => actions().placePhoto(id, {
  segmentId: segmentIds()[segment],
  share,
})
const playing = () => groupPhotos(get().photos, segmentIds()).map(group => group.photos.map(item => item.id))

describe('trail story photos', () => {
  beforeEach(() => {
    actions().reset()
    actions().addRoutes([0, 1].map(i => ({ route: makePhotoSegment(i).route })))
  })

  it('adds them unplaced with the default time', () => {
    actions().setPhotoSeconds(4.3)
    const [id] = add(1)

    expect(photo(id)).toMatchObject({
      seconds: 4.5,
      position: null,
      caption: '',
    })
    expect(getPhotoStopSeconds(get().photos)).toBe(0)
  })

  it('keeps time, caption and crop within their rules', () => {
    const [id] = add(1)
    actions().updatePhoto(id, {
      seconds: 99,
      caption: `a\nb${'x'.repeat(200)}`,
      crop: { width: 9 },
    })

    expect(photo(id).seconds).toBe(10)
    expect(photo(id).caption.startsWith('a b')).toBe(true)
    expect(photo(id).caption).toHaveLength(100)
    expect(photo(id).crop).toMatchObject({
      ratio: 'original',
      width: 1,
    })
  })

  it('joins a photo placed close by, after the others, and reorders them', () => {
    const [a, b, c] = add(3)
    place(a, 0.5)
    place(b, 0.505)
    place(c, 0.9)

    expect(playing()).toEqual([[a, b], [c]])
    expect(photo(b).position).toEqual(photo(a).position)
    actions().movePhoto(b, 0)
    expect(playing()).toEqual([[b, a], [c]])
    actions().placePhoto(b, null)
    expect(playing()).toEqual([[a], [c]])
  })

  it('refuses whatever takes the stops past their limit', () => {
    actions().setPhotoSeconds(10)
    const ids = add((PHOTO_STOP_MAX_SECONDS / 10) + 1)
    const last = ids[ids.length - 1]
    ids.slice(0, -1).forEach((id, i) => expect(place(id, i / 20)).toEqual({ ok: true }))

    expect(place(last, 1)).toEqual({
      ok: false,
      reason: 'stop-limit',
    })
    expect(photo(last).position).toBeNull()
    // Moving a placed one adds nothing.
    expect(place(ids[0], 0.99)).toEqual({ ok: true })
    actions().updatePhoto(ids[0], { seconds: 1 })
    expect(place(last, 1)).toEqual({
      ok: false,
      reason: 'stop-limit',
    })
    actions().updatePhoto(last, { seconds: 9 })
    expect(place(last, 1)).toEqual({ ok: true })
    expect(actions().updatePhoto(ids[0], { seconds: 2 })).toEqual({
      ok: false,
      reason: 'stop-limit',
    })
    // All or none.
    expect(actions().applyPhotoSecondsToAll()).toEqual({
      ok: false,
      reason: 'stop-limit',
    })
    expect(photo(ids[0]).seconds).toBe(1)
    actions().setPhotoSeconds(2)
    expect(actions().applyPhotoSecondsToAll()).toEqual({ ok: true })
    expect(get().photos.every(item => item.seconds === 2)).toBe(true)
  })

  it('unplaces the photos of a removed segment, and all when the routes go or are replaced', () => {
    const [a, b] = add(2)
    place(a, 0.5, 0)
    place(b, 0.5, 1)

    actions().removeSegment(segmentIds()[1])
    expect(photo(a).position).not.toBeNull()
    expect(photo(b).position).toBeNull()

    actions().setRoute(makePhotoSegment(2).route)
    expect(photo(a).position).toBeNull()
    place(a, 0.5)
    actions().removeRoute()
    expect(photo(a).position).toBeNull()
    expect(get().photos).toHaveLength(2)
  })

  it('releases a deleted picture only once the delete is given up on', () => {
    const release = vi.fn()
    const addOne = (name: string) => actions().addPhotos([{
      name,
      image: makePhotoImage(release),
    }])[0]
    actions().removePhoto(addOne('a'))
    expect(release).not.toHaveBeenCalled()
    actions().discardRemovedPhotos()
    actions().discardRemovedPhotos()
    expect(release).toHaveBeenCalledTimes(1)

    // Start over with one deleted and one kept.
    actions().removePhoto(addOne('b'))
    addOne('c')
    actions().reset()

    expect(release).toHaveBeenCalledTimes(3)
    expect(get().photos).toEqual([])
    expect(get().removedPhotos).toEqual([])
  })

  it('brings deleted photos back in their order and with their settings', () => {
    const ids = add(3)
    ids.forEach(id => place(id, 0.5))
    actions().updatePhoto(ids[0], {
      seconds: 7,
      caption: 'top',
    })
    const before = get().photos
    actions().removePhoto(ids[0])
    actions().removePhoto(ids[2])

    expect(actions().restorePhoto()).toEqual({ ok: true })
    expect(actions().restorePhoto()).toEqual({ ok: true })

    expect(get().photos).toEqual(before)
    expect(get().selectedPhotoId).toBe(ids[0])
    expect(actions().restorePhoto()).toEqual({
      ok: false,
      reason: 'not-found',
    })
  })

  it('brings a photo back unplaced when the stops have no room for it, or its route is gone', () => {
    actions().setPhotoSeconds(10)
    const ids = add(12)
    ids.forEach(id => place(id, 0.5))
    actions().removePhoto(ids[0])
    const [extra] = add(1)
    place(extra, 0.5)

    expect(actions().restorePhoto()).toEqual({
      ok: false,
      reason: 'stop-limit',
    })
    expect(photo(ids[0]).position).toBeNull()

    actions().removePhoto(extra)
    actions().removeRoute()
    expect(actions().restorePhoto()).toEqual({ ok: true })
    expect(photo(extra).position).toBeNull()
  })
})

describe('the limit of photos', () => {
  const addReleasing = (count: number, release = vi.fn()) => actions().addPhotos(Array.from({ length: count }, (_, i) => ({
    name: `${i}.jpg`,
    image: makePhotoImage(release),
  })))

  beforeEach(() => actions().reset())

  it('adds up to 30, placed or not, and releases the pictures that do not fit', () => {
    addReleasing(29)
    const release = vi.fn()

    expect(addReleasing(3, release)).toHaveLength(1)
    expect(get().photos).toHaveLength(PHOTO_MAX_COUNT)
    expect(release).toHaveBeenCalledTimes(2)
  })

  it('gives up on a deleted photo whose place a new one has taken', () => {
    const release = vi.fn()
    const [first, second] = addReleasing(2, release)
    addReleasing(28)
    actions().removePhoto(first)
    actions().removePhoto(second)

    // One of the two places is taken: the last deleted photo can still come back.
    addReleasing(1)
    expect(release).toHaveBeenCalledTimes(1)
    expect(get().removedPhotos.map(({ photo }) => photo.id)).toEqual([second])
    addReleasing(1)
    expect(get().removedPhotos).toEqual([])
    expect(release).toHaveBeenCalledTimes(2)
    expect(actions().restorePhoto().ok).toBe(false)
    expect(get().photos).toHaveLength(PHOTO_MAX_COUNT)
  })
})

