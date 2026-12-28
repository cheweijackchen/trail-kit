/** The shapes the models of the notes are built from. */
import { ellipsePath, type ModelPaint, type ModelShape } from '../noteMarkerModels'
import { MARKER_ART as ART, NOTE_INK } from '../noteStyle'

export { ellipsePath, type ModelPaint, type ModelShape } from '../noteMarkerModels'

export type Point = readonly [number, number]

/** Colors that more than one category paints with, besides those of `MARKER_ART`. */
export const MODEL_COLORS = {
  sun: '#F2B83B',
  sunLit: '#FFD76A',
  gold: '#F2C14E',
  goldShade: '#C8922F',
  goldLight: '#FBDD8A',
  honey: '#F4C85A',
  waterDeep: '#3F7A9C',
  paper: '#FBF6E9',
  skin: '#EBB892',
  skinShade: '#C68F6A',
  hill: '#7F9A58',
  hillShade: '#5F7744',
} as const

export const filled = (d: string, fill: ModelPaint): ModelShape => ({
  d,
  fill,
})

export const line = (d: string, stroke: ModelPaint, width: number): ModelShape => ({
  d,
  stroke,
  width,
})

/** A closed polygon through `x,y x,y …`. */
export const polygon = (points: string, fill: ModelPaint) => filled(`M${points.trim().split(/\s+/).join(' L')}Z`, fill)

export const box = (x: number, y: number, width: number, height: number) => `M${x} ${y}h${width}v${height}h${-width}Z`

/** A box with corners of radius `r`. */
export const roundBox = (x: number, y: number, width: number, height: number, r: number) => `M${x + r} ${y}h${width - (2 * r)}`
  + `a${r} ${r} 0 0 1 ${r} ${r}v${height - (2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${(2 * r) - width}`
  + `a${r} ${r} 0 0 1 ${-r} ${-r}v${(2 * r) - height}a${r} ${r} 0 0 1 ${r} ${-r}Z`

/** A filled shape with an ink line around it. */
export const outlined = (d: string, fill: ModelPaint, width = 2.5): ModelShape => ({
  d,
  fill,
  stroke: NOTE_INK,
  width,
})

/** A slab seen from the upper left: its side behind its face. */
export const slab = (d: string, side: ModelPaint, face: ModelPaint): ModelShape[] => [
  {
    d,
    fill: side,
    stroke: side,
    width: 10,
  },
  filled(d, face),
]

/** A line over a wider one, which shows as its rim, `edge` wider in all. */
export const rimmed = (d: string, rim: ModelPaint, stroke: ModelPaint, width: number, edge = 6): ModelShape[] => [
  line(d, rim, width + edge),
  line(d, stroke, width),
]

/** A wheel seen a little from the side: its tread behind, the tire and the hub. */
export const wheel = (x: number, y: number, r: number): ModelShape[] => [
  filled(ellipsePath(x + 5, y - 3, r), ART.cameraSide),
  filled(ellipsePath(x, y, r), NOTE_INK),
  filled(ellipsePath(x, y, r * 0.45), ART.snowShade),
]

/** The corners of a path of absolute M, L, C, Q and Z commands, its curves cut into short straight pieces. */
export const corners = (d: string): Point[] => (d.match(/[MLCQ][^MLCQZ]*/g) ?? []).reduce<Point[]>((points, command) => {
  const values = command.match(/-?[\d.]+/g)?.map(Number) ?? []
  const to = Array.from({ length: values.length / 2 }, (_, i): Point => [values[2 * i], values[(2 * i) + 1]])
  if (command[0] === 'M' || command[0] === 'L') {
    return [...points, ...to]
  }
  const curve = [points[points.length - 1], ...to]
  const at = (t: number, list: readonly Point[]): Point => list.length === 1
    ? list[0]
    : at(t, list.slice(1).map(([x, y], i): Point => [list[i][0] + ((x - list[i][0]) * t), list[i][1] + ((y - list[i][1]) * t)]))
  return [...points, ...Array.from({ length: 16 }, (_, i) => at((i + 1) / 16, curve))]
}, [])

/** An ellipse as corners, turned `degrees`. */
export const round = (cx: number, cy: number, rx: number, ry = rx, degrees = 0): Point[] => Array.from({ length: 48 }, (_, i): Point => {
  const [a, turn] = [(i * Math.PI) / 24, (degrees * Math.PI) / 180]
  const [x, y] = [rx * Math.cos(a), ry * Math.sin(a)]
  return [cx + (x * Math.cos(turn)) - (y * Math.sin(turn)), cy + (x * Math.sin(turn)) + (y * Math.cos(turn))]
})

/**
 * The whole solid swept by a shape pushed back by (`dx`, `dy`), as one path: both ends and a side for every edge, all
 * wound the same way so that they add up to a single smooth silhouette.
 */
export const extrude = (points: readonly Point[], dx: number, dy: number): string => {
  const back = points.map(([x, y]): Point => [x + dx, y + dy])
  const sides = points.map((point, i) => {
    const next = (i + 1) % points.length
    return [point, points[next], back[next], back[i]]
  })
  return [points, back, ...sides].map((face) => {
    const area = face.reduce((sum, [x, y], i) => sum + (x * face[(i + 1) % face.length][1]) - (face[(i + 1) % face.length][0] * y), 0)
    const wound = area < 0 ? [...face].reverse() : face
    return `M${wound.map(([x, y]) => `${Number(x.toFixed(1))} ${Number(y.toFixed(1))}`).join('L')}Z`
  }).join('')
}
