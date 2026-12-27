import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import { DEFAULT_TIMELINE_PARTS } from '@/lib/trailStory/settings'
import { Playbar } from './Playbar'
import { renderWithProviders } from '../testUtils'

const { data } = createDemoTrailRoute('Demo')
const flat = {
  ...data,
  timeline: undefined,
}

describe('Playbar with several segments', () => {
  afterEach(() => {
    act(() => cleanup())
  })

  it('draws a block per segment and names each transition by its neighbours', () => {
    renderWithProviders(
      <Playbar
        data={data}
        segments={[{
          name: 'Day 1',
          data,
        }, {
          name: 'Day 2',
          data: flat,
        }, {
          name: 'Day 3',
          data,
        }]}
        durationMs={60_000}
        timelineParts={DEFAULT_TIMELINE_PARTS}
        travelPacing="distance"
        compact={false}
        isPlaying={false}
        disabled={false}
        getTime={() => 0}
        subscribeTime={() => () => {}}
        onToggle={() => {}}
        onSeek={() => {}}
      />,
    )

    expect(screen.getByRole('img', { name: 'Elevation profile of Day 1' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Day 2' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Elevation profile of Day 3' })).toBeTruthy()
    const transition = screen.getByRole('img', { name: 'Transition from Day 1 to Day 2' })
    expect(transition.getAttribute('title')).toBe('Transition from Day 1 to Day 2')
    expect(transition.textContent).toBe('')
    expect(screen.getByRole('img', { name: 'Transition from Day 2 to Day 3' })).toBeTruthy()
  })

  it('fills each travel in the color of its own route, and nothing else', () => {
    renderWithProviders(
      <Playbar
        data={data}
        segments={[{
          name: 'Day 1',
          data,
        }, {
          name: 'Day 2',
          data: flat,
        }]}
        colors={['red', 'blue']}
        durationMs={60_000}
        timelineParts={DEFAULT_TIMELINE_PARTS}
        travelPacing="distance"
        compact={false}
        isPlaying={false}
        disabled={false}
        getTime={() => 0}
        subscribeTime={() => () => {}}
        onToggle={() => {}}
        onSeek={() => {}}
      />,
    )

    const colorOf = (name: string) => screen.getByRole('img', { name }).closest<HTMLElement>('[style*="--route-color"]')?.style.getPropertyValue('--route-color')
    expect(colorOf('Elevation profile of Day 1')).toBe('red')
    expect(colorOf('Day 2')).toBe('blue')
    expect(colorOf('Transition from Day 1 to Day 2')).toBeUndefined()
  })
})
