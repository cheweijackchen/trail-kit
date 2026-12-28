/** Color families in the order every palette lists them; `vivid` has the last five on top. */
export const PALETTE_HUES = ['red', 'orange', 'yellow', 'lime', 'green', 'cyan', 'blue', 'violet', 'pink', 'neutral', 'teal', 'indigo', 'grape', 'darkGray', 'white'] as const

/** Ready-made swatches for people who would rather not mix a color themselves. */
export const COLOR_PALETTES = {
  macaron: ['#F5B5AE', '#F7C8A0', '#F5E1A4', '#D3E2A6', '#A8D5BA', '#A6DAD8', '#A9CCE3', '#C3B1E1', '#F2B8C6', '#D9CBB8'],
  deepMacaron: ['#E58A82', '#EDA06A', '#E3BE5C', '#A9C46C', '#6FB58C', '#63B5B3', '#6FA6CF', '#9A82CC', '#DE86A0', '#B59F84'],
  // Shade 6 of Mantine's built-in colors, then white.
  vivid: ['#FA5252', '#FD7E14', '#FAB005', '#82C91E', '#40C057', '#15AABF', '#228BE6', '#7950F2', '#E64980', '#868E96', '#12B886', '#4C6EF5', '#BE4BDB', '#2E2E2E', '#FFFFFF'],
  earth: ['#A4493D', '#C46F3B', '#D3A13F', '#8A8B3C', '#4F7046', '#3F7A73', '#4A6C85', '#6B5876', '#A8606A', '#7A5C43'],
  retro: ['#C8553D', '#E08E45', '#EBC15B', '#9BA65A', '#4E8B6B', '#3D8C8C', '#35688F', '#6D4F84', '#C9627E', '#E8D9B5'],
} as const

export type PaletteId = keyof typeof COLOR_PALETTES

/** Beside the brand yellow for a route, so without the retro one; as many as fit in one row. */
export const ROUTE_PRESET_COLORS = {
  red: COLOR_PALETTES.retro[0],
  orange: COLOR_PALETTES.retro[1],
  lime: COLOR_PALETTES.retro[3],
} as const

export const ROUTE_PALETTE_IDS = ['vivid', 'deepMacaron', 'retro', 'macaron', 'earth'] as const satisfies readonly PaletteId[]

export const NOTE_PALETTE_IDS = ['vivid', 'macaron', 'deepMacaron', 'retro', 'earth'] as const satisfies readonly PaletteId[]
