import type { VideoContext2D } from '@/lib/shareVideo/types'
import type { NoteIcon } from './noteIcons'

const GRID = 24
const STROKE = 2

const paths = new WeakMap<NoteIcon, Path2D[]>()

/** The icon stroked in a `side` x `side` square centered on (`x`, `y`). */
export function drawNoteIcon(ctx: VideoContext2D, icon: NoteIcon, x: number, y: number, side: number, color: string) {
  // Path2D is a browser API: built on the first draw.
  const built = paths.get(icon) ?? icon.paths.map(d => new Path2D(d))
  paths.set(icon, built)
  ctx.save()
  ctx.translate(x - (side / 2), y - (side / 2))
  ctx.scale(side / GRID, side / GRID)
  ctx.strokeStyle = color
  ctx.lineWidth = STROKE
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  built.forEach(path => ctx.stroke(path))
  ctx.restore()
}
