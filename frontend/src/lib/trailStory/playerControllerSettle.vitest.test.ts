import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPlayerController, FIRST_MAP_TIMEOUT_MS, SETTLE_MS } from './playerController'

function setup(isComplete?: () => boolean) {
  const draw = vi.fn(() => true)
  const controller = createPlayerController()
  controller.setTarget({
    durationMs: 10_000,
    draw,
    isComplete,
  })
  return {
    controller,
    drawsIn(ms: number) {
      draw.mockClear()
      vi.advanceTimersByTime(ms)
      return draw.mock.calls.length
    },
  }
}

describe('repainting after a seek', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('goes on while map tiles are missing, and draws them once they are there', () => {
    let loaded = false
    const { controller, drawsIn } = setup(() => loaded)
    controller.seek(5000)
    drawsIn(SETTLE_MS * 2)
    expect(drawsIn(1000)).toBeGreaterThan(5)
    loaded = true
    expect(drawsIn(500)).toBeGreaterThan(0)
    expect(drawsIn(1000)).toBe(0)
  })

  it('gives up on tiles that never arrive', () => {
    const { controller, drawsIn } = setup(() => false)
    controller.seek(5000)
    drawsIn(FIRST_MAP_TIMEOUT_MS + 1000)
    expect(drawsIn(1000)).toBe(0)
  })

  it('stops after the usual time when nothing is missing', () => {
    const { controller, drawsIn } = setup(() => true)
    controller.seek(5000)
    drawsIn(SETTLE_MS + 200)
    expect(drawsIn(1000)).toBe(0)
  })
})
