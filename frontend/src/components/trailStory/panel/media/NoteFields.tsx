'use client'

import { SegmentedControl, Textarea, TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { useComposedInput } from '@/hooks/useComposedInput'
import {
  hasNoteText,
  NOTE_DISPLAYS,
  NOTE_MAX_LENGTH,
  NOTE_PACINGS,
  NOTE_SECONDS,
  type NoteFields as Fields,
  type NotePacing,
  type NotePatch,
} from '@/lib/trailStory/notes'
import { INVERSE_SEGMENT_CLASSES } from '../inverseSegments'
import { NoteColorField } from './NoteColorField'
import { NoteDisplayGlyph } from './NoteDisplayGlyph'
import { NoteIconPicker } from './NoteIconPicker'
import { NoteTitleField } from './NoteTitleField'
import { SecondsStepper } from './SecondsStepper'
import { GlyphPicker } from '../GlyphPicker'

interface Props {
  value: Fields;
  /** Where the note is on the route, and the ways of changing that. */
  position: React.ReactNode;
  onChange: (patch: NotePatch) => void;
}

/** Every field of a note, for writing a new one and for editing one. */
export function NoteFields({ value, position, onChange }: Props) {
  const t = useTranslations('trail-story.media.notes')
  const pacingId = useId()
  const noTextId = useId()
  /** What only shapes the text card waits for some text; its values are kept. Not the display: it comes before the text. */
  const noText = !hasNoteText(value)
  const subtitleInput = useComposedInput(value.subtitle, subtitle => onChange({ subtitle }))
  const descriptionInput = useComposedInput(value.description, description => onChange({ description }))

  return (
    // Tablets: two columns. The display with the position under it, beside the texts; then the pacing beside the time.
    <div className="flex flex-col gap-3 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:grid-rows-[auto_1fr] md:max-lg:items-start md:max-lg:gap-x-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-semibold">{t('display')}</span>
        <GlyphPicker
          tone="neutral"
          label={t('display')}
          value={value.display}
          options={NOTE_DISPLAYS.map(id => ({
            id,
            label: t(`displays.${id}`),
            glyph: <NoteDisplayGlyph id={id} />,
          }))}
          onChange={display => onChange({ display })}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-3 md:max-lg:col-start-2 md:max-lg:row-span-2 md:max-lg:row-start-1">
        <TextInput
          label={t('subtitle')}
          placeholder={t('subtitleHint')}
          maxLength={NOTE_MAX_LENGTH.subtitle}
          classNames={{
            // Tablets: level with the label of the column beside it.
            label: 'text-xs! md:max-lg:mb-1.5! md:max-lg:block!',
            input: 'max-lg:h-11!',
          }}
          {...subtitleInput}
        />
        <NoteTitleField
          value={value.title}
          onChange={title => onChange({ title })}
        />
        <Textarea
          autosize
          minRows={2}
          label={t('description')}
          placeholder={t('descriptionHint')}
          maxLength={NOTE_MAX_LENGTH.description}
          classNames={{ label: 'text-xs! md:max-lg:mb-1.5! md:max-lg:block!' }}
          {...descriptionInput}
        />
      </div>
      <div className="min-w-0">{position}</div>
      <div className="flex flex-col gap-1.5 md:max-lg:col-span-2 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-x-6">
        {noText && (
          <span
            id={noTextId}
            className="text-xs leading-relaxed text-(--ts-muted) md:max-lg:col-span-2"
          >
            {t('noTextHint')}
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1.5">
          <span
            id={pacingId}
            className="text-xs font-semibold"
          >
            {t('pacing')}
          </span>
          <SegmentedControl
            fullWidth
            aria-labelledby={pacingId}
            aria-describedby={noText ? noTextId : undefined}
            disabled={noText}
            value={value.pacing}
            data={NOTE_PACINGS.map(id => ({
              value: id,
              label: t(`pacings.${id}`),
            }))}
            classNames={{
              ...INVERSE_SEGMENT_CLASSES,
              // The card already has the inset color.
              root: 'bg-(--ts-surface)!',
              label: `max-lg:flex! max-lg:min-h-11 max-lg:items-center max-lg:justify-center ${INVERSE_SEGMENT_CLASSES.label}`,
            }}
            onChange={pacing => onChange({ pacing: pacing as NotePacing })}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-xs font-semibold md:max-lg:flex-col md:max-lg:items-start md:max-lg:justify-start md:max-lg:gap-1.5">
          <span>{t('seconds')}</span>
          <SecondsStepper
            label={t('seconds')}
            range={NOTE_SECONDS}
            value={value.seconds}
            disabled={noText}
            onChange={seconds => onChange({ seconds })}
          />
        </div>
      </div>
      <div className="min-w-0 md:max-lg:col-span-2">
        <NoteIconPicker
          value={value.icon}
          color={value.color}
          iconStyle={value.iconStyle}
          styleDisabled={noText}
          onChange={icon => onChange({ icon })}
          onStyleChange={iconStyle => onChange({ iconStyle })}
        />
      </div>
      <div className="min-w-0 md:max-lg:col-span-2">
        <NoteColorField
          value={value.color}
          onChange={color => onChange({ color })}
        />
      </div>
    </div>
  )
}
