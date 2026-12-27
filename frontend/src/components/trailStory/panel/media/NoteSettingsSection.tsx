'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import {
  NOTE_LEAD_SECONDS,
  NOTE_SIZE_LEVELS,
  NOTE_SLOWDOWN_RATES,
  type NoteSlowdown,
} from '@/lib/trailStory/notes'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { SecondsStepper } from './SecondsStepper'
import { Field } from '../Field'
import { INVERSE_SEGMENT_CLASSES } from '../inverseSegments'
import { LevelSlider } from '../LevelSlider'
import { SettingsAccordion } from '../SettingsAccordion'
import { SettingsItem } from '../style/SettingsItem'

const SLOWDOWNS = Object.keys(NOTE_SLOWDOWN_RATES) as NoteSlowdown[]
const SIZES = ['markerSizeLevel', 'textSizeLevel'] as const

/** What all notes share, folded away: it is set once. */
export function NoteSettingsSection() {
  const t = useTranslations('trail-story.media.notes')
  const sizeT = useTranslations('trail-story.style')
  const settings = useTrailStoryStore.use.noteSettings()
  const { updateNoteSettings } = useTrailStoryActions()
  /** Why a stronger slowdown was refused. */
  const [refusal, setRefusal] = useState<'slowdownRefused' | 'slowdownLockRefused' | null>(null)
  const slowdownId = useId()

  return (
    <SettingsAccordion>
      <SettingsItem
        value="notes"
        title={t('settings')}
        summary=""
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span
              id={slowdownId}
              className="text-[13px] font-semibold"
            >
              {t('slowdown')}
            </span>
            <SegmentedControl
              fullWidth
              aria-labelledby={slowdownId}
              value={settings.slowdown}
              data={SLOWDOWNS.map(id => ({
                value: id,
                label: t(`slowdowns.${id}`, { percent: NOTE_SLOWDOWN_RATES[id] * 100 }),
              }))}
              classNames={{
                ...INVERSE_SEGMENT_CLASSES,
                label: `max-lg:flex! max-lg:min-h-11 max-lg:items-center max-lg:justify-center ${INVERSE_SEGMENT_CLASSES.label}`,
              }}
              onChange={(value) => {
                const result = updateNoteSettings({ slowdown: value as NoteSlowdown })
                setRefusal(result.ok ? null : result.reason === 'lock-limit' ? 'slowdownLockRefused' : 'slowdownRefused')
              }}
            />
            {refusal && (
              <div
                role="alert"
                className="text-xs leading-relaxed text-(--mantine-color-error)"
              >
                {t(refusal)}
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 text-[13px] font-semibold">
            <span>{t('lead')}</span>
            <SecondsStepper
              label={t('lead')}
              range={NOTE_LEAD_SECONDS}
              value={settings.leadSeconds}
              onChange={leadSeconds => updateNoteSettings({ leadSeconds })}
            />
          </div>
          {SIZES.map((key) => {
            const level = key === 'textSizeLevel' ? t(`textSizes.${settings[key]}`) : sizeT(`sizeLevels.${settings[key]}`)
            return (
              <Field
                key={key}
                label={t(key)}
                value={level}
              >
                <LevelSlider
                  thumbLabel={t(key)}
                  min={NOTE_SIZE_LEVELS.min}
                  max={NOTE_SIZE_LEVELS.max}
                  valueText={level}
                  value={settings[key]}
                  onChange={next => updateNoteSettings({ [key]: next })}
                />
              </Field>
            )
          })}
        </div>
      </SettingsItem>
    </SettingsAccordion>
  )
}
