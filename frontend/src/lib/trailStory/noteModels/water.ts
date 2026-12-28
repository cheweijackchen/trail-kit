/** Models of the 'water' icons (water and weather) that have none among the common ones. */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '../noteStyle'
import { ellipsePath, filled, line, MODEL_COLORS, type ModelPaint, type ModelShape, polygon, roundBox } from './shapes'

const ART_WATER = {
  cloud: '#F7F6F2',
  cloudShade: '#C3CFD8',
  storm: '#8C96A6',
  stormShade: '#646D80',
  fog: '#E4E9EC',
  fogDeep: '#93A3AE',
  bankShade: '#8FA05F',
  reed: '#5F7A40',
  waterDeep: MODEL_COLORS.waterDeep,
  waterLit: '#8CC5DD',
  sun: MODEL_COLORS.sun,
  sunLit: MODEL_COLORS.sunLit,
  bolt: '#FFD23F',
  carrot: '#E4803D',
  rainbowRed: '#D9604A',
  rainbowYellow: MODEL_COLORS.gold,
  rainbowGreen: '#86AD62',
  rainbowBlue: '#4F8DB3',
} as const

/** A puffy cloud of about 110 x 66 around (`x`, `y`) at `scale` 1, shaded underneath. */
function cloud(x: number, y: number, scale: number, lit: ModelPaint, shade: ModelPaint): ModelShape[] {
  const at = (dx: number, dy: number) => `${x + (dx * scale)} ${y + (dy * scale)}`
  const arc = (r: number) => `A${r * scale} ${r * scale} 0 0 1`
  return [
    filled(`M${at(-36, 24)}${arc(21)} ${at(-35, -12)}${arc(27)} ${at(10, -25)}${arc(23)} ${at(40, -7)}`
      + `${arc(16)} ${at(39, 24)}Z`, shade),
    filled(`M${at(-40, 14)}${arc(18)} ${at(-35, -14)}${arc(27)} ${at(9, -26)}${arc(23)} ${at(39, -8)}`
      + `${arc(13)} ${at(40, 14)}Z`, lit),
  ]
}

/** A raindrop with its tip at (`x`, `y`). */
const drop = (x: number, y: number, size: number, fill: ModelPaint) => filled(
  `M${x} ${y}C${x + (size * 0.3)} ${y + (size * 0.6)} ${x + size} ${y + size} ${x + size} ${y + (size * 1.6)}`
  + `A${size} ${size} 0 0 1 ${x - size} ${y + (size * 1.6)}`
  + `C${x - size} ${y + size} ${x - (size * 0.3)} ${y + (size * 0.6)} ${x} ${y}Z`,
  fill,
)

export const WATER_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'ripple': [
    // Two low hills at the back, the creek winding wide from between them to the front rim.
    polygon('-58,-14 -38,-76 -6,-62 -16,-20', ART.grassLight),
    polygon('-38,-76 -6,-62 -16,-20 -26,-46', ART_WATER.bankShade),
    polygon('6,-62 34,-72 58,-14 22,-22', ART.grassLight),
    polygon('34,-72 58,-14 40,-18', ART_WATER.bankShade),
    {
      d: 'M-7 -62H9C10 -44 42 -40 34 -24C28 -12 2 -12 4 -3C6 4 24 8 28 14Q4 20 -30 12C-34 -2 -10 -10 -2 -16C6 -22 8 -24 2 -28C-12 -36 -10 -48 -7 -62Z',
      fill: ART.water,
      stroke: ART_WATER.waterDeep,
      width: 4,
    },
    line('M-3 -47Q4 -42 12 -40M14 -23Q22 -20 28 -25M-20 4Q-10 -3 0 -2M-10 12Q2 8 14 13', NOTE_WHITE, 5),
    filled(ellipsePath(34, -2, 14, 10), ART.rock),
    filled(ellipsePath(-24, -14, 13, 9), ART.rockBack),
    line('M-45 -2L-53 -34M-42 -2V-48M-39 -2L-30 -34', ART_WATER.reed, 5.5),
    line('M-42 -48V-64', ART.wood, 10),
    line('M47 -10V-62', ART.wood, 8),
    filled(ellipsePath(47, -70, 11), 'main'),
    filled(ellipsePath(47, -70, 4.5), ART_WATER.sunLit),
  ],
  'cloud-rain': [
    ...cloud(0, -112, 1.1, ART_WATER.cloud, ART_WATER.cloudShade),
    drop(-30, -76, 9, ART.water),
    drop(2, -68, 11, ART_WATER.waterDeep),
    drop(34, -76, 9, ART.water),
    drop(-16, -40, 9, ART_WATER.waterDeep),
    drop(20, -40, 9, ART.water),
    filled(ellipsePath(0, -8, 34, 11), ART.water),
    line(ellipsePath(0, -8, 20, 6), ART.waterRing, 3),
  ],
  'cloud-fog': [
    // A peak showing over banks of fog.
    polygon('-44,-10 2,-144 16,-6', ART.rock),
    polygon('2,-144 48,-10 16,-6', ART.rockShade),
    polygon('2,-144 -13,-100 -4,-107 3,-97 9,-106 15,-101', NOTE_WHITE),
    filled(roundBox(-53, -77, 86, 16, 8), ART_WATER.fogDeep),
    filled(roundBox(-56, -82, 86, 16, 8), ART_WATER.fog),
    filled(roundBox(-25, -54, 88, 16, 8), ART_WATER.fogDeep),
    filled(roundBox(-28, -59, 88, 16, 8), ART_WATER.fog),
    filled(roundBox(-51, -31, 92, 16, 8), ART_WATER.fogDeep),
    filled(roundBox(-54, -36, 92, 16, 8), ART_WATER.fog),
    filled(roundBox(-27, -8, 72, 16, 8), ART_WATER.fogDeep),
    filled(roundBox(-30, -13, 72, 16, 8), ART_WATER.fog),
  ],
  'cloud': [
    ...cloud(18, -108, 0.86, ART_WATER.storm, ART_WATER.stormShade),
    line('M-10 -52V-6', ART.wood, 9),
    ...cloud(-6, -68, 1.12, ART_WATER.cloud, ART_WATER.cloudShade),
    ...cloud(30, -40, 0.54, 'light', 'main'),
  ],
  'sun': [
    line('M0 -40V-6', ART.wood, 9),
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((degrees) => {
      const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]
      const at = (reach: number) => `${Math.round(reach * cos)} ${Math.round((reach * sin) - 92)}`
      return line(`M${at(45)}L${at(56)}`, ART_WATER.sun, 12)
    }),
    filled(ellipsePath(0, -92, 34), ART_WATER.sunLit),
    filled('M12 -124A34 34 0 1 1 -28 -73A42 42 0 0 0 12 -124Z', ART_WATER.sun),
    filled(ellipsePath(-13, -106, 9, 6, -35), ART.shine),
  ],
  'wind': [
    line('M-42 -6V-142', ART.steel, 9),
    filled(ellipsePath(-42, -145, 7), ART.steelEdge),
    polygon('-36,-136 -12,-132 -16,-90 -36,-84', 'main'),
    polygon('-12,-132 12,-127 8,-95 -16,-90', NOTE_WHITE),
    polygon('12,-127 35,-122 32,-100 8,-95', 'main'),
    polygon('35,-122 58,-117 56,-105 32,-100', NOTE_WHITE),
    line('M-20 -64H30C48 -64 48 -84 34 -80M-24 -44H44M-16 -24H22C40 -24 40 -6 27 -8', ART.lensDeep, 11),
    line('M-20 -64H30C48 -64 48 -84 34 -80M-24 -44H44M-16 -24H22C40 -24 40 -6 27 -8', ART_WATER.fog, 6),
  ],
  'snowflake': [
    filled(ellipsePath(0, -32, 34, 30), NOTE_WHITE),
    filled('M14 -59A34 30 0 0 1 -18 -7C16 -4 34 -32 14 -59Z', ART.snowShade),
    line('M-30 -46L-54 -68M28 -46L52 -70', ART.wood, 5),
    filled(ellipsePath(0, -80, 25, 23), NOTE_WHITE),
    filled('M10 -101A25 23 0 0 1 -12 -60C12 -58 24 -80 10 -101Z', ART.snowShade),
    filled('M-23 -66Q0 -52 23 -66L25 -55Q0 -41 -25 -55Z', 'main'),
    polygon('8,-52 22,-55 27,-28 14,-26', 'dark'),
    filled(ellipsePath(-9, -85, 3.8), NOTE_INK),
    filled(ellipsePath(9, -85, 3.8), NOTE_INK),
    polygon('-1,-80 20,-73 -1,-72', ART_WATER.carrot),
    filled('M-20 -98L-17 -130Q0 -138 17 -130L20 -98Q0 -90 -20 -98Z', 'main'),
    filled('M4 -134Q12 -133 17 -130L20 -98Q13 -95 6 -94Z', 'dark'),
    filled(ellipsePath(0, -141, 10), NOTE_WHITE),
  ],
  'cloud-storm': [
    ...cloud(0, -112, 1.12, ART_WATER.storm, ART_WATER.stormShade),
    polygon('2,-90 30,-90 14,-58 32,-58 -10,-4 0,-44 -18,-44', 'dark'),
    polygon('-6,-90 22,-90 6,-58 24,-58 -18,-4 -8,-44 -26,-44', ART_WATER.bolt),
    drop(-42, -70, 9, ART.water),
    drop(44, -68, 9, ART.water),
  ],
  'temperature': [
    line('M10 -130V-44', ART.snowShade, 34),
    filled(ellipsePath(10, -34, 30), ART.snowShade),
    line('M0 -134V-46', NOTE_WHITE, 34),
    filled(ellipsePath(0, -36, 30), NOTE_WHITE),
    filled(ellipsePath(0, -36, 20), 'main'),
    line('M0 -40V-110', 'main', 13),
    filled('M9 -54A20 20 0 0 1 -12 -20C10 -16 26 -36 9 -54Z', 'dark'),
    line('M28 -128H48M28 -108H40M28 -88H48M28 -68H40', NOTE_INK, 10),
    line('M28 -128H48M28 -108H40M28 -88H48M28 -68H40', NOTE_WHITE, 5),
  ],
  'umbrella': [
    line('M0 -90V-22Q0 -8 -12 -8Q-23 -8 -23 -20', ART.wood, 9),
    filled('M-58 -74C-54 -112 -30 -138 0 -140C30 -138 54 -112 58 -74Q44 -88 29 -74Q15 -88 0 -74Q-15 -88 -29 -74Q-44 -88 -58 -74Z', 'main'),
    filled('M0 -140C-18 -126 -29 -100 -29 -74Q-15 -88 0 -74Z', 'light'),
    filled('M0 -140C30 -138 54 -112 58 -74Q44 -88 29 -74C29 -100 18 -126 0 -140Z', 'dark'),
    line('M0 -140V-152', ART.wood, 7),
    drop(-44, -54, 6, ART.water),
    drop(38, -52, 6, ART.water),
  ],
  'rainbow': [
    line('M-42 -26A46 92 0 0 1 50 -26', ART.softShadow, 12),
    line('M-44 -24A44 106 0 0 1 44 -24', ART_WATER.rainbowRed, 14),
    line('M-31 -24A31 92 0 0 1 31 -24', ART_WATER.rainbowYellow, 14),
    line('M-18 -24A18 78 0 0 1 18 -24', ART_WATER.rainbowBlue, 14),
    ...cloud(-34, -20, 0.52, ART_WATER.cloud, ART_WATER.cloudShade),
    ...cloud(34, -20, 0.52, ART_WATER.cloud, ART_WATER.cloudShade),
  ],
}
