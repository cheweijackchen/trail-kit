'use client'

import { useRef } from 'react'
import { createCrop, type CropHandle, moveCropRect, resizeCropRect } from '@/lib/trailStory/photoCrop'
import { getCropRect, type Rect } from '@/lib/trailStory/photoLayout'
import type { PhotoCrop, PhotoImage } from '@/lib/trailStory/photos'

/** Share of the photo one press of an arrow key moves the box or a handle by. */
const KEY_STEP = 0.02
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

interface Drag {
  pointerId: number;
  clientX: number;
  clientY: number;
  /** The box when the drag began, so that coming back from a limit answers at once. */
  rect: Rect;
  /** Photo pixels per CSS pixel. */
  scale: number;
}

/** Pointer and keyboard for the crop box: `handle` null moves it, any other resizes it. */
export function useCropBox(image: PhotoImage, onChange: (update: (crop: PhotoCrop) => PhotoCrop) => void) {
  const frameRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)

  function change(handle: CropHandle | null, dx: number, dy: number, from?: Rect) {
    onChange((current) => {
      const rect = from ?? getCropRect(image.width, image.height, current)
      const next = handle
        ? resizeCropRect(rect, handle, dx, dy, image, current.ratio)
        : moveCropRect(rect, dx, dy, image)
      return createCrop(current.ratio, next, image)
    })
  }

  function getZoneProps(handle: CropHandle | null) {
    return {
      onPointerDown(event: React.PointerEvent<HTMLElement>) {
        const width = frameRef.current?.getBoundingClientRect().width
        // One finger or the main button at a time.
        if (dragRef.current || event.button !== 0 || !width) {
          return
        }
        event.currentTarget.setPointerCapture?.(event.pointerId)
        const { pointerId, clientX, clientY } = event
        onChange((current) => {
          dragRef.current = {
            pointerId,
            clientX,
            clientY,
            rect: getCropRect(image.width, image.height, current),
            scale: image.width / width,
          }
          return current
        })
      },
      onPointerMove(event: React.PointerEvent) {
        const drag = dragRef.current
        if (drag?.pointerId === event.pointerId) {
          change(handle, (event.clientX - drag.clientX) * drag.scale, (event.clientY - drag.clientY) * drag.scale, drag.rect)
        }
      },
      onLostPointerCapture: () => {
        dragRef.current = null
      },
      onPointerUp: () => {
        dragRef.current = null
      },
      onPointerCancel: () => {
        dragRef.current = null
      },
      onKeyDown(event: React.KeyboardEvent) {
        const arrow = ARROWS[event.key]
        if (arrow) {
          event.preventDefault()
          change(handle, arrow[0] * KEY_STEP * image.width, arrow[1] * KEY_STEP * image.height)
        }
      },
    }
  }

  return {
    frameRef,
    getZoneProps,
  }
}
