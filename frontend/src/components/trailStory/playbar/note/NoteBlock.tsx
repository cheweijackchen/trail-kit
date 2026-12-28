'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useNoteName } from '@/hooks/trailStory/useNoteName'
import type { NoteTrackModel } from '@/hooks/trailStory/useNoteTrack'
import { hasNoteText, NOTE_SECONDS } from '@/lib/trailStory/notes'
import type { NoteTrackItem } from '@/lib/trailStory/noteTrack'
import type { Box } from '@/lib/trailStory/photoTrack'
import { NoteBar } from './NoteBar'
import classes from '../photo/PhotoTrack.module.scss'

/** A narrower block has no handle until it is selected: it would cover what picks it. */
const HANDLE_MIN_PX = 28

interface Props {
  item: NoteTrackItem;
  /** Where it is drawn, and what can be pressed for it. */
  box: Box;
  hit: Box;
  selected: boolean;
  place: string;
  track: NoteTrackModel;
  onHover: (id: string | null) => void;
}

/** One note on the track being edited: pressed to open or move it, stretched at its right end. */
export function NoteBlock({ item, box, hit, selected, place, track, onHover }: Props) {
  const t = useTranslations('trail-story.noteTrack')
  const { preview, disabled } = track
  const { note, hidden } = item
  const name = useNoteName()(note)
  const withText = hasNoteText(note)
  const resizing = preview?.id === note.id && preview.mode === 'resize' ? preview : null
  const seconds = resizing?.seconds ?? note.seconds
  // The card may be shorter than asked: stretching adds to what it has.
  const width = resizing ? Math.max(4, box.width + ((resizing.seconds - note.seconds) * 1000 * resizing.pxPerMs)) : box.width
  const hover = {
    onPointerEnter: () => onHover(note.id),
    onPointerLeave: () => onHover(null),
    onFocus: () => onHover(note.id),
    onBlur: () => onHover(null),
  }

  return (
    <>
      <NoteBar
        item={item}
        left={box.left}
        width={width}
        selected={selected}
      />
      <div
        role="button"
        data-note-block={note.id}
        tabIndex={0}
        aria-pressed={selected}
        aria-disabled={disabled}
        aria-label={hidden && withText
          ? t('crowded', { title: name })
          : t(withText ? 'block' : 'markerBlock', {
            title: name,
            place,
            seconds: note.seconds,
          })}
        className={clsx('absolute inset-y-0 rounded-md', selected ? 'z-11' : 'z-3', classes.hit)}
        style={{
          left: hit.left,
          width: hit.width,
        }}
        {...hover}
        onPointerDown={event => track.startDrag(event, 'move', note.id, selected)}
        onClick={(event) => {
          event.stopPropagation()
          track.pickByClick(note.id)
        }}
        onKeyDown={event => track.handleKey(event, 'move', note.id)}
      />
      {!hidden && (
        <div
          role="slider"
          tabIndex={0}
          data-note-handle={note.id}
          aria-label={t('handle', { title: name })}
          aria-disabled={disabled}
          aria-valuemin={NOTE_SECONDS.min}
          aria-valuemax={NOTE_SECONDS.max}
          aria-valuenow={seconds}
          aria-valuetext={t('seconds', { value: seconds })}
          className={clsx(
            'absolute inset-y-0 flex items-center',
            selected
              ? 'z-20 w-3.5 -translate-x-1 justify-start pointer-coarse:w-11'
              : ['z-4 w-2 -translate-x-full justify-end pointer-coarse:hidden', classes.quiet, hit.width < HANDLE_MIN_PX && 'pointer-events-none'],
            classes.handle,
          )}
          style={{ left: selected || resizing ? box.left + Math.max(width, hit.width) : hit.left + hit.width }}
          {...hover}
          onPointerDown={event => track.startDrag(event, 'resize', note.id, selected)}
          onClick={event => event.stopPropagation()}
          onKeyDown={event => track.handleKey(event, 'resize', note.id)}
        >
          <span className={clsx('h-4 w-1.5 rounded-full', classes.grip)} />
        </div>
      )}
    </>
  )
}
