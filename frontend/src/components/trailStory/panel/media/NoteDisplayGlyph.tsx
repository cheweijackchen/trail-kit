import { COLOR_PALETTES } from '@/lib/colorPalettes'
import type { NoteDisplay } from '@/lib/trailStory/notes'
import { MARKER_ART as ART, NOTE_INK, NOTE_WHITE } from '@/lib/trailStory/noteStyle'

const [RED] = COLOR_PALETTES.retro

/** A card across the top of the video, or text beside the marker of its place. The land stays pale behind both. */
export function NoteDisplayGlyph({ id }: { id: NoteDisplay; }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 96 96"
      className="block h-full w-full"
    >
      <rect
        width="96"
        height="96"
        className="fill-(--mantine-color-stone-2) dark:fill-(--mantine-color-stone-4)"
      />
      <path
        d="M0 62 L20 42 L34 54 L58 30 L80 50 L96 40 V96 H0 Z"
        className="fill-(--mantine-color-stone-3) dark:fill-(--mantine-color-stone-5)"
      />
      <path
        d="M0 76 L26 62 Q48 54 70 64 L96 74 V96 H0 Z"
        className="fill-(--mantine-color-stone-4) dark:fill-(--mantine-color-stone-6)"
      />
      <path
        d="M8 90 C26 82 34 72 48 70"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-(--mantine-color-stone-7) dark:stroke-(--mantine-color-stone-2)"
      />
      {/* The marker: its tip is on the route. */}
      <ellipse
        cx="48"
        cy="71"
        rx="6"
        ry="2.2"
        fill={ART.softShadow}
      />
      <path
        d="M48 70 C45 63 38 59.5 38 52.5 a10 10 0 1 1 20 0 C58 59.5 51 63 48 70 Z"
        strokeWidth="2"
        strokeLinejoin="round"
        fill={RED}
        stroke={NOTE_WHITE}
      />
      <circle
        cx="48"
        cy="52.5"
        r="3.4"
        fill={NOTE_WHITE}
      />
      {id === 'screen'
        ? (
          <>
            <rect
              x="12"
              y="10"
              width="72"
              height="20"
              rx="4"
              fill={NOTE_INK}
            />
            <rect
              x="17"
              y="16"
              width="8"
              height="8"
              rx="2"
              fill={RED}
            />
            <rect
              x="30"
              y="15"
              width="30"
              height="3.5"
              rx="1.5"
              fill={NOTE_WHITE}
            />
            <rect
              x="30"
              y="22"
              width="46"
              height="2.5"
              rx="1"
              fill={NOTE_WHITE}
            />
          </>
        )
        : (
          <>
            <rect
              x="62"
              y="48"
              width="20"
              height="4"
              rx="1.5"
              fill={NOTE_INK}
            />
            <rect
              x="62"
              y="55"
              width="30"
              height="3"
              rx="1"
              fill={NOTE_INK}
            />
          </>
        )}
    </svg>
  )
}
