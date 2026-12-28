import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { useMemo, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { setCropRatio } from '@/lib/trailStory/photoCrop'
import { loadPhotoImage } from '@/lib/trailStory/photoImage'
import { DEFAULT_PHOTO_CROP } from '@/lib/trailStory/photos'
import { makePhotoImage } from '@/lib/trailStory/photoTestData'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { PHOTO_UNDO_MS, PhotoUndoToast } from './PhotoUndoToast'
import { PhotoPickLayer } from '../../preview/PhotoPickLayer'
import { renderWithProviders } from '../../testUtils'
import { MediaStep } from '../steps/MediaStep'

vi.mock('@/lib/trailStory/photoImage', () => ({ loadPhotoImage: vi.fn() }))

const player = {
  getTime: vi.fn(() => 0),
  seek: vi.fn(),
  pause: vi.fn(),
  isPlaying: false,
}

/** The panel and the pick layer on the real hook, with a schedule that follows the store. */
function Harness({ canvas }: { canvas: HTMLCanvasElement; }) {
  const photos = useTrailStoryStore.use.photos()
  const segments = useTrailStoryStore.use.segments()
  const durationMs = useTrailStoryStore.use.durationMs()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const schedule = useMemo(() => buildPhotoSchedule({
    photos,
    segments,
    durationMs,
    timelineParts,
    travelPacing,
  }), [photos, segments, durationMs, timelineParts, travelPacing])
  const media = useTrailStoryMedia({
    schedule,
    player,
    locked: false,
    onTakeStage: () => {},
    onYieldMap: () => {},
    onReturnFromMap: () => {},
  })
  // One stage pixel per 100000th of a degree, north upwards.
  const [projectStage] = useState(() => (lng: number, lat: number) => ({
    x: (lng - 121.28) * 100,
    y: (24.19 - lat) * 50,
  }))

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
        onRestored={media.focusCard}
      />
      {media.pickingId !== null && (
        <PhotoPickLayer
          canvas={canvas}
          photo={photos.find(photo => photo.id === media.pickingId)!}
          projectStage={projectStage}
          onPick={media.pickAt}
          onCancel={media.cancelPick}
        />
      )}
    </>
  )
}

const state = () => useTrailStoryStore.getState()
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
let canvas: HTMLCanvasElement

function addPhoto(name = 'a.jpg') {
  act(() => {
    state().actions.addPhotos([{
      name,
      image: makePhotoImage(),
    }])
  })
  return state().photos.at(-1)!.id
}

/** Only a photo with a place has settings to open. */
function addPlacedPhoto(name?: string) {
  if (!state().segments.length) {
    setRoute()
  }
  const id = addPhoto(name)
  act(() => {
    state().actions.placePhoto(id, {
      segmentId: state().segments[0].id,
      share: 0.5,
    })
  })
  return id
}

async function upload(...names: string[]) {
  const input = document.querySelector<HTMLInputElement>('input[type=file]')!
  await act(async () => {
    fireEvent.change(input, { target: { files: names.map(name => new File(['x'], name)) } })
    await new Promise(resolve => setTimeout(resolve))
  })
}

/** Opens the menu of the split button or of the position field and takes one of its ways. */
async function choose(opener: string | RegExp, item: string | RegExp) {
  fireEvent.click(button(opener))
  fireEvent.click(await screen.findByRole('menuitem', { name: item }))
}

async function typeCoordinate(text: string) {
  if (!screen.queryByRole('textbox', { name: 'Latitude, longitude' })) {
    await choose('Other ways to place', 'Enter coordinates')
  }
  fireEvent.change(screen.getByRole('textbox', { name: 'Latitude, longitude' }), { target: { value: text } })
  fireEvent.click(button('Apply'))
}

async function typeCoordinateFrom(opener: RegExp, text: string) {
  await choose(opener, 'Enter coordinates')
  fireEvent.change(screen.getByRole('textbox', { name: 'Latitude, longitude' }), { target: { value: text } })
  fireEvent.click(button('Apply'))
}

/** A pointer event with what the pick layer reads; jsdom has no PointerEvent of its own. */
function pointer(type: string, x: number, y: number) {
  const event = new MouseEvent(type, {
    bubbles: true,
    clientX: x,
    clientY: y,
    button: 0,
  })
  Object.assign(event, {
    pointerId: 1,
    isPrimary: true,
    pointerType: 'mouse',
  })
  act(() => {
    canvas.dispatchEvent(event)
  })
}

/** A mouse move, and the frame it is handled in. */
async function move(x: number, y: number, pointerType = 'mouse') {
  const event = new MouseEvent('pointermove', {
    bubbles: true,
    clientX: x,
    clientY: y,
  })
  Object.assign(event, { pointerType })
  await act(async () => {
    canvas.dispatchEvent(event)
    await new Promise(resolve => requestAnimationFrame(resolve))
  })
}

function setRoute() {
  act(() => state().actions.setRoute(createDemoTrailRoute('Demo')))
}

describe('photo panel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(loadPhotoImage).mockImplementation(async (file) => {
      if ((file as File).name.startsWith('bad')) {
        throw new Error('cannot decode')
      }
      return makePhotoImage()
    })
    state().actions.reset()
    state().actions.setActiveStep('media')
    canvas = document.createElement('canvas')
    canvas.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 1000)
    renderWithProviders(<Harness canvas={canvas} />)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('adds the photos that open and names those that do not', async () => {
    await upload('one.jpg', 'bad.heic', 'bad.png')

    expect(state().photos.map(photo => photo.name)).toEqual(['one.jpg'])
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('bad.heic: this browser cannot open HEIC. Please use a JPG instead.')
    expect(alert.textContent).toContain('bad.png: this file could not be opened.')
  })

  it('takes photos without a route but does not place them', async () => {
    await upload('one.jpg')

    expect(button('Place at playhead').disabled).toBe(true)
    expect(button('Other ways to place').disabled).toBe(true)
    expect(screen.getByText('Upload a route first to place photos.')).toBeTruthy()
  })

  it('places a photo at the playhead, selects it and goes to it', () => {
    setRoute()
    const id = addPhoto()

    fireEvent.click(button('Place at playhead'))

    expect(state().photos[0].position).toEqual({
      segmentId: state().segments[0].id,
      share: 0,
    })
    expect(state().selectedPhotoId).toBe(id)
    expect(player.pause).toHaveBeenCalled()
    expect(player.seek).toHaveBeenLastCalledWith(expect.any(Number))
    expect(screen.getByRole('heading', { name: '0.0 km' })).toBeTruthy()
  })

  it('does not place past the limit of the stops', () => {
    setRoute()
    act(() => {
      state().actions.setPhotoSeconds(10)
      for (let i = 0; i < 12; i++) {
        const [id] = state().actions.addPhotos([{
          name: `${i}.jpg`,
          image: makePhotoImage(),
        }])
        state().actions.placePhoto(id, {
          segmentId: state().segments[0].id,
          share: 0.5,
        })
      }
    })
    addPhoto('over.jpg')

    fireEvent.click(button('Place at playhead'))

    expect(state().photos.find(photo => photo.name === 'over.jpg')!.position).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('120 seconds')
  })

  it('refuses a coordinate that is none, or far from the route', async () => {
    setRoute()
    addPhoto()

    await typeCoordinate('nowhere')
    expect(screen.getByRole('alert').textContent).toContain('latitude, longitude')

    await typeCoordinate('24.3, 121.2813')
    expect(screen.getByRole('alert').textContent).toMatch(/about \d+\.\d km from the route/)
    expect(state().photos[0].position).toBeNull()

    await typeCoordinate('24.1814, 121.2813')
    expect(state().photos[0].position!.share).toBeCloseTo(1, 2)
  })

  it('asks which pass when the route goes by twice', async () => {
    const route = createDemoTrailRoute('There and back')
    const points = route.data.trackPoints
    act(() => state().actions.setRoute({
      ...route,
      data: {
        ...route.data,
        trackPoints: [...points, ...points.toReversed()],
      },
    }))
    addPhoto()

    await typeCoordinate('24.1746, 121.2836')
    const choices = within(screen.getByRole('group', { name: /more than once/ })).getAllByRole('button', { name: / km$/ })
    expect(choices).toHaveLength(2)
    expect(state().photos[0].position).toBeNull()

    fireEvent.click(choices[1])
    expect(state().photos[0].position!.share).toBeGreaterThan(0.5)
  })

  it('places by a click on the map, near the route only', async () => {
    setRoute()
    addPhoto()
    await choose('Other ways to place', 'Pick on map')

    pointer('pointerdown', 900, 900)
    pointer('pointerup', 900, 900)
    expect(screen.getByText(/Too far from the route/)).toBeTruthy()

    // A drag turns the map and places nothing.
    pointer('pointerdown', 128, 800)
    pointer('pointerup', 168, 800)
    expect(state().photos[0].position).toBeNull()

    // The end of the demo route: 121.2813, 24.1814.
    pointer('pointerdown', 130, 430)
    pointer('pointerup', 130, 430)
    expect(state().photos[0].position!.share).toBeCloseTo(1, 1)
    expect(screen.queryByText('Click the route to place the photo.')).toBeNull()
  })

  it('follows the mouse along the route with the photo, but not a finger', async () => {
    setRoute()
    addPhoto()
    await choose('Other ways to place', 'Pick on map')

    await move(130, 430)
    expect(screen.getByTestId('pick-marker').textContent).toMatch(/km$/)
    await move(900, 900)
    expect(screen.queryByTestId('pick-marker')).toBeNull()
    await move(130, 430)
    await move(130, 430, 'touch')
    expect(screen.queryByTestId('pick-marker')).toBeNull()

    fireEvent.click(button('Cancel placing'))
    expect(screen.queryByText('Click the route to place the photo.')).toBeNull()
  })

  it('goes to a placed photo when its editor opens, and moves it from the position field', async () => {
    setRoute()
    addPhoto()
    fireEvent.click(button('Place at playhead'))
    player.seek.mockClear()

    fireEvent.click(button('Settings of a.jpg'))
    await act(async () => {})
    expect(player.seek).toHaveBeenCalled()
    const field = button(/Change position, now 0.0 km/)
    expect(field.textContent).toMatch(/\d+\.\d{4}, \d+\.\d{4}/)

    await typeCoordinateFrom(/Change position/, '24.1814, 121.2813')
    expect(state().photos[0].position!.share).toBeCloseTo(1, 2)

    fireEvent.click(button(/Change position/))
    fireEvent.click(await screen.findByRole('menuitem', { name: /Playhead position/ }))
    expect(state().photos[0].position!.share).toBe(0)
  })

  it('cancels the map pick with Escape', async () => {
    setRoute()
    addPhoto()
    await choose('Other ways to place', 'Pick on map')
    expect(screen.getByText('Click the route to place the photo.')).toBeTruthy()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByText('Click the route to place the photo.')).toBeNull()
  })

  it('edits the caption without cutting into an input method', () => {
    addPlacedPhoto()
    fireEvent.click(button('Settings of a.jpg'))
    const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Caption/ })

    fireEvent.compositionStart(field)
    fireEvent.change(field, { target: { value: 'ㄕㄢ' } })
    expect(field.value).toBe('ㄕㄢ')
    expect(state().photos[0].caption).toBe('')

    fireEvent.change(field, { target: { value: '山' } })
    fireEvent.compositionEnd(field)
    expect(state().photos[0].caption).toBe('山')

    fireEvent.change(field, { target: { value: 'x'.repeat(120) } })
    expect(state().photos[0].caption).toHaveLength(100)
    expect(screen.getByText('100/100')).toBeTruthy()
  })

  it('sets one time by typing or stepping, and applies the default to all', () => {
    addPlacedPhoto('a.jpg')
    addPhoto('b.jpg')
    fireEvent.click(button('Settings of a.jpg'))
    const own = screen.getByRole('textbox', { name: 'Display time of a.jpg' })
    fireEvent.focus(own)
    fireEvent.change(own, { target: { value: '7.5' } })
    fireEvent.blur(own)
    expect(state().photos.map(photo => photo.seconds)).toEqual([7.5, 3])

    const [down] = screen.getAllByRole('button', { name: '0.5 s more' })
    fireEvent.click(down)
    expect(state().photoSeconds).toBe(3.5)

    fireEvent.click(button('Apply to all'))
    expect(state().photos.map(photo => photo.seconds)).toEqual([3.5, 3.5])
  })

  it('offers delete instead of the settings until a photo has a place', () => {
    setRoute()
    addPhoto()
    expect(button('Delete a.jpg')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Settings of a.jpg' })).toBeNull()

    fireEvent.click(button('Place at playhead'))

    expect(button('Settings of a.jpg').getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: 'Delete a.jpg' })).toBeNull()
  })

  it('reorders the photos of a place and deletes one', () => {
    setRoute()
    const ids = [addPhoto('a.jpg'), addPhoto('b.jpg')]
    act(() => ids.forEach(id => state().actions.placePhoto(id, {
      segmentId: state().segments[0].id,
      share: 0.5,
    })))

    // Placed photos keep both out of the way until their settings are open.
    expect(screen.queryByRole('button', { name: 'Delete b.jpg' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Move earlier: b.jpg' })).toBeNull()
    fireEvent.click(button('Settings of b.jpg'))
    expect(button('Settings of b.jpg').getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(button('Move earlier: b.jpg'))
    expect(state().photos.map(photo => photo.name)).toEqual(['b.jpg', 'a.jpg'])
    expect(screen.queryByRole('button', { name: 'Move earlier: b.jpg' })).toBeNull()

    fireEvent.click(button('Delete b.jpg'))
    expect(state().photos.map(photo => photo.name)).toEqual(['a.jpg'])
  })

  it('moves the focus to a neighbouring card after a delete by pointer, without scrolling', () => {
    addPhoto('a.jpg')
    addPhoto('b.jpg')
    addPhoto('c.jpg')
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const expectFocus = (name: string | RegExp) => {
      expect(document.activeElement).toBe(button(name))
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: true })
    }

    fireEvent.click(button('Delete b.jpg'), { detail: 1 })
    expectFocus('Select c.jpg')
    // The last card: the one before it.
    fireEvent.click(button('Delete c.jpg'), { detail: 1 })
    expectFocus('Select a.jpg')
    fireEvent.click(button('Delete a.jpg'), { detail: 1 })
    expectFocus(/^Upload photos/)
  })

  it.each([
    ['the position field of a placed photo', /^Change position/, true],
    ['the menu of the split button', 'Other ways to place', false],
  ])('puts the focus in the coordinate field opened from %s', async (_, opener, placed) => {
    setRoute()
    const id = addPhoto()
    if (placed) {
      act(() => {
        state().actions.placePhoto(id, {
          segmentId: state().segments[0].id,
          share: 0.5,
        })
      })
      fireEvent.click(button('Settings of a.jpg'))
    }
    button(opener).focus()

    await choose(opener, 'Enter coordinates')
    // The menu gives the focus back to its button a moment after it closes.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 50))
    })

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Latitude, longitude' }))
  })

  it('has the display time and the look of the photos in two blocks', () => {
    addPlacedPhoto()
    const look = screen.getByRole('group', { name: 'Display' })
    const time = screen.getByRole('group', { name: 'Display time each' })
    expect(within(time).getByRole('button', { name: 'Apply to all' })).toBeTruthy()
    expect(within(time).queryByRole('switch')).toBeNull()
    expect(within(look).getByRole('switch', { name: 'Keep route markers after playing' })).toBeTruthy()

    fireEvent.click(button('Settings of a.jpg'))
    expect(screen.getByPlaceholderText('Optional, shown on the photo')).toBeTruthy()
    expect(within(look).getByRole<HTMLInputElement>('radio', { name: 'On the photo' }).checked).toBe(true)
    fireEvent.click(within(look).getByRole('radio', { name: 'Below the frame' }))
    expect(state().captionPlacement).toBe('below')
    expect(screen.getByPlaceholderText('Optional, shown below the frame')).toBeTruthy()

    act(() => state().actions.reset())
    expect(state().captionPlacement).toBe('photo')
  })

  it('brings a deleted photo back, and takes the focus along both ways', () => {
    addPhoto('a.jpg')
    addPhoto('b.jpg')

    // A click without a click count is the keyboard's.
    fireEvent.click(button('Delete a.jpg'))
    expect(screen.getByRole('status').textContent).toContain('Deleted a.jpg')
    expect(document.activeElement).toBe(button('Undo'))

    fireEvent.click(button('Undo'))

    expect(state().photos.map(photo => photo.name)).toEqual(['a.jpg', 'b.jpg'])
    expect(document.activeElement).toBe(button('Select a.jpg'))
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  })

  it('releases the picture when the offer to undo runs out, not while it has the focus', () => {
    vi.useFakeTimers()
    const release = vi.fn()
    act(() => {
      state().actions.addPhotos([{
        name: 'a.jpg',
        image: makePhotoImage(release),
      }])
    })

    fireEvent.click(button('Delete a.jpg'), { detail: 1 })
    act(() => vi.advanceTimersByTime(PHOTO_UNDO_MS - 1))
    act(() => button('Undo').focus())
    act(() => vi.advanceTimersByTime(PHOTO_UNDO_MS * 2))
    expect(release).not.toHaveBeenCalled()

    act(() => button('Undo').blur())
    act(() => vi.advanceTimersByTime(PHOTO_UNDO_MS))

    expect(release).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    vi.useRealTimers()
  })

  it('says when a restored photo could not keep its place', () => {
    setRoute()
    act(() => {
      state().actions.setPhotoSeconds(10)
      for (let i = 0; i < 12; i++) {
        const [id] = state().actions.addPhotos([{
          name: `${i}.jpg`,
          image: makePhotoImage(),
        }])
        state().actions.placePhoto(id, {
          segmentId: state().segments[0].id,
          share: 0.5,
        })
      }
    })
    fireEvent.click(button('Settings of 0.jpg'))
    fireEvent.click(button('Delete 0.jpg'))
    act(() => {
      const id = addPhoto('more.jpg')
      state().actions.placePhoto(id, {
        segmentId: state().segments[0].id,
        share: 0.5,
      })
    })

    fireEvent.click(button('Undo'))

    expect(screen.getByRole('status').textContent).toContain('not placed')
  })

  it('changes the crop only when the dialog is applied', async () => {
    addPlacedPhoto()
    fireEvent.click(button('Settings of a.jpg'))

    fireEvent.click(button('Crop'))
    let dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('radio', { name: '1:1' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(state().photos[0].crop.ratio).toBe('original')

    fireEvent.click(button('Crop'))
    dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('radio', { name: '1:1' }))
    fireEvent.keyDown(within(dialog).getByRole('application'), { key: 'ArrowRight' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Apply' }))

    expect(state().photos[0].crop.ratio).toBe('1:1')
    // The box started in the middle and moved right.
    const { x, width } = state().photos[0].crop
    expect(x + (width / 2)).toBeGreaterThan(0.5)
    expect(button('Crop').getAttribute('aria-pressed')).toBe('true')

    // "Original" takes the crop back.
    fireEvent.click(screen.getByRole('radio', { name: 'Original' }))
    expect(state().photos[0].crop).toEqual(DEFAULT_PHOTO_CROP)
    expect(button('Crop').getAttribute('aria-pressed')).toBe('false')
  })

  it('resizes the box from a handle and lights "Crop" for a free one, until reset', async () => {
    addPlacedPhoto()
    fireEvent.click(button('Settings of a.jpg'))
    fireEvent.click(button('Crop'))
    let dialog = await screen.findByRole('dialog')
    const inDialog = (name: string) => within(dialog).getByRole('button', { name })
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Free' }))
    fireEvent.keyDown(inDialog('Resize: right edge'), { key: 'ArrowLeft' })
    fireEvent.click(inDialog('Apply'))

    expect(state().photos[0].crop).toMatchObject({
      ratio: 'free',
      x: 0,
      height: 1,
    })
    expect(state().photos[0].crop.width).toBeCloseTo(0.98)
    expect(button('Crop').getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(button('Crop'))
    dialog = await screen.findByRole('dialog')
    fireEvent.click(inDialog('Reset'))
    fireEvent.click(inDialog('Apply'))
    expect(state().photos[0].crop).toEqual(DEFAULT_PHOTO_CROP)
    expect(button('Crop').getAttribute('aria-pressed')).toBe('false')
  })

  it('applies a ratio of the row at once, as one of a radio group', () => {
    addPlacedPhoto()
    fireEvent.click(button('Settings of a.jpg'))
    const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })
    expect(radio('Original').checked).toBe(true)

    fireEvent.click(radio('3:4'))

    expect(state().photos[0].crop).toEqual(setCropRatio(DEFAULT_PHOTO_CROP, '3:4', state().photos[0].image))
    expect(radio('3:4').checked).toBe(true)
  })

  const names = (count: number, from = 0) => Array.from({ length: count }, (_, i) => `${from + i}.jpg`)

  it('adds the picked photos up to 30, without opening the rest, and says how many were left out', async () => {
    await upload('bad.png', ...names(32))

    expect(state().photos.map(photo => photo.name)).toEqual(names(30))
    // The one that does not open takes no place; the two past the limit are never decoded.
    expect(loadPhotoImage).toHaveBeenCalledTimes(31)
    expect(screen.getByText('30 photos at most: 2 photos were not added.')).toBeTruthy()
  })

  it('does not go past 30 with a second pick while the first is still being opened', async () => {
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!
    await act(async () => {
      for (const batch of [names(20), names(20, 20)]) {
        fireEvent.change(input, { target: { files: batch.map(name => new File(['x'], name)) } })
      }
      await new Promise(resolve => setTimeout(resolve))
    })

    expect(state().photos).toHaveLength(30)
    expect(loadPhotoImage).toHaveBeenCalledTimes(30)
    expect(screen.getByText('30 photos at most: 10 photos were not added.')).toBeTruthy()
  })

  it('closes the upload area when full, saying why, until a photo is deleted', async () => {
    await upload(...names(30))

    expect(button(/^Upload photos/).disabled).toBe(true)
    expect(button(/^Upload photos/).textContent).toContain('You have 30 photos, the most there can be. Delete one to add more.')

    fireEvent.click(button('Delete 0.jpg'))
    expect(button(/^Upload photos/).disabled).toBe(false)
    await upload('new.jpg')
    expect(state().photos).toHaveLength(30)
    // Its place is taken: the deleted photo cannot come back.
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
  })
})
