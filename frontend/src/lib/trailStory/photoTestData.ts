/** Segments, photos and notes for the media tests. */
import { makeTestSegment } from '@/lib/shareVideo/flyover/segmentTestData'
import { DEFAULT_NOTE_FIELDS, type TrailNote } from './notes'
import { DEFAULT_PHOTO_CROP, type PhotoImage, type PhotoPosition, type TrailPhoto } from './photos'
import type { TrailSegment } from './segments'

export function makePhotoSegment(index: number): TrailSegment {
  const { id, name, data } = makeTestSegment(index)
  return {
    id: id!,
    route: {
      name,
      data,
    },
    customName: null,
    color: null,
    travelSeconds: null,
  }
}

export function makePhotoImage(release: () => void = () => {}): PhotoImage {
  return {
    source: {} as CanvasImageSource,
    width: 4000,
    height: 3000,
    url: 'blob:test',
    release,
  }
}

export function makePhoto(id: string, position: PhotoPosition | null = null, seconds = 3): TrailPhoto {
  return {
    id,
    name: `${id}.jpg`,
    image: makePhotoImage(),
    seconds,
    caption: '',
    crop: DEFAULT_PHOTO_CROP,
    position,
  }
}

export function makeNote(id: string, position: PhotoPosition | null = null, fields: Partial<TrailNote> = {}): TrailNote {
  return {
    ...DEFAULT_NOTE_FIELDS,
    title: id,
    // What the timing tests are written for, whatever a new note starts with.
    seconds: 5,
    ...fields,
    id,
    position,
  }
}
