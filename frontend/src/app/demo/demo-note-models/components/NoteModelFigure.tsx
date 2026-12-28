import { MODEL_BASE } from '@/lib/trailStory/noteMarkerModels'
import { ALL_NOTE_MODELS } from '@/lib/trailStory/noteModels'
import { getModelPaint } from '@/lib/trailStory/noteModels/paint'

interface Props {
  iconId: string;
  /** The note's `#rrggbb` color. */
  color: string;
  label: string;
  className?: string;
}

/** Design units around the place at (0, 0): the board with its shadow, and the tallest model. */
const VIEW_BOX = '-82 -166 164 212'

/** A model on its board, painted as `noteMarkerDraw` paints it on the canvas. */
export function NoteModelFigure({ iconId, color, label, className }: Props) {
  const paint = getModelPaint(color)
  const shapes = [...MODEL_BASE, ...(ALL_NOTE_MODELS[iconId] ?? [])]

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={VIEW_BOX}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {shapes.map(({ d, fill, stroke, width = 1 }, index) => (
        <path
          key={index}
          d={d}
          fill={fill ? paint(fill) : 'none'}
          stroke={stroke ? paint(stroke) : 'none'}
          strokeWidth={width}
        />
      ))}
    </svg>
  )
}
