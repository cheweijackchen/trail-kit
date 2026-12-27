import { describe, expect, it } from 'vitest'
import { arrangeNotePins, getNotePinShape } from './notePins'
import { DEFAULT_NOTE_FIELDS, type TrailNote } from './notes'
import { makePhoto, makePhotoSegment } from './photoTestData'

const segment = makePhotoSegment(0)
const position = {
  segmentId: segment.id,
  share: 0.5,
}
const size = {
  width: 1080,
  height: 1920,
}
const note: TrailNote = {
  ...DEFAULT_NOTE_FIELDS,
  id: 'n',
  position,
}
const photoPin = {
  id: makePhoto('a', position).id,
  lng: 0,
  lat: 0,
  draw: () => {},
  contains: (x: number, y: number) => x === 0 && y === 0,
}
const arrange = (photos = false, alpha = 1) => arrangeNotePins({
  notes: [note, {
    ...note,
    id: 'm',
  }],
  photoPins: photos
    ? [{
      pin: photoPin,
      position,
    }]
    : [],
  segments: [segment],
  size,
  level: 3,
  alpha,
})

describe('arrangeNotePins', () => {
  it('has one pin for the notes of a place, its head over the place', () => {
    const { pins, markers } = arrange()
    const { radius, height } = getNotePinShape(size, 3)
    expect(pins.map(pin => pin.id)).toEqual(['n'])
    expect(markers.get('m')).toEqual(markers.get('n'))
    expect(markers.get('n')!.dy).toBe(-height)
    expect(pins[0].contains(0, -height, 0)).toBe(true)
    expect(pins[0].contains(0, 0, 0)).toBe(true)
    expect(pins[0].contains(radius, 0, 0)).toBe(false)
  })

  it('is a badge over the photo marker of the same place, which takes its own clicks', () => {
    const { pins, markers } = arrange(true)
    expect(pins.map(pin => pin.id)).toEqual(['a', 'n'])
    const { dy } = markers.get('n')!
    // Lower right of the photo's circle, not its middle.
    expect(pins[1].contains(40, dy + 40, 0)).toBe(true)
    expect(pins[1].contains(0, dy, 0)).toBe(false)
  })

  it('leaves the photo marker alone once the note markers are gone', () => {
    expect(arrange(true, 0).pins).toEqual([photoPin])
  })
})

describe('getNotePinShape', () => {
  it('raises the head clear of a moving point that reaches farther', () => {
    const { radius, height } = getNotePinShape(size, 1, 60)
    expect(height - radius).toBeGreaterThan(60)
  })
})
