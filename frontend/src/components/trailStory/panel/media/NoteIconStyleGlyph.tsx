import type { NoteIconStyle } from '@/lib/trailStory/notes'
import { getNoteSwatchStyle } from '@/lib/trailStory/noteStyle'
import { NoteIconSvg } from './NoteIconSvg'

interface Props {
  icon: string;
  color: string;
  iconStyle: NoteIconStyle;
}

/** The picked icon as it would look: on a square of its color, or drawn in it on the card's surface. */
export function NoteIconStyleGlyph({ icon, color, iconStyle }: Props) {
  const swatch = getNoteSwatchStyle(color, iconStyle, icon)
  const outline = iconStyle === 'outline'

  return (
    <span
      aria-hidden
      className="flex h-full w-full items-center justify-center"
      // The color is the note's own data.
      style={outline ? swatch : undefined}
    >
      <span
        className="flex h-10 w-10 items-center justify-center rounded-md"
        style={outline ? undefined : swatch}
      >
        <NoteIconSvg
          icon={icon}
          size={outline ? 34 : 24}
        />
      </span>
    </span>
  )
}
