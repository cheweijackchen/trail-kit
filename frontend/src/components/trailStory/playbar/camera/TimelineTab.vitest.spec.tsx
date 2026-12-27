import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TimelineTab } from './TimelineTab'
import { renderWithProviders } from '../../testUtils'

function renderTab(expanded: boolean, count: number, unplaced = 0, photos = false) {
  renderWithProviders(
    <TimelineTab
      expanded={expanded}
      photos={photos}
      count={count}
      unplaced={unplaced}
      disabled={false}
      onToggle={() => {}}
    />,
  )
}

const dot = () => document.querySelector('.mantine-Indicator-indicator')

describe('TimelineTab', () => {
  afterEach(cleanup)

  it('marks placed views with a dot while folded and gives screen readers the count', () => {
    renderTab(false, 2)

    expect(dot()).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Camera views 2 views added' })).toBeTruthy()
  })

  it('drops the dot while unfolded and keeps the count for screen readers', () => {
    renderTab(true, 1)

    expect(dot()).toBeNull()
    expect(screen.getByRole('button', { name: 'Camera views 1 view added' })).toBeTruthy()
  })

  it('has no dot and no count without views', () => {
    renderTab(false, 0)

    expect(dot()).toBeNull()
    expect(screen.getByRole('button', { name: 'Camera views' })).toBeTruthy()
  })

  it('marks placed photos the same way, without a number on screen', () => {
    renderTab(false, 3, 0, true)

    expect(dot()).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Photos 3 photos' })).toBeTruthy()
    expect(screen.getByText('3 photos').className).toBe('sr-only')
  })

  it.each([false, true])('warns of views that will not fit, unfolded: %s', (expanded) => {
    renderTab(expanded, 3, 1)

    expect(screen.getByText('1 won\'t fit')).toBeTruthy()
  })
})
