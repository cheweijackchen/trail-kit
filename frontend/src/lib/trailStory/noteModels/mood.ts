/** Models of the activities and moods. */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '../noteStyle'
import { box, corners, ellipsePath, extrude, filled, line, MODEL_COLORS, type ModelShape, polygon, round, roundBox } from './shapes'

const ART_MOOD = {
  gold: MODEL_COLORS.gold,
  goldShade: MODEL_COLORS.goldShade,
  flameCore: '#FFE08A',
  flameMid: '#F59B36',
  flameOuter: '#E45A2B',
  flameShade: '#A52F1E',
  goldLight: MODEL_COLORS.goldLight,
  paper: MODEL_COLORS.paper,
  paperShade: '#D9CDB0',
  tear: '#8FD0EA',
  red: '#D9604C',
  blue: '#4F87A8',
} as const

const HEART = 'M0 -16C-22 -34 -54 -56 -54 -90C-54 -124 -14 -134 0 -106C14 -134 54 -124 54 -90C54 -56 22 -34 0 -16Z'
const BOLT = 'M2 -146L-46 -68L-12 -68L-26 -8L44 -90L8 -90L34 -146Z'
const BUBBLE = 'M-56 -112C-56 -126 -46 -136 -32 -136L24 -136C38 -136 48 -126 48 -112L48 -68C48 -54 38 -44 24 -44L-8 -44L-38 -10L-34 -44C-48 -46 -56 -55 -56 -68Z'
const FLAME = 'M2 -148C10 -118 46 -100 46 -58C46 -26 26 -8 0 -8C-28 -8 -48 -28 -48 -56C-48 -76 -36 -94 -26 -102C-24 -88 -20 -80 -12 -76C-20 -104 -12 -130 2 -148Z'
const ONE = 'M-30 -110L-2 -140L22 -140L22 -38L-6 -38L-6 -100L-20 -86Z'

/** A ball with a face, on the base. */
const ball = (): ModelShape[] => [
  filled(ellipsePath(4, -10, 40, 12), ART.softShadow),
  filled(ellipsePath(0, -64, 56), 'main'),
  filled('M20 -116A56 56 0 1 1 -46 -32A66 66 0 0 0 20 -116Z', 'dark'),
  filled(ellipsePath(-27, -101, 12, 7, -38), ART.shine),
]

/** A game piece standing at (`x`, `y`). */
const meeple = (x: number, y: number, size: number, paint: string, shade: string): ModelShape[] => [
  filled(`M${x - (27 * size)} ${y}C${x - (27 * size)} ${y - (66 * size)} ${x + (27 * size)} ${y - (66 * size)} ${x + (27 * size)} ${y}`
    + `C${x + (14 * size)} ${y + (9 * size)} ${x - (14 * size)} ${y + (9 * size)} ${x - (27 * size)} ${y}Z`, paint),
  filled(`M${x} ${y - (49 * size)}C${x + (18 * size)} ${y - (47 * size)} ${x + (27 * size)} ${y - (28 * size)} ${x + (27 * size)} ${y}`
    + `C${x + (20 * size)} ${y + (5 * size)} ${x + (12 * size)} ${y + (6 * size)} ${x + (4 * size)} ${y + (7 * size)}Z`, shade),
  filled(ellipsePath(x, y - (63 * size), 20 * size), paint),
  filled(ellipsePath(x - (6 * size), y - (69 * size), 6 * size, 4 * size, -35), ART.shine),
]

export const MOOD_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'heart': [
    filled(ellipsePath(4, -9, 24, 8), ART.softShadow),
    filled(extrude(corners(HEART), 12, -7), 'dark'),
    filled(HEART, 'main'),
    filled(ellipsePath(-30, -103, 13, 9, -40), ART.shine),
  ],
  'mood-smile': [
    ...ball(),
    line('M-29 -74Q-21 -88 -13 -74M7 -74Q15 -88 23 -74', NOTE_INK, 7),
    filled('M-34 -57H28C26 -34 12 -24 -3 -24S-32 -34 -34 -57Z', NOTE_INK),
    filled('M-30 -57H24L21 -49H-27Z', NOTE_WHITE),
  ],
  'mood-sad': [
    ...ball(),
    line('M-33 -84L-14 -93M27 -84L8 -93', NOTE_INK, 6),
    filled(ellipsePath(-21, -71, 7, 8), NOTE_INK),
    filled(ellipsePath(15, -71, 7, 8), NOTE_INK),
    line('M-25 -30Q-3 -56 19 -30', NOTE_INK, 8),
    filled('M-30 -61C-28 -52 -17 -46 -18 -36C-19 -24 -40 -24 -41 -36C-42 -46 -32 -52 -30 -61Z', ART_MOOD.tear),
  ],
  'trophy': [
    filled(roundBox(-31, -28, 62, 24, 3), 'main'),
    filled(box(8, -28, 23, 24), 'dark'),
    filled(box(-13, -22, 20, 10), ART_MOOD.gold),
    polygon('-8,-64 8,-64 14,-28 -14,-28', ART_MOOD.goldShade),
    line('M-36 -124C-62 -126 -60 -84 -26 -80', ART_MOOD.gold, 10),
    line('M36 -124C62 -126 60 -84 26 -80', ART_MOOD.goldShade, 10),
    filled('M-40 -134C-40 -84 -24 -60 0 -60S40 -84 40 -134Z', ART_MOOD.gold),
    filled('M12 -134H40C40 -84 24 -60 0 -60C20 -76 20 -108 12 -134Z', ART_MOOD.goldShade),
    filled(ellipsePath(0, -134, 40, 11), ART_MOOD.goldLight),
    filled(ellipsePath(0, -134, 32, 7), ART_MOOD.goldShade),
    polygon('-10,-114 -5,-103 7,-102 -2,-94 1,-82 -10,-88 -21,-82 -18,-94 -27,-102 -15,-103', NOTE_WHITE),
  ],
  'medal': [
    polygon('-44,-146 -16,-146 14,-86 -12,-74', 'main'),
    polygon('44,-146 16,-146 -14,-86 12,-74', 'dark'),
    filled(extrude(round(0, -47, 43), 8, -4), ART_MOOD.goldShade),
    filled(ellipsePath(0, -47, 43), ART_MOOD.gold),
    filled(ellipsePath(0, -47, 31), ART_MOOD.goldShade),
    filled(ellipsePath(1.5, -45.5, 28), ART_MOOD.gold),
    polygon('0,-71 7,-56 23,-54 11,-43 14,-27 0,-35 -14,-27 -11,-43 -23,-54 -7,-56', ART.cream),
    line('M-33 -60Q-27 -78 -10 -85', ART.shine, 5),
  ],
  // A party popper.
  'confetti': [
    polygon('-52,-12 -30,-90 26,-42', 'main'),
    polygon('-52,-12 26,-42 6,-58', 'dark'),
    line('M-44 -40L-22 -21M-36 -68L2 -33', ART.cream, 8),
    filled(ellipsePath(-2, -66, 37, 13, 40), NOTE_INK),
    line('M0 -76C-6 -96 14 -104 6 -122S8 -140 16 -146', ART_MOOD.gold, 8),
    line('M14 -68C30 -90 36 -70 56 -90', ART_MOOD.blue, 8),
    polygon('-30,-128 -15,-134 -10,-119 -25,-113', ART_MOOD.red),
    polygon('38,-134 54,-128 46,-112', 'light'),
    polygon('34,-58 50,-60 52,-45 37,-43', ART_MOOD.gold),
    filled(ellipsePath(-6, -100, 7), ART_MOOD.blue),
    filled(ellipsePath(32, -106, 8), 'main'),
    filled(ellipsePath(-42, -104, 6), ART_MOOD.gold),
  ],
  // Three game pieces, the one in front rimmed to stand out from the others.
  'users': [
    ...meeple(-34, -30, 0.95, 'light', 'main'),
    ...meeple(36, -30, 0.95, 'light', 'main'),
    filled(ellipsePath(3, -5, 34, 10), ART.softShadow),
    line('M-31 -8C-31 -84 31 -84 31 -8C16 3 -16 3 -31 -8Z', ART.cream, 7),
    line(ellipsePath(0, -82, 23), ART.cream, 7),
    ...meeple(0, -8, 1.15, 'main', 'dark'),
  ],
  // An alarm clock.
  'clock': [
    line('M-30 -30L-42 -6M30 -30L42 -6', NOTE_INK, 10),
    line('M0 -116V-134M-16 -136H16', NOTE_INK, 7),
    filled('M-55 -102C-64 -128 -34 -148 -15 -130Z', 'main'),
    filled('M55 -102C64 -128 34 -148 15 -130Z', 'dark'),
    filled(extrude(round(0, -66, 52), 9, -5), 'dark'),
    filled(ellipsePath(0, -66, 52), 'main'),
    filled(ellipsePath(0, -66, 40), ART_MOOD.paper),
    line('M0 -100V-93M34 -66H27M0 -32V-39M-34 -66H-27', NOTE_INK, 5),
    line('M0 -90V-66L19 -55', NOTE_INK, 8),
    filled(ellipsePath(0, -66, 6), ART_MOOD.red),
  ],
  'stopwatch': [
    filled(box(-7, -138, 14, 22), ART.steelEdge),
    filled(roundBox(-18, -150, 36, 17, 5), 'main'),
    line('M36 -110L47 -121', ART.steelEdge, 15),
    filled(extrude(round(0, -63, 55), 10, -5), 'dark'),
    filled(ellipsePath(0, -63, 55), 'main'),
    filled(ellipsePath(0, -63, 43), ART_MOOD.paper),
    filled('M0 -63V-100A37 37 0 0 1 32 -44.5Z', ART_MOOD.red),
    line('M0 -102V-96M39 -63H33M0 -24V-30M-39 -63H-33', NOTE_INK, 5),
    line('M0 -63L27 -47', NOTE_INK, 6),
    filled(ellipsePath(0, -63, 7), NOTE_INK),
  ],
  'bolt': [
    filled(ellipsePath(-10, -7, 28, 9), ART.softShadow),
    filled(extrude(corners(BOLT), 12, -7), 'dark'),
    filled(BOLT, 'main'),
    line('M5 -137L-30 -80', ART.shine, 7),
  ],
  'flame': [
    filled(ellipsePath(0, -8, 48, 15), ART.softShadow),
    filled(extrude(corners(FLAME), 8, -4), ART_MOOD.flameShade),
    filled(FLAME, ART_MOOD.flameOuter),
    filled('M4 -98C8 -76 30 -64 30 -40C30 -22 16 -10 0 -10C-18 -10 -32 -24 -30 -42C-28 -54 -22 -62 -16 -66C-16 -56 -10 -50 -4 -48C-10 -68 -6 -84 4 -98Z', ART_MOOD.flameMid),
    filled('M2 -58C6 -44 18 -38 16 -26C14 -15 8 -10 0 -10C-10 -10 -18 -18 -16 -28C-14 -40 -2 -44 2 -58Z', ART_MOOD.flameCore),
  ],
  'message-circle': [
    filled(extrude(corners(BUBBLE), 12, -7), 'dark'),
    filled(BUBBLE, 'main'),
    filled(ellipsePath(-31, -90, 10), NOTE_WHITE),
    filled(ellipsePath(-4, -90, 10), NOTE_WHITE),
    filled(ellipsePath(23, -90, 10), NOTE_WHITE),
  ],
  // An open book standing up.
  'book': [
    filled('M-58 -112C-38 -126 -16 -122 0 -104C16 -122 38 -126 58 -112L58 -22C38 -34 16 -30 0 -12C-16 -30 -38 -34 -58 -22Z', 'main'),
    filled('M0 -104C16 -122 38 -126 58 -112L58 -22C38 -34 16 -30 0 -12Z', 'dark'),
    filled('M-50 -122C-32 -134 -12 -128 0 -112L0 -22C-12 -38 -32 -42 -50 -32Z', ART_MOOD.paper),
    filled('M0 -112C12 -128 32 -134 50 -122L50 -32C32 -42 12 -38 0 -22Z', ART_MOOD.paperShade),
    line('M-39 -103Q-25 -108 -11 -96M-39 -83Q-25 -88 -11 -76M-39 -63Q-25 -68 -11 -56M11 -96Q25 -108 39 -103M11 -76Q25 -88 39 -83', ART.wood, 5),
    polygon('22,-130 36,-132 36,-78 29,-86 22,-76', 'main'),
  ],
  // Two beamed notes.
  'music': [
    filled([
      corners('M-30 -126L46 -146L46 -122L-30 -102Z'),
      corners('M-30 -112L-14 -112L-14 -26L-30 -26Z'),
      corners('M30 -130L46 -130L46 -44L30 -44Z'),
      round(-35, -26, 21, 16, -20),
      round(28, -44, 21, 16, -20),
    ].map(points => extrude(points, 11, -6)).join(''), 'dark'),
    polygon('-30,-126 46,-146 46,-122 -30,-102', 'main'),
    filled(box(-30, -112, 16, 86), 'main'),
    filled(box(30, -130, 16, 86), 'main'),
    filled(ellipsePath(-35, -26, 21, 16, -20), 'main'),
    filled(ellipsePath(28, -44, 21, 16, -20), 'main'),
    line('M-22 -119L36 -134M-47 -29Q-44 -37 -35 -38M16 -47Q19 -55 28 -56', ART.gleam, 5),
  ],
  // A thick figure standing on a podium step.
  'number-1': [
    polygon('-52,-32 -36,-46 54,-46 38,-32', ART.cream),
    polygon('38,-32 54,-46 54,-18 38,-4', ART.wallShade),
    filled(box(-52, -32, 90, 28), ART.wall),
    polygon('-10,-36 26,-36 40,-46 4,-46', ART.needleShadow),
    filled(extrude(corners(ONE), 12, -7), 'dark'),
    filled(ONE, 'main'),
    line('M-22 -109L-2 -129', ART.gleam, 6),
  ],
}
