'use client'

import { Button, Switch } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { clampLevel } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { INVERSE_BUTTON_CLASS } from '../inverseButton'
import { LevelSlider } from '../LevelSlider'
import { RouteColorField } from './RouteColorField'

export function TrackSettings() {
  const t = useTranslations('trail-story.style')
  const trackColor = useTrailStoryStore.use.trackColor()
  const trackWidthLevel = useTrailStoryStore.use.trackWidthLevel()
  const showRemainingRoute = useTrailStoryStore.use.showRemainingRoute()
  const { updateSettings, clearSegmentColors } = useTrailStoryActions()
  const segments = useTrailStoryStore.use.segments()
  // A lone segment is drawn in the color of the video, whatever it had among others.
  const ownColorCount = segments.length > 1 ? segments.filter(segment => segment.color !== null).length : 0

  return (
    <>
      <RouteColorField
        color={trackColor}
        onChange={color => updateSettings({ trackColor: color })}
      >
        {ownColorCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-(--ts-muted)">
            {t('ownColors', { count: ownColorCount })}
            <Button
              size="xs"
              className={INVERSE_BUTTON_CLASS}
              onClick={clearSegmentColors}
            >
              {t('resetColors')}
            </Button>
          </div>
        )}
      </RouteColorField>
      <Field
        label={t('width')}
        value={t(`widthLevels.${trackWidthLevel}`)}
      >
        <LevelSlider
          thumbLabel={t('width')}
          min={1}
          max={5}
          valueText={t(`widthLevels.${trackWidthLevel}`)}
          value={trackWidthLevel}
          onChange={value => updateSettings({ trackWidthLevel: clampLevel(value) })}
        />
      </Field>
      <Switch
        label={t('showRemaining')}
        checked={showRemainingRoute}
        onChange={event => updateSettings({ showRemainingRoute: event.currentTarget.checked })}
      />
    </>
  )
}
