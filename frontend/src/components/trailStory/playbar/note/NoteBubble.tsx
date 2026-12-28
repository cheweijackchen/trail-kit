'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useNoteName } from '@/hooks/trailStory/useNoteName'
import { hasNoteText } from '@/lib/trailStory/notes'
import type { NoteTrackItem } from '@/lib/trailStory/noteTrack'
import classes from '../photo/PhotoTrack.module.scss'

interface Props {
  item: NoteTrackItem;
  /** Middle of what it is about, and the width of the track. */
  x: number;
  contentWidth: number;
}

/** The title of a note on the timeline, and what it adds to the video. */
export function NoteBubble({ item: { note, extraMs, hidden }, x, contentWidth }: Props) {
  const t = useTranslations('trail-story.noteTrack')
  const name = useNoteName()(note)

  return (
    <span
      aria-hidden
      data-testid="note-bubble"
      className={clsx(
        'pointer-events-none absolute bottom-full z-40 mb-0.5 max-w-56 -translate-x-1/2 truncate rounded px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        classes.bubble,
      )}
      style={{ left: Math.min(contentWidth - 80, Math.max(80, x)) }}
    >
      {hidden && hasNoteText(note) ? t('crowded', { title: name }) : name}
      {extraMs >= 50 && <span className="ml-1.5 font-mono">{t('added', { value: (extraMs / 1000).toFixed(1) })}</span>}
    </span>
  )
}
