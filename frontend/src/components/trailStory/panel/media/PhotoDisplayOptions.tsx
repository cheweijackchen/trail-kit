'use client'

import { Paper, SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { CAPTION_PLACEMENTS, type CaptionPlacement } from '@/lib/trailStory/photos'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { INVERSE_SEGMENT_CLASSES } from '../inverseSegments'
import { KeepPhotoPinsSwitch } from '../KeepPhotoPinsSwitch'

/** How all photos are shown: a change here takes effect at once. */
export function PhotoDisplayOptions() {
  const t = useTranslations('trail-story.media')
  const placement = useTrailStoryStore.use.captionPlacement()
  const { setCaptionPlacement } = useTrailStoryActions()
  const titleId = useId()
  const placementId = useId()

  return (
    <Paper
      p="sm"
      role="group"
      aria-labelledby={titleId}
      className="flex! flex-col gap-2.5"
    >
      <div
        id={titleId}
        className="text-[13px] font-semibold"
      >
        {t('display')}
      </div>
      <div className="flex flex-col gap-1.5">
        <span
          id={placementId}
          className="text-xs"
        >
          {t('captionPlacement')}
        </span>
        <SegmentedControl
          fullWidth
          aria-labelledby={placementId}
          value={placement}
          data={CAPTION_PLACEMENTS.map(value => ({
            value,
            label: t(`captionPlacements.${value}`),
          }))}
          classNames={{
            ...INVERSE_SEGMENT_CLASSES,
            label: `max-lg:flex! max-lg:min-h-11 max-lg:items-center max-lg:justify-center ${INVERSE_SEGMENT_CLASSES.label}`,
          }}
          onChange={value => setCaptionPlacement(value as CaptionPlacement)}
        />
      </div>
      <KeepPhotoPinsSwitch />
    </Paper>
  )
}
