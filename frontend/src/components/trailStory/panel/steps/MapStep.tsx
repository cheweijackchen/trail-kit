'use client'

import { Alert, Switch } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { BaseMapPicker } from '../map/BaseMapPicker'
import { TerrainSettings } from '../map/TerrainSettings'
import { SettingsAccordion } from '../SettingsAccordion'

interface Props {
  /** Part of the chosen basemap could not be loaded. */
  loadFailed?: boolean;
  /** Names or contour lines could not be loaded. */
  overlayFailed?: boolean;
}

export function MapStep({ loadFailed = false, overlayFailed = false }: Props) {
  const t = useTranslations('trail-story.map')
  const baseMap = useTrailStoryStore.use.baseMap()
  const peakLabels = useTrailStoryStore.use.peakLabels()
  const placeNames = useTrailStoryStore.use.placeNames()
  const contourLines = useTrailStoryStore.use.contourLines()
  // Names and contour figures are only drawn around a route.
  const hasRoute = useTrailStoryStore(s => s.segments.length > 0)
  const { updateSettings } = useTrailStoryActions()
  // The standard map always names places.
  const namesBuiltIn = baseMap === 'standard'

  return (
    // Tablets: two columns. The second row takes the slack, so the terrain stays right under the base map.
    <div className="flex flex-col gap-6 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-start md:max-lg:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        <Field label={t('baseMap')}>
          <BaseMapPicker
            value={baseMap}
            onChange={value => updateSettings({ baseMap: value })}
          />
          {loadFailed && (
            <Alert
              color="orange"
              icon={(
                <IconAlertTriangle
                  aria-hidden
                  size={18}
                />
              )}
            >
              {t('loadFailed')}
            </Alert>
          )}
        </Field>
      </div>
      <div className="min-w-0 md:max-lg:col-start-2 md:max-lg:row-span-2 md:max-lg:row-start-1">
        <Field label={t('overlays')}>
          <div className="flex flex-col gap-2">
            <Switch
              label={t('peakLabels')}
              description={t(hasRoute ? 'peakLabelsNote' : 'appliesWithRoute')}
              checked={peakLabels}
              onChange={event => updateSettings({ peakLabels: event.currentTarget.checked })}
            />
            <Switch
              label={t('placeNames')}
              description={namesBuiltIn ? t('placeNamesBuiltIn') : (!hasRoute && t('appliesWithRoute'))}
              disabled={namesBuiltIn}
              checked={namesBuiltIn || placeNames}
              onChange={event => updateSettings({ placeNames: event.currentTarget.checked })}
            />
            <Switch
              label={t('contourLines')}
              description={t(hasRoute ? 'contourLinesNote' : 'contourLinesNoRouteNote')}
              checked={contourLines}
              onChange={event => updateSettings({ contourLines: event.currentTarget.checked })}
            />
            {overlayFailed && (
              <Alert
                color="orange"
                icon={(
                  <IconAlertTriangle
                    aria-hidden
                    size={18}
                  />
                )}
              >
                {t('overlayFailed')}
              </Alert>
            )}
          </div>
        </Field>
      </div>
      <div className="min-w-0">
        <SettingsAccordion>
          <TerrainSettings />
        </SettingsAccordion>
      </div>
    </div>
  )
}
