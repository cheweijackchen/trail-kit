import type * as MantineHooks from '@mantine/hooks'
import { act, cleanup, createEvent, fireEvent, screen } from '@testing-library/react'
import { useMemo } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'
import { PHOTO_POP_MS } from '@/lib/trailStory/photoDraw'
import { makePhotoImage } from '@/lib/trailStory/photoTestData'
import { buildPhotoSchedule, getPhotoStartMs, toVideoMs } from '@/lib/trailStory/photoTimeline'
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

interface HarnessProps {
  photoTrack?: boolean;
  disabled?: boolean;
  isPlaying?: boolean;
  data?: typeof route.data;
  /** Hands the routes of the store to the editor and the dock, as with several routes. */
  segmented?: boolean;
}

function Harness({ photoTrack = true, disabled = false, isPlaying = false, data = route.data, segmented = false }: HarnessProps) {
  const segments = useTrailStoryStore.use.segments()
  const routes = useMemo(() => (segmented
    ? segments.map(segment => ({
      id: segment.id,
      name: segment.route.name,
      data: segment.route.data,
    }))
    : undefined), [segments, segmented])
  const photos = useTrailStoryStore.use.photos()
  const schedule = useMemo(() => buildPhotoSchedule({
    segments,
    photos,
    durationMs: DURATION_MS,
    timelineParts: DEFAULT_TIMELINE_PARTS,
    travelPacing: 'distance',
  }), [segments, photos])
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
      onToggle={onToggle}
      onSeek={player.seek}
      onToggleExpanded={() => {}}
      onHeight={() => {}}
      onTabWidth={() => {}}
    />
  )
}

const state = () => useTrailStoryStore.getState()
const photo = (name: string) => state().photos.find(item => item.name === name)!
const block = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name},`) })
const handle = (name: string) => screen.getByRole('slider', { name: `Display time of ${name}` })
const schedule = () => buildPhotoSchedule({
  segments: state().segments,
  photos: state().photos,
  durationMs: DURATION_MS,
  timelineParts: DEFAULT_TIMELINE_PARTS,
  travelPacing: 'distance',
})

/** Places a photo of `name` at `share` of the route. */
function addPhoto(name: string, share: number | null, seconds = 3) {
  const [id] = state().actions.addPhotos([{
    name,
    image: makePhotoImage(),
  }])
  state().actions.updatePhoto(id, { seconds })
  if (share !== null) {
    state().actions.placePhoto(id, {
      segmentId: state().segments[0].id,
      share,
    })
  }
  return id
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

describe('CameraDock photo track', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { actions } = state()
    actions.reset()
    actions.setRoute(route)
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

  it('shows the camera track alone without photos, as before', () => {
    renderDock({ photoTrack: false })

    expect(screen.queryByRole('img', { name: /photo/ })).toBeNull()
    expect(screen.queryByTestId('photo-track')).toBeNull()
    expect(screen.queryByText('Camera')).toBeNull()
    expect(screen.getByRole('button', { name: /^Add/ })).toBeTruthy()
  })

  it('adds a thin photo track under the camera views once a photo is placed', () => {
    addPhoto('a.jpg', 0.5)
    renderDock({ photoTrack: false })

    expect(screen.getByRole('img', { name: '1 photo' })).toBeTruthy()
    expect(screen.queryByTestId('photo-track')).toBeNull()
    expect(screen.getByRole('button', { name: /^Add/ })).toBeTruthy()
  })

  it('edits the photos on the media step, with the camera views for reference', () => {
    addPhoto('a.jpg', 0.5)
    addPhoto('unplaced.jpg', null)
    renderDock()

    expect(screen.getByTestId('photo-track')).toBeTruthy()
    expect(screen.getByRole('img', { name: /camera views \(for reference\)/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Add/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^unplaced\.jpg/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Photos\s*2/ })).toBeTruthy()
    expect(block('a.jpg').getAttribute('aria-label')).toMatch(/^a\.jpg, [\d.]+ km, shown for 3\.0 seconds$/)
  })

  it('selects a photo and shows it, pausing the video', () => {
    const id = addPhoto('a.jpg', 0.5)
    renderDock({ isPlaying: true })

    fireEvent.click(block('a.jpg'))

    expect(state().selectedPhotoId).toBe(id)
    expect(onToggle).toHaveBeenCalled()
    expect(player.seek).toHaveBeenLastCalledWith(getPhotoStartMs(schedule(), id)! + PHOTO_POP_MS)
  })

  it('moves a photo by dragging, storing it on release', () => {
    addPhoto('a.jpg', 0.2)
    renderDock()
    const clock = schedule()
    const from = xOf(clock.stops[0].startMs + 1000)

    const release = drag(block('a.jpg'), from, 600)
    expect(photo('a.jpg').position?.share).toBe(0.2)
    release()

    expect(photo('a.jpg').position!.share).toBeGreaterThan(0.4)
    expect(player.seek).toHaveBeenLastCalledWith(getPhotoStartMs(schedule(), photo('a.jpg').id)! + PHOTO_POP_MS)
  })

  it('leaves the blocks in place in the page while one is dragged past another, so the browser keeps the drag', () => {
    addPhoto('a.jpg', 0.2)
    addPhoto('b.jpg', 0.5)
    renderDock()
    const blocks = () => [...screen.getByTestId('photo-track').querySelectorAll('[data-photo-id]')]
    const [first, second] = blocks()
    expect(first).toBe(block('a.jpg'))

    const release = drag(first, xOf(getPhotoStartMs(schedule(), photo('a.jpg').id)! + 1000), 750)
    expect(parseFloat((first as HTMLElement).style.left)).toBeGreaterThan(parseFloat((second as HTMLElement).style.left))
    expect(blocks()).toEqual([first, second])
    release()

    expect(blocks()).toEqual([second, first])
  })

  it('joins the photos of the place it is dropped on', () => {
    addPhoto('a.jpg', 0.2)
    addPhoto('b.jpg', 0.7)
    renderDock()

    drag(block('a.jpg'), xOf(getPhotoStartMs(schedule(), photo('a.jpg').id)!), xOf(getPhotoStartMs(schedule(), photo('b.jpg').id)! + 1500))()

    expect(photo('a.jpg').position).toEqual(photo('b.jpg').position)
  })

  it('lets a finger move a selected block only, so the timeline can be swiped', () => {
    addPhoto('a.jpg', 0.2)
    renderDock()
    const from = xOf(schedule().stops[0].startMs)

    drag(block('a.jpg'), from, 600, 'touch')()
    expect(photo('a.jpg').position?.share).toBe(0.2)

    fireEvent.click(block('a.jpg'))
    drag(block('a.jpg'), from, 600, 'touch')()
    expect(photo('a.jpg').position!.share).toBeGreaterThan(0.4)
  })

  it('stretches a photo from its right end in half seconds, between 1 and 10', () => {
    addPhoto('a.jpg', 0.2)
    renderDock()
    const pxPerSecond = WIDTH_PX / (schedule().durationMs / 1000)

    drag(handle('a.jpg'), 0, pxPerSecond * 1.6)()
    expect(photo('a.jpg').seconds).toBe(4.5)

    drag(handle('a.jpg'), 0, 900)()
    expect(photo('a.jpg').seconds).toBe(10)

    drag(handle('a.jpg'), 900, 0)()
    expect(photo('a.jpg').seconds).toBe(1)
  })

  it('keeps the time and says so when the stops would pass 120 seconds', () => {
    for (let i = 0; i < 11; i++) {
      addPhoto(`p${i}.jpg`, i / 12, 10)
    }
    addPhoto('p11.jpg', 11 / 12, 9)
    // 119 s so far: one more second is all there is.
    addPhoto('last.jpg', 1, 1)
    renderDock()

    drag(handle('last.jpg'), 0, 500)()

    expect(photo('last.jpg').seconds).toBe(1)
    expect(screen.getByText('Photos can stop the video for 120 s at most.')).toBeTruthy()
  })

  it('moves with the arrow keys on a block and changes the time on its handle', () => {
    addPhoto('a.jpg', 0.5)
    renderDock()

    fireEvent.keyDown(block('a.jpg'), { key: 'ArrowRight' })
    const small = photo('a.jpg').position!.share
    expect(small).toBeGreaterThan(0.5)
    fireEvent.keyDown(block('a.jpg'), {
      key: 'ArrowRight',
      shiftKey: true,
    })
    expect(photo('a.jpg').position!.share - small).toBeGreaterThan(small - 0.5)
    expect(document.activeElement).toBe(block('a.jpg'))

    fireEvent.keyDown(handle('a.jpg'), { key: 'ArrowRight' })
    expect(photo('a.jpg').seconds).toBe(3.5)
    fireEvent.keyDown(handle('a.jpg'), {
      key: 'ArrowLeft',
      shiftKey: true,
    })
    expect(photo('a.jpg').seconds).toBe(2.5)
  })

  it('does nothing while disabled', () => {
    addPhoto('a.jpg', 0.5)
    renderDock({ disabled: true })

    fireEvent.click(block('a.jpg'))
    fireEvent.keyDown(block('a.jpg'), { key: 'ArrowRight' })
    drag(handle('a.jpg'), 0, 500)()

    expect(state().selectedPhotoId).toBeNull()
    expect(photo('a.jpg')).toMatchObject({
      seconds: 3,
      position: { share: 0.5 },
    })
  })

  it('draws camera views after the photos before them, and drags them by the same time', () => {
    addPhoto('a.jpg', 0.1, 10)
    const view = {
      id: 'view-1',
      arrivalShare: 0.6,
      holdMs: 2000,
      bearingOffsetDeg: 0,
      pitchDeg: 60,
      distanceRatio: 1,
    }
    state().actions.updateSettings({ cameraViews: [view] })
    renderDock({ photoTrack: false })
    const end = () => screen.getByRole('slider', { name: 'Hold time of view 1' })
    const shownLeft = () => Number.parseFloat(screen.getByRole('button', { name: /^View 1, held/ }).style.left)
    const startMs = Number(screen.getByRole('slider', { name: 'Arrival time of view 1' }).getAttribute('aria-valuenow')) * 1000
    const contentStartMs = startMs - 10_000
    expect(shownLeft()).toBeCloseTo(xOf(toVideoMs(schedule(), contentStartMs)), -1)

    drag(end(), 0, WIDTH_PX / (schedule().durationMs / 1000))()

    // One second on screen is one second of the view where no photo is in the way.
    expect(state().cameraViews[0].holdMs).toBeCloseTo(3000, -2)
  })

  const areas = () => [...screen.getByTestId('photo-track').querySelectorAll('polygon')].map(area => area.getAttribute('points'))

  it('draws the altitude behind the photo track, following a photo being moved', () => {
    addPhoto('a.jpg', 0.2, 10)
    renderDock()
    const svg = screen.getByTestId('elevation-area')
    const before = areas()

    expect(before).toHaveLength(1)
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('class')).toContain('pointer-events-none')
    expect(screen.getByTestId('photo-track').firstElementChild).toBe(svg)

    const release = drag(block('a.jpg'), xOf(schedule().stops[0].startMs + 1000), 600)
    expect(areas()).not.toEqual(before)
    release()
  })

  it('draws one altitude area per route', () => {
    const [first] = state().segments
    state().actions.addRoutes([{ route: createDemoTrailRoute('Day two') }])
    expect(state().segments).toHaveLength(2)
    expect(state().segments[0]).toBe(first)
    renderDock({ segmented: true })

    expect(areas()).toHaveLength(2)
  })

  it('leaves the photo track plain without altitude data', () => {
    const data = {
      ...route.data,
      timeline: route.data.timeline!.map(point => ({
        ...point,
        altitudeM: null,
      })),
    }
    renderDock({ data })

    expect(screen.queryByTestId('elevation-area')).toBeNull()
  })
})
