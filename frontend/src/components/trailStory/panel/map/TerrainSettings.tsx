'use client'

import { Switch } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { TERRAIN_EXAGGERATION_RANGE } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'
import { SettingsItem } from '../style/SettingsItem'

export function TerrainSettings() {
  const t = useTranslations('trail-story.map')
  const terrainEnabled = useTrailStoryStore.use.terrainEnabled()
  const terrainExaggeration = useTrailStoryStore.use.terrainExaggeration()
  const { updateSettings } = useTrailStoryActions()
  const exaggerationText = `${terrainExaggeration.toFixed(1)}×`

  return (
    <SettingsItem
      value="terrain"
      title={t('terrain')}
      summary={terrainEnabled ? exaggerationText : t('terrainOff')}
    >
      <Switch
        label={t('terrainSwitch')}
        checked={terrainEnabled}
        onChange={event => updateSettings({ terrainEnabled: event.currentTarget.checked })}
      />
      <Field
        label={t('exaggeration')}
        value={exaggerationText}
      >
        <LevelSlider
          thumbLabel={t('exaggeration')}
          min={TERRAIN_EXAGGERATION_RANGE.min}
          max={TERRAIN_EXAGGERATION_RANGE.max}
          step={TERRAIN_EXAGGERATION_RANGE.step}
          disabled={!terrainEnabled}
          valueText={exaggerationText}
          value={terrainExaggeration}
          onChange={value => updateSettings({ terrainExaggeration: value })}
        />
        <div className="text-xs leading-relaxed text-(--ts-muted)">{t(terrainEnabled ? 'exaggerationNote' : 'flatNote')}</div>
      </Field>
    </SettingsItem>
  )
}
