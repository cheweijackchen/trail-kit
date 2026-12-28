import type { VideoContext2D } from '@/lib/shareVideo/types'
import type { NoteIcon } from './noteIcons'

const GRID = 24
const STROKE = 2

/** An icon, or anything else made of paths on its grid. */
type Drawing = Pick<NoteIcon, 'paths'>

const paths = new WeakMap<Drawing, Path2D[]>()

const merged = new WeakMap<Drawing, Path2D>()

/** Path2D is a browser API: built on the first draw. */
function pathsOf(icon: Drawing): Path2D[] {
  const built = paths.get(icon) ?? icon.paths.map(d => new Path2D(d))
  paths.set(icon, built)
  return built
}

/** All of an icon as one path, so that see-through paint doesn't build up where its lines cross. */
function mergedPathOf(icon: Drawing): Path2D[] {
  const built = merged.get(icon) ?? new Path2D(icon.paths.join(' '))
  merged.set(icon, built)
  return [built]
}

export interface NoteIconPaint {
  /** Middle and side length of the square the icon's grid fills. */
  x: number;
  y: number;
  side: number;
  color: string;
  /** Of the lines, on the 24 grid. */
  width?: number;
  /** Also fill the inside of every path, in the same color. */
  fill?: boolean;
  /** For see-through colors. */
  asOne?: boolean;
}

export function paintNoteIcon(ctx: VideoContext2D, icon: Drawing, { x, y, side, color, width = STROKE, fill = false, asOne = false }: NoteIconPaint) {
  ctx.save()
  ctx.translate(x - (side / 2), y - (side / 2))
  ctx.scale(side / GRID, side / GRID)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const shapes = asOne ? mergedPathOf(icon) : pathsOf(icon)
  shapes.forEach((path) => {
    if (fill) {
      ctx.fill(path)
    }
    ctx.stroke(path)
  })
  ctx.restore()
}

/** The icon stroked in a `side` x `side` square centered on (`x`, `y`). */
export function drawNoteIcon(ctx: VideoContext2D, icon: NoteIcon, x: number, y: number, side: number, color: string) {
  paintNoteIcon(ctx, icon, {
    x,
    y,
    side,
    color,
  })
}
