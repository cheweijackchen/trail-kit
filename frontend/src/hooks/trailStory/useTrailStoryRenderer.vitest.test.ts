import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { loadShareFonts } from '@/lib/shareImage/resolveStyle'
import type * as ResolveStyle from '@/lib/shareImage/resolveStyle'
import type { ShareLabels } from '@/lib/shareImage/types'
import type * as PhotoRenderer from '@/lib/trailStory/photoRenderer'
import { makePhotoImage } from '@/lib/trailStory/photoTestData'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useTrailStoryRenderer } from './useTrailStoryRenderer'

const created = vi.hoisted(() => ({ options: [] as { onBaseMapError?: () => void; onOverlayError?: () => void; }[] }))

const wrapped = vi.hoisted(() => ({ videos: [] as { draft?: { id: string; } | null; noteSettings?: { markerSizeLevel: number; markerStyle: string; textSizeLevel: number; }; }[] }))

vi.mock('@/lib/trailStory/photoRenderer', async (importOriginal) => {
  const actual = await importOriginal<typeof PhotoRenderer>()
  return {
    ...actual,
    withPhotos: (...args: Parameters<typeof actual.withPhotos>) => {
      wrapped.videos.push(args[2])
      return actual.withPhotos(...args)
    },
  }
})
vi.mock('@/lib/trailStory/idleStageRenderer', () => ({
  createIdleStageRenderer: (options: typeof created.options[number]) => {
    created.options.push(options)
    return { dispose: () => {} }
  },
}))
vi.mock('@/lib/shareImage/resolveStyle', async importOriginal => ({
  ...await importOriginal<typeof ResolveStyle>(),
  loadShareFonts: vi.fn(),
}))
vi.mock('@/lib/shareVideo/resolveVideoStyle', () => ({
  resolveVideoStyle: () => ({
    fonts: {
      text: 'sans-serif',
      numeric: 'monospace',
    },
  }),
}))
vi.mock('@/lib/shareVideo/templates', async () => {
  const createRenderer = (_: unknown, options: typeof created.options[number]) => {
    created.options.push(options)
    return {}
  }
  return {
    VIDEO_TEMPLATES: new Proxy({}, {
      get: (_, id) => ({
        id,
        maxStats: 3,
        createRenderer,
      }),
    }),
  }
})

const LABELS = { distance: 'Distance' } as ShareLabels

describe('useTrailStoryRenderer pending state', () => {
  let finishFonts: () => void
  let failFonts: (error: Error) => void

  beforeEach(() => {
    vi.mocked(loadShareFonts).mockImplementation(() => new Promise<void>((resolve, reject) => {
      finishFonts = resolve
      failFonts = reject
    }))
    const { actions } = useTrailStoryStore.getState()
    actions.reset()
    actions.setRoute(createDemoTrailRoute('Demo'))
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('stays pending until the fonts for the current text are loaded', async () => {
    const { result, rerender } = renderHook(({ labels }) => useTrailStoryRenderer(labels), { initialProps: { labels: LABELS } })

    expect(result.current.isPending).toBe(true)
    await act(async () => finishFonts())
    expect(result.current.isPending).toBe(false)

    rerender({ labels: { distance: '距離' } as ShareLabels })
    expect(result.current.isPending).toBe(true)
    await act(async () => finishFonts())
    expect(result.current.isPending).toBe(false)
  })

  it('does not stay locked when the fonts fail to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS))

    await act(async () => failFonts(new Error('offline')))

    expect(result.current.isPending).toBe(false)
    expect(result.current.renderer).not.toBeNull()
  })
})

describe('useTrailStoryRenderer load failures', () => {
  beforeEach(() => {
    vi.mocked(loadShareFonts).mockResolvedValue(undefined)
    useTrailStoryStore.getState().actions.reset()
    created.options.length = 0
  })

  afterEach(() => {
    cleanup()
  })

  const fail = () => act(async () => {
    created.options.at(-1)?.onBaseMapError?.()
    created.options.at(-1)?.onOverlayError?.()
  })

  it('forgets them when a route is added or removed, and reports them again', async () => {
    const { actions } = useTrailStoryStore.getState()
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS))
    const failures = () => [result.current.baseMapFailed, result.current.overlayFailed]

    await fail()
    expect(failures()).toEqual([true, true])

    await act(async () => actions.setRoute(createDemoTrailRoute('Demo')))
    expect(failures()).toEqual([false, false])
    await fail()
    expect(failures()).toEqual([true, true])

    await act(async () => actions.removeRoute())
    expect(failures()).toEqual([false, false])
  })
})

describe('useTrailStoryRenderer with photos', () => {
  const state = () => useTrailStoryStore.getState()

  beforeEach(() => {
    vi.mocked(loadShareFonts).mockResolvedValue(undefined)
    state().actions.reset()
    state().actions.setRoute(createDemoTrailRoute('Demo'))
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  function add(name: string) {
    let id = ''
    act(() => {
      [id] = state().actions.addPhotos([{
        name,
        image: makePhotoImage(),
      }])
    })
    return id
  }

  // The export belongs to this renderer: a new one aborts the video being made and drops a finished one.
  it('keeps the video renderer while only unplaced photos change', async () => {
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS))
    await act(async () => {})
    const placed = add('placed.jpg')
    act(() => {
      state().actions.placePhoto(placed, {
        segmentId: state().segments[0].id,
        share: 0.5,
      })
    })
    const video = result.current.videoRenderer
    expect(video).not.toBe(result.current.renderer)

    const unplaced = add('unplaced.jpg')
    expect(result.current.videoRenderer).toBe(video)
    act(() => {
      state().actions.updatePhoto(unplaced, {
        caption: 'later',
        seconds: 5,
      })
    })
    expect(result.current.videoRenderer).toBe(video)
    // Only the unplaced photo takes the new time.
    act(() => {
      state().actions.applyPhotoSecondsToAll()
    })
    expect(result.current.videoRenderer).toBe(video)
    act(() => state().actions.removePhoto(unplaced))
    expect(result.current.videoRenderer).toBe(video)
    act(() => {
      state().actions.restorePhoto()
    })
    expect(result.current.videoRenderer).toBe(video)

    act(() => {
      state().actions.updatePhoto(placed, { caption: 'ridge' })
    })
    expect(result.current.videoRenderer).not.toBe(video)
  })
})

describe('useTrailStoryRenderer with note settings', () => {
  const state = () => useTrailStoryStore.getState()
  const at = (share: number) => ({
    segmentId: state().segments[0].id,
    share,
  })

  beforeEach(() => {
    vi.mocked(loadShareFonts).mockResolvedValue(undefined)
    state().actions.reset()
    state().actions.setRoute(createDemoTrailRoute('Demo'))
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('keeps the video renderer while the settings change nothing in the video', async () => {
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS))
    await act(async () => {})
    act(() => {
      const [id] = state().actions.addPhotos([{
        name: 'a.jpg',
        image: makePhotoImage(),
      }])
      state().actions.placePhoto(id, at(0.2))
    })

    let video = result.current.videoRenderer
    act(() => {
      state().actions.updateNoteSettings({
        leadSeconds: 4,
        slowdown: 'strong',
      })
    })
    expect(result.current.videoRenderer).toBe(video)

    let noteId = ''
    act(() => {
      noteId = state().actions.addNote({
        title: 'Peak',
        pacing: 'pass',
        position: at(0.6),
      }).id!
    })
    video = result.current.videoRenderer
    act(() => {
      state().actions.updateNoteSettings({ slowdown: 'light' })
    })
    expect(result.current.videoRenderer).toBe(video)
    act(() => {
      state().actions.updateNote(noteId, { title: 'Peak' })
    })
    expect(result.current.videoRenderer).toBe(video)

    act(() => {
      state().actions.updateNoteSettings({ leadSeconds: 1 })
    })
    expect(result.current.videoRenderer).not.toBe(video)
  })

  it('makes the video again in the marker style picked, once a note is placed', async () => {
    act(() => {
      state().actions.addNote({
        title: 'Peak',
        position: at(0.5),
      })
    })
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS, 'en', [], null))
    await act(async () => {})
    const video = result.current.videoRenderer

    act(() => {
      state().actions.updateNoteSettings({ markerStyle: 'sticker' })
    })
    expect(result.current.videoRenderer).not.toBe(video)
    expect(wrapped.videos.at(-1)?.noteSettings?.markerStyle).toBe('sticker')
  })

  it('shows a draft in the preview only, in the sizes picked, before any note is placed', async () => {
    const draft = {
      title: 'Peak',
      position: at(0.5),
    }
    const { result } = renderHook(() => useTrailStoryRenderer(LABELS, 'en', [], draft))
    await act(async () => {})
    const video = result.current.videoRenderer
    expect(result.current.previewRenderer).not.toBe(video)

    act(() => {
      state().actions.updateNoteSettings({
        markerSizeLevel: 5,
        textSizeLevel: 1,
        markerStyle: 'patch',
      })
    })
    expect(result.current.videoRenderer).toBe(video)
    expect(wrapped.videos.findLast(item => item.draft)?.noteSettings).toEqual({
      markerSizeLevel: 5,
      markerStyle: 'patch',
      textSizeLevel: 1,
    })
  })
})
