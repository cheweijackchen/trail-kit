/** The colors the shapes of a model are painted in, the same as `noteMarkerDraw` paints them on the canvas. */
import { MARKER_ART as ART, mixColor, NOTE_WHITE } from '../noteStyle'
import type { ModelPaint } from './shapes'

/** `main`, `dark` and `light` follow the note's `#rrggbb` color; any other paint is a color already. */
export function getModelPaint(color: string): (paint: ModelPaint) => string {
  const shades: Record<string, string> = {
    main: color,
    dark: mixColor(color, ART.deep, 0.32),
    light: mixColor(color, NOTE_WHITE, 0.28),
  }
  return paint => shades[paint] ?? paint
}
