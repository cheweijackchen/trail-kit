/** The models of the camps and facilities icons; the tent, the hut and the mug are drawn already. */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '../noteStyle'
import { box, ellipsePath, filled, line, polygon, roundBox } from './shapes'
import type { ModelPaint, ModelShape } from './shapes'

/** A fire keeps its own colors, whatever the note's. */
const ART_FACILITIES = {
  flame: '#E8622C',
  flameShade: '#B8361F',
  flameInner: '#FFC93C',
} as const

/** A slab seen from the upper left: its side, `dx` to the right and `dy` up, behind its face. */
const slab = (d: string, side: ModelPaint, face: ModelPaint): ModelShape[] => [
  {
    d,
    fill: side,
    stroke: side,
    width: 10,
  },
  filled(d, face),
]

/** A log lying from one end to the other, with its cut face at the second. */
const log = (x1: number, y1: number, x2: number, y2: number, bark: ModelPaint): ModelShape[] => [
  line(`M${x1} ${y1}L${x2} ${y2}`, bark, 18),
  filled(ellipsePath(x2, y2, 8, 9), ART.wallShade),
  filled(ellipsePath(x2, y2, 3.5, 4), ART.door),
]

/** A line with a white rim, for steam that shows on any map. */
const rimmed = (d: string, stroke: ModelPaint, width: number): ModelShape[] => [
  line(d, NOTE_WHITE, width + 7),
  line(d, stroke, width),
]

/** White steam over a gray edge, so it also shows on a light map. */
const steam = (d: string, width: number): ModelShape[] => [
  line(d, ART.steel, width + 5),
  line(d, NOTE_WHITE, width),
]

export const FACILITIES_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'campfire': [
    filled(ellipsePath(-40, -12, 13, 9), ART.rockBack),
    filled(ellipsePath(42, -13, 13, 9), ART.rockShade),
    ...log(36, -34, -36, -12, ART.wood),
    ...log(-36, -34, 36, -12, ART.trunk),
    filled('M4 -136C10 -110 42 -92 38 -58C36 -34 20 -22 0 -22C-22 -22 -38 -36 -38 -58C-38 -76 -28 -88 -18 -96C-18 -84 -14 -76 -6 -74C-18 -98 -10 -122 4 -136Z', ART_FACILITIES.flame),
    filled('M4 -136C10 -110 42 -92 38 -58C36 -34 20 -22 0 -22C18 -34 24 -56 16 -76C8 -96 0 -112 4 -136Z', ART_FACILITIES.flameShade),
    filled('M2 -88C6 -72 22 -62 20 -44C19 -30 10 -24 -1 -24C-13 -24 -21 -32 -20 -45C-19 -60 -2 -68 2 -88Z', ART_FACILITIES.flameInner),
    filled(ellipsePath(-1, -38, 9, 12), NOTE_WHITE),
    filled(ellipsePath(-16, -5, 12, 8), ART.rock),
    filled(ellipsePath(10, -2, 13, 8), ART.rockBack),
  ],
  'bed': [
    // the headboard
    polygon('-46,-114 -32,-122 -32,-34 -46,-26', ART.door),
    polygon('-58,-108 -46,-114 -46,-2 -58,-8', ART.woodLight),
    polygon('-58,-108 -44,-116 -32,-122 -46,-114', ART.wallShade),
    // the mattress and the pillow
    polygon('-46,-58 -14,-78 58,-52 28,-30', NOTE_WHITE),
    polygon('-46,-58 28,-30 28,-12 -46,-40', ART.wall),
    polygon('-46,-40 28,-12 28,-2 -46,-30', ART.wood),
    filled('M-42 -64Q-44 -82 -28 -84L-8 -76Q2 -69 -8 -60L-18 -56Q-42 -54 -42 -64Z', ART.snowShade),
    filled('M-42 -68Q-42 -86 -26 -86L-8 -79Q2 -72 -10 -65L-20 -62Q-42 -60 -42 -68Z', NOTE_WHITE),
    // the blanket
    polygon('-18,-49 14,-70 58,-52 28,-30', 'light'),
    polygon('-18,-49 28,-30 28,-8 -18,-28', 'main'),
    polygon('28,-30 58,-52 58,-24 28,-2', 'dark'),
    line('M-18 -49L14 -70', NOTE_WHITE, 8),
    // the footboard
    polygon('28,-38 58,-60 62,-57 32,-35', ART.wallShade),
    polygon('28,-38 32,-35 32,4 28,2', ART.woodLight),
    polygon('32,-35 62,-57 62,-18 32,4', ART.door),
    ...rimmed('M2 -122H18L2 -104H18', 'dark', 6),
    ...rimmed('M32 -144H46L32 -129H46', 'dark', 5),
  ],
  'toilet-paper': [
    // a portable toilet
    polygon('22,-116 46,-128 46,-18 22,-4', 'dark'),
    filled(box(-40, -116, 62, 112), 'main'),
    polygon('-46,-116 -20,-134 52,-134 28,-116', NOTE_WHITE),
    polygon('28,-116 52,-134 52,-126 28,-108', ART.snowShade),
    filled(box(-46, -116, 74, 8), NOTE_WHITE),
    filled(box(26, -150, 9, 18), ART.steelEdge),
    filled(roundBox(-31, -98, 44, 40, 5), NOTE_WHITE),
    filled(ellipsePath(-20, -89, 5), NOTE_INK),
    filled('M-25 -82H-15Q-13 -82 -13 -79V-71H-16V-62H-24V-71H-27V-79Q-27 -82 -25 -82Z', NOTE_INK),
    filled(ellipsePath(2, -89, 5), NOTE_INK),
    filled('M-1 -82H5L11 -69H7V-62H-3V-69H-7Z', NOTE_INK),
    line('M-9 -94V-62', NOTE_INK, 2.5),
    filled(ellipsePath(12, -42, 4.5), ART.window),
  ],
  'bath': [
    // a rock pool under the three curls of steam of a hot spring
    filled('M-54 -30V-18A54 22 0 0 0 54 -18V-30Z', ART.rockShade),
    filled(ellipsePath(0, -30, 54, 22), ART.rock),
    filled(ellipsePath(0, -30, 42, 15), ART.water),
    line(ellipsePath(0, -29, 25, 8), ART.waterRing, 3),
    ...steam('M-25 -44C-42 -60 -8 -74 -25 -94', 11),
    ...steam('M25 -44C8 -60 42 -74 25 -94', 11),
    ...steam('M0 -48C-22 -74 22 -98 0 -128', 12),
    filled(ellipsePath(-46, -24, 13, 11), ART.rockBack),
    filled(ellipsePath(-24, -11, 15, 11), ART.rock),
    filled(ellipsePath(5, -8, 16, 11), ART.rockBack),
    filled(ellipsePath(32, -12, 15, 12), ART.rockSide),
    filled(ellipsePath(49, -27, 11, 11), ART.rockShade),
  ],
  'tools-kitchen-2': [
    // a plate between a fork and a knife
    filled(ellipsePath(7, -66, 34, 40), ART.wallShade),
    filled(ellipsePath(1, -64, 34, 40), NOTE_WHITE),
    filled(ellipsePath(1, -64, 22, 27), ART.snowShade),
    filled(ellipsePath(3, -62, 19, 24), ART.cameraFace),
    ...slab('M-53 -132H-48V-106H-44V-132H-39V-106H-35V-132H-30V-96Q-30 -86 -37 -82V-12Q-41.5 -7 -46 -12V-82Q-53 -86 -53 -96Z', 'dark', 'main'),
    ...slab('M50 -134V-12Q46 -7 42 -12V-62H36V-100Q38 -126 50 -134Z', 'dark', 'main'),
  ],
  'soup': [
    // a bowl of noodles
    line('M2 -68L40 -134M16 -64L54 -124', ART.trunk, 7),
    filled('M-54 -62C-52 -28 -30 -12 -20 -10V-4A20 7 0 0 0 20 -4V-10C30 -12 52 -28 54 -62Z', 'main'),
    filled('M54 -62C52 -28 30 -12 20 -10V-4A20 7 0 0 1 4 2C20 -16 34 -36 34 -62Z', 'dark'),
    line('M-48 -44Q0 -22 48 -44', NOTE_WHITE, 7),
    filled(ellipsePath(0, -62, 54, 19), NOTE_WHITE),
    filled(ellipsePath(0, -61, 46, 14), ART.wallShade),
    line('M-32 -62q9 -9 18 0t18 0t18 0M-22 -55q9 -8 18 0t18 0', ART.window, 5),
    filled(ellipsePath(-20, -67, 13, 8), NOTE_WHITE),
    filled(ellipsePath(-20, -67, 6, 4), ART.window),
    ...rimmed('M-28 -90q-11 -11 0 -22t0 -22', 'light', 5),
    ...rimmed('M-4 -90q-11 -11 0 -22t0 -22', 'light', 5),
  ],
  'bottle': [
    filled('M-18 -122H14V-106Q34 -96 34 -76V-14A36 13 0 0 1 -38 -14V-76Q-38 -96 -18 -106Z', 'main'),
    filled('M6 -122H14V-106Q34 -96 34 -76V-14A36 13 0 0 1 8 -1.5V-80Q8 -100 6 -106Z', 'dark'),
    filled('M-38 -70V-34A36 11 0 0 0 34 -34V-70A36 11 0 0 1 -38 -70Z', NOTE_WHITE),
    filled('M8 -59.5V-23.5Q26 -26 34 -34V-70Q26 -62 8 -59.5Z', ART.snowShade),
    filled('M-13 -55Q-2 -43 -2 -37A11 10 0 0 1 -24 -37Q-24 -43 -13 -55Z', ART.water),
    line('M-27 -84V-76M-27 -22V-14', ART.gleam, 7),
    filled('M-22 -142V-122A20 7 0 0 0 18 -122V-142Z', ART.cameraSide),
    filled(ellipsePath(-2, -142, 20, 7), ART.chimney),
    line('M16 -138Q36 -136 28 -100', ART.cameraSide, 6),
  ],
  'shopping-cart': [
    line('M-32 -48L-26 -24H36', ART.steelEdge, 7),
    // the goods
    polygon('-30,-112 -6,-118 -2,-80 -26,-76', ART.wallShade),
    polygon('-30,-112 -20,-122 4,-128 -6,-118', ART.wall),
    filled(roundBox(4, -116, 16, 40, 4), ART.water),
    filled(box(7, -125, 10, 10), NOTE_WHITE),
    filled(ellipsePath(33, -90, 15), ART.window),
    // the basket
    polygon('-40,-88 -22,-100 58,-100 42,-88', 'dark'),
    polygon('42,-88 58,-100 46,-52 32,-38', 'dark'),
    polygon('-40,-88 42,-88 32,-38 -28,-38', 'main'),
    line('M-40 -88H42', 'light', 7),
    line('M-16 -76L-12 -49M5 -76V-49M26 -76L21 -49', NOTE_WHITE, 6),
    line('M-38 -86L-44 -108H-52', NOTE_INK, 7),
    filled(ellipsePath(-20, -13, 10), NOTE_INK),
    filled(ellipsePath(-20, -13, 3.5), ART.cameraFace),
    filled(ellipsePath(32, -13, 10), NOTE_INK),
    filled(ellipsePath(32, -13, 3.5), ART.cameraFace),
  ],
  'plug': [
    line('M0 -40C0 -4 -26 -2 -38 -10C-52 -20 -46 -34 -34 -32', NOTE_INK, 10),
    filled(box(-24, -150, 12, 40), ART.steel),
    filled(box(14, -150, 12, 40), ART.steel),
    filled(box(-17, -150, 5, 40), ART.steelEdge),
    filled(box(21, -150, 5, 40), ART.steelEdge),
    polygon('34,-112 48,-122 48,-82 34,-70', 'dark'),
    polygon('-38,-112 -24,-122 48,-122 34,-112', 'light'),
    filled('M-38 -112H34V-70Q32 -44 10 -38H-14Q-36 -44 -38 -70Z', 'main'),
    filled('M34 -70L48 -82Q46 -56 24 -48L10 -38Q32 -44 34 -70Z', 'dark'),
    filled(box(-13, -38, 22, 12), ART.cameraSide),
    {
      d: 'M6 -108L-20 -72H-4L-11 -44L18 -84H1Z',
      fill: ART.window,
      stroke: NOTE_INK,
      width: 3,
    },
  ],
  'trash': [
    filled('M-40 -96L-31 -14A31 12 0 0 0 31 -14L40 -96Z', 'main'),
    filled('M12 -96H40L31 -14A31 12 0 0 1 9 -2.5Z', 'dark'),
    line('M-22 -74L-18 -24M0 -72V-22', 'light', 8),
    line('M22 -74L18 -24', NOTE_INK, 4),
    filled('M-46 -108V-96A46 15 0 0 0 46 -96V-108Z', 'dark'),
    filled(ellipsePath(0, -108, 46, 15), 'light'),
    line('M-16 -110V-122Q-16 -128 -10 -128H10Q16 -128 16 -122V-110', ART.cameraSide, 8),
  ],
  'backpack': [
    line('M-11 -122Q-10 -142 4 -141Q17 -140 17 -122', ART.cameraSide, 7),
    // a sleeping mat rolled on top
    filled(roundBox(-44, -132, 92, 24, 11), ART.wall),
    filled(ellipsePath(41, -120, 8, 12), ART.wallShade),
    filled(ellipsePath(41, -120, 3, 5), ART.door),
    filled('M-42 -82Q-42 -114 -10 -114H14Q46 -114 46 -82V-18Q46 -4 32 -4H-28Q-42 -4 -42 -18Z', 'main'),
    filled('M14 -114Q46 -114 46 -82V-18Q46 -4 32 -4H20Q28 -8 28 -20V-84Q28 -108 14 -114Z', 'dark'),
    line('M-20 -131V-84M18 -131V-84', ART.woodLight, 8),
    filled('M-42 -82Q-42 -114 -10 -114H14Q30 -114 38 -105Q42 -78 28 -74H-30Q-42 -76 -42 -82Z', 'light'),
    line('M-20 -104V-60M18 -104V-60', ART.woodLight, 7),
    filled(box(-25, -72, 10, 8), ART.cameraSide),
    filled(box(13, -72, 10, 8), ART.cameraSide),
    filled(roundBox(-30, -54, 50, 42, 9), 'dark'),
    line('M-21 -42H11', NOTE_WHITE, 5),
    filled(roundBox(-52, -58, 14, 42, 6), ART.woodLight),
  ],
  'armchair': [
    // a wooden bench
    line('M-42 -102V-12M34 -90V0M54 -64V-16', ART.cameraSide, 9),
    polygon('-52,-118 46,-98 46,-80 -52,-100', 'main'),
    polygon('-52,-118 -44,-123 54,-103 46,-98', 'light'),
    polygon('46,-98 54,-103 54,-85 46,-80', 'dark'),
    polygon('-52,-92 46,-72 46,-58 -52,-78', 'main'),
    polygon('46,-72 54,-77 54,-63 46,-58', 'dark'),
    polygon('-56,-54 -36,-68 62,-48 42,-34', 'light'),
    line('M-46 -61L52 -41', 'dark', 3),
    polygon('-56,-54 42,-34 42,-22 -56,-42', 'main'),
    polygon('42,-34 62,-48 62,-36 42,-22', 'dark'),
    line('M-46 -42V-14M32 -25V0', ART.door, 10),
  ],
  'info-circle': [
    filled(box(-8, -52, 16, 46), ART.wood),
    filled(box(1, -52, 7, 46), ART.door),
    filled(ellipsePath(9, -96, 48), 'dark'),
    filled(ellipsePath(0, -94, 48), 'main'),
    line(ellipsePath(0, -94, 39), NOTE_WHITE, 5),
    filled(ellipsePath(0, -116, 8.5), NOTE_WHITE),
    filled('M-13 -103H7V-75H14V-64H-14V-75H-7V-92H-13Z', NOTE_WHITE),
  ],
  'signature': [
    // a clipboard being signed
    ...slab(roundBox(-46, -122, 76, 118, 8), 'dark', 'main'),
    filled(box(-36, -110, 56, 94), NOTE_WHITE),
    line('M-27 -90H10M-27 -74H10M-27 -58H-4', ART.steel, 5),
    line('M-30 -28C-22 -44 -14 -46 -17 -36C-20 -24 -10 -26 -5 -38C-4 -24 3 -28 12 -34', NOTE_INK, 4),
    filled(roundBox(-24, -132, 32, 22, 5), ART.steel),
    filled(box(-24, -118, 32, 8), ART.steelEdge),
    polygon('12,-36 17,-52 26,-47', ART.wall),
    polygon('12,-36 14,-43 18,-41', NOTE_INK),
    line('M22 -50L50 -100', NOTE_INK, 18),
    line('M22 -50L50 -100', ART.window, 11),
    line('M47 -95L51 -102', 'dark', 11),
  ],
  'ticket': [
    // two tickets, the back one peeking out
    polygon('-38,-124 44,-140 58,-62 -24,-46', ART.wall),
    ...slab('M-54 -104H48V-78A13 13 0 0 0 48 -52V-18H-54V-52A13 13 0 0 0 -54 -78Z', 'dark', 'main'),
    filled(box(-54, -18, 102, 8), 'dark'),
    line('M20 -98V-90M20 -80V-72M20 -62V-54M20 -44V-36M20 -30V-24', NOTE_WHITE, 5),
    polygon('-37,-36 -18,-74 -8,-56 -2,-64 13,-36', NOTE_WHITE),
    filled(ellipsePath(2, -83, 7), ART.window),
    line('M31 -88H38M31 -34H38', NOTE_WHITE, 5),
  ],
}
