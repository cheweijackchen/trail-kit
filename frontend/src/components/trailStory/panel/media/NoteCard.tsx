'use client'

import { ActionIcon, Paper, UnstyledButton } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { useNoteName } from '@/hooks/trailStory/useNoteName'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { hasNoteText, type TrailNote } from '@/lib/trailStory/notes'
import { CARD_ICON_CLASS } from './cardIcon'
import { NoteBadge } from './NoteBadge'
import { NoteFields } from './NoteFields'
import { PhotoDeleteButton } from './PhotoDeleteButton'
import { PhotoPlaceControls } from './PhotoPlaceControls'

interface Props {
  note: TrailNote;
  /** Which of its place's notes; null while unplaced. */
  index: number | null;
  /** Mileage of its place, formatted. */
  mileage: string | null;
  media: TrailStoryMedia;
  mapReady: boolean;
  onDelete: (byKeyboard: boolean) => void;
}

export function NoteCard({ note, index, mileage, media, mapReady, onDelete }: Props) {
  const t = useTranslations('trail-story.media')
  const open = media.editingNoteId === note.id
  const placed = note.position !== null
  const cardRef = useRef<HTMLLIElement>(null)
  const focusRef = useRef<HTMLButtonElement>(null)
  const name = useNoteName()(note)
  const summary = hasNoteText(note) ? t(`notes.summaries.${note.pacing}`, { seconds: note.seconds }) : t('notes.summaries.markerOnly')
  const choosing = media.choice?.itemId === note.id

  // When picked by its marker, and when it asks which pass. A frame later: a panel that has just been opened scrolls to
  // its top after this.
  useEffect(() => {
    if (!open) {
      return
    }
    const frame = requestAnimationFrame(() => cardRef.current?.scrollIntoView?.({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [open, choosing])

  const focusRequested = media.focusId === note.id
  const { focusCard } = media
  // Just added, or brought back by "undo".
  useEffect(() => {
    if (focusRequested) {
      focusRef.current?.focus()
      focusCard(null)
    }
  }, [focusRequested, focusCard])

  function handleMoveEarlier() {
    media.moveNoteEarlier(note.id, index!)
    // The button goes away once the note is the first.
    focusRef.current?.focus()
  }

  return (
    <Paper
      ref={cardRef}
      component="li"
      p="xs"
      withBorder={false}
      data-note-id={note.id}
      data-selected={open || undefined}
      aria-current={open || undefined}
      className={clsx('flex! flex-col gap-2.5 border-2! border-solid! bg-(--ts-inset)!', open ? 'border-(--mantine-color-yellow-5)!' : 'border-transparent!')}
    >
      <div className="flex items-start gap-1">
        <UnstyledButton
          aria-label={t(placed ? 'jumpTo' : 'select', { name })}
          className="flex! min-w-0 flex-1 items-center gap-2"
          onClick={() => (placed ? media.showNote(note.id) : media.toggleNote(note.id))}
        >
          <NoteBadge
            icon={note.icon}
            color={note.color}
            iconStyle={note.iconStyle}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{name}</span>
            <span className="text-xs text-(--ts-muted)">{mileage ? `${mileage}・${summary}` : summary}</span>
          </span>
        </UnstyledButton>
        <div className="-mt-1 -mr-1 flex shrink-0 gap-2">
          {open && (
            <PhotoDeleteButton
              name={name}
              onDelete={onDelete}
            />
          )}
          <ActionIcon
            ref={focusRef}
            data-note-focus
            variant="subtle"
            color="gray"
            size={32}
            className={CARD_ICON_CLASS}
            aria-expanded={open}
            aria-label={t('settings', { name })}
            onClick={() => media.toggleNote(note.id)}
          >
            <IconChevronDown
              aria-hidden
              size={17}
              className={clsx('transition-transform motion-reduce:transition-none', open && 'rotate-180')}
            />
          </ActionIcon>
        </div>
      </div>
      {placed && hasNoteText(note) && !media.hasCard(note.id) && (
        <div className="text-xs leading-relaxed text-(--mantine-color-error)">{t('notes.crowded')}</div>
      )}
      {media.notice?.itemId === note.id && (media.notice.kind === 'stopLimit' || media.notice.kind === 'lockLimit') && (
        <div
          role="alert"
          className="text-xs leading-relaxed text-(--mantine-color-error)"
        >
          {t(`errors.${media.notice.kind}`)}
        </div>
      )}
      {open && (
        <NoteFields
          value={note}
          position={(
            <PhotoPlaceControls
              item={note}
              name={name}
              needRoute={t('notes.needRoute')}
              media={media}
              mapReady={mapReady}
              onMoveEarlier={index ? handleMoveEarlier : undefined}
            />
          )}
          onChange={patch => media.changeNote(note.id, patch)}
        />
      )}
    </Paper>
  )
}
