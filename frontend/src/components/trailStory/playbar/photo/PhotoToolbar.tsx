'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { PhotoTrackModel } from '@/hooks/trailStory/usePhotoTrack'
import classes from './PhotoTrack.module.scss'

interface Props {
  track: PhotoTrackModel;
  compact: boolean;
}

/** The timeline's top row while photos are edited: the selected photo, what to do, or why nothing changed. */
export function PhotoToolbar({ track, compact }: Props) {
  const t = useTranslations('trail-story.photoTrack')
  const { blocks, selectedId, overLimit, preview } = track
  const selected = blocks.find(block => block.photo.id === selectedId)?.photo
  const refused = overLimit || (preview?.mode === 'resize' && preview.overLimit)

  let text = t(blocks.length ? (compact ? 'hintTouch' : 'hint') : 'empty')
  if (selected?.position) {
    const seconds = preview?.mode === 'resize' && preview.id === selected.id ? preview.seconds : selected.seconds
    text = [selected.name, track.placeLabel(selected.position), t('seconds', { value: seconds.toFixed(1) })].join(' ・ ')
  }

  return (
    <div className="flex h-7 items-center justify-center px-2 text-xs font-medium lg:text-sm">
      <span
        role="status"
        className={clsx('truncate', refused && classes.warning)}
      >
        {refused ? t('overLimit') : text}
      </span>
    </div>
  )
}
