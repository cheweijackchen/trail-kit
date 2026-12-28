import { COLOR_PALETTES } from '@/lib/colorPalettes'
import type { NoteMarkerStyle } from '@/lib/trailStory/notes'
import { MARKER_ART as ART, mixColor, NOTE_INK, NOTE_WHITE } from '@/lib/trailStory/noteStyle'

const [RED, ORANGE,,, GREEN,, BLUE] = COLOR_PALETTES.retro
/** As the drawings on the map darken a color. */
const darken = (color: string) => mixColor(color, ART.deep, 0.32)

/** The summit sign of the mountain icon, around (0, 0) on its 24 grid. */
const SUMMIT = 'M-9 8H9L2.1 -6.6a2.3 2.3 0 0 0 -4.2 0Z'
const SNOW_LINE = 'M-4.5 -1l2 2.5l2.5 -2.5l2 3l2.5 -2'

/** The drawing of each marker style, a mountain in all, in colors of its own: a small one of what the map shows. */
const GLYPHS: Record<NoteMarkerStyle, React.ReactNode> = {
  pin: (
    <>
      <ellipse
        cx="24"
        cy="42"
        rx="7"
        ry="2.5"
        fill={ART.softShadow}
      />
      <path
        d="M24 42C22 36 12 30 12 19a12 12 0 1 1 24 0C36 30 26 36 24 42Z"
        strokeWidth="2"
        strokeLinejoin="round"
        fill={RED}
        stroke={NOTE_WHITE}
      />
      <circle
        cx="24"
        cy="19"
        r="4.5"
        fill={NOTE_WHITE}
      />
    </>
  ),
  model: (
    <>
      <ellipse
        cx="26"
        cy="39"
        rx="19"
        ry="7"
        fill={ART.softShadow}
      />
      <path
        d="M7 34v3a17 7 0 0 0 34 0v-3Z"
        fill={GREEN}
      />
      <path
        d="M24 34h17v3a17 7 0 0 1 -17 7Z"
        fill={darken(GREEN)}
      />
      <ellipse
        cx="24"
        cy="34"
        rx="17"
        ry="7"
        fill={NOTE_WHITE}
      />
      <ellipse
        cx="24"
        cy="34"
        rx="15"
        ry="5.8"
        fill={ART.grass}
      />
      <path
        d="M11 34L22 10L28 36Z"
        fill={ART.rock}
      />
      <path
        d="M22 10L38 33L28 36Z"
        fill={ART.rockSide}
      />
      <path
        d="M22 10L17.5 20L21 18.5L23 21L26.5 16.5Z"
        fill={NOTE_WHITE}
      />
      <path
        d="M22 10V3"
        strokeWidth="1.2"
        stroke={NOTE_INK}
      />
      <path
        d="M22 3L30 5.5L22 8Z"
        fill={RED}
      />
    </>
  ),
  sticker: (
    <>
      <g transform="translate(24 20) rotate(-6) scale(1.6)">
        <path
          d={SUMMIT}
          transform="translate(0.5 1.2)"
          strokeWidth="7"
          strokeLinejoin="round"
          fill={ART.softShadow}
          stroke={ART.softShadow}
        />
        <path
          d={SUMMIT}
          strokeWidth="6"
          strokeLinejoin="round"
          fill={NOTE_WHITE}
          stroke={NOTE_WHITE}
        />
        <path
          d={SUMMIT}
          strokeWidth="1.8"
          strokeLinejoin="round"
          fill={ORANGE}
          stroke={NOTE_INK}
        />
        <path
          d={SNOW_LINE}
          fill="none"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={NOTE_INK}
        />
      </g>
      <circle
        cx="24"
        cy="42"
        r="3"
        strokeWidth="2"
        fill={ORANGE}
        stroke={NOTE_WHITE}
      />
    </>
  ),
  patch: (
    <>
      <path
        d="M17 33L24 45L31 33Z"
        fill={ART.cream}
      />
      <circle
        cx="24.5"
        cy="22.5"
        r="18"
        fill={ART.softShadow}
      />
      <circle
        cx="24"
        cy="21"
        r="18"
        fill={ART.cream}
      />
      <circle
        cx="24"
        cy="21"
        r="14"
        fill={BLUE}
      />
      <circle
        cx="24"
        cy="21"
        r="16"
        fill="none"
        strokeWidth="1.2"
        strokeDasharray="3 2"
        stroke={darken(BLUE)}
      />
      <path
        d={`${SUMMIT}${SNOW_LINE}`}
        transform="translate(24 21)"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke={ART.cream}
      />
    </>
  ),
}

export function NoteMarkerGlyph({ id }: { id: NoteMarkerStyle; }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 48 48"
      className="block size-full"
    >
      {GLYPHS[id]}
    </svg>
  )
}
