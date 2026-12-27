'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { PhotoTrackModel } from '@/hooks/trailStory/usePhotoTrack'
import classes from './PhotoTrack.module.scss'
import type { useTimelineGestures } from '../camera/useTimelineGestures'

interface Props {
  track: PhotoTrackModel;
  gestures: ReturnType<typeof useTimelineGestures>;
  contentWidth: number;
}

/** The photos under the camera views, to see where the video stops for them. */
export function PhotoStrip({ track: { blocks, schedule, selectedId }, gestures, contentWidth }: Props) {
  const t = useTranslations('trail-story.photoTrack')

  return (
    <div
      role="img"
      aria-label={t('strip', { count: blocks.length })}
      className={clsx('relative mt-1 h-3 rounded-sm', classes.strip)}
      {...gestures.scrubHandlers(false)}
      onClick={gestures.handleTrackClick}
    >
      {blocks.map(block => (
        <span
          key={block.photo.id}
          className={clsx('pointer-events-none absolute inset-y-0.5 rounded-xs', block.photo.id === selectedId ? classes.photoMarkSelected : classes.photoMark)}
          style={{
            left: (block.startMs / schedule.durationMs) * contentWidth,
            width: Math.max(2, ((block.durationMs / schedule.durationMs) * contentWidth) - 1),
          }}
        />
      ))}
    </div>
  )
}
