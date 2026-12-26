import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import type { StageView, VideoFrameRenderer } from '@/lib/shareVideo/types'
import { cameraTravels, viewShareAt } from '@/lib/trailStory/cameraTimeline'
import { DEFAULT_TIMELINE_PARTS } from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CameraDock } from './CameraDock'
import { renderWithProviders } from '../../testUtils'

const DURATION_MS = 40_000
const route = createDemoTrailRoute('Demo')
const segments = ['one', 'two'].map(id => ({
  id,
  name: id,
  data: route.data,
}))
const travels = cameraTravels(DURATION_MS, DEFAULT_TIMELINE_PARTS, segments)
/** In the transition between the two. */
const BETWEEN_MS = travels[0].endMs + 100
const renderer = {
  durationMs: DURATION_MS,
  setCameraViews: vi.fn(),
  viewAt: () => ({}),
  viewValuesAt: () => ({
    bearingOffsetDeg: 0,
    pitchDeg: 60,
    distanceRatio: 1,
  }),
  viewCameraAt: () => null,
} as unknown as VideoFrameRenderer
const player = {
  getTime: () => BETWEEN_MS,
  getView: (): StageView | null => null,
  seek: vi.fn(),
  pause: vi.fn(),
  setAdjust: vi.fn(),
  scheduleDraw: vi.fn(),
}

function Harness() {
  const editor = useCameraViewEditor({
    renderer,
    player,
    durationMs: DURATION_MS,
    timelineParts: DEFAULT_TIMELINE_PARTS,
    travelPacing: 'distance',
    data: route.data,
    segments,
    onApplied: () => {},
  })
  return (
    <CameraDock
      expanded
      editor={editor}
      tabHidden={false}
      data={route.data}
      segments={segments}
      durationMs={DURATION_MS}
      timelineParts={DEFAULT_TIMELINE_PARTS}
      travelPacing="distance"
      compact={false}
      isPlaying={false}
      disabled={false}
      getTime={player.getTime}
      subscribeTime={(listener) => {
        listener(BETWEEN_MS)
        return () => {}
      }}
      onToggle={() => {}}
      onSeek={player.seek}
      onToggleExpanded={() => {}}
      onHeight={() => {}}
      onTabWidth={() => {}}
    />
  )
}

describe('CameraDock with several segments', () => {
  beforeEach(() => {
    useTrailStoryStore.getState().actions.reset()
  })

  afterEach(() => {
    act(() => cleanup())
  })

  it('draws the transition and adds a view of the nearest segment from inside it', () => {
    renderWithProviders(<Harness />)

    expect(screen.getByRole('img', { name: /one.*two/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Add nearby' }))

    const [added] = useTrailStoryStore.getState().cameraViews
    expect(added.segmentId).toBe('one')
    // At the end of the first segment's room, which its last second is not part of.
    expect(added.arrivalShare).toBeCloseTo(viewShareAt(travels[0].endMs - 3000, travels[0]), 6)
  })
})
