/** Models of the 'safety' icons (the warning triangle already has one). */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '../noteStyle'
import { box, ellipsePath, filled, line, type ModelPaint, type ModelShape, outlined, type Point, polygon, roundBox, slab, wheel } from './shapes'

/** Colors that mean something by themselves. */
const ART_SAFETY = {
  beacon: '#E23B2E',
  plaster: '#EDBD8C',
  plasterShade: '#C08C5C',
  plasterPad: '#F8E4C6',
} as const

const path = (points: readonly Point[]) => `M${points.map(([x, y]) => `${x} ${y}`).join(' L')}Z`

/**
 * A thick board: the faces seen along the depth (`dx`, `dy`), then the front. The points go clockwise on screen;
 * faces looking up are lit, the others shaded.
 */
function prism(points: readonly Point[], [dx, dy]: Point, front: ModelPaint, side: ModelPaint, top: ModelPaint) {
  const faces = points.flatMap(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length]
    const [nx, ny] = [y2 - y1, x1 - x2]
    if ((nx * dx) + (ny * dy) <= 0) {
      return []
    }
    return [filled(path([[x1, y1], [x2, y2], [x2 + dx, y2 + dy], [x1 + dx, y1 + dy]]), -ny > Math.abs(nx) ? top : side)]
  })
  return [...faces, filled(path(points), front)]
}

/** A point `u` along and `v` across the plaster, which leans 40 degrees, as `x y`. */
const lean = (u: number, v: number) => {
  const [cos, sin] = [Math.cos((-40 * Math.PI) / 180), Math.sin((-40 * Math.PI) / 180)]
  return `${((u * cos) - (v * sin)).toFixed(1)} ${(-63 + (u * sin) + (v * cos)).toFixed(1)}`
}

/** A part of the plaster from `from` to `to` along it, rounded at its ends by `r`. */
const strip = (from: number, to: number, half: number, r: number) => `M${lean(from + r, -half)}L${lean(to - r, -half)}`
  + `Q${lean(to, -half)} ${lean(to, -half + r)}L${lean(to, half - r)}Q${lean(to, half)} ${lean(to - r, half)}`
  + `L${lean(from + r, half)}Q${lean(from, half)} ${lean(from, half - r)}L${lean(from, -half + r)}Q${lean(from, -half)} ${lean(from + r, -half)}Z`

export const SAFETY_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'first-aid-kit': [
    line('M-22 -86V-98Q-22 -106 -14 -106H10Q18 -106 18 -98V-86', NOTE_INK, 9),
    ...prism([[-50, -86], [36, -86], [36, -8], [-50, -8]], [18, -11], 'main', 'dark', 'light'),
    filled(box(-50, -70, 86, 4), 'dark'),
    filled('M-17 -62H3V-48H17V-28H3V-14H-17V-28H-31V-48H-17Z', NOTE_WHITE),
    filled(box(-38, -74, 9, 12), ART.steel),
    filled(box(15, -74, 9, 12), ART.steel),
  ],
  'stairs-up': [
    ...prism(
      [[-50, -30], [-23, -30], [-23, -54], [4, -54], [4, -78], [31, -78], [31, -6], [-50, -6]],
      [22, -13], 'main', 'dark', 'light',
    ),
    ...prism(
      [[-34, -140], [-10, -114], [-24, -114], [-24, -74], [-44, -74], [-44, -114], [-58, -114]].map(([x, y]) => [x + 4, y] as const),
      [9, -6], NOTE_WHITE, ART.snowShade, ART.snowShade,
    ),
    line('M-30 -140L-6 -114H-20V-74H-40V-114H-54Z', NOTE_INK, 3),
  ],
  'stairs-down': [
    ...prism(
      [[-50, -78], [-23, -78], [-23, -54], [4, -54], [4, -30], [31, -30], [31, -6], [-50, -6]],
      [22, -13], 'main', 'dark', 'light',
    ),
    ...prism(
      [[14, -130], [34, -130], [34, -90], [48, -90], [24, -62], [0, -90], [14, -90]],
      [9, -6], NOTE_WHITE, ART.snowShade, ART.snowShade,
    ),
    line('M14 -130H34V-90H48L24 -62L0 -90H14Z', NOTE_INK, 3),
  ],
  'ladder': [
    polygon('-48,-10 -36,-92 -6,-118 8,-6', ART.rock),
    polygon('-6,-118 30,-104 52,-12 8,-6', ART.rockSide),
    polygon('-36,-92 -6,-118 30,-104 4,-92', ART.rockBack),
    line('M-22 2L4 -138M20 2L42 -138', 'dark', 11),
    line('M-17 -20H20M-12 -46H24M-7 -72H29M-2 -98H33M3 -124H38', ART.woodLight, 8),
    line('M-26 0L0 -140M16 0L38 -140', 'main', 9),
  ],
  'building-bridge': [
    filled(ellipsePath(0, -6, 50, 17), ART.water),
    line(ellipsePath(4, -4, 26, 7), ART.waterRing, 2.5),
    // Far pylons and cable.
    filled(box(-29, -122, 10, 84), 'dark'),
    filled(box(39, -122, 10, 84), 'dark'),
    line('M-56 -66L-24 -116Q10 -46 44 -116L56 -84', NOTE_INK, 4),
    // Deck.
    polygon('-54,-42 -38,-58 56,-58 44,-42', ART.woodLight),
    polygon('-54,-42 44,-42 44,-32 -54,-32', ART.wood),
    polygon('44,-42 56,-58 56,-48 44,-32', ART.trunk),
    line('M-32 -43L-20 -57M-10 -43L2 -57M12 -43L24 -57', ART.wood, 2.5),
    // Near pylons and cable.
    ...prism([[-44, -110], [-32, -110], [-32, -6], [-44, -6]], [6, -4], 'main', 'dark', 'light'),
    ...prism([[24, -110], [36, -110], [36, -6], [24, -6]], [6, -4], 'main', 'dark', 'light'),
    line('M-56 -48L-38 -106Q-4 -26 30 -106L50 -44', NOTE_INK, 5.5),
    line('M-56 -48L-38 -106Q-4 -26 30 -106L50 -44', ART.cream, 2),
    line('M-22 -84V-42M-5 -67V-42M13 -80V-42', NOTE_INK, 3.5),
  ],
  'barrier-block': [
    ...prism([[-38, -50], [-26, -50], [-26, -2], [-38, -2]], [8, -5], ART.steel, ART.steelEdge, ART.steel),
    ...prism([[24, -50], [36, -50], [36, -2], [24, -2]], [8, -5], ART.steel, ART.steelEdge, ART.steel),
    ...prism([[-55, -94], [45, -94], [45, -44], [-55, -44]], [12, -8], NOTE_WHITE, ART.snowShade, ART.snowShade),
    polygon('-55,-72 -33,-94 -11,-94 -55,-50', 'main'),
    polygon('-39,-44 11,-94 33,-94 -17,-44', 'main'),
    polygon('5,-44 45,-84 45,-62 27,-44', 'main'),
    line(box(-55, -94, 100, 50), NOTE_INK, 3),
    filled(box(-10, -106, 20, 10), NOTE_INK),
    outlined('M-13 -106A13 15 0 0 1 13 -106Z', ART.window),
  ],
  'arrow-fork': [
    ...prism([[-6, -128], [6, -128], [6, -6], [-6, -6]], [7, -4], ART.woodLight, ART.wood, ART.woodLight),
    ...prism([[-30, -130], [30, -130], [30, -94], [-30, -94], [-54, -112]], [8, -6], 'main', 'dark', 'light'),
    line('M20 -112H-30M-20 -122L-32 -112L-20 -102', NOTE_WHITE, 6),
    ...prism([[-28, -80], [28, -80], [50, -62], [28, -44], [-28, -44]], [8, -6], 'main', 'dark', 'light'),
    line('M-18 -62H30M20 -72L32 -62L20 -52', NOTE_WHITE, 6),
  ],
  'arrow-back-up': [
    line('M39 -13V-82A33 33 0 0 0 -27 -82V-62', 'dark', 25),
    polygon('-53,-69 9,-69 -22,-30', 'dark'),
    line('M35 -10V-79A33 33 0 0 0 -31 -79V-59', 'dark', 25),
    line('M31 -7V-76A33 33 0 0 0 -35 -76V-56', 'main', 25),
    polygon('-59,-62 -11,-62 -35,-26', 'main'),
    line('M25 -16V-76A27 27 0 0 0 -23 -90', 'light', 5),
  ],
  'signal-4g': [
    ...prism([[-5, -52], [5, -52], [5, -6], [-5, -6]], [7, -4], ART.woodLight, ART.wood, ART.woodLight),
    ...prism([[-53, -112], [41, -112], [41, -46], [-53, -46]], [13, -9], 'main', 'dark', 'light'),
    // "4G"
    line('M-20 -56V-102L-43 -71H-10', NOTE_WHITE, 9),
    line('M31 -94Q25 -102 16 -101Q3 -99 3 -79Q3 -58 17 -58Q29 -58 30 -65V-78H18', NOTE_WHITE, 9),
    line('M-14 -128Q0 -140 14 -128', NOTE_INK, 11),
    line('M-14 -128Q0 -140 14 -128', NOTE_WHITE, 5),
    line('M-27 -138Q0 -164 27 -138', NOTE_INK, 11),
    line('M-27 -138Q0 -164 27 -138', NOTE_WHITE, 5),
  ],
  'antenna-bars-off': [
    ...[[-50, 32], [-24, 54], [2, 78], [28, 102]].flatMap(([x, height]) => [
      ...prism(
        [[x, -8 - height], [x + 17, -8 - height], [x + 17, -8], [x, -8]],
        [9, -6], ART.snowShade, ART.rockShade, NOTE_WHITE,
      ),
      line(box(x, -8 - height, 17, height), ART.rockShade, 2),
    ]),
    line('M-40 -112L44 -14', NOTE_WHITE, 23),
    line('M-36 -114L48 -16', 'dark', 14),
    line('M-40 -112L44 -14', 'main', 14),
  ],
  'lifebuoy': [
    line(ellipsePath(8, -67, 39), 'dark', 28),
    line(ellipsePath(0, -62, 39), NOTE_WHITE, 28),
    line('M-33.8 -81.5A39 39 0 0 1 -19.5 -95.8', 'main', 28),
    line('M19.5 -95.8A39 39 0 0 1 33.8 -81.5', 'main', 28),
    line('M33.8 -42.5A39 39 0 0 1 19.5 -28.2', 'main', 28),
    line('M-19.5 -28.2A39 39 0 0 1 -33.8 -42.5', 'main', 28),
    line(ellipsePath(0, -62, 53), NOTE_INK, 2.5),
    line(ellipsePath(0, -62, 25), NOTE_INK, 2.5),
  ],
  'phone': [
    ...prism([[-30, -68], [26, -68], [44, -8], [-48, -8]], [14, -9], 'main', 'dark', 'light'),
    outlined(ellipsePath(-2, -36, 22), NOTE_WHITE),
    filled([[-2, -50], [10, -43], [10, -29], [-2, -22], [-14, -29], [-14, -43]]
      .map(([x, y]) => ellipsePath(x, y, 3.5)).join(''), NOTE_INK),
    filled(box(-22, -80, 10, 14), 'dark'),
    filled(box(12, -80, 10, 14), 'dark'),
    line('M-38 -86Q-36 -108 0 -108Q36 -108 40 -86', 'dark', 17),
    line('M-42 -84Q-40 -104 -4 -104Q32 -104 36 -84', 'main', 15),
    ...[[-42, -82], [36, -82]].flatMap(([x, y]) => [
      filled(ellipsePath(x + 4, y - 3, 17, 13), 'dark'),
      filled(ellipsePath(x, y, 17, 13), 'main'),
    ]),
    line('M-32 -96Q-20 -102 -4 -102', 'light', 4),
  ],
  'helmet': [
    line('M-34 -44Q-30 -8 -4 -8Q18 -10 30 -44', NOTE_INK, 6),
    filled(box(-12, -15, 16, 12), ART.steel),
    filled('M-52 -44C-52 -100 -28 -124 2 -124C36 -124 56 -96 56 -50Q4 -26 -52 -44Z', 'main'),
    filled('M2 -124C36 -124 56 -96 56 -50Q40 -42 22 -39C36 -74 30 -108 2 -124Z', 'dark'),
    line('M-38 -74Q-34 -100 -14 -112', 'light', 8),
    line('M-20 -76L-12 -98M-2 -74L2 -100M16 -76L14 -96', NOTE_INK, 8),
    line('M-52 -44Q4 -24 56 -50', NOTE_WHITE, 9),
  ],
  'route': [
    polygon('-55,-112 -20,-96 -20,-4 -55,-20', ART.cream),
    polygon('-20,-96 18,-114 18,-22 -20,-4', ART.wallShade),
    polygon('18,-114 55,-98 55,-6 18,-22', ART.cream),
    polygon('-55,-82 -20,-56 -20,-30 -55,-48', ART.grassLight),
    polygon('18,-60 55,-70 55,-40 18,-46', ART.grassLight),
    line('M-55 -112L-20 -96L18 -114L55 -98V-6L18 -22L-20 -4L-55 -20Z', ART.wood, 3),
    {
      d: 'M-40 -34C-38 -62 -4 -38 0 -62S30 -48 36 -82',
      stroke: NOTE_INK,
      width: 6,
    },
    outlined(ellipsePath(-40, -34, 8), NOTE_WHITE, 4),
    filled('M36 -80C30 -96 18 -103 18 -118A18 18 0 0 1 54 -118C54 -103 42 -96 36 -80Z', 'main'),
    filled('M36 -136A18 18 0 0 1 54 -118C54 -103 42 -96 36 -80C44 -102 48 -124 36 -136Z', 'dark'),
    filled(ellipsePath(36, -118, 7), NOTE_WHITE),
  ],
  'skull': [
    line('M-44 -14L44 -54M-44 -54L44 -14', 'dark', 14),
    filled([[-46, -19], [-48, -8], [44, -59], [48, -48], [-46, -59], [-48, -49], [44, -9], [48, -19]]
      .map(([x, y]) => ellipsePath(x, y, 9)).join(''), 'main'),
    line('M-44 -14L44 -54M-44 -54L44 -14', 'main', 13),
    outlined('M0 -128C28 -128 46 -108 46 -84C46 -70 40 -60 30 -55V-38Q30 -30 22 -30H-22Q-30 -30 -30 -38V-55C-40 -60 -46 -70 -46 -84C-46 -108 -28 -128 0 -128Z', NOTE_WHITE, 3),
    filled('M14 -125C34 -119 45 -104 45 -84C45 -70 39 -60 29 -55V-38Q29 -31 21 -31H8C22 -54 34 -96 14 -125Z', ART.snowShade),
    filled(ellipsePath(-18, -80, 13, 15, -12), NOTE_INK),
    filled(ellipsePath(18, -80, 13, 15, 12), NOTE_INK),
    filled('M0 -67L8 -53H-8Z', NOTE_INK),
    line('M-11 -44V-31M2 -44V-31M15 -44V-31', NOTE_INK, 3.5),
  ],
  'sos': [
    // a sign with a flashing lamp
    filled(box(-8, -52, 16, 48), ART.wood),
    filled(box(1, -52, 7, 48), ART.door),
    ...slab(roundBox(-55, -114, 104, 68, 10), 'dark', 'main'),
    line('M-27 -96C-34 -103 -47 -100 -46 -90C-45 -80 -28 -82 -28 -70C-28 -60 -41 -58 -48 -65', NOTE_WHITE, 9),
    line(ellipsePath(-3, -80, 11, 18), NOTE_WHITE, 9),
    line('M42 -96C35 -103 22 -100 23 -90C24 -80 41 -82 41 -70C41 -60 28 -58 21 -65', NOTE_WHITE, 9),
    filled('M-16 -121V-130Q-16 -144 0 -144Q16 -144 16 -130V-121Z', ART_SAFETY.beacon),
    filled(box(-21, -123, 42, 8), ART.cameraSide),
    line('M-7 -131Q-6 -137 0 -138', ART.shine, 4),
    line('M-27 -134L-40 -138M-22 -144L-30 -151M27 -134L40 -138M22 -144L30 -151', ART.window, 5),
  ],
  'bandage': [
    // an adhesive plaster
    {
      d: strip(-60, 60, 24, 23),
      fill: ART_SAFETY.plasterShade,
      stroke: ART_SAFETY.plasterShade,
      width: 10,
    },
    filled(strip(-60, 60, 24, 23), ART_SAFETY.plaster),
    filled(strip(-23, 23, 24, 2), ART_SAFETY.plasterPad),
    filled([[-45, -9], [-45, 9], [-34, 0], [34, 0], [45, -9], [45, 9]]
      .map(([u, v]) => `M${lean(u - 3, v)}A3 3 0 0 1 ${lean(u + 3, v)}A3 3 0 0 1 ${lean(u - 3, v)}Z`).join(''), ART_SAFETY.plasterShade),
    line(`M${lean(-12, 0)}L${lean(12, 0)}M${lean(0, -12)}L${lean(0, 12)}`, 'main', 10),
  ],
  'fence': [
    // two rails behind four pickets
    ...slab('M-55 -82H52V-70H-55ZM-55 -40H52V-28H-55Z', ART.door, ART.woodLight),
    ...[-45, -9, 27].flatMap(x => [
      ...slab(`M${x} -8V-100L${x + 9} -116L${x + 18} -100V-8Z`, 'dark', 'main'),
      line(`M${x + 4} -96V-18`, 'light', 4),
      filled(ellipsePath(x + 9, -76, 2.8), NOTE_INK),
      filled(ellipsePath(x + 9, -34, 2.8), NOTE_INK),
    ]),
  ],
  'ambulance': [
    // the back, its side and top
    polygon('-14,-112 -2,-124 62,-124 50,-112', NOTE_WHITE),
    polygon('50,-112 62,-124 62,-34 50,-22', ART.steel),
    // the cab in front of it
    polygon('-44,-82 -34,-92 -14,-92 -14,-82', ART.cameraFace),
    filled('M-14 -82H-44L-56 -52V-22H-14Z', NOTE_WHITE),
    polygon('-40,-75 -21,-75 -21,-52 -49,-52', ART.lensDeep),
    line('M-38 -58L-30 -69', ART.lens, 4),
    filled(box(-14, -112, 64, 90), NOTE_WHITE),
    filled(box(-56, -44, 106, 11), 'main'),
    polygon('50,-44 62,-56 62,-45 50,-33', 'dark'),
    filled('M10 -102H26V-88H40V-72H26V-58H10V-72H-4V-88H10Z', 'main'),
    filled(box(-56, -26, 106, 8), ART.steelEdge),
    filled(roundBox(-58, -46, 9, 11, 3), ART.window),
    // the lamps on the roof
    filled('M-6 -116V-126Q-6 -134 4 -134H6V-116Z', ART_SAFETY.beacon),
    filled('M6 -134H8Q18 -134 18 -126V-116H6Z', ART.lensDeep),
    line('M-14 -134L-23 -141M6 -142V-151M26 -134L35 -141', ART.window, 4.5),
    ...wheel(-33, -18, 14),
    ...wheel(29, -18, 14),
  ],
}
