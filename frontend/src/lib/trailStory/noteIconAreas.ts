/**
 * The closed areas of the icons whose lines alone don't say what a sticker is to color, on the 24 grid of the icons.
 * An icon that is here has these filled and its lines drawn over them in ink; its white backing takes them in too, so
 * no icon is left with a hole the map shows through.
 */
import { NOTE_ICONS } from './noteIcons'

const AREAS: Readonly<Record<string, readonly string[]>> = {
  'sunrise': ['M8 17a4 4 0 0 1 8 0z'],
  'sunset-2': ['M8 13a4 4 0 1 1 8 0z'],
  'volcano': ['M4 20l3.472 -7.812a2 2 0 0 1 1.828 -1.188h5.4a2 2 0 0 1 1.828 1.188l3.472 7.812z'],
  'beach': ['M18 3.804a6 6 0 0 0 -8.196 2.196l10.392 6a6 6 0 0 0 -2.196 -8.196z', 'M6.947 16.75a7.5 7.5 0 0 1 10.606 0z'],
  'bed': ['M5 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z', 'M12 9h7a3 3 0 0 1 3 3v2h-10z'],
  'toilet-paper': [
    'M6 3h12c1.657 0 3 3.134 3 7v10l-3 -1l-3 2l-3 -3l-3 2v-10c0 3.866 -1.343 7 -3 7s-3 -3.134 -3 -7s1.343 -7 3 -7z',
  ],
  'bath': ['M4 12h16a1 1 0 0 1 1 1v3a4 4 0 0 1 -4 4h-10a4 4 0 0 1 -4 -4v-3a1 1 0 0 1 1 -1z'],
  'shopping-cart': ['M6 5l14 1l-1 7h-13z', 'M4 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z', 'M15 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z'],
  'tools-kitchen-2': ['M19 3v12h-5c-.023 -3.681 .184 -7.406 5 -12z', 'M5 4v3a3 3 0 0 0 6 0v-3z'],
  'armchair': ['M5 11v-5a3 3 0 0 1 3 -3h8a3 3 0 0 1 3 3v5a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-4a2 2 0 0 1 2 -2z'],
  'umbrella': ['M4 12a8 8 0 0 1 16 0z'],
  'ambulance': [
    'M3 17v-11a1 1 0 0 1 1 -1h9v1h5l3 5v6z',
    'M5 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z',
    'M15 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z',
  ],
  'train': ['M3 6h8c6.33 0 10 3.13 10 7a2 2 0 0 1 -2 2h-16z'],
  'ship': ['M3 13h18l-2 4l-1 1h-14z', 'M5 13v-6h8l4 6z'],
  'helicopter': ['M12 9a2 2 0 0 0 -2 2v3c0 1.1 .9 2 2 2h7a2 2 0 0 0 2 -2c0 -3.31 -3.13 -5 -7 -5z'],
  'heartbeat': ['M19.5 13.572l-7.5 7.428l-7.5 -7.428a5 5 0 0 1 7.5 -6.566a5 5 0 1 1 7.5 6.566z'],
  'parachute': [
    'M2 12a10 10 0 0 1 20 0c0 -1.66 -1.46 -3 -3.25 -3c-1.8 0 -3.25 1.34 -3.25 3c0 -1.66 -1.57 -3 -3.5 -3s-3.5 1.34 -3.5 3'
    + 'c0 -1.66 -1.46 -3 -3.25 -3c-1.8 0 -3.25 1.34 -3.25 3z',
  ],
  'feather': ['M14 5c.636 -.633 1.513 -1 2.483 -1a3.515 3.515 0 0 1 3.517 3.514c0 .971 -.362 1.85 -1 2.486l-9 9h-5v-5z'],
  'dog': [
    'M5 4l6 .97h2l6 -.97l1.975 6.815a.953 .953 0 0 1 -.327 .954c-.421 .347 -1.052 .323 -1.41 -.111l-.238 .342'
    + 'c-.667 5.333 -2.333 8 -5 8h-4c-2.667 0 -4.333 -2.667 -5 -8l-.238 -.342c-.358 .434 -.989 .458 -1.41 .111'
    + 'a.953 .953 0 0 1 -.327 -.954z',
  ],
  'cat': ['M20 3v10a8 8 0 1 1 -16 0v-10l3.432 3.432a7.963 7.963 0 0 1 4.568 -1.432c1.769 0 3.403 .574 4.728 1.546z'],
  'users': [
    'M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0z',
    'M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2z',
    'M16 3.13a4 4 0 0 1 0 7.75z',
    'M18 15.15a4 4 0 0 1 3 3.85v2h-3z',
  ],
  'book': ['M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0v13a9 9 0 0 0 -9 0a9 9 0 0 0 -9 0z'],
}

/** Areas that are only backed with white, where the lines of an icon would close a pocket in. */
const BACKINGS: Readonly<Record<string, readonly string[]>> = {
  'sunrise': ['M12 9l-7 7h14z'],
  'moon-stars': ['M12 3l5 1l4 7l-.7 4.4l-8.3 -3.4z'],
  'stairs-up': ['M6 6l6 5v5h-5z'],
  'stairs-down': ['M18 6l-11 5l5 5l5 5l1 -11z'],
  'route': ['M5 19l3.5 -14h10.5l-2.5 14z'],
  'ski-jumping': ['M3 5l9 7l9 -7l-6 16h-6z'],
}

interface IconAreas {
  /** To color. */
  paths: readonly string[];
  /** To back with white: the colored areas and the pockets. */
  backing: { paths: readonly string[]; };
  /** The lines of the icon and the areas together, for the shadow under them. */
  outline: { paths: readonly string[]; };
}

/** By icon id. */
export const NOTE_ICON_AREAS: ReadonlyMap<string, IconAreas> = new Map(NOTE_ICONS.flatMap(({ id, paths }) => {
  const areas = AREAS[id] ?? []
  const backing = [...areas, ...(BACKINGS[id] ?? [])]
  return backing.length
    ? [[id, {
      paths: areas,
      backing: { paths: backing },
      outline: { paths: [...paths, ...backing] },
    }]]
    : []
}))

/** Every id an area is given for, to check against the icons. */
export const NOTE_ICON_AREA_IDS: readonly string[] = Object.keys({
  ...AREAS,
  ...BACKINGS,
})
