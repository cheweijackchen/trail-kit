'use client'

import { useEffect, useRef } from 'react'
import type { NoteIcon } from '@/lib/trailStory/noteIcons'
import { drawIconMarker, type IconMarkerStyle } from '@/lib/trailStory/noteMarkerDraw'
import { getNoteMarkerShape } from '@/lib/trailStory/noteMarkerShape'

interface Props {
  icon: NoteIcon;
  style: IconMarkerStyle;
  /** The note's `#rrggbb` color. */
  color: string;
  className?: string;
}

/** A frame whose design units are its video units. */
const FRAME = {
  width: 1080,
  height: 1920,
}
/** Design units around the place, which holds the tallest marker of every style. */
const BOX = {
  halfWidth: 86,
  top: 184,
  bottom: 44,
}
/** Canvas pixels per design unit: sharp up to the widest cell on a dense screen. */
const RESOLUTION = 2.5

/** A marker as the video draws it, at the middle marker size. */
export function NoteMarkerCanvas({ icon, style, color, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) {
      return
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.setTransform(RESOLUTION, 0, 0, RESOLUTION, 0, 0)
    drawIconMarker(ctx, BOX.halfWidth, BOX.top, {
      style,
      icon,
      color,
      shape: getNoteMarkerShape(style, FRAME, 3),
    })
  }, [icon, style, color])

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={icon.en}
      width={BOX.halfWidth * 2 * RESOLUTION}
      height={(BOX.top + BOX.bottom) * RESOLUTION}
      className={className}
    />
  )
}
