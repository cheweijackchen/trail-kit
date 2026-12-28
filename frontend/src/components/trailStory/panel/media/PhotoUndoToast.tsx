'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { useNoteName } from '@/hooks/trailStory/useNoteName'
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
  const nameOf = useNoteName()
  const last = removed.at(-1)?.photo
  const lastNote = removedNotes.at(-1)?.note
  /** The last restore ran into the locked total rather than the shared limit. */
  const [lockedOut, setLockedOut] = useState(false)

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
        unplacedMessage={t(lockedOut ? 'undo.unplacedLocked' : 'undo.unplaced')}
        duration={PHOTO_UNDO_MS}
        locked={locked}
        focusRequest={focusRequest}
        onUndo={() => {
          const result = restorePhoto()
          setLockedOut(!result.ok && result.reason === 'lock-limit')
          onRestored(last!.id)
          return result.ok
        }}
        onExpire={discardRemovedPhotos}
      />
      <UndoOffer
        item={lastNote}
        name={lastNote ? nameOf(lastNote) : ''}
        unplacedMessage={t(lockedOut ? 'notes.restoredUnplacedLocked' : 'notes.restoredUnplaced')}
        duration={PHOTO_UNDO_MS}
        locked={locked}
        focusRequest={noteFocusRequest}
        onUndo={() => {
          const result = restoreNote()
          setLockedOut(!result.ok && result.reason === 'lock-limit')
          onRestored(lastNote!.id)
          return result.ok
        }}
        onExpire={discardRemovedNotes}
      />
    </div>
  )
}
