import { MantineProvider } from '@mantine/core'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { StyleStep } from './StyleStep'
import messages from '../../../../../messages/en-US.json'

vi.mock('@/hooks/useIsEnglishInterface', () => ({ useIsEnglishInterface: () => true }))
vi.mock('../style/TemplatePicker', () => ({ TemplatePicker: () => null }))

const segment = (id: string) => ({
  id,
  route: {} as never,
  customName: null,
  color: null,
  travelSeconds: null,
})

function renderWith(ids: string[]) {
  useTrailStoryStore.setState({ segments: ids.map(segment) })
  return render(
    <NextIntlClientProvider
      locale="en-US"
      messages={messages}
    >
      <MantineProvider>
        <StyleStep />
      </MantineProvider>
    </NextIntlClientProvider>,
  )
}

describe('segment names switch', () => {
  beforeAll(() => {
    window.matchMedia ??= () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList
    window.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  })
  afterEach(() => {
    cleanup()
    act(() => useTrailStoryStore.getState().actions.reset())
  })

  it('is there only with two or more segments, off by default', () => {
    renderWith(['a'])
    expect(screen.queryByRole('switch', { name: 'Show segment names during transitions' })).toBeNull()
    cleanup()
    renderWith(['a', 'b'])
    const toggle = screen.getByRole<HTMLInputElement>('switch', { name: 'Show segment names during transitions' })
    expect(toggle.checked).toBe(false)
    fireEvent.click(toggle)
    expect(useTrailStoryStore.getState().showSegmentNames).toBe(true)
  })
})
