import { beforeEach, describe, expect, it } from 'vitest'
import { getExtraSeconds, NOTE_MAX_COUNT, type NoteDraft } from '@/lib/trailStory/notes'
import { makePhotoImage, makePhotoSegment } from '@/lib/trailStory/photoTestData'
import { useTrailStoryStore } from './useTrailStoryStore'

const get = () => useTrailStoryStore.getState()
const actions = () => get().actions
const note = (id: string) => get().notes.find(item => item.id === id)!
const photo = (id: string) => get().photos.find(item => item.id === id)!
const at = (share: number, segment = 0) => ({
  segmentId: get().segments[segment].id,
  share,
})
const draft = (fields: Partial<NoteDraft> = {}): NoteDraft => ({
  title: 'Peak',
  position: at(0.5),
  ...fields,
})
const addNote = (fields: Partial<NoteDraft> = {}) => actions().addNote(draft(fields)).id!
const addPhoto = () => actions().addPhotos([{
  name: 'a.jpg',
  image: makePhotoImage(),
}])[0]
const OVER = {
  ok: false,
  reason: 'stop-limit',
}

/** Placed photos taking `seconds` of the limit. */
function fill(seconds: number) {
  for (let left = seconds; left > 0; left -= 10) {
    const id = addPhoto()
    actions().updatePhoto(id, { seconds: Math.min(10, left) })
    actions().placePhoto(id, at(0.1))
  }
}

describe('trail story notes', () => {
  beforeEach(() => {
    actions().reset()
    actions().addRoutes([0, 1].map(i => ({ route: makePhotoSegment(i).route })))
  })

  it('adds a placed note with the defaults and its fields within their rules', () => {
    const id = addNote({
      title: 'x'.repeat(40),
      subtitle: 'y'.repeat(40),
      seconds: 99,
    })

    expect(note(id)).toMatchObject({
      display: 'screen',
      pacing: 'slow',
      seconds: 10,
      icon: 'mountain',
      position: at(0.5),
    })
    expect(note(id).title).toHaveLength(30)
    expect(note(id).subtitle).toHaveLength(20)
  })

  it('needs a title and a place, and holds at most 30', () => {
    const incomplete = {
      ok: false,
      reason: 'incomplete',
    }
    expect(actions().addNote(draft({ title: '  ' }))).toEqual(incomplete)
    expect(actions().addNote(draft({ position: null }))).toEqual(incomplete)

    for (let i = 0; i < NOTE_MAX_COUNT; i++) {
      addNote({ pacing: 'pass' })
    }
    expect(actions().addNote(draft())).toEqual({
      ok: false,
      reason: 'count-limit',
    })
  })

  describe('the video length limit', () => {
    beforeEach(() => fill(115))

    it('refuses to add or place a slowing note or a photo that does not fit', () => {
      // 10 s at the medium slowdown reserves 9.5 s.
      expect(actions().addNote(draft({ seconds: 10 }))).toEqual(OVER)
      expect(get().notes).toEqual([])

      const passing = addNote({
        seconds: 10,
        pacing: 'pass',
      })
      expect(note(passing)).toBeDefined()
      const slow = addNote({ seconds: 5 })
      const id = addPhoto()
      expect(actions().placePhoto(id, at(0.2))).toEqual(OVER)
      expect(photo(id).position).toBeNull()

      actions().placeNote(slow, null)
      expect(actions().placePhoto(id, at(0.2))).toEqual({ ok: true })
      expect(actions().placeNote(slow, at(0.5))).toEqual(OVER)
      expect(note(slow).position).toBeNull()
    })

    it('keeps the setting when a longer time, slowing or a stronger slowdown does not fit', () => {
      // 5.5 s reserves 4.95 s slowing lightly and 5.39 s all but standing still, with 5 s left.
      actions().updateNoteSettings({ slowdown: 'light' })
      const slow = addNote({ seconds: 5.5 })
      const passing = addNote({
        seconds: 5.5,
        pacing: 'pass',
      })

      expect(actions().updateNote(slow, { seconds: 8 })).toEqual(OVER)
      expect(actions().updateNote(passing, { pacing: 'slow' })).toEqual(OVER)
      expect(actions().updateNoteSettings({ slowdown: 'strong' })).toEqual(OVER)
      expect(note(slow).seconds).toBe(5.5)
      expect(note(passing).pacing).toBe('pass')
      expect(get().noteSettings.slowdown).toBe('light')
      expect(actions().updatePhoto(get().photos[11].id, { seconds: 10 })).toEqual(OVER)

      expect(actions().updateNoteSettings({ slowdown: 'light' })).toEqual({ ok: true })
      expect(actions().updateNote(passing, { seconds: 8 })).toEqual({ ok: true })
    })

    it('brings a deleted note or photo back unplaced when it no longer fits', () => {
      const first = addNote({ seconds: 5 })
      actions().removeNote(first)
      addNote({ seconds: 5 })

      expect(actions().restoreNote()).toEqual(OVER)
      expect(note(first).position).toBeNull()
      expect(getExtraSeconds(get().photos, get().notes)).toBeLessThanOrEqual(120)

      const big = get().photos[0].id
      actions().removePhoto(big)
      addNote({ seconds: 10 })
      expect(actions().restorePhoto()).toEqual(OVER)
      expect(photo(big).position).toBeNull()
    })

    it('refuses the display time for all photos with the notes counted', () => {
      addNote({ seconds: 5 })
      actions().setPhotoSeconds(10)

      expect(actions().applyPhotoSecondsToAll()).toEqual(OVER)
    })
  })

  it('refuses a blank title and keeps the note as it was', () => {
    const id = addNote()

    expect(actions().updateNote(id, { title: '  ' })).toEqual({
      ok: false,
      reason: 'incomplete',
    })
    expect(note(id).title).toBe('Peak')
  })

  it('keeps the same objects when an update changes nothing', () => {
    const id = addNote()
    const before = get().notes

    expect(actions().updateNote(id, {
      title: 'Peak',
      seconds: 5,
    })).toEqual({ ok: true })
    expect(get().notes).toBe(before)

    const settings = get().noteSettings
    expect(actions().updateNoteSettings({ slowdown: 'medium' })).toEqual({ ok: true })
    expect(get().noteSettings).toBe(settings)
  })

  it('joins a restored note or photo to what has been placed close to it meanwhile', () => {
    const first = addNote({ position: at(0.5) })
    actions().removeNote(first)
    addNote({ position: at(0.503) })
    actions().restoreNote()
    expect(note(first).position).toEqual(at(0.503))

    const id = addPhoto()
    actions().placePhoto(id, at(0.2))
    actions().removePhoto(id)
    addNote({ position: at(0.203) })
    actions().restorePhoto()
    expect(photo(id).position).toEqual(at(0.203))
  })

  it('joins notes and photos that are close, whichever is placed first', () => {
    const first = addNote({ position: at(0.5) })
    const id = addPhoto()
    actions().placePhoto(id, at(0.503))
    const second = addNote({ position: at(0.497) })

    expect(photo(id).position).toEqual(at(0.5))
    expect(note(second).position).toEqual(at(0.5))

    actions().moveNote(second, 0)
    expect(get().notes.map(item => item.id)).toEqual([second, first])
  })

  it('leaves the notes of a deleted or replaced segment unplaced', () => {
    const id = addNote({ position: at(0.5, 1) })
    actions().removeSegment(get().segments[1].id)
    expect(note(id).position).toBeNull()

    actions().placeNote(id, at(0.5))
    actions().setRoute(makePhotoSegment(2).route)
    expect(note(id).position).toBeNull()

    actions().placeNote(id, at(0.5))
    actions().removeRoute()
    expect(note(id).position).toBeNull()
  })
})
