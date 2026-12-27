'use client'

import { useTranslations } from 'next-intl'
import { useEffect } from 'react'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { UndoOffer } from './UndoOffer'

export const PHOTO_UNDO_MS = 6000

interface Props {
  /** While a video is being made nothing about the photos and notes can change. */
  locked: boolean;
  /** A new value moves the focus to the undo button of a photo, or of a note. */
  focusRequest: number;
  noteFocusRequest?: number;
  onRestored: (id: string) => void;
}

/**
 * Offers to undo a photo or note delete for a while, then gives it up (and releases the picture). It lives with the
 * page, not the panel, which may be closed meanwhile.
 */
export function PhotoUndoToast({ locked, focusRequest, noteFocusRequest = 0, onRestored }: Props) {
  const t = useTranslations('trail-story.media')
  const removed = useTrailStoryStore.use.removedPhotos()
  const removedNotes = useTrailStoryStore.use.removedNotes()
  const { restorePhoto, discardRemovedPhotos, restoreNote, discardRemovedNotes } = useTrailStoryActions()
  const last = removed.at(-1)?.photo
  const lastNote = removedNotes.at(-1)?.note

  // Leaving the page gives up on them.
  useEffect(() => () => {
    discardRemovedPhotos()
    discardRemovedNotes()
  }, [discardRemovedPhotos, discardRemovedNotes])

  return (
    // Always there, so that screen readers hear what appears in it.
    <div
      role="status"
      className="pointer-events-none fixed inset-x-2 bottom-20 z-30 flex flex-col gap-2 lg:right-auto lg:bottom-3 lg:left-22 lg:w-72"
    >
      <UndoOffer
        item={last}
        name={last?.name ?? ''}
        unplacedMessage={t('undo.unplaced')}
        duration={PHOTO_UNDO_MS}
        locked={locked}
        focusRequest={focusRequest}
        onUndo={() => {
          const { ok } = restorePhoto()
          onRestored(last!.id)
          return ok
        }}
        onExpire={discardRemovedPhotos}
      />
      <UndoOffer
        item={lastNote}
        name={lastNote?.title ?? ''}
        unplacedMessage={t('notes.restoredUnplaced')}
        duration={PHOTO_UNDO_MS}
        locked={locked}
        focusRequest={noteFocusRequest}
        onUndo={() => {
          const { ok } = restoreNote()
          onRestored(lastNote!.id)
          return ok
        }}
        onExpire={discardRemovedNotes}
      />
    </div>
  )
}
