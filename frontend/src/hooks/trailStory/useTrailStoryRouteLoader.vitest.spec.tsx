import { act, renderHook } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { loadFormosaDemoRoute } from '@/lib/routeFile/formosaDemoRoute'
import { loadTrailSegments, type LoadedSegment } from '@/lib/routeFile/loadSegments'
import { TrailRouteError, type TrailRouteErrorCode } from '@/lib/routeFile/routeError'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useTrailStoryRouteLoader } from './useTrailStoryRouteLoader'
import enUS from '../../../messages/en-US.json'
import zhTW from '../../../messages/zh-TW.json'

vi.mock('@/lib/routeFile/loadSegments', () => ({ loadTrailSegments: vi.fn() }))
vi.mock('@/lib/routeFile/formosaDemoRoute', () => ({ loadFormosaDemoRoute: vi.fn() }))

const MESSAGES = {
  'en-US': enUS,
  'zh-TW': zhTW
}

const segment = (name: string): LoadedSegment => ({
  route: {
    ...createDemoTrailRoute(name),
    startTimeMs: undefined,
  },
})
const file = (name: string) => new File([], name)
const names = () => useTrailStoryStore.getState().segments.map(s => s.route.name)
const actions = () => useTrailStoryStore.getState().actions

function setup(locale: keyof typeof MESSAGES = 'en-US') {
  const wrapper = ({ children }: { children: ReactNode; }) => (
    <NextIntlClientProvider
      locale={locale}
      messages={MESSAGES[locale]}
    >{children}</NextIntlClientProvider>
  )
  return renderHook(() => useTrailStoryRouteLoader(), { wrapper }).result
}

/** Each read waits until the test finishes it, by file name. */
function deferReads() {
  const reads = new Map<string, (segments: LoadedSegment[]) => void>()
  vi.mocked(loadTrailSegments).mockImplementation(f => new Promise(resolve => reads.set(f.name, resolve)))
  return async (name: string) => {
    // The queue reaches this file only after the one before it.
    await act(async () => {})
    await act(async () => {
      reads.get(name)!([segment(name)])
    })
  }
}

describe('useTrailStoryRouteLoader', () => {
  beforeEach(() => {
    actions().reset()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.resetAllMocks()
    vi.restoreAllMocks()
  })

  it('keeps every batch, in the order they were picked', async () => {
    const finish = deferReads()
    const result = setup()

    act(() => {
      void result.current.loadFiles([file('a.gpx')])
      void result.current.loadFiles([file('b.gpx')])
    })
    expect(result.current.loading).toBe(true)
    await finish('a.gpx')
    expect(result.current.loading).toBe(true)
    await finish('b.gpx')

    expect(names()).toEqual(['a', 'b'])
    expect(result.current.loading).toBe(false)
  })

  it('does not bring back a segment removed while another file is read', async () => {
    actions().addRoutes([segment('old'), segment('kept')])
    const finish = deferReads()
    const result = setup()

    act(() => {
      void result.current.loadFiles([file('new.gpx')])
    })
    act(() => actions().removeSegment(useTrailStoryStore.getState().segments[0].id))
    await finish('new.gpx')

    expect(names()).toEqual(['kept', 'new'])
  })

  it('drops a file picked before the segments were replaced, not one picked after', async () => {
    const finish = deferReads()
    const result = setup()

    act(() => {
      void result.current.loadFiles([file('stale.gpx')])
    })
    act(() => actions().setRoute(segment('replacement').route))
    act(() => {
      void result.current.loadFiles([file('later.gpx')])
    })
    await finish('stale.gpx')
    await finish('later.gpx')

    expect(names()).toEqual(['replacement', 'later'])
  })

  it('adds what it could read and names the files it could not', async () => {
    vi.mocked(loadTrailSegments).mockImplementation(async (f) => {
      if (f.name === 'bad.gpx') {
        throw new TrailRouteError('no-track')
      }
      return [segment(f.name)]
    })
    const result = setup()

    await act(() => result.current.loadFiles([file('a.gpx'), file('bad.gpx')]))

    expect(names()).toEqual(['a'])
    expect(result.current.errorMessage).toContain('bad.gpx')
    expect(result.current.errorMessage).toContain('no GPS track')
  })

  it('says how many segments did not fit', async () => {
    vi.mocked(loadTrailSegments).mockResolvedValue(Array.from({ length: 12 }, (_, i) => segment(`s${i}`)))
    const result = setup()

    await act(() => result.current.loadFiles([file('a.gpx')]))

    expect(names()).toHaveLength(10)
    expect(result.current.errorMessage).toContain('2 segments were not added')
  })

  it('forgets the last errors on the next pick', async () => {
    vi.mocked(loadTrailSegments).mockRejectedValueOnce(new TrailRouteError('no-track')).mockResolvedValue([segment('a')])
    const result = setup()

    await act(() => result.current.loadFiles([file('a.gpx')]))
    await act(() => result.current.loadFiles([file('b.gpx')]))

    expect(result.current.errorMessage).toBeNull()
  })

  it('loads the demo route only into an empty list', async () => {
    const demo = segment('demo').route
    vi.mocked(loadFormosaDemoRoute).mockResolvedValue(demo)
    const result = setup()

    await act(() => result.current.loadDemo())
    expect(names()).toEqual(['demo'])
    await act(() => result.current.loadDemo())
    expect(names()).toEqual(['demo'])
  })

  const errorMessage = async (locale: keyof typeof MESSAGES, code: TrailRouteErrorCode) => {
    vi.mocked(loadTrailSegments).mockRejectedValue(new TrailRouteError(code))
    const result = setup(locale)
    await act(() => result.current.loadFiles([file('a.gpx')]))
    return result.current.errorMessage
  }

  it.each(['en-US', 'zh-TW'] as const)('names the size limit in %s', async (locale) => {
    expect(await errorMessage(locale, 'too-large')).toContain('20MB')
  })

  it.each(['en-US', 'zh-TW'] as const)('names the point limit, not the file size, in %s', async (locale) => {
    const message = await errorMessage(locale, 'too-many-points')
    expect(message).toContain('150,000')
    expect(message).not.toContain('MB')
  })
})
