import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { SegmentList } from './SegmentList'
import { renderWithProviders } from '../../testUtils'

const store = () => useTrailStoryStore.getState()
const order = () => store().segments.map(s => s.route.name)
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })

const onRemove = vi.fn()

function setup({ disabled = false } = {}) {
  renderWithProviders(
    <SegmentList
      labelledBy="title"
      disabled={disabled}
      onRemove={onRemove}
    />,
  )
}

async function choose(segment: string, item: string) {
  fireEvent.click(button(`More options for ${segment}`))
  fireEvent.click(await screen.findByRole('menuitem', { name: item }))
}

/** jsdom lays nothing out: every row is 60px high, stacked in list order. */
function mockLayout() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const row = this.closest('[data-segment-index]')
    const top = row ? Number(row.getAttribute('data-segment-index')) * 60 : 0
    return DOMRect.fromRect({
      x: 0,
      y: top,
      width: 300,
      height: row ? 56 : 0,
    })
  })
}

const press = async (target: Element, code: string) => {
  await act(async () => {
    fireEvent.keyDown(target, { code })
    // The keyboard sensor starts listening in a timeout.
    await new Promise(resolve => setTimeout(resolve, 0))
  })
}

describe('SegmentList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store().actions.reset()
    store().actions.addRoutes(['a', 'b', 'c'].map(name => ({
      route: {
        ...createDemoTrailRoute(name),
        startTimeMs: undefined,
      },
    })))
  })

  afterEach(() => {
    act(() => cleanup())
    vi.restoreAllMocks()
  })

  it('numbers the segments with their name and distance', () => {
    setup()

    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(rows[1].textContent).toContain('2')
    expect(rows[1].textContent).toContain('b')
    expect(rows[1].textContent).toContain(`${store().segments[1].route.data.stats.distanceKm.toFixed(2)} km`)
  })

  it('moves a segment from its menu, without moving past the ends', async () => {
    setup()
    await choose('b', 'Move up')
    expect(order()).toEqual(['b', 'a', 'c'])

    fireEvent.click(button('More options for b'))
    expect((await screen.findByRole<HTMLButtonElement>('menuitem', { name: 'Move up' })).disabled).toBe(true)
  })

  it('renames a segment, keeping the data object', async () => {
    setup()
    const { data } = store()
    await choose('a', 'Rename')
    const field = await screen.findByRole('textbox', { name: 'Segment name' })
    fireEvent.change(field, { target: { value: 'Ridge' } })
    fireEvent.click(button('Save'))

    expect(store().segments[0].customName).toBe('Ridge')
    expect(store().data).toBe(data)
    expect(button('More options for Ridge')).toBeTruthy()
  })

  it('does not freeze a default name saved unchanged', async () => {
    setup()
    await choose('a', 'Rename')
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }))

    expect(store().segments[0].customName).toBeNull()
  })

  it('asks for the removal of the chosen segment', async () => {
    setup()
    await choose('c', 'Delete')

    expect(onRemove).toHaveBeenCalledExactlyOnceWith(store().segments[2].id)
  })

  it('reorders with the keyboard and announces it', async () => {
    mockLayout()
    setup()
    const handle = button('Drag to reorder a')
    handle.focus()

    await press(handle, 'Space')
    await press(handle, 'ArrowDown')
    await press(handle, 'Space')

    await waitFor(() => expect(order()).toEqual(['b', 'a', 'c']))
    expect(screen.getByRole('status').textContent).toBe('a was dropped at position 2 of 3.')
  })

  // Without it a phone scrolls the panel instead of dragging; it has to beat Mantine's own `touch-action`.
  it('keeps touches on the handle from scrolling', () => {
    setup()

    expect(button('Drag to reorder a').className).toContain('touch-none!')
  })

  it('cannot change anything while disabled', () => {
    setup({ disabled: true })

    expect(button('Drag to reorder a').getAttribute('aria-disabled') ?? String(button('Drag to reorder a').disabled)).toBe('true')
    expect(button('More options for a').disabled).toBe(true)
  })
})
