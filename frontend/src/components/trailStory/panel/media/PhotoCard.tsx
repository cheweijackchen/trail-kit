'use client'

import { ActionIcon, Paper, UnstyledButton } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CroppedPhoto } from './CroppedPhoto'
import { PhotoCardActions } from './PhotoCardActions'
import { PhotoEditor } from './PhotoEditor'
import { PhotoPlaceControls } from './PhotoPlaceControls'

/** A bare icon; on touch screens an unseen margin around it takes the taps too (the button must not clip it). */
const TOGGLE_CLASS = '-mt-1 -mr-1 shrink-0 overflow-visible! text-(--mantine-color-text)! pointer-coarse:after:absolute pointer-coarse:after:-inset-1.5'
const THUMBNAIL_PX = 56

interface Props {
  photo: TrailPhoto;
  /** Which of its place's photos; null while unplaced. */
  index: number | null;
  /** Mileage of its place, formatted. */
  mileage: string | null;
  media: TrailStoryMedia;
  mapReady: boolean;
  onDelete: (byKeyboard: boolean) => void;
}

export function PhotoCard({ photo, index, mileage, media, mapReady, onDelete }: Props) {
  const t = useTranslations('trail-story.media')
  const selected = useTrailStoryStore.use.selectedPhotoId() === photo.id
  const editing = media.editingId === photo.id
  const cardRef = useRef<HTMLLIElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const seconds = t('secondsValue', { seconds: photo.seconds })

  const choosing = media.choice?.photoId === photo.id

  // When picked on the photo track, and when it asks which pass. A frame later: a panel that has just been opened
  // scrolls to its top after this.
  useEffect(() => {
    if (!selected) {
      return
    }
    const frame = requestAnimationFrame(() => cardRef.current?.scrollIntoView?.({ block: 'nearest' }))
    return () => cancelAnimationFrame(frame)
  }, [selected, choosing])

  const focusRequested = media.focusId === photo.id
  const { focusCard } = media
  // Brought back by "undo".
  useEffect(() => {
    if (focusRequested) {
      toggleRef.current?.focus()
      focusCard(null)
    }
  }, [focusRequested, focusCard])

  function handleMoveEarlier() {
    media.moveEarlier(photo.id, index!)
    // The button goes away once the photo is the first.
    toggleRef.current?.focus()
  }

  return (
    <Paper
      ref={cardRef}
      component="li"
      p="xs"
      withBorder={false}
      data-photo-id={photo.id}
      data-selected={selected || undefined}
      aria-current={selected || undefined}
      className={clsx('flex! flex-col gap-2.5 border-2! border-solid! bg-(--ts-inset)!', selected ? 'border-(--mantine-color-yellow-5)!' : 'border-transparent!')}
    >
      <div className="flex items-start gap-1">
        <UnstyledButton
          aria-label={t(photo.position ? 'jumpTo' : 'select', { name: photo.name })}
          className="flex! min-w-0 flex-1 items-center gap-2"
          onClick={() => media.open(photo.id)}
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center">
            <CroppedPhoto
              className="rounded-sm"
              image={photo.image}
              crop={photo.crop}
              maxWidth={THUMBNAIL_PX}
              maxHeight={THUMBNAIL_PX}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold">{photo.name}</span>
            <span className="text-xs text-(--ts-muted)">{mileage ? `${mileage}・${seconds}` : seconds}</span>
          </span>
        </UnstyledButton>
        {/* At the card's top right corner. */}
        <ActionIcon
          ref={toggleRef}
          data-photo-toggle
          variant="subtle"
          color="gray"
          size={32}
          className={TOGGLE_CLASS}
          aria-expanded={editing}
          aria-label={t('settings', { name: photo.name })}
          onClick={() => media.toggleEdit(photo.id)}
        >
          <IconChevronDown
            aria-hidden
            size={17}
            className={clsx('transition-transform motion-reduce:transition-none', editing && 'rotate-180')}
          />
        </ActionIcon>
      </div>
      {(editing || !photo.position) && (
        <PhotoCardActions
          name={photo.name}
          onMoveEarlier={index ? handleMoveEarlier : undefined}
          onDelete={onDelete}
        />
      )}
      {(editing || !photo.position) && (
        <PhotoPlaceControls
          photo={photo}
          media={media}
          mapReady={mapReady}
        />
      )}
      {media.notice?.photoId === photo.id && media.notice.kind === 'stopLimit' && (
        <div
          role="alert"
          className="text-xs leading-relaxed text-(--mantine-color-error)"
        >
          {t('errors.stopLimit')}
        </div>
      )}
      {editing && (
        <PhotoEditor
          photo={photo}
          media={media}
        />
      )}
    </Paper>
  )
}
