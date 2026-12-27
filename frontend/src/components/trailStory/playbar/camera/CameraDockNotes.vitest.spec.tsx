import type * as MantineHooks from '@mantine/hooks'
import { act, cleanup, createEvent, fireEvent, screen } from '@testing-library/react'
import { useMemo } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { DEFAULT_TIMELINE_PARTS } from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CameraDock } from './CameraDock'
import { renderWithProviders } from '../../testUtils'

// jsdom measures nothing: the scroller gets the width that gives the tracks `WIDTH_PX` beside their names.
vi.mock('@mantine/hooks', async importOriginal => ({
  ...await importOriginal<typeof MantineHooks>(),
  useElementSize: () => ({
    ref: { current: null },
    width: 1068,
    height: 100,
  }),
}))

const DURATION_MS = 40_000
/** As wide as this in the tests, so a pointer position is a time. */
const WIDTH_PX = 1000
const route = createDemoTrailRoute('Demo')
const renderer = {
  durationMs: DURATION_MS,
  setCameraViews: vi.fn(),
  viewAt: () => undefined,
  viewCameraAt: () => null,
} as unknown as VideoFrameRenderer
const player = {
  getTime: vi.fn(() => 10_000),
  getView: vi.fn(() => null),
  seek: vi.fn(),
  pause: vi.fn(),
  setAdjust: vi.fn(),
  scheduleDraw: vi.fn(),
}
const onToggle = vi.fn()
const onPickNote = vi.fn()

interface HarnessProps {
  photoTrack?: boolean;
  disabled?: boolean;
  isPlaying?: boolean;
  data?: typeof route.data;
  /** Hands the routes of the store to the editor and the dock, as with several routes. */
  segmented?: boolean;
  selectedNoteId?: string | null;
}

function Harness({ photoTrack = true, disabled = false, isPlaying = false, data = route.data, segmented = false, selectedNoteId }: HarnessProps) {
  const segments = useTrailStoryStore.use.segments()
  const routes = useMemo(() => (segmented
    ? segments.map(segment => ({
      id: segment.id,
      name: segment.route.name,
      data: segment.route.data,
    }))
    : undefined), [segments, segmented])
  const photos = useTrailStoryStore.use.photos()
  const notes = useTrailStoryStore.use.notes()
  const schedule = useMemo(() => buildPhotoSchedule({
    segments,
    photos,
    notes,
    durationMs: DURATION_MS,
    timelineParts: DEFAULT_TIMELINE_PARTS,
    travelPacing: 'distance',
  }), [segments, photos, notes])
  const editor = useCameraViewEditor({
    renderer,
    player,
    schedule,
    durationMs: DURATION_MS,
    timelineParts: DEFAULT_TIMELINE_PARTS,
    travelPacing: 'distance',
    data,
    segments: routes,
    onApplied: () => {},
  })
  return (
    <CameraDock
      expanded
      editor={editor}
      tabHidden={false}
      photoTrack={photoTrack}
      selectedNoteId={selectedNoteId}
      data={data}
      segments={routes}
      durationMs={DURATION_MS}
      timelineParts={DEFAULT_TIMELINE_PARTS}
      travelPacing="distance"
      compact={false}
      isPlaying={isPlaying}
      disabled={disabled}
      getTime={player.getTime}
      subscribeTime={(listener) => {
        listener(0)
        return () => {}
      }}
      onPickNote={onPickNote}
      onToggle={onToggle}
      onSeek={player.seek}
      onToggleExpanded={() => {}}
      onHeight={() => {}}
      onTabWidth={() => {}}
    />
  )
}

const state = () => useTrailStoryStore.getState()
const noteOf = (title: string) => state().notes.find(item => item.title === title)!
const block = (title: string) => screen.getByRole('button', { name: new RegExp(`^${title},`) })
const handle = (title: string) => screen.getByRole('slider', { name: `Display time of ${title}` })
const schedule = () => buildPhotoSchedule({
  segments: state().segments,
  photos: state().photos,
  notes: state().notes,
  durationMs: DURATION_MS,
  timelineParts: DEFAULT_TIMELINE_PARTS,
  travelPacing: 'distance',
})
const bars = () => screen.getAllByTestId('note-bar')

function addNote(title: string, share: number, fields: { pacing?: 'slow' | 'pass'; color?: string; } = {}) {
  return state().actions.addNote({
    title,
    seconds: 5,
    ...fields,
    position: {
      segmentId: state().segments[0].id,
      share,
    },
  }).id!
}

/** jsdom has no PointerEvent, so the fields a drag reads are put on the event. */
function pointer(type: 'pointerDown' | 'pointerMove' | 'pointerUp', element: Element, clientX: number, pointerType = 'mouse') {
  const event = createEvent[type](element)
  Object.defineProperties(event, {
    clientX: { value: clientX },
    pointerId: { value: 1 },
    pointerType: { value: pointerType },
    button: { value: 0 },
  })
  fireEvent(element, event)
}

function drag(element: Element, from: number, to: number, pointerType?: string) {
  pointer('pointerDown', element, from, pointerType)
  pointer('pointerMove', element, to, pointerType)
  return () => pointer('pointerUp', element, to, pointerType)
}

describe('CameraDock note track', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { actions } = state()
    actions.reset()
    actions.setRoute(route)
    actions.setMediaKind('notes')
    HTMLElement.prototype.setPointerCapture = () => {}
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      width: WIDTH_PX,
    } as DOMRect)
  })

  afterEach(() => {
    act(() => cleanup())
    vi.restoreAllMocks()
  })

  const renderDock = (props: HarnessProps = {}) => renderWithProviders(<Harness {...props} />)
  const xOf = (videoMs: number) => (videoMs / schedule().durationMs) * WIDTH_PX
  const cardOf = (title: string) => schedule().cards!.find(card => card.note.title === title)!

  it('fills the bar of a note that slows the video and only outlines one that does not', () => {
    addNote('slow', 0.2, { color: '#112233' })
    addNote('quick', 0.7, {
      pacing: 'pass',
      color: '#445566',
    })
    renderDock()

    const [slow, quick] = bars()
    expect(slow.getAttribute('data-kind')).toBe('slow')
    expect(slow.style.backgroundColor).toBe('rgb(17, 34, 51)')
    expect(quick.getAttribute('data-kind')).toBe('pass')
    expect(quick.style.backgroundColor).toBe('transparent')
    expect(quick.style.borderColor).toBe('rgb(68, 85, 102)')
    expect(screen.getByRole('group', { name: 'Note timeline' })).toBeTruthy()
  })

  it('is there only to see on the other tracks, and not at all without notes', () => {
    renderDock({ photoTrack: false })
    expect(screen.queryByTestId('note-strip')).toBeNull()

    act(() => {
      addNote('a', 0.2)
    })

    expect(screen.getByTestId('note-strip')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^a,/ })).toBeNull()
  })

  it('names the note and what it adds while pointed at', () => {
    addNote('a', 0.2)
    addNote('b', 0.7, { pacing: 'pass' })
    renderDock()

    fireEvent.focus(block('a'))
    expect(screen.getByTestId('note-bubble').textContent).toBe('a+3.8 s')
    fireEvent.focus(block('b'))
    expect(screen.getByTestId('note-bubble').textContent).toBe('b')
  })

  it('opens the card of a pressed note', () => {
    const id = addNote('a', 0.2)
    renderDock()

    fireEvent.click(block('a'))

    expect(onPickNote).toHaveBeenLastCalledWith(id)
  })

  it('moves a note by dragging, storing it on release', () => {
    addNote('a', 0.2)
    renderDock()
    const from = xOf(cardOf('a').startMs + 100)

    const release = drag(block('a'), from, from + 400)
    expect(noteOf('a').position?.share).toBe(0.2)
    release()

    expect(noteOf('a').position!.share).toBeGreaterThan(0.4)
  })

  it('leaves the blocks in place in the page while one is dragged past another, so the browser keeps the drag', () => {
    addNote('a', 0.2)
    addNote('b', 0.5)
    renderDock()
    const blocks = () => [...screen.getByTestId('note-track').querySelectorAll('[data-note-block]')]
    const [first, second] = blocks()
    expect(first).toBe(block('a'))

    const release = drag(first, xOf(cardOf('a').startMs + 100), xOf(cardOf('a').startMs + 100) + 550)
    expect(parseFloat((first as HTMLElement).style.left)).toBeGreaterThan(parseFloat((second as HTMLElement).style.left))
    expect(blocks()).toEqual([first, second])
    release()

    expect(blocks()).toEqual([second, first])
  })

  it('stretches a note from its right end in half seconds, between 3 and 10', () => {
    addNote('a', 0.2)
    renderDock({ selectedNoteId: noteOf('a').id })
    const pxPerSecond = WIDTH_PX / (schedule().durationMs / 1000)

    drag(handle('a'), 300, 300 + (pxPerSecond * 2.6))()
    expect(noteOf('a').seconds).toBe(7.5)
    drag(handle('a'), 300, 900)()
    expect(noteOf('a').seconds).toBe(10)
    drag(handle('a'), 900, 0)()
    expect(noteOf('a').seconds).toBe(3)
  })

  it('moves with the arrow keys on a block and changes the time on its handle', () => {
    addNote('a', 0.5)
    renderDock()

    fireEvent.keyDown(handle('a'), { key: 'ArrowRight' })
    expect(noteOf('a').seconds).toBe(5.5)
    fireEvent.keyDown(handle('a'), {
      key: 'ArrowLeft',
      shiftKey: true,
    })
    expect(noteOf('a').seconds).toBe(4.5)
    fireEvent.keyDown(block('a'), {
      key: 'ArrowRight',
      shiftKey: true,
    })
    expect(noteOf('a').position!.share).toBeGreaterThan(0.5)
  })

  it('says why a longer time is refused with the total locked', () => {
    for (const [title, share] of [['a', 0.2], ['b', 0.5], ['c', 0.8]] as const) {
      addNote(title, share)
    }
    act(() => {
      state().actions.updateSettings({ durationMs: 27_000 })
      state().actions.setTotalLocked(true)
      state().actions.setTotalMs(27_000)
    })
    renderDock()

    fireEvent.keyDown(handle('a'), { key: 'ArrowRight' })

    expect(noteOf('a').seconds).toBe(5)
    expect(screen.getByRole('status').textContent).toContain('Total length is locked')
  })

  it('says a move was not made when the lock refuses it', () => {
    addNote('a', 0.5)
    const { actions } = state()
    useTrailStoryStore.setState({
      actions: {
        ...actions,
        placeNote: () => ({
          ok: false,
          reason: 'lock-limit',
        }),
      },
    })
    renderDock()

    fireEvent.keyDown(block('a'), {
      key: 'ArrowRight',
      shiftKey: true,
    })

    expect(screen.getByRole('status').textContent).toContain('not moved')
    useTrailStoryStore.setState({ actions })
  })

  it('does nothing while disabled', () => {
    addNote('a', 0.2)
    renderDock({ disabled: true })

    drag(block('a'), 100, 800)()
    fireEvent.keyDown(handle('a'), { key: 'ArrowRight' })
    fireEvent.click(block('a'))

    expect(noteOf('a')).toMatchObject({ seconds: 5 })
    expect(noteOf('a').position!.share).toBe(0.2)
    expect(onPickNote).not.toHaveBeenCalled()
  })
})
