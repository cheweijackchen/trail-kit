import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { useMemo } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useNoteTrack } from '@/hooks/trailStory/useNoteTrack'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { DEFAULT_NOTE_FIELDS } from '@/lib/trailStory/notes'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { NoteTrack } from './NoteTrack'
import { renderWithProviders } from '../../testUtils'
import type { useTimelineGestures } from '../camera/useTimelineGestures'

const WIDTH = 1000
const noop = () => {}
const gestures = {
  scrubHandlers: () => ({
    onPointerDown: noop,
    onPointerMove: noop,
    onPointerUp: noop,
    onPointerCancel: noop,
  }),
  handleTrackClick: noop,
} as unknown as ReturnType<typeof useTimelineGestures>

/** The track on the real hook, with a schedule that follows the store. */
function Harness() {
  const photos = useTrailStoryStore.use.photos()
  const notes = useTrailStoryStore.use.notes()
  const segments = useTrailStoryStore.use.segments()
  const durationMs = useTrailStoryStore.use.durationMs()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const schedule = useMemo(() => buildPhotoSchedule({
    photos,
    notes,
    segments,
    durationMs,
    timelineParts,
    travelPacing,
  }), [photos, notes, segments, durationMs, timelineParts, travelPacing])
  const track = useNoteTrack({
    schedule,
    timelineParts,
    travelPacing,
    contentWidth: WIDTH,
    isPlaying: false,
    disabled: false,
    onToggle: noop,
  })
  return (
    <NoteTrack
      track={track}
      gestures={gestures}
      contentWidth={WIDTH}
      profiles={[]}
      selectedId={null}
    />
  )
}

const state = () => useTrailStoryStore.getState()
const order = () => [...screen.getByTestId('note-track').querySelectorAll('[data-note-block]')].map(block => block.getAttribute('data-note-block'))
const block = (id: string) => screen.getByTestId('note-track').querySelector<HTMLElement>(`[data-note-block="${id}"]`)!
const handle = (id: string) => screen.getByTestId('note-track').querySelector<HTMLElement>(`[data-note-handle="${id}"]`)!

function addNote(title: string, share: number) {
  return state().actions.addNote({
    ...DEFAULT_NOTE_FIELDS,
    title,
    position: {
      segmentId: state().segments[0].id,
      share,
    },
  }).id!
}

describe('NoteTrack', () => {
  beforeEach(() => {
    state().actions.reset()
    state().actions.setRoute(createDemoTrailRoute('demo'))
  })

  afterEach(() => {
    act(() => cleanup())
  })

  it.each([
    ['right', 'ArrowRight', 0.4, 0.5],
    ['left', 'ArrowLeft', 0.5, 0.4],
  ])('keeps the focus on a note that arrow keys take %s past another one', (_, key, from, other) => {
    const moved = addNote('moved', from)
    addNote('other', other)
    renderWithProviders(<Harness />)
    const before = order()
    act(() => block(moved).focus())

    for (let i = 0; i < 100 && order()[0] === before[0]; i++) {
      fireEvent.keyDown(document.activeElement!, { key })
    }

    expect(order()).toEqual([...before].reverse())
    expect(document.activeElement).toBe(block(moved))
  })

  it('keeps the focus on the handle that arrow keys stretch', () => {
    const id = addNote('note', 0.4)
    renderWithProviders(<Harness />)
    act(() => handle(id).focus())
    fireEvent.keyDown(handle(id), { key: 'ArrowRight' })

    expect(state().notes[0].seconds).toBe(DEFAULT_NOTE_FIELDS.seconds + 0.5)
    expect(document.activeElement).toBe(handle(id))
  })
})
