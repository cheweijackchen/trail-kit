'use client'

import { Button } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

export const PHOTO_UNDO_MS = 6000

interface Props {
  /** While a video is being made nothing about the photos can change. */
  locked: boolean;
  /** A new value moves the focus to the undo button. */
  focusRequest: number;
  onRestored: (id: string) => void;
}

/**
 * Offers to undo a photo delete for a while, then releases the picture. It lives with the page, not the panel, which
 * may be closed meanwhile. The time stands still while it is pointed at or has the focus.
 */
export function PhotoUndoToast({ locked, focusRequest, onRestored }: Props) {
  const t = useTranslations('trail-story.media.undo')
  const removed = useTrailStoryStore.use.removedPhotos()
  const { restorePhoto, discardRemovedPhotos } = useTrailStoryActions()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  /** Says that a photo came back, but not to its place. */
  const [unplaced, setUnplaced] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const last = removed.at(-1)?.photo
  const held = hovered || focused || locked

  // The offer can also go away by itself (a new photo took the place), without telling that it lost either.
  if (!last && (hovered || focused)) {
    setHovered(false)
    setFocused(false)
  }

  useEffect(() => {
    if (focusRequest) {
      buttonRef.current?.focus()
    }
  }, [focusRequest])

  // Each delete starts the time anew.
  useEffect(() => {
    if (!last || held) {
      return
    }
    const timer = window.setTimeout(discardRemovedPhotos, PHOTO_UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [last, held, discardRemovedPhotos])

  useEffect(() => {
    if (!unplaced) {
      return
    }
    const timer = window.setTimeout(() => setUnplaced(false), PHOTO_UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [unplaced])

  // Leaving the page gives up on them.
  useEffect(() => () => discardRemovedPhotos(), [discardRemovedPhotos])

  function handleUndo() {
    const id = last!.id
    setUnplaced(!restorePhoto().ok)
    onRestored(id)
  }

  return (
    // Always there, so that screen readers hear what appears in it.
    <div
      role="status"
      className="pointer-events-none fixed inset-x-2 bottom-20 z-30 flex flex-col gap-2 lg:right-auto lg:bottom-3 lg:left-22 lg:w-72"
    >
      {unplaced && (
        <div className="pointer-events-auto rounded-md bg-(--surface-inverse) px-3 py-2 text-[13px] leading-relaxed text-(--text-inverse) shadow-lg">
          {t('unplaced')}
        </div>
      )}
      {last && (
        <div
          className="pointer-events-auto flex items-center gap-2 rounded-md bg-(--surface-inverse) py-1.5 pr-1.5 pl-3 text-[13px] text-(--text-inverse) shadow-lg"
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          <span className="min-w-0 flex-1 truncate">{t('deleted', { name: last.name })}</span>
          <Button
            ref={buttonRef}
            variant="default"
            size="xs"
            className="h-9! shrink-0 max-lg:h-11!"
            disabled={locked}
            onClick={handleUndo}
          >
            {t('action')}
          </Button>
        </div>
      )}
    </div>
  )
}
