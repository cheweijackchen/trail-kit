/**
 * The small models of the 'model' markers: flat shaded drawings, drawn back to front, on lengths for a frame with a
 * 1080 short side at the middle marker size, with the place at (0, 0). Plain data: nothing here needs a canvas.
 */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from './noteStyle'

/** A color, or the note's own: as it is (`main`), darkened (`dark`) or lightened (`light`). */
export type ModelPaint = 'main' | 'dark' | 'light' | (string & {})

export interface ModelShape {
  /** SVG path data. */
  d: string;
  fill?: ModelPaint;
  stroke?: ModelPaint;
  /** Of the stroke. */
  width?: number;
}

const filled = (d: string, fill: ModelPaint): ModelShape => ({
  d,
  fill,
})

const line = (d: string, stroke: ModelPaint, width: number): ModelShape => ({
  d,
  stroke,
  width,
})

/** A closed polygon through `x,y x,y …`. */
const polygon = (points: string, fill: ModelPaint) => filled(`M${points.trim().split(/\s+/).join(' L')}Z`, fill)

const box = (x: number, y: number, width: number, height: number) => `M${x} ${y}h${width}v${height}h${-width}Z`

/** A box with corners of radius `r`. */
const roundBox = (x: number, y: number, width: number, height: number, r: number) => `M${x + r} ${y}h${width - (2 * r)}`
  + `a${r} ${r} 0 0 1 ${r} ${r}v${height - (2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${(2 * r) - width}`
  + `a${r} ${r} 0 0 1 ${-r} ${-r}v${(2 * r) - height}a${r} ${r} 0 0 1 ${r} ${-r}Z`

/** An ellipse around (`cx`, `cy`), turned `degrees`. */
export function ellipsePath(cx: number, cy: number, rx: number, ry = rx, degrees = 0): string {
  const dx = rx * Math.cos((degrees * Math.PI) / 180)
  const dy = rx * Math.sin((degrees * Math.PI) / 180)
  const arc = `A${rx} ${ry} ${degrees} 0 1`
  return `M${cx - dx} ${cy - dy}${arc} ${cx + dx} ${cy + dy}${arc} ${cx - dx} ${cy - dy}Z`
}

/** The round board a model stands on, rimmed in the note's color. */
export const MODEL_BASE: readonly ModelShape[] = [
  filled(ellipsePath(8, 14, 72, 28), ART.shadow),
  filled('M-62 -6V6A62 25 0 0 0 62 6V-6Z', 'main'),
  filled('M0 -6H62V6A62 25 0 0 1 0 31Z', 'dark'),
  filled(ellipsePath(0, -6, 62, 25), NOTE_WHITE),
  filled(ellipsePath(0, -6, 56, 21.5), ART.grass),
  filled('M-56 -6A56 21.5 0 0 1 10 -27A60 20 0 0 0 -30 9A56 21.5 0 0 1 -56 -6Z', ART.grassLight),
]

/** One tier of the tree: the lit half and the shaded one. */
const tier = (y: number, width: number, height: number, lit: ModelPaint) => [
  polygon(`0,${y - height} ${-width},${y} 0,${y + 9}`, lit),
  polygon(`0,${y - height} ${width},${y} 0,${y + 9}`, 'dark'),
]

/** The ten common icons, by id; the others are in `noteModels/`, which has them all together. */
export const NOTE_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'mountain': [
    polygon('8,-6 32,-74 56,-8', ART.rockBack),
    polygon('32,-74 56,-8 34,-4', ART.rockShade),
    polygon('-52,-6 -10,-128 14,2', ART.rock),
    polygon('-10,-128 40,-6 14,2', ART.rockSide),
    polygon('-10,-128 -27,-79 -17,-86 -9,-74 -2,-86 2,-82', NOTE_WHITE),
    polygon('-10,-128 2,-82 8,-72 12,-80 7,-94', ART.snowShade),
    line('M-10 -128V-156', NOTE_INK, 3.5),
    polygon('-10,-156 18,-147 -10,-137', 'main'),
  ],
  'tent': [
    polygon('-6,-84 38,-92 58,-14 20,4', 'main'),
    polygon('-6,-84 -48,-4 20,4', 'light'),
    polygon('-6,-84 -18,0 8,2', NOTE_INK),
    polygon('-6,-84 8,2 20,4', 'dark'),
    line('M-6 -84L38 -92', NOTE_WHITE, 4),
    line('M58 -14L68 -6M-48 -4L-56 0', NOTE_INK, 2.5),
  ],
  'droplet': [
    filled(ellipsePath(0, -6, 42, 14), ART.water),
    line(ellipsePath(0, -6, 27, 8.5), ART.waterRing, 2.5),
    filled('M0 -130C10 -104 38 -82 38 -52A38 38 0 0 1 -38 -52C-38 -82 -10 -104 0 -130Z', 'main'),
    filled('M0 -130C10 -104 38 -82 38 -52A38 38 0 0 1 0 -14C24 -40 18 -84 0 -130Z', 'dark'),
    line('M-24 -56Q-22 -72 -12 -84', NOTE_WHITE, 7),
  ],
  'home-2': [
    polygon('-44,-52 6,-40 6,6 -44,-10', ART.wall),
    polygon('6,-40 48,-56 48,-14 6,6', ART.wallShade),
    polygon('-20,-102 28,-114 58,-54 10,-32', 'main'),
    polygon('-20,-102 -54,-54 -44,-52 -18,-88 6,-40 10,-32', 'dark'),
    polygon('-19,-88 -44,-52 6,-40', ART.wall),
    polygon('-28,-40 -10,-36 -10,1 -28,-5', ART.door),
    polygon('18,-34 36,-41 36,-23 18,-15', ART.window),
    polygon('26,-112 38,-115 38,-130 26,-127', ART.chimney),
  ],
  'binoculars': [
    polygon('-20,-2 0,-62 20,-2 12,2 0,-34 -12,2', ART.wood),
    filled(box(-5, -66, 10, 66), ART.woodLight),
    polygon('-30,-112 24,-124 44,-112 44,-78 -10,-64 -30,-76', 'dark'),
    polygon('-30,-112 24,-124 44,-112 -10,-100', 'light'),
    {
      d: ellipsePath(-22, -88, 19, 21),
      fill: ART.lens,
      stroke: NOTE_INK,
      width: 5,
    },
    {
      d: ellipsePath(20, -97, 19, 21),
      fill: ART.lens,
      stroke: NOTE_INK,
      width: 5,
    },
    line('M-31 -92L-20 -101M11 -101L22 -110', NOTE_WHITE, 5),
  ],
  'map-pin': [
    filled(ellipsePath(0, -6, 16, 6), ART.needleShadow),
    {
      d: 'M-3 -80H3L1 -6H-1Z',
      fill: ART.steel,
      stroke: ART.steelEdge,
      width: 1,
    },
    filled(ellipsePath(0, -104, 37), 'main'),
    filled('M12 -139A37 37 0 1 1 -30 -82A44 44 0 0 0 12 -139Z', 'dark'),
    filled(ellipsePath(-13, -119, 10, 7, -35), ART.shine),
  ],
  'alert-triangle': [
    filled(box(-5, -34, 10, 30), ART.wood),
    {
      d: 'M10 -122L56 -40H-36Z',
      fill: 'dark',
      stroke: 'dark',
      width: 12,
    },
    {
      d: 'M0 -124L46 -38H-46Z',
      fill: 'main',
      stroke: 'main',
      width: 12,
    },
    line('M0 -116L38 -42H-38Z', NOTE_INK, 4),
    line('M0 -94V-70', NOTE_INK, 10),
    filled(ellipsePath(0, -54, 5.5), NOTE_INK),
  ],
  'coffee': [
    line(ellipsePath(29, -46, 26, 22), 'dark', 11),
    filled('M-42 -80V-18A38 15 0 0 0 34 -18V-80Z', 'main'),
    filled('M8 -80H34V-18A38 15 0 0 1 8 -4Z', 'dark'),
    filled(ellipsePath(-4, -80, 38, 14), NOTE_WHITE),
    filled(ellipsePath(-4, -79, 31, 10), ART.coffee),
    line('M-28 -66V-28', ART.gleam, 6),
    line('M-14 -100q-9 -10 0 -20t0 -20M8 -100q-9 -10 0 -20t0 -20', NOTE_WHITE, 6),
  ],
  'camera': [
    polygon('36,-86 54,-96 54,-28 36,-10', ART.cameraSide),
    polygon('-50,-86 -32,-96 54,-96 36,-86', 'light'),
    polygon('-26,-86 -16,-108 14,-108 22,-86', 'dark'),
    filled(roundBox(-50, -86, 86, 76, 6), 'main'),
    filled(box(-50, -68, 86, 40), NOTE_INK),
    filled(ellipsePath(-6, -48, 31), ART.cameraFace),
    filled(ellipsePath(-6, -48, 23), NOTE_INK),
    filled(ellipsePath(-6, -48, 13), ART.lensDeep),
    filled(ellipsePath(-13, -55, 5), NOTE_WHITE),
    filled(roundBox(18, -81, 12, 8, 2), ART.window),
  ],
  'tree': [
    filled(box(-7, -28, 14, 26), ART.trunk),
    ...tier(-20, 48, 52, 'main'),
    ...tier(-54, 39, 48, 'main'),
    ...tier(-86, 29, 46, 'light'),
  ],
}
