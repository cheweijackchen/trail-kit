import clsx from 'clsx'
import type { NoteTrackItem } from '@/lib/trailStory/noteTrack'

interface Props {
  item: NoteTrackItem;
  left: number;
  width: number;
  selected?: boolean;
}

/** What a note looks like on the timeline: filled where it slows the video, outlined where it does not, a dot without a card. */
export function NoteBar({ item: { note, hidden }, left, width, selected }: Props) {
  return (
    <span
      aria-hidden
      data-testid="note-bar"
      data-kind={hidden ? 'dot' : note.pacing}
      className={clsx(
        'pointer-events-none absolute top-1/2 box-border -translate-y-1/2 border-2 border-solid',
        hidden ? 'size-2 -translate-x-1/2 rounded-full' : 'h-3 rounded-xs',
        selected && 'outline-2 outline-(--mantine-color-white) outline-solid',
      )}
      // The color is the note's own data.
      style={{
        left,
        width: hidden ? undefined : Math.max(4, width - 1),
        borderColor: note.color,
        backgroundColor: hidden || note.pacing === 'slow' ? note.color : 'transparent',
      }}
    />
  )
}
