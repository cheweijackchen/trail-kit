'use client'

import { Switch } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useIsEnglishInterface } from '@/hooks/useIsEnglishInterface'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import { hasTrailTemplateLabels, resolveTrailTemplateId } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { SettingsAccordion } from '../SettingsAccordion'
import { FontSettings } from '../style/FontSettings'
import { MarkerSettings } from '../style/MarkerSettings'
import { SettingsItem } from '../style/SettingsItem'
import { StatsSettings } from '../style/StatsSettings'
import { TemplatePicker } from '../style/TemplatePicker'
import { TrackSettings } from '../style/TrackSettings'

export function StyleStep() {
  const t = useTranslations('trail-story.style')
  const data = useTrailStoryStore.use.data()
  const templateId = useTrailStoryStore.use.templateId()
  const trackWidthLevel = useTrailStoryStore.use.trackWidthLevel()
  const markerStyle = useTrailStoryStore.use.markerStyle()
  const fontFamily = useTrailStoryStore.use.fontFamily()
  const segmentCount = useTrailStoryStore.use.segments().length
  const showSegmentNames = useTrailStoryStore.use.showSegmentNames()
  const { updateSettings } = useTrailStoryActions()

  const isEnglish = useIsEnglishInterface()

  const shownTemplateId = data ? resolveTrailTemplateId(templateId, data) : templateId
  const template = VIDEO_TEMPLATES[shownTemplateId]
  const hasLabels = hasTrailTemplateLabels(shownTemplateId)
  // A template with only fixed labels has a setting here just when there is a label language to choose.
  const usesStats = template.showsText || template.maxStats !== undefined || (hasLabels && !isEnglish)

  return (
    <div className="flex flex-col gap-6">
      <TemplatePicker selected={template.id} />
      {segmentCount > 1 && (
        <Switch
          label={t('showSegmentNames')}
          checked={showSegmentNames}
          onChange={event => updateSettings({ showSegmentNames: event.currentTarget.checked })}
        />
      )}
      {/* Tablets: two columns that open independently. The gap stands in for the items' margin between the two halves. */}
      <SettingsAccordion
        multiple
        className="flex flex-col gap-(--mantine-spacing-2xs) md:max-lg:flex-row md:max-lg:items-start md:max-lg:gap-6"
      >
        <div className="min-w-0 md:max-lg:flex-1">
          <SettingsItem
            value="track"
            title={t('track')}
            summary={t(`widthLevels.${trackWidthLevel}`)}
          >
            <TrackSettings />
          </SettingsItem>
          <SettingsItem
            value="marker"
            title={t('marker')}
            summary={t(`markerStyles.${markerStyle}`)}
          >
            <MarkerSettings />
          </SettingsItem>
        </div>
        <div className="min-w-0 md:max-lg:flex-1">
          <SettingsItem
            value="font"
            title={t('font')}
            summary={t(`fonts.${fontFamily}`)}
          >
            <FontSettings />
          </SettingsItem>
          <SettingsItem
            value="stats"
            title={t('stats')}
            summary={usesStats ? undefined : t('statsUnused')}
            disabled={!usesStats}
          >
            {usesStats && (
              <StatsSettings
                template={template}
                hasLabels={hasLabels}
              />
            )}
          </SettingsItem>
        </div>
      </SettingsAccordion>
    </div>
  )
}
