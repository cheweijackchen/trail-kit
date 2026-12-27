import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { TimeStep } from './TimeStep'
import { renderWithProviders } from '../../testUtils'

const store = () => useTrailStoryStore.getState()
const travelRow = () => screen.getByRole('button', { name: /^Travel.*routes/ })
const lockOf = (name: string) => screen.getByRole('button', { name: `Lock the length of ${name}` })
const sliderOf = (name: string) => screen.getByRole('slider', { name: `${name} length` })
const totalSlider = () => screen.getByRole('slider', { name: 'Total length' })

function setup(names: string[]) {
  store().actions.addRoutes(names.map(name => ({
    route: {
      ...createDemoTrailRoute(name),
      startTimeMs: undefined,
    },
  })))
  renderWithProviders(<TimeStep />)
}

describe('TimeStep routes', () => {
  beforeEach(() => {
    store().actions.reset()
  })

  afterEach(() => {
    act(() => cleanup())
  })

  it('shows one route as the read-only rest of the total', () => {
    setup(['a'])

    expect(screen.getByText('remaining time')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Travel.*routes/ })).toBeNull()
  })

  it('unfolds up to three routes, and folds more', () => {
    setup(['a', 'b', 'c', 'd'])
    expect(travelRow().getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('slider', { name: 'a length' })).toBeNull()

    fireEvent.click(travelRow())
    expect(travelRow().getAttribute('aria-expanded')).toBe('true')
    expect(sliderOf('d')).toBeTruthy()
  })

  it('locks the length a route has, and sets it free again', () => {
    setup(['a', 'b'])
    const shown = Number(sliderOf('a').getAttribute('aria-valuenow'))
    fireEvent.click(lockOf('a'))

    expect(store().segments[0].travelSeconds).toBe(shown)
    expect(lockOf('a').getAttribute('aria-pressed')).toBe('true')
    expect(travelRow().textContent).toContain('2 routes, 1 locked')
    fireEvent.click(lockOf('a'))
    expect(store().segments[0].travelSeconds).toBeNull()
  })

  it('locks a route whose slider is moved', () => {
    setup(['a', 'b'])
    const before = Number(sliderOf('b').getAttribute('aria-valuenow'))
    fireEvent.keyDown(sliderOf('b'), { key: 'ArrowRight' })

    expect(store().segments[1].travelSeconds).toBe(before + 1)
  })

  it('disables the total once every route is locked', () => {
    setup(['a', 'b'])
    fireEvent.click(lockOf('a'))
    expect(totalSlider().closest('[data-disabled]')).toBeNull()

    fireEvent.click(lockOf('b'))
    expect(totalSlider().closest('[data-disabled]')).not.toBeNull()
    expect(screen.getByText(/^Every route is locked/)).toBeTruthy()
  })
})
