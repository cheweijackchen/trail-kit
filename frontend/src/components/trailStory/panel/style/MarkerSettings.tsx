'use client'

import { SegmentedControl } from '@mantine/core'
import { IconCircleFilled, IconNavigationFilled } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import type { FlyoverMarkerStyle } from '@/lib/shareVideo/types'
import { clampLevel } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { INVERSE_SEGMENT_CLASSES } from '../inverseSegments'
import { LevelSlider } from '../LevelSlider'

/** As the markers look in the video. */
const STYLES: { value: FlyoverMarkerStyle; Icon: typeof IconCircleFilled; }[] = [
  {
    value: 'dot',
    Icon: IconCircleFilled,
  },
  {
    value: 'arrow',
    Icon: IconNavigationFilled,
  },
]

export function MarkerSettings() {
  const t = useTranslations('trail-story.style')
  const markerStyle = useTrailStoryStore.use.markerStyle()
  const markerSizeLevel = useTrailStoryStore.use.markerSizeLevel()
  const { updateSettings } = useTrailStoryActions()

  return (
    <>
      <SegmentedControl
        fullWidth
        aria-label={t('marker')}
        value={markerStyle}
        data={STYLES.map(({ value, Icon }) => ({
          value,
          label: (
            <span className="flex items-center justify-center gap-1.5">
              <Icon
                aria-hidden
                size={14}
              />
              {t(`markerStyles.${value}`)}
            </span>
          ),
        }))}
        classNames={INVERSE_SEGMENT_CLASSES}
        onChange={value => updateSettings({ markerStyle: value as FlyoverMarkerStyle })}
      />
      <Field
        label={t('size')}
        value={t(`sizeLevels.${markerSizeLevel}`)}
      >
        <LevelSlider
          thumbLabel={t('size')}
          min={1}
          max={5}
          valueText={t(`sizeLevels.${markerSizeLevel}`)}
          value={markerSizeLevel}
          onChange={value => updateSettings({ markerSizeLevel: clampLevel(value) })}
        />
      </Field>
    </>
  )
}
