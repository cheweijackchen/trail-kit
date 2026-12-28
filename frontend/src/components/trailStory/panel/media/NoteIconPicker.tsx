'use client'

import { Button } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import clsx from 'clsx'
import { useLocale, useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { COMMON_NOTE_ICON_IDS, getNoteIcon } from '@/lib/trailStory/noteIcons'
import { NOTE_ICON_STYLES, type NoteIconStyle } from '@/lib/trailStory/notes'
import { NoteIconButton } from './NoteIconButton'
import { NOTE_ICON_GRID_CLASS } from './noteIconGrid'
import { NoteIconSearch } from './NoteIconSearch'
import { NoteIconStyleGlyph } from './NoteIconStyleGlyph'
import { GlyphPicker } from '../GlyphPicker'

interface Props {
  value: string | null;
  color: string;
  iconStyle: NoteIconStyle;
  /** The style only shows in the text card. */
  styleDisabled?: boolean;
  onChange: (icon: string | null) => void;
  onStyleChange: (iconStyle: NoteIconStyle) => void;
}

/** The common icons and "none" at hand; all the others behind a search. */
export function NoteIconPicker({ value, color, iconStyle, styleDisabled, onChange, onStyleChange }: Props) {
  const t = useTranslations('trail-story.media.notes')
  const lang = useLocale().startsWith('zh') ? 'zh' : 'en'
  const [searching, setSearching] = useState(false)
  const searchId = useId()
  const current = getNoteIcon(value)
  // One picked in the search comes after them, so it is in sight and nothing moves.
  const extra = current && !COMMON_NOTE_ICON_IDS.includes(current.id) ? [current.id] : []

  return (
    <div
      role="group"
      aria-label={t('icon')}
      className="flex flex-col gap-1.5"
    >
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{t('icon')}</span>
        <span className="text-(--ts-muted)">{current ? current[lang] : t('noIcon')}</span>
      </div>
      <div className={NOTE_ICON_GRID_CLASS}>
        {[...COMMON_NOTE_ICON_IDS, null, ...extra].map(id => (
          <NoteIconButton
            key={id ?? 'none'}
            icon={id}
            label={getNoteIcon(id)?.[lang] ?? t('noIconShort')}
            selected={id === value}
            color={color}
            iconStyle={iconStyle}
            onClick={() => onChange(id)}
          />
        ))}
      </div>
      <Button
        variant="subtle"
        color="gray"
        size="xs"
        className="self-start text-(--mantine-color-text)! max-lg:h-11!"
        aria-expanded={searching}
        aria-controls={searchId}
        rightSection={(
          <IconChevronDown
            aria-hidden
            size={14}
            className={clsx(searching && 'rotate-180')}
          />
        )}
        onClick={() => setSearching(!searching)}
      >
        {t('moreIcons')}
      </Button>
      <div id={searchId}>
        {searching && (
          <NoteIconSearch
            value={value}
            color={color}
            iconStyle={iconStyle}
            onChange={onChange}
          />
        )}
      </div>
      {current && (
        <div className="flex flex-col gap-1.5 py-1">
          <span className="text-xs font-semibold">{t('iconStyle')}</span>
          <GlyphPicker
            label={t('iconStyle')}
            className="grid-cols-[repeat(3,minmax(0,4rem))]"
            value={iconStyle}
            disabled={styleDisabled}
            options={NOTE_ICON_STYLES.map(id => ({
              id,
              label: t(`iconStyles.${id}`),
              glyph: (
                <NoteIconStyleGlyph
                  icon={current.id}
                  color={color}
                  iconStyle={id}
                />
              ),
            }))}
            onChange={onStyleChange}
          />
        </div>
      )}
    </div>
  )
}
