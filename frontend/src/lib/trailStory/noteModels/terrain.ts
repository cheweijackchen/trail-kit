/** Models of the 'terrain' icons that have none among the common ones. */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '../noteStyle'

import { box, ellipsePath, filled, line, polygon, roundBox } from './shapes'
import type { ModelPaint, ModelShape } from './shapes'

const ART_TERRAIN = {
  sun: '#F2B83B',
  sunLit: '#FFD76A',
  sunset: '#E4703D',
  sunsetLit: '#F6A057',
  seaDeep: '#3F7A9C',
  hill: '#7F9A58',
  hillShade: '#5F7744',
  pine: '#5E8550',
  pineShade: '#426139',
  stone: '#D3CCBD',
  stoneShade: '#A39B8C',
  stoneLit: '#EDE8DC',
  needleShade: '#A9442E',
  plank: '#B59A7C',
} as const

/** A five-pointed star with every other half facet in `shade`. */
function star(cx: number, cy: number, radius: number, lit: ModelPaint, shade: ModelPaint): ModelShape[] {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = ((i * 36) - 90) * (Math.PI / 180)
    const reach = i % 2 ? radius * 0.46 : radius
    return `${Math.round(cx + (reach * Math.cos(angle)))},${Math.round(cy + (reach * Math.sin(angle)))}`
  })
  return [
    polygon(points.join(' '), lit),
    ...[0, 2, 4, 6, 8].map(i => polygon(`${cx},${cy} ${points[i]} ${points[i + 1]}`, shade)),
  ]
}

/** One conifer standing at (`x`, `y`). */
const pine = (x: number, y: number, width: number, height: number, lit: ModelPaint, shade: ModelPaint) => [
  filled(box(x - 4, y - 12, 8, 14), ART.trunk),
  polygon(`${x},${y - height} ${x - width},${y - 8} ${x},${y - 2}`, lit),
  polygon(`${x},${y - height} ${x + width},${y - 8} ${x},${y - 2}`, shade),
]

export const TERRAIN_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'flag': [
    polygon('-44,-4 -34,-24 -16,-30 -8,-4 -22,3', ART.rock),
    polygon('-16,-30 4,-22 12,-6 -8,-4', ART.rockShade),
    line('M-22 -20V-148', ART.wood, 9),
    filled('M-18 -146C2 -158 20 -132 52 -144V-90C20 -78 2 -104 -18 -92Z', 'main'),
    filled('M9 -142C13 -141 16 -140 20 -140V-86C16 -86 13 -87 9 -88Z', 'dark'),
    filled('M-18 -146C-9 -151 0 -149 9 -142V-88C0 -95 -9 -97 -18 -92Z', 'light'),
    filled(ellipsePath(-22, -149, 7), ART_TERRAIN.sun),
  ],
  'sunrise': [
    line('M-44 -86L-53 -93M44 -86L53 -93M-33 -100L-40 -111M33 -100L40 -111M-49 -64H-58M49 -64H58', ART_TERRAIN.sun, 9),
    filled('M-44 -46A44 48 0 0 1 44 -46L0 -24Z', ART_TERRAIN.sunLit),
    filled('M0 -94A44 48 0 0 1 44 -46L0 -24Z', ART_TERRAIN.sun),
    polygon('-10,-104 -10,-128 -21,-128 0,-150 21,-128 10,-128 10,-104', 'main'),
    polygon('-58,-8 -26,-58 16,-6 -20,3', ART_TERRAIN.hill),
    polygon('-26,-58 2,-37 16,-6 -20,3', ART_TERRAIN.hillShade),
    polygon('-6,-8 30,-50 58,-10 22,4', ART_TERRAIN.hill),
    polygon('30,-50 58,-10 22,4', ART_TERRAIN.hillShade),
  ],
  'sunset-2': [
    filled('M-48 -46A48 50 0 0 1 48 -46Z', ART_TERRAIN.sunsetLit),
    filled('M0 -96A48 50 0 0 1 48 -46H0Z', ART_TERRAIN.sunset),
    polygon('-10,-150 10,-150 10,-126 21,-126 0,-104 -21,-126 -10,-126', 'main'),
    filled('M-56 -46H56V-14A56 18 0 0 1 -56 -14Z', ART.water),
    filled('M14 -46H56V-14A56 18 0 0 1 14 3Z', ART_TERRAIN.seaDeep),
    line('M-30 -34H30M-18 -21H18M-7 -8H7', ART_TERRAIN.sunsetLit, 7),
    line('M-56 -46H56', NOTE_WHITE, 3),
  ],
  'trees': [
    ...pine(-4, -20, 30, 128, 'main', 'dark'),
    ...pine(34, -10, 24, 92, ART_TERRAIN.pine, ART_TERRAIN.pineShade),
    ...pine(-36, -4, 24, 82, ART_TERRAIN.hill, ART_TERRAIN.hillShade),
    ...pine(8, 4, 17, 50, 'light', 'main'),
  ],
  'compass': [
    filled(ellipsePath(12, -74, 52, 54), 'dark'),
    filled(roundBox(-10, -140, 26, 18, 6), ART.steelEdge),
    filled(ellipsePath(0, -68, 54, 58), 'main'),
    filled(ellipsePath(0, -68, 43, 46), ART.cream),
    line('M0 -108V-100M0 -36V-28M-38 -68H-30M30 -68H38', NOTE_INK, 4),
    polygon('22,-100 -10,-76 0,-68', ART_TERRAIN.sunset),
    polygon('22,-100 10,-60 0,-68', ART_TERRAIN.needleShade),
    polygon('-22,-36 -10,-76 0,-68', ART.steel),
    polygon('-22,-36 10,-60 0,-68', ART.steelEdge),
    filled(ellipsePath(0, -68, 6), NOTE_INK),
  ],
  'star': [
    filled(box(-5, -40, 10, 36), ART.wood),
    ...star(9, -93, 60, 'dark', 'dark'),
    ...star(0, -88, 60, 'light', 'main'),
  ],
  'eye': [
    // A wooden lookout deck, railed on three sides, the steps on the open one.
    line('M-4 -70V-28M-50 -48V-10M52 -52V-14', ART.wood, 9),
    polygon('-58,-54 -6,-80 60,-60 8,-34', ART_TERRAIN.plank),
    line('M-41 -46L11 -72M-23 -41L29 -68', ART.woodLight, 2.5),
    polygon('-58,-54 8,-34 8,-21 -58,-41', ART.woodLight),
    polygon('8,-34 60,-60 60,-47 8,-21', ART.wood),
    line('M-6 -80V-146', ART.wood, 6),
    polygon('-3,-148 36,-137 -3,-124', 'main'),
    line('M-55 -55V-84M-30 -68V-97M-6 -80V-109M27 -70V-99M57 -60V-89', 'dark', 7),
    line('M-55 -84L-6 -109L57 -89', 'main', 8),
    line('M8 -34V-63M57 -60V-89', 'dark', 7),
    line('M57 -89L8 -63', 'main', 8),
    line('M4 -23V-3', ART.wood, 9),
    polygon('-44,-33 -18,-25 -18,-17 -44,-25', ART_TERRAIN.plank),
    polygon('-48,-20 -22,-12 -22,-4 -48,-12', ART_TERRAIN.plank),
    polygon('-52,-7 -26,1 -26,8 -52,0', ART_TERRAIN.plank),
  ],
  'building-monument': [
    polygon('-44,-20 20,-20 20,0 -44,-8', ART_TERRAIN.stone),
    polygon('20,-20 46,-30 46,-10 20,0', ART_TERRAIN.stoneShade),
    polygon('-44,-20 -18,-30 46,-30 20,-20', ART_TERRAIN.stoneLit),
    polygon('-24,-24 -15,-128 8,-126 14,-22', ART_TERRAIN.stone),
    polygon('8,-126 24,-132 32,-28 14,-22', ART_TERRAIN.stoneShade),
    polygon('-15,-128 6,-154 8,-126', ART_TERRAIN.stoneLit),
    polygon('6,-154 24,-132 8,-126', ART_TERRAIN.stoneShade),
    polygon('-14,-100 3,-99 6,-48 -18,-50', 'main'),
    line('M-10 -86L0 -85M-11 -74L1 -73M-12 -62L2 -61', NOTE_WHITE, 3.5),
  ],
  'building-lighthouse': [
    polygon('-44,-6 -30,-24 28,-24 46,-8 10,4', ART.rock),
    polygon('28,-24 46,-8 10,4 4,-16', ART.rockShade),
    polygon('-28,-16 -18,-108 18,-108 28,-16', NOTE_WHITE),
    polygon('4,-108 18,-108 28,-16 8,-16', ART.snowShade),
    polygon('-25,-44 -22,-68 22,-68 25,-44', 'main'),
    polygon('6,-68 22,-68 25,-44 7,-44', 'dark'),
    polygon('-20,-86 -18,-108 18,-108 20,-86', 'main'),
    polygon('5,-108 18,-108 20,-86 6,-86', 'dark'),
    filled(box(-25, -115, 50, 9), NOTE_INK),
    filled(box(-15, -135, 30, 20), ART.window),
    line('M0 -135V-115', NOTE_INK, 3),
    polygon('-22,-135 0,-156 22,-135', 'main'),
    polygon('0,-156 22,-135 0,-135', 'dark'),
    line('M30 -126L54 -134M30 -116L52 -110', ART.window, 6),
  ],
  'photo': [
    line('M14 -70L40 -6', ART.wood, 9),
    polygon('-48,-126 56,-134 56,-36 -48,-28', 'dark'),
    polygon('-56,-122 48,-130 48,-32 -56,-24', 'main'),
    polygon('-45,-111 37,-117 37,-43 -45,-37', ART.lens),
    polygon('-45,-37 -45,-55 -16,-88 12,-51 37,-43', ART_TERRAIN.hill),
    polygon('-16,-88 2,-64 12,-51 -8,-40 -14,-62', ART_TERRAIN.hillShade),
    polygon('-6,-41 22,-73 37,-55 37,-43', ART.rockShade),
    filled(ellipsePath(18, -98, 10), ART_TERRAIN.sun),
    line('M-30 -26L-40 -4M32 -30L26 -2', ART.woodLight, 9),
  ],
  'moon-stars': [
    line('M-6 -40V-6', ART.wood, 9),
    filled('M14 -142C-26 -146 -56 -110 -46 -72C-36 -34 14 -22 44 -52C8 -46 -18 -68 -17 -96C-16 -118 -3 -134 14 -142Z', ART_TERRAIN.sun),
    filled('M2 -144C-38 -144 -64 -110 -55 -72C-45 -35 2 -23 32 -52C-4 -47 -29 -68 -28 -97C-27 -121 -15 -136 2 -144Z', ART_TERRAIN.sunLit),
    ...star(32, -116, 24, ART_TERRAIN.sunLit, ART_TERRAIN.sun),
    ...star(40, -74, 14, 'light', 'main'),
    filled(ellipsePath(-24, -12, 24, 13), 'main'),
    filled(ellipsePath(6, -16, 27, 17), 'light'),
    filled(ellipsePath(33, -10, 22, 12), 'main'),
  ],
}
