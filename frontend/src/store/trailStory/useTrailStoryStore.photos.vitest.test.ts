import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getPhotoStopSeconds, groupPhotos, PHOTO_STOP_MAX_SECONDS } from '@/lib/trailStory/photos'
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
      crop: { zoom: 9 },
    })

    expect(photo(id).seconds).toBe(10)
    expect(photo(id).caption.startsWith('a b')).toBe(true)
    expect(photo(id).caption).toHaveLength(100)
    expect(photo(id).crop).toMatchObject({
      ratio: 'original',
      zoom: 3,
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

  it('releases the pictures it drops', () => {
    const release = vi.fn()
    const [id] = actions().addPhotos([{
      name: 'a',
      image: makePhotoImage(release),
    }])
    actions().removePhoto(id)
    actions().addPhotos([{
      name: 'b',
      image: makePhotoImage(release),
    }])
    actions().reset()

    expect(release).toHaveBeenCalledTimes(2)
    expect(get().photos).toEqual([])
  })
})
