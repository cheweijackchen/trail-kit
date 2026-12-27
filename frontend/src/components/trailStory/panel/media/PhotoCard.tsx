'use client'

import { ActionIcon, Paper, UnstyledButton } from '@mantine/core'
import { IconArrowUp, IconCheck, IconPencil, IconTrash } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CroppedPhoto } from './CroppedPhoto'
import { PhotoEditor } from './PhotoEditor'
import { PhotoPlaceControls } from './PhotoPlaceControls'

/** Bare icons; on touch screens an unseen margin around them takes the taps too (the button must not clip it). */
const ICON_BUTTON_CLASS = 'overflow-visible! text-(--mantine-color-text)! pointer-coarse:after:absolute pointer-coarse:after:-inset-x-0.5 pointer-coarse:after:-inset-y-1.5'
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
  const editRef = useRef<HTMLButtonElement>(null)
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
      editRef.current?.focus()
      focusCard(null)
    }
  }, [focusRequested, focusCard])

  function handleMoveEarlier() {
    media.moveEarlier(photo.id, index!)
    // The button goes away once the photo is the first.
    editRef.current?.focus()
  }

  const EditIcon = editing ? IconCheck : IconPencil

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
        <div className="-mt-1 -mr-1 flex shrink-0 gap-1">
          {!!index && (
            <ActionIcon
              variant="subtle"
              color="gray"
              size={32}
              className={ICON_BUTTON_CLASS}
              aria-label={t('moveEarlier', { name: photo.name })}
              onClick={handleMoveEarlier}
            >
              <IconArrowUp
                aria-hidden
                size={17}
              />
            </ActionIcon>
          )}
          <ActionIcon
            ref={editRef}
            data-photo-edit
            variant="subtle"
            color="gray"
            size={32}
            className={ICON_BUTTON_CLASS}
            aria-expanded={editing}
            aria-label={t(editing ? 'done' : 'edit', { name: photo.name })}
            onClick={() => media.toggleEdit(photo.id)}
          >
            <EditIcon
              aria-hidden
              size={17}
            />
          </ActionIcon>
          <ActionIcon
            variant="subtle"
            color="gray"
            size={32}
            className={clsx(ICON_BUTTON_CLASS, 'hover:text-(--mantine-color-error)! focus-visible:text-(--mantine-color-error)!')}
            aria-label={t('delete', { name: photo.name })}
            // A click made by the keyboard has no click count.
            onClick={event => onDelete(event.detail === 0)}
          >
            <IconTrash
              aria-hidden
              size={17}
            />
          </ActionIcon>
        </div>
      </div>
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
