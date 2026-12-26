import type { TrailStoryTemplateId } from '@/lib/trailStory/settings'
import classes from './TemplateGlyph.module.scss'
import { TEMPLATE_OVERLAYS } from './templateOverlays'
import { TemplateScene } from './TemplateScene'

/** A small drawing of a video frame in each template. The same in light and dark mode, like the video. */
export function TemplateGlyph({ id }: { id: TrailStoryTemplateId; }) {
  // The view is cut slightly inside the drawing, so rounding never leaves a gap at its edges.
  return (
    <svg
      aria-hidden
      viewBox="0.5 0.5 107 134"
      preserveAspectRatio="xMidYMid slice"
      className={`block size-full ${classes.scene}`}
    >
      <TemplateScene />
      {TEMPLATE_OVERLAYS[id]}
    </svg>
  )
}
