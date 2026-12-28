/** Models of the 'transport' icons. */
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '../noteStyle'
import { box, ellipsePath, filled, line, type ModelShape, outlined, polygon, roundBox } from './shapes'

const ART_TRANSPORT = {
  skin: '#EBB892',
} as const

/** A wheel seen a little from the side: its tread behind, the tire and the hub. */
const wheel = (x: number, y: number, r: number) => [
  filled(ellipsePath(x + 5, y - 3, r), ART.cameraSide),
  filled(ellipsePath(x, y, r), NOTE_INK),
  filled(ellipsePath(x, y, r * 0.45), ART.snowShade),
]

export const TRANSPORT_MODELS: Readonly<Record<string, readonly ModelShape[]>> = {
  'car': [
    // Roof, hood and the back end.
    polygon('-28,-84 -14,-96 34,-96 20,-84', 'light'),
    polygon('20,-84 34,-96 54,-66 40,-54', 'dark'),
    polygon('-54,-52 -40,-64 -30,-64 -44,-52', 'light'),
    polygon('40,-54 54,-66 58,-34 46,-22', 'dark'),
    filled('M-28 -84H20L40 -54Q48 -52 48 -44V-22H-55V-44Q-55 -52 -44 -52Z', 'main'),
    polygon('-24,-77 -6,-77 -6,-55 -38,-55', ART.lens),
    polygon('1,-77 17,-77 31,-55 1,-55', ART.lens),
    line('M-22 -60L-13 -72', NOTE_WHITE, 4),
    filled(roundBox(-55, -42, 10, 10, 3), ART.window),
    filled(box(-55, -26, 103, 8), ART.cameraSide),
    // Luggage on the roof.
    filled(roundBox(-18, -112, 36, 22, 7), ART.wood),
    line('M-6 -112V-90M8 -112V-90', ART.woodLight, 5),
    ...wheel(-31, -18, 15),
    ...wheel(27, -18, 15),
  ],
  'bus': [
    // The tires under the front.
    filled(roundBox(-48, -22, 11, 20, 4), NOTE_INK),
    filled(roundBox(-16, -22, 11, 20, 4), NOTE_INK),
    // Front (lit), side and roof.
    polygon('-52,-116 -34,-132 58,-140 -2,-116', 'light'),
    polygon('-2,-116 58,-140 58,-42 -2,-14', 'dark'),
    filled('M-52 -108Q-52 -118 -42 -118H-2V-14H-44Q-52 -14 -52 -22Z', 'main'),
    filled(roundBox(-45, -102, 36, 42, 4), ART.lens),
    line('M-40 -76L-28 -94', NOTE_WHITE, 4),
    filled(box(-41, -114, 28, 7), NOTE_INK),
    polygon('4,-104 18,-109 18,-77 4,-72', ART.lens),
    polygon('23,-111 37,-117 37,-84 23,-79', ART.lens),
    polygon('42,-119 53,-123 53,-90 42,-86', ART.lens),
    line('M-2 -54L58 -76', NOTE_WHITE, 6),
    filled(ellipsePath(-42, -37, 6), ART.window),
    filled(ellipsePath(-12, -37, 6), ART.window),
    filled(box(-52, -24, 50, 10), NOTE_INK),
    ...[[13, -23, 12], [44, -36, 11]].flatMap(([x, y, r]) => [
      filled(ellipsePath(x, y, r * 0.82, r, 0), NOTE_INK),
      filled(ellipsePath(x, y, r * 0.36, r * 0.45, 0), ART.snowShade),
    ]),
  ],
  'train': [
    // Track.
    line('M-44 10H40M-38 0H34M-32 -10H30', ART.trunk, 6),
    line('M-24 -22L-40 16M22 -22L36 16', ART.steelEdge, 6),
    polygon('28,-124 48,-134 48,-32 36,-22', 'dark'),
    filled('M-38 -20V-102Q-38 -130 -4 -130Q36 -130 36 -102V-20Z', 'main'),
    filled('M-4 -130L16 -140Q48 -140 48 -116L36 -102Q36 -130 -4 -130Z', 'light'),
    filled(roundBox(-31, -104, 29, 36, 6), ART.lens),
    filled(roundBox(2, -104, 27, 36, 6), ART.lens),
    line('M-26 -84L-15 -98', NOTE_WHITE, 4),
    filled(roundBox(-17, -122, 32, 10, 4), NOTE_INK),
    filled(box(-38, -60, 74, 12), NOTE_WHITE),
    outlined(ellipsePath(-23, -35, 7.5), ART.window),
    outlined(ellipsePath(21, -35, 7.5), ART.window),
    filled(box(-42, -22, 82, 10), NOTE_INK),
    polygon('36,-44 41,-47 41,-34 36,-31', ART.lens),
    line('M-12 -134L2 -150L16 -141M-8 -150H18', NOTE_INK, 4),
  ],
  'parking': [
    filled(box(-6, -54, 12, 48), ART.steel),
    filled(box(1, -54, 5, 48), ART.steelEdge),
    filled(roundBox(-33, -148, 82, 96, 12), 'dark'),
    filled(roundBox(-43, -142, 82, 96, 12), 'main'),
    line(roundBox(-36, -135, 68, 82, 7), NOTE_WHITE, 4),
    // "P"
    line('M-16 -66V-120H5C28 -120 28 -86 5 -86H-16', NOTE_WHITE, 13),
  ],
  'bike': [
    line(ellipsePath(-30, -36, 24), ART.cameraSide, 8),
    line(ellipsePath(36, -36, 24), ART.cameraSide, 8),
    ...[-34, 32].flatMap(x => [
      line(`M${x} -52V-12M${x - 20} -32H${x + 20}M${x - 14} -46L${x + 14} -18M${x - 14} -18L${x + 14} -46`, ART.steel, 2),
      line(ellipsePath(x, -32, 23), NOTE_INK, 8),
      filled(ellipsePath(x, -32, 5), ART.steelEdge),
    ]),
    line('M-30 -34L-12 -76H24L0 -30ZM24 -82L32 -35M-12 -76L0 -30M-34 -32H0', 'dark', 9),
    line('M-34 -34L-16 -79H20L-4 -33ZM20 -85L32 -34M-16 -79L-4 -33', 'main', 8),
    line('M-16 -79L-19 -90', NOTE_INK, 6),
    filled('M-34 -96H-8Q-6 -86 -16 -87Z', NOTE_INK),
    line('M20 -84L16 -102H30Q40 -100 36 -90', NOTE_INK, 6),
    outlined(ellipsePath(-4, -33, 8), ART.snowShade),
  ],
  'motorbike': [
    ...wheel(-33, -18, 17),
    ...wheel(37, -18, 17),
    // Tail, floor, leg shield and the front fender.
    filled('M-52 -30C-56 -64 -38 -68 -12 -66L0 -30L-4 -24H-14C-20 -44 -46 -44 -52 -30Z', 'main'),
    polygon('-6,-34 24,-34 28,-22 -4,-22', 'dark'),
    filled('M16 -34Q30 -58 26 -96L40 -100Q50 -64 40 -40L28 -24Z', 'main'),
    filled('M40 -100L48 -95Q58 -62 46 -40L40 -40Q50 -64 40 -100Z', 'dark'),
    filled('M22 -26Q36 -52 56 -30L48 -28Q36 -38 28 -22Z', 'main'),
    filled('M-44 -68Q-46 -80 -34 -80H-6Q4 -76 -8 -66Z', NOTE_INK),
    line('M-44 -52Q-28 -62 -12 -54', 'light', 6),
    filled(roundBox(-57, -54, 9, 13, 3), ART.window),
    filled('M20 -96Q18 -118 36 -116Q50 -112 42 -96Z', 'main'),
    outlined(ellipsePath(42, -106, 6, 8), ART.window),
    line('M28 -112L14 -122', NOTE_INK, 7),
    line('M18 -120L12 -136', NOTE_INK, 3),
    filled(ellipsePath(11, -139, 7, 5, -20), ART.steel),
  ],
  'walk': [
    // Trekking pole, far leg and arm.
    line('M26 -72L46 -6', ART.steelEdge, 4.5),
    line('M-6 -58L-18 -32L-36 -12', ART.cameraSide, 14),
    line('M-38 -14L-30 -6', ART.door, 11),
    line('M-4 -92L-22 -76L-26 -60', 'dark', 10),
    // Backpack.
    filled(roundBox(-38, -108, 30, 48, 12), ART.wood),
    filled(roundBox(-42, -92, 16, 24, 6), ART.woodLight),
    line('M-36 -110H-10', ART.wallShade, 11),
    // Near leg and body.
    line('M0 -58L16 -36L18 -10', NOTE_INK, 15),
    line('M14 -8H30', ART.door, 11),
    polygon('-18,-102 8,-108 16,-58 -12,-52', 'main'),
    polygon('2,-106 8,-108 16,-58 6,-56', 'dark'),
    line('M0 -96L14 -78L28 -74', 'light', 10),
    filled(ellipsePath(28, -73, 5.5), ART_TRANSPORT.skin),
    filled(ellipsePath(2, -124, 16), ART_TRANSPORT.skin),
    filled('M-15 -126C-14 -150 18 -150 19 -128Z', 'main'),
    line('M12 -128H28', 'dark', 5),
    filled(ellipsePath(11, -121, 2.5), NOTE_INK),
  ],
  'plane': [
    filled(ellipsePath(0, -6, 30, 9), ART.needleShadow),
    line('M2 -6V-64', ART.steelEdge, 6),
    // Far wing and tail.
    polygon('-8,-90 -38,-138 -24,-142 22,-101', 'dark'),
    polygon('-40,-64 -55,-102 -43,-104 -22,-78', 'main'),
    polygon('-40,-64 -56,-70 -52,-58', 'dark'),
    // Fuselage.
    line('M-40 -66L38 -108', NOTE_INK, 29),
    line('M-40 -66L38 -108', ART.snowShade, 25),
    line('M-41 -70L35 -111', NOTE_WHITE, 14),
    line('M28 -109L38 -114', ART.lensDeep, 9),
    line('M-22 -81L12 -99', ART.lensDeep, 4),
    // Near wing.
    polygon('-16,-79 20,-97 36,-38 20,-32', 'main'),
    polygon('36,-38 20,-32 20,-26 36,-32', 'dark'),
    polygon('20,-32 -16,-79 -16,-73 20,-26', 'dark'),
    polygon('-38,-66 -20,-72 -30,-46 -40,-48', 'main'),
  ],
  'ship': [
    filled(ellipsePath(0, -6, 54, 19), ART.water),
    // Funnel and cabins.
    filled(box(-8, -122, 20, 30), 'main'),
    filled(box(4, -122, 8, 30), 'dark'),
    filled(box(-8, -128, 20, 8), NOTE_INK),
    polygon('20,-96 32,-104 32,-60 20,-52', ART.snowShade),
    outlined(box(-24, -96, 44, 28), NOTE_WHITE, 2),
    polygon('34,-70 46,-78 46,-48 34,-42', ART.snowShade),
    outlined(box(-36, -70, 70, 28), NOTE_WHITE, 2),
    filled(box(-18, -90, 12, 12), ART.lensDeep),
    filled(box(2, -90, 12, 12), ART.lensDeep),
    filled([-27, -8, 11].map(x => box(x, -62, 13, 12)).join(''), ART.lensDeep),
    // Hull.
    polygon('-56,-46 -42,-56 58,-56 48,-46', 'light'),
    polygon('48,-46 58,-56 40,-16 30,-8', 'dark'),
    polygon('-56,-46 48,-46 30,-8 -36,-8', 'main'),
    line('M-49 -34H42', NOTE_WHITE, 5),
    line('M-46 -6q9 -7 18 0t18 0t18 0t18 0t18 0', NOTE_WHITE, 4),
  ],
  'helicopter': [
    // Skids and mast.
    line('M-30 -12H32Q40 -12 42 -20', NOTE_INK, 6),
    line('M-18 -44L-22 -12M14 -44L20 -12', ART.steelEdge, 5),
    // Tail.
    polygon('16,-86 54,-78 54,-66 18,-54', 'dark'),
    polygon('42,-78 52,-104 58,-102 54,-68', 'main'),
    outlined(ellipsePath(51, -72, 5, 17, 25), ART.snowShade, 2),
    // Body.
    filled('M-52 -60C-52 -88 -32 -100 -4 -100C24 -100 34 -84 34 -66C34 -48 14 -34 -14 -34C-40 -34 -52 -44 -52 -60Z', 'main'),
    filled('M34 -66C34 -48 14 -34 -14 -34C-34 -34 -46 -40 -50 -50C-20 -40 24 -46 32 -80Q34 -74 34 -66Z', 'dark'),
    outlined('M-49 -62C-48 -82 -34 -93 -14 -95V-60Q-32 -54 -49 -62Z', ART.lens, 3),
    filled(roundBox(-4, -88, 22, 22, 6), ART.lens),
    line('M-40 -70Q-37 -80 -28 -85', NOTE_WHITE, 4),
    // Rotor.
    line('M-4 -98V-116', NOTE_INK, 7),
    polygon('-55,-112 -4,-122 -4,-114 -53,-104', NOTE_INK),
    polygon('-4,-122 50,-132 52,-124 -4,-114', ART.steelEdge),
    filled(ellipsePath(-4, -118, 9, 6), 'light'),
  ],
  'aerial-lift': [
    filled(ellipsePath(0, -6, 30, 10), ART.needleShadow),
    // Cable and hanger.
    line('M-58 -130L58 -150', NOTE_INK, 4.5),
    line('M0 -138V-104', ART.steelEdge, 8),
    filled(roundBox(-14, -147, 28, 13, 6), ART.steel),
    // Cabin.
    polygon('-42,-100 -26,-112 50,-112 34,-100', 'light'),
    polygon('34,-100 50,-112 50,-34 34,-20', 'dark'),
    filled(roundBox(-44, -102, 80, 82, 12), 'main'),
    filled(roundBox(-37, -92, 30, 34, 5), ART.lens),
    filled(roundBox(-1, -92, 30, 34, 5), ART.lens),
    line('M-31 -68L-19 -84', NOTE_WHITE, 4),
    filled(box(-44, -46, 80, 9), NOTE_WHITE),
    polygon('39,-92 46,-97 46,-66 39,-60', ART.lens),
  ],
}
