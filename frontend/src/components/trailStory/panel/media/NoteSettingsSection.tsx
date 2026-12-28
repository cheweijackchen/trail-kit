'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import {
  NOTE_LEAD_SECONDS,
  NOTE_MARKER_SIZE_LEVELS,
  NOTE_MARKER_STYLES,
  NOTE_SLOWDOWN_RATES,
  NOTE_TEXT_SIZE_LEVELS,
  type NoteSlowdown,
} from '@/lib/trailStory/notes'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { NoteMarkerGlyph } from './NoteMarkerGlyph'
import { SecondsStepper } from './SecondsStepper'
import { Field } from '../Field'
import { GlyphPicker } from '../GlyphPicker'
import { INVERSE_SEGMENT_CLASSES } from '../inverseSegments'
import { LevelSlider } from '../LevelSlider'
import { SettingsAccordion } from '../SettingsAccordion'
import { SettingsItem } from '../style/SettingsItem'

const SLOWDOWNS = Object.keys(NOTE_SLOWDOWN_RATES) as NoteSlowdown[]
const SIZES = [
  ['markerSizeLevel', NOTE_MARKER_SIZE_LEVELS],
  ['textSizeLevel', NOTE_TEXT_SIZE_LEVELS],
] as const

/** What all notes share, folded away: it is set once. */
export function NoteSettingsSection() {
  const t = useTranslations('trail-story.media.notes')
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
        {/* Tablets: two columns, the marker style beside the timing, the two sizes side by side. */}
        <div className="flex flex-col gap-4 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:grid-rows-[auto_1fr] md:max-lg:items-start md:max-lg:gap-x-6">
          <div className="flex min-w-0 flex-col gap-2">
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
                label: (
                  <span className="flex flex-col items-center leading-tight whitespace-nowrap">
                    <span>{t(`slowdowns.${id}`)}</span>
                    {/* Faded from the text around it, so that it reads on the selected segment too. */}
                    <span className="text-[10px] font-normal opacity-65">
                      {`${Math.round(NOTE_SLOWDOWN_RATES[id] * 100)}%`}
                    </span>
                  </span>
                ),
              }))}
              classNames={{
                ...INVERSE_SEGMENT_CLASSES,
                label: `flex! items-center justify-center px-0! text-xs! max-lg:min-h-11 ${INVERSE_SEGMENT_CLASSES.label}`,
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
          <div className="flex min-w-0 flex-col gap-2 md:max-lg:col-start-2 md:max-lg:row-span-2 md:max-lg:row-start-1">
            <span className="text-[13px] font-semibold">{t('markerStyle')}</span>
            <GlyphPicker
              label={t('markerStyle')}
              className="grid-cols-[repeat(4,minmax(0,3.5rem))]"
              tone="neutral"
              value={settings.markerStyle}
              options={NOTE_MARKER_STYLES.map(id => ({
                id,
                label: t(`markerStyles.${id}`),
                glyph: <NoteMarkerGlyph id={id} />,
              }))}
              onChange={markerStyle => updateNoteSettings({ markerStyle })}
            />
            <span className="text-xs leading-relaxed text-(--mantine-color-dimmed)">{t('markerStyleHint')}</span>
          </div>
          {SIZES.map(([key, range]) => {
            const level = key === 'textSizeLevel' ? t(`textSizes.${settings[key]}`) : t(`markerSizes.${settings[key]}`)
            return (
              <Field
                key={key}
                label={t(key)}
                value={level}
              >
                <LevelSlider
                  thumbLabel={t(key)}
                  min={range.min}
                  max={range.max}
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
