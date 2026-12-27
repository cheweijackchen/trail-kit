'use client'

import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { PhotoDisplayOptions } from './PhotoDisplayOptions'
import { PhotoList } from './PhotoList'
import { PhotoSecondsBar } from './PhotoSecondsBar'
import { PhotoUpload } from './PhotoUpload'

interface Props {
  media: TrailStoryMedia;
  mapReady: boolean;
}

export function PhotoPanel({ media, mapReady }: Props) {
  const t = useTranslations('trail-story.media')
  const uploadRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const notice = media.notice?.photoId === null ? media.notice : null

  /** The card after the deleted one takes the focus, or the one before it; without any, the upload area. */
  function focusNeighbour(id: string) {
    const cards = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[data-photo-id]') ?? [])
    const i = cards.findIndex(card => card.dataset.photoId === id)
    const neighbour = cards[i + 1] ?? cards[i - 1]
    const target = neighbour?.querySelector<HTMLElement>('[data-photo-toggle]') ?? uploadRef.current
    // The panel stays where it is scrolled to.
    target?.focus({ preventScroll: true })
  }

  function handleDelete(id: string, byKeyboard: boolean) {
    // The deleted card held the focus. By keyboard it goes on to "undo" instead.
    if (!byKeyboard) {
      focusNeighbour(id)
    }
    media.remove(id, byKeyboard)
  }

  return (
    <div
      ref={panelRef}
      className="flex flex-col gap-4"
    >
      <PhotoUpload
        buttonRef={uploadRef}
        loading={media.loading}
        errors={media.fileErrors}
        skipped={media.skippedFiles}
        onFiles={media.addFiles}
      />
      <PhotoSecondsBar
        error={notice ? t(`errors.${notice.kind}`, { km: '' }) : null}
        onApplyAll={media.applyAll}
      />
      <PhotoDisplayOptions />
      <PhotoList
        media={media}
        mapReady={mapReady}
        onDelete={handleDelete}
      />
    </div>
  )
}
