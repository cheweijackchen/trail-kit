'use client'

import { useEffect, useEffectEvent } from 'react'
import type { VideoFrameRenderer } from '@/lib/shareVideo/types'

/** A pointer that moved farther than this was turning or moving the map. */
const CLICK_SLOP_PX = 6
/** Half the size of what can be hit, on screen, where a marker is drawn smaller. */
const REACH_PX = {
  mouse: 16,
  touch: 22,
}

interface Params {
  canvas: HTMLCanvasElement | null;
  renderer: Pick<VideoFrameRenderer, 'stagePinAt'> | null;
  /** False while clicks on the map mean something else. */
  enabled: boolean;
  /** The id of the marker that was clicked. */
  onPick: (id: string) => void;
}

/**
 * Clicks on the photo markers of the preview. It only listens beside the gestures of the free view, so dragging the
 * map from a marker still moves it.
 */
export function usePinClicks({ canvas, renderer, enabled, onPick }: Params) {
  const pinAt = useEffectEvent((element: HTMLCanvasElement, event: PointerEvent) => {
    const rect = element.getBoundingClientRect()
    if (!rect.width || !rect.height) {
      return null
    }
    return renderer?.stagePinAt?.(
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
      (event.pointerType === 'touch' ? REACH_PX.touch : REACH_PX.mouse) / rect.width,
    ) ?? null
  })
  const pick = useEffectEvent(onPick)

  useEffect(() => {
    if (!canvas || !enabled) {
      return
    }
    /** The press that may still turn out to be a click. */
    let start: PointerEvent | null = null
    let pointing = false
    const point = (on: boolean) => {
      if (on !== pointing) {
        pointing = on
        if (on) {
          canvas.style.setProperty('cursor', 'pointer')
        } else {
          canvas.style.removeProperty('cursor')
        }
      }
    }
    const moved = (event: PointerEvent) => (
      !!start && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > CLICK_SLOP_PX
    )
    const handleDown = (event: PointerEvent) => {
      // A second finger is a pinch, not a click.
      start = event.isPrimary && event.button === 0 && !event.ctrlKey ? event : null
    }
    const handleMove = (event: PointerEvent) => {
      if (moved(event)) {
        start = null
      }
      point(event.pointerType !== 'touch' && !event.buttons && pinAt(canvas, event) !== null)
    }
    const handleUp = (event: PointerEvent) => {
      const clicked = start?.pointerId === event.pointerId && !moved(event)
      start = null
      const id = clicked ? pinAt(canvas, event) : null
      if (id !== null) {
        pick(id)
      }
    }
    const handleCancel = () => {
      start = null
    }
    canvas.addEventListener('pointerdown', handleDown)
    canvas.addEventListener('pointermove', handleMove)
    canvas.addEventListener('pointerup', handleUp)
    canvas.addEventListener('pointercancel', handleCancel)
    return () => {
      point(false)
      canvas.removeEventListener('pointerdown', handleDown)
      canvas.removeEventListener('pointermove', handleMove)
      canvas.removeEventListener('pointerup', handleUp)
      canvas.removeEventListener('pointercancel', handleCancel)
    }
  }, [canvas, enabled])
}
