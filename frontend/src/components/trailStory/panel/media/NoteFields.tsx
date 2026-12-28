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
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold">{t('display')}</span>
        <GlyphPicker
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
      <TextInput
        label={t('subtitle')}
        description={t('optional')}
        placeholder={t('subtitleHint')}
        maxLength={NOTE_MAX_LENGTH.subtitle}
        classNames={{
          label: 'text-xs!',
          input: 'max-lg:h-11!',
        }}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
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
        description={t('optional')}
        placeholder={t('descriptionHint')}
        maxLength={NOTE_MAX_LENGTH.description}
        classNames={{ label: 'text-xs!' }}
        inputWrapperOrder={['label', 'input', 'description', 'error']}
        {...descriptionInput}
      />
      {position}
      <div className="flex flex-col gap-1.5">
        {noText && (
          <span
            id={noTextId}
            className="text-xs leading-relaxed text-(--ts-muted)"
          >
            {t('noTextHint')}
          </span>
        )}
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
        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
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
      <NoteIconPicker
        value={value.icon}
        color={value.color}
        iconStyle={value.iconStyle}
        styleDisabled={noText}
        onChange={icon => onChange({ icon })}
        onStyleChange={iconStyle => onChange({ iconStyle })}
      />
      <NoteColorField
        value={value.color}
        onChange={color => onChange({ color })}
      />
    </div>
  )
}
