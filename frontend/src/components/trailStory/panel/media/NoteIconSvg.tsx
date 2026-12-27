import { getNoteIcon } from '@/lib/trailStory/noteIcons'

interface Props {
  /** Null or unknown = the dot the video draws instead. */
  icon: string | null;
  size: number;
}

/** A note's icon, from the same paths the video draws. */
export function NoteIconSvg({ icon, size }: Props) {
  const paths = getNoteIcon(icon)?.paths

  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths
        ? paths.map(d => (
          <path
            key={d}
            d={d}
          />
        ))
        : (
          <circle
            cx="12"
            cy="12"
            r="4"
            fill="currentColor"
          />
        )}
    </svg>
  )
}
