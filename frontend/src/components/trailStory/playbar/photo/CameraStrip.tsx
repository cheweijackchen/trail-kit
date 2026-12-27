'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { type PhotoSchedule, toVideoMs } from '@/lib/trailStory/photoTimeline'
import classes from './PhotoTrack.module.scss'
import type { useTimelineGestures } from '../camera/useTimelineGestures'

interface Props {
  editor: CameraViewEditor;
  /** As the photo track shows it. */
  schedule: PhotoSchedule;
  gestures: ReturnType<typeof useTimelineGestures>;
  contentWidth: number;
}

/** The camera views under the photos, to compare only. */
export function CameraStrip({ editor: { placed }, schedule, gestures, contentWidth }: Props) {
  const t = useTranslations('trail-story.photoTrack')
  const xAt = (contentMs: number) => (toVideoMs(schedule, contentMs) / schedule.durationMs) * contentWidth

  return (
    <div
      role="img"
      aria-label={t('cameraStrip', { count: placed.length })}
      className={clsx('relative mt-1 h-3 rounded-sm', classes.strip)}
      {...gestures.scrubHandlers(false)}
      onClick={gestures.handleTrackClick}
    >
      {placed.map(view => (
        <span
          key={view.id}
          className={clsx('pointer-events-none absolute inset-y-0.5 rounded-xs', classes.viewMark)}
          style={{
            left: xAt(view.startMs),
            width: Math.max(2, xAt(view.endMs) - xAt(view.startMs)),
          }}
        />
      ))}
    </div>
  )
}
