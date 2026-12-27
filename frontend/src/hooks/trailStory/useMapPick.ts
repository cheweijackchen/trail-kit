'use client'

import { useEffect, useEffectEvent, useState } from 'react'
import { projectRoutes, type Projector, type ScreenRoute, snapToRoutes } from '@/lib/trailStory/photoPick'
import { type PhotoPosition } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

/** How close to a route the pointer has to be, on screen. */
const REACH_PX = {
  mouse: 32,
  touch: 44,
}
/** A pointer that moved farther than this was turning or moving the map. */
const CLICK_SLOP_PX = 6
/** Plenty for a marker that follows the mouse; a click uses every point. */
const HOVER_MAX_POINTS = 2000

export interface PickHover {
  /** Client pixels, on the route. */
  x: number;
  y: number;
  position: PhotoPosition;
}

interface Params {
  canvas: HTMLCanvasElement | null;
  /** Shares (0..1) of the canvas; null while the map is not drawn yet. */
  projectStage?: Projector;
  onPick: (project: Projector, at: { x: number; y: number; }, maxDistancePx: number) => boolean;
  onMiss: (why: 'tooFar' | 'notReady') => void;
}

/**
 * Clicks and mouse moves on the preview canvas while a place is picked. Listening on the canvas, not covering it,
 * leaves turning and zooming the map to find the spot. Returns where the mouse is on a route.
 */
export function useMapPick({ canvas, projectStage, onPick, onMiss }: Params): PickHover | null {
  const segments = useTrailStoryStore.use.segments()
  const [hover, setHover] = useState<PickHover | null>(null)

  /** Coordinate to client pixels, for the canvas as it is now. */
  function projector(element: HTMLCanvasElement): Projector {
    const rect = element.getBoundingClientRect()
    return (lng, lat) => {
      const point = projectStage?.(lng, lat)
      return point
        ? {
          x: rect.left + (point.x * rect.width),
          y: rect.top + (point.y * rect.height),
        }
        : null
    }
  }

  const handleClick = useEffectEvent((element: HTMLCanvasElement, event: PointerEvent) => {
    const project = projector(element)
    let drawn = false
    const picked = onPick((lng, lat) => {
      const point = project(lng, lat)
      drawn ||= !!point
      return point
    }, {
      x: event.clientX,
      y: event.clientY,
    }, event.pointerType === 'touch' ? REACH_PX.touch : REACH_PX.mouse)
    if (!picked) {
      onMiss(drawn ? 'tooFar' : 'notReady')
    }
  })

  /** Kept while the camera stands still: projecting a long route on every move would stutter. */
  const snapAt = useEffectEvent((element: HTMLCanvasElement, at: { x: number; y: number; }, cache: { key?: string; routes?: ScreenRoute[]; }) => {
    const project = projector(element)
    // A few points tell whether the camera or the canvas has moved.
    const key = JSON.stringify(segments.flatMap(({ route }) => {
      const points = route.data.trackPoints
      return [points[0], points[Math.floor(points.length / 2)], points[points.length - 1]].map(point => project(point.lng, point.lat))
    }))
    if (key !== cache.key) {
      cache.key = key
      cache.routes = projectRoutes(segments, project, HOVER_MAX_POINTS)
    }
    const snap = snapToRoutes(cache.routes!, at, REACH_PX.mouse)
    const point = snap && project(snap.point.lng, snap.point.lat)
    setHover(point
      ? {
        ...point,
        position: snap.position,
      }
      : null)
  })

  useEffect(() => {
    if (!canvas) {
      return
    }
    /** The pointer that may still turn out to be a click. */
    let start: PointerEvent | null = null
    let frame: number | null = null
    let at: { x: number; y: number; } | null = null
    const cache = {}
    const leave = () => {
      at = null
      setHover(null)
    }
    const handleDown = (event: PointerEvent) => {
      // A second finger is a pinch, not a click.
      start = event.isPrimary && event.button === 0 ? event : null
    }
    const handleUp = (event: PointerEvent) => {
      if (start?.pointerId === event.pointerId && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) <= CLICK_SLOP_PX) {
        handleClick(canvas, event)
      }
      start = null
    }
    const handleMove = (event: PointerEvent) => {
      // Touch has no hover, and a held button turns the map.
      if (event.pointerType === 'touch' || event.buttons) {
        leave()
        return
      }
      at = {
        x: event.clientX,
        y: event.clientY,
      }
      // However often the mouse reports, once a frame.
      frame ??= requestAnimationFrame(() => {
        frame = null
        if (at) {
          snapAt(canvas, at, cache)
        }
      })
    }
    // Over the grab cursor of the free view.
    canvas.style.setProperty('cursor', 'crosshair')
    canvas.addEventListener('pointerdown', handleDown)
    canvas.addEventListener('pointerup', handleUp)
    canvas.addEventListener('pointermove', handleMove)
    canvas.addEventListener('pointerleave', leave)
    // Zooming moves the route from under the marker.
    canvas.addEventListener('wheel', leave, { passive: true })
    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame)
      }
      canvas.style.removeProperty('cursor')
      canvas.removeEventListener('pointerdown', handleDown)
      canvas.removeEventListener('pointerup', handleUp)
      canvas.removeEventListener('pointermove', handleMove)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('wheel', leave)
    }
  }, [canvas])

  return hover
}
