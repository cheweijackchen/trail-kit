import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { useMemo } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { DEFAULT_NOTE_FIELDS, NOTE_COLORS, NOTE_MAX_COUNT, NOTE_MAX_LENGTH } from '@/lib/trailStory/notes'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { PHOTO_UNDO_MS, PhotoUndoToast } from './PhotoUndoToast'
import { renderWithProviders } from '../../testUtils'
import { MediaStep } from '../steps/MediaStep'

const player = {
  getTime: vi.fn(() => 0),
  seek: vi.fn(),
  pause: vi.fn(),
  isPlaying: false,
}

/** The panel on the real hook, with a schedule that follows the store. */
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
  const media = useTrailStoryMedia({
    schedule,
    player,
    locked: false,
    onTakeStage: () => {},
    onYieldMap: () => {},
    onReturnFromMap: () => {},
  })

  return (
    <>
      <MediaStep
        mapReady
        media={media}
        locked={false}
      />
      <PhotoUndoToast
        locked={false}
        focusRequest={media.undoFocus}
        noteFocusRequest={media.noteUndoFocus}
        onRestored={media.focusCard}
      />
    </>
  )
}

const state = () => useTrailStoryStore.getState()
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
const titleField = () => screen.getByRole<HTMLInputElement>('textbox', { name: /^Title/ })
const addButtons = () => screen.getAllByRole<HTMLButtonElement>('button', { name: 'Add note' })
const submit = () => addButtons().at(-1)!

function setRoute() {
  act(() => state().actions.setRoute(createDemoTrailRoute('demo')))
}

function addStoredNote(title: string, share = 0.5) {
  let id = ''
  act(() => {
    id = state().actions.addNote({
      ...DEFAULT_NOTE_FIELDS,
      title,
      position: {
        segmentId: state().segments[0].id,
        share,
      },
    }).id!
  })
  return id
}

function setup() {
  setRoute()
  act(() => state().actions.setMediaKind('notes'))
  renderWithProviders(<Harness />)
}

describe('NotePanel', () => {
  beforeEach(() => {
    state().actions.reset()
    vi.clearAllMocks()
  })

  afterEach(() => {
    act(() => cleanup())
    vi.useRealTimers()
  })

  it('adds a note at the playhead once it has a title', () => {
    setup()
    expect(screen.getByText(/^No notes yet/)).toBeTruthy()
    fireEvent.click(button('Add note'))

    expect(state().noteDraft?.position).not.toBeNull()
    expect(submit().disabled).toBe(true)
    expect(screen.getByText('Still needed: Title')).toBeTruthy()

    fireEvent.change(titleField(), { target: { value: 'Jiaming Lake' } })
    fireEvent.click(button('By the place'))
    fireEvent.click(screen.getByRole('radio', { name: 'Full speed' }))
    fireEvent.click(button('Blue'))
    fireEvent.click(submit())

    expect(state().noteDraft).toBeNull()
    expect(state().notes).toMatchObject([{
      title: 'Jiaming Lake',
      display: 'place',
      pacing: 'pass',
      color: NOTE_COLORS.blue,
    }])
    expect(button('Go to Jiaming Lake').textContent).toContain('full speed, 3 s')
    expect(player.seek).toHaveBeenCalled()
  })

  it.each([
    [/^Subtitle/, 'subtitle', NOTE_MAX_LENGTH.subtitle],
    [/^Title/, 'title', NOTE_MAX_LENGTH.title],
    [/^Description/, 'description', NOTE_MAX_LENGTH.description],
  ] as const)('leaves %s alone while an input method composes near its limit', (name, key, limit) => {
    setup()
    fireEvent.click(button('Add note'))
    const field = screen.getByRole<HTMLInputElement>('textbox', { name })
    const text = '山'.repeat(limit - 1)
    fireEvent.change(field, { target: { value: text } })

    fireEvent.compositionStart(field)
    fireEvent.change(field, { target: { value: `${text}ㄓㄨㄥ` } })
    expect(field.value).toBe(`${text}ㄓㄨㄥ`)
    expect(state().noteDraft?.[key]).toBe(text)

    fireEvent.change(field, { target: { value: `${text}中` } })
    fireEvent.compositionEnd(field)
    expect(field.value).toBe(`${text}中`)
    expect(state().noteDraft?.[key]).toBe(`${text}中`)

    // Composed past the limit: cut once the input method is done.
    fireEvent.compositionStart(field)
    fireEvent.change(field, { target: { value: `${text}中文` } })
    fireEvent.compositionEnd(field)
    expect(field.value).toBe(`${text}中`)
  })

  it('says the place is missing without a route', () => {
    act(() => state().actions.setMediaKind('notes'))
    renderWithProviders(<Harness />)
    fireEvent.click(button('Add note'))

    expect(screen.getByText('Upload a route first to place notes.')).toBeTruthy()
    expect(screen.getByText('Still needed: Title, Place on route')).toBeTruthy()
    expect(submit().disabled).toBe(true)
  })

  it('keeps the draft over tab changes, and drops it on cancel', () => {
    setup()
    fireEvent.click(button('Add note'))
    fireEvent.change(titleField(), { target: { value: 'Half written' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Photos' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Notes' }))

    expect(titleField().value).toBe('Half written')
    fireEvent.change(titleField(), { target: { value: '' } })
    expect(titleField().value).toBe('')
    fireEvent.click(button('Cancel'))
    expect(state().noteDraft).toBeNull()
    expect(state().notes).toHaveLength(0)
  })

  it('edits a note at once, and gives an emptied title back on leaving it', () => {
    setup()
    addStoredNote('Camp')
    fireEvent.click(button('Settings of Camp'))
    fireEvent.change(titleField(), { target: { value: 'Base camp' } })
    expect(state().notes[0].title).toBe('Base camp')

    fireEvent.change(titleField(), { target: { value: '' } })
    expect(titleField().value).toBe('')
    expect(state().notes[0].title).toBe('Base camp')
    fireEvent.blur(titleField())
    expect(titleField().value).toBe('Base camp')

    fireEvent.click(button('0.5 s more'))
    expect(state().notes[0].seconds).toBe(3.5)
  })

  it('picks where the color goes once there is an icon', () => {
    setup()
    addStoredNote('Camp')
    fireEvent.click(button('Settings of Camp'))
    expect(screen.queryByRole('group', { name: 'Color on' })).toBeNull()
    expect(state().notes[0].iconStyle).toBe('filled')

    fireEvent.click(button('Summit'))
    fireEvent.click(button('Line'))
    expect(state().notes[0].iconStyle).toBe('outline')
    expect(button('Line').getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(button('None'))
    expect(screen.queryByRole('group', { name: 'Color on' })).toBeNull()
    expect(state().notes[0].iconStyle).toBe('outline')
  })

  it('deletes a note and brings it back, or gives it up', () => {
    vi.useFakeTimers()
    setup()
    addStoredNote('Camp')
    fireEvent.click(button('Settings of Camp'))
    fireEvent.click(button('Delete Camp'), { detail: 1 })
    expect(state().notes).toHaveLength(0)

    fireEvent.click(button('Undo'))
    expect(state().notes[0].title).toBe('Camp')

    fireEvent.click(button('Settings of Camp'))
    fireEvent.click(button('Delete Camp'), { detail: 1 })
    act(() => {
      vi.advanceTimersByTime(PHOTO_UNDO_MS)
    })
    expect(state().removedNotes).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  })

  it('moves a later note of one place earlier', () => {
    setup()
    addStoredNote('First')
    addStoredNote('Second')
    expect(screen.getByText('2 notes in turn')).toBeTruthy()
    fireEvent.click(button('Settings of Second'))
    fireEvent.click(button('Move earlier: Second'))

    expect(state().notes.map(note => note.title)).toEqual(['Second', 'First'])
  })

  it('finds icons in either language, and shows the one picked among the common ones', () => {
    setup()
    fireEvent.click(button('Add note'))
    fireEvent.click(button('Search more icons'))
    const search = screen.getByRole('searchbox', { name: 'Search icons' })

    fireEvent.change(search, { target: { value: '鹿' } })
    expect(button('Deer')).toBeTruthy()
    fireEvent.change(search, { target: { value: 'HELICOPTER' } })
    fireEvent.click(button('Helicopter'))
    expect(state().noteDraft?.icon).toBe('helicopter')
    fireEvent.change(search, { target: { value: 'zzzz' } })
    expect(screen.getByText(/^No icon for “zzzz”/)).toBeTruthy()

    // Still in sight with the search closed, leading the common row.
    fireEvent.click(button('Search more icons'))
    expect(button('Helicopter').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(button('None'))
    expect(state().noteDraft?.icon).toBeNull()
  })

  it('says why no more can be added at the count limit', () => {
    setup()
    for (let i = 0; i < NOTE_MAX_COUNT; i += 1) {
      act(() => {
        state().actions.addNote({
          title: `Note ${i}`,
          pacing: 'pass',
          position: {
            segmentId: state().segments[0].id,
            share: i / NOTE_MAX_COUNT,
          },
        })
      })
    }

    expect(button('Add note').disabled).toBe(true)
    expect(screen.getByText(/^You have 30 notes/)).toBeTruthy()
  })

  it('says why when the slowdowns would pass the time limit', () => {
    setup()
    // Twelve of 10 s and one of 5 s reserve 118.75 s; the one being added would pass 120.
    for (let i = 0; i < 13; i += 1) {
      act(() => {
        state().actions.addNote({
          title: `Long ${i}`,
          seconds: i < 12 ? 10 : 5,
          position: {
            segmentId: state().segments[0].id,
            share: i / 13,
          },
        })
      })
    }
    fireEvent.click(button('Add note'))
    fireEvent.change(titleField(), { target: { value: 'One more' } })

    expect(screen.getByRole('alert').textContent).toContain('120 seconds')
    expect(submit().disabled).toBe(true)
  })

  it('changes the settings shared by all notes', async () => {
    setup()
    const settings = button('Settings for all notes')
    expect(settings.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(settings)
    fireEvent.click(await screen.findByRole('radio', { name: /^Slowest/ }))
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Marker size' }), { key: 'ArrowRight' })
    fireEvent.click(button('0.5 s less'))

    expect(state().noteSettings).toMatchObject({
      slowdown: 'strong',
      markerSizeLevel: 4,
      leadSeconds: 1.5,
    })
  })
})
