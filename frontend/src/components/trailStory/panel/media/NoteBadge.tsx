import { getNoteIconColor } from '@/lib/trailStory/noteStyle'
import { NoteIconSvg } from './NoteIconSvg'

interface Props {
  icon: string | null;
  color: string;
}

/** A note's color with its icon: what stands for it in the list and while it is being placed. */
export function NoteBadge({ icon, color }: Props) {
  return (
    <span
      aria-hidden
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md"
      // The color is the note's own data.
      style={{
        backgroundColor: color,
        color: getNoteIconColor(color),
      }}
    >
      <NoteIconSvg
        icon={icon}
        size={22}
      />
    </span>
  )
}
