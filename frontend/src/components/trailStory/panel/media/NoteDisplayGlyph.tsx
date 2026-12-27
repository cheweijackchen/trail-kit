import type { NoteDisplay } from '@/lib/trailStory/notes'

/** A card across the top of the video, or text beside the marker of its place. */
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
        className="fill-(--glyph-sheet)"
      />
      <path
        d="M0 74 L24 48 L42 66 L62 40 L96 72 V96 H0 Z"
        className="fill-(--glyph-block)"
      />
      <path
        d="M8 90 C26 82 34 72 48 70"
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        className="stroke-(--glyph-road)"
      />
      {/* The marker: its tip is on the route. */}
      <path
        d="M48 70 C45 63 39 60 39 54 a9 9 0 1 1 18 0 C57 60 51 63 48 70 Z"
        strokeWidth="2"
        className="fill-(--glyph-accent) stroke-(--glyph-halo)"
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
              className="fill-(--glyph-ink)"
            />
            <rect
              x="17"
              y="16"
              width="8"
              height="8"
              rx="2"
              className="fill-(--glyph-accent)"
            />
            <rect
              x="30"
              y="15"
              width="30"
              height="3.5"
              rx="1.5"
              className="fill-(--glyph-halo)"
            />
            <rect
              x="30"
              y="22"
              width="46"
              height="2.5"
              rx="1"
              className="fill-(--glyph-halo)"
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
              className="fill-(--glyph-ink)"
            />
            <rect
              x="62"
              y="55"
              width="30"
              height="3"
              rx="1"
              className="fill-(--glyph-ink)"
            />
          </>
        )}
    </svg>
  )
}
