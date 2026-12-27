import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import type * as NextNavigation from 'next/navigation'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrailStoryExportState } from '@/hooks/trailStory/useTrailStoryExport'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { PHOTO_MAX_COUNT } from '@/lib/trailStory/photos'
import { makePhotoImage } from '@/lib/trailStory/photoTestData'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { renderWithProviders } from './testUtils'
import { TrailStoryApp } from './TrailStoryApp'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  /** Held back by a test to keep a photo decoding. */
  decoded: Promise.resolve(),
  exitView: vi.fn(),
  video: {
    state: { status: 'idle' } as TrailStoryExportState,
    start: vi.fn(),
    cancel: vi.fn(),
    reset: vi.fn(),
  },
  loader: {
    loading: false,
    errorMessage: null as string | null,
    loadFiles: vi.fn(),
    loadDemo: vi.fn(),
  },
}))

vi.mock('next/navigation', async importOriginal => ({
  ...await importOriginal<typeof NextNavigation>(),
  useRouter: () => ({ push: mocks.push }),
  usePathname: () => '/en-US/trail-story',
}))
vi.mock('@/lib/trailStory/photoImage', () => ({
  loadPhotoImage: async () => {
    await mocks.decoded
    return {
      source: {},
      width: 4000,
      height: 3000,
      url: 'blob:test',
      release: () => {},
    }
  },
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/hooks/trailStory/useTrailStoryExport', () => ({
  useTrailStoryExport: () => mocks.video,
}))
vi.mock('@/hooks/trailStory/useTrailStoryRouteLoader', () => ({
  useTrailStoryRouteLoader: () => mocks.loader,
}))
vi.mock('@/hooks/trailStory/useTrailStoryRenderer', () => ({
  useTrailStoryRenderer: () => ({
    data: null,
    template: null,
    renderer: {},
    shownBaseMap: 'satellite',
    isPending: false,
  }),
}))
vi.mock('@/hooks/trailStory/useTrailStoryCapability', () => ({
  useTrailStoryCapability: () => ({
    support: 'supported',
    reason: null,
    supports: () => true,
  }),
}))
vi.mock('@/hooks/trailStory/useTrailStoryPlayer', () => ({
  useTrailStoryPlayer: () => ({
    exitView: mocks.exitView,
    setAdjust: () => {},
    subscribeOrientation: () => () => {},
  }),
}))

/** Drops files on the page. */
async function drop(...files: File[]) {
  await act(async () => {
    fireEvent.drop(screen.getByRole('button', { name: 'Make video' }), {
      dataTransfer: {
        files,
        items: files.map(file => ({
          kind: 'file',
          type: file.type,
          getAsFile: () => file,
        })),
        types: ['Files'],
      },
    })
  })
}

describe('TrailStoryApp dropped files', () => {
  beforeEach(() => {
    mocks.video.state = { status: 'idle' }
    vi.clearAllMocks()
    const { actions } = useTrailStoryStore.getState()
    actions.reset()
    actions.setRoute(createDemoTrailRoute('Demo'))
    actions.setActiveStep('export')
  })

  afterEach(() => {
    act(() => cleanup())
    vi.unstubAllGlobals()
  })

  it('takes photos to the media step and reads the rest as routes', async () => {
    renderWithProviders(<TrailStoryApp />, { wide: true })
    const photo = new File(['x'], 'peak.jpg', { type: 'image/jpeg' })
    const route = new File(['x'], 'day.gpx')

    await drop(photo, route)

    await waitFor(() => expect(useTrailStoryStore.getState().photos.map(item => item.name)).toEqual(['peak.jpg']))
    expect(mocks.loader.loadFiles).toHaveBeenCalledWith([route])
    expect(useTrailStoryStore.getState().activeStep).toBe('media')
  })

  it('cannot start a video while a photo is being opened, and says why', async () => {
    let finish = () => {}
    mocks.decoded = new Promise<void>((resolve) => {
      finish = resolve
    })
    renderWithProviders(<TrailStoryApp />, { wide: true })
    const make = screen.getByRole<HTMLButtonElement>('button', { name: 'Make video' })
    expect(make.disabled).toBe(false)

    await drop(new File(['x'], 'peak.jpg', { type: 'image/jpeg' }))
    act(() => useTrailStoryStore.getState().actions.setActiveStep('export'))

    const waiting = screen.getByRole<HTMLButtonElement>('button', { name: 'Make video' })
    expect(waiting.disabled).toBe(true)
    expect(screen.getByText('Photos are still loading. You can make the video once they are in.')).toBeTruthy()

    await act(async () => {
      finish()
      await new Promise(resolve => setTimeout(resolve))
    })
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Make video' }).disabled).toBe(false)
    expect(screen.queryByText(/still loading/)).toBeNull()
  })

  it('says so when photos are dropped on a full page', async () => {
    act(() => {
      useTrailStoryStore.getState().actions.addPhotos(Array.from({ length: PHOTO_MAX_COUNT }, (_, i) => ({
        name: `${i}.jpg`,
        image: makePhotoImage(),
      })))
    })
    renderWithProviders(<TrailStoryApp />, { wide: true })

    await drop(new File(['x'], 'more.jpg', { type: 'image/jpeg' }))

    await waitFor(() => expect(screen.getByText('30 photos at most: 1 photo was not added.')).toBeTruthy())
    expect(useTrailStoryStore.getState().photos).toHaveLength(PHOTO_MAX_COUNT)
  })
})

