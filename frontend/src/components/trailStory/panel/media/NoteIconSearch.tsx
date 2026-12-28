'use client'

import { TextInput } from '@mantine/core'
import { IconSearch } from '@tabler/icons-react'
import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'
import { NOTE_ICON_CATEGORIES, NOTE_ICONS, type NoteIcon } from '@/lib/trailStory/noteIcons'
import type { NoteIconStyle } from '@/lib/trailStory/notes'
import { NoteIconButton } from './NoteIconButton'
import { NOTE_ICON_GRID_CLASS } from './noteIconGrid'

interface Props {
  value: string | null;
  color: string;
  iconStyle: NoteIconStyle;
  onChange: (icon: string) => void;
}

/** In either language, whatever the interface shows. */
function matches(icon: NoteIcon, query: string): boolean {
  return [icon.id, icon.zh, icon.en, ...icon.keywords].some(word => word.toLowerCase().includes(query))
}

/** All the icons by category, narrowed down by what is typed. */
export function NoteIconSearch({ value, color, iconStyle, onChange }: Props) {
  const t = useTranslations('trail-story.media.notes')
  const lang = useLocale().startsWith('zh') ? 'zh' : 'en'
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const found = needle ? NOTE_ICONS.filter(icon => matches(icon, needle)) : NOTE_ICONS

  return (
    <div className="flex flex-col gap-2">
      <TextInput
        type="search"
        aria-label={t('iconSearch')}
        placeholder={t('iconSearchHint')}
        leftSection={(
          <IconSearch
            aria-hidden
            size={16}
          />
        )}
        classNames={{ input: 'max-lg:h-11!' }}
        value={query}
        onChange={event => setQuery(event.currentTarget.value)}
      />
      <div
        role="status"
        className="text-xs leading-relaxed text-(--ts-muted) empty:hidden"
      >
        {!found.length && t('iconNotFound', { query: query.trim() })}
      </div>
      {found.length > 0 && (
        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto overscroll-contain rounded-md border border-solid border-(--ts-border) p-1.5">
          {NOTE_ICON_CATEGORIES.map((category) => {
            const icons = found.filter(icon => icon.category === category.id)
            return icons.length > 0 && (
              <div
                key={category.id}
                role="group"
                aria-label={category[lang]}
                className="flex flex-col gap-1"
              >
                <span className="text-xs text-(--ts-muted)">{category[lang]}</span>
                <div className={NOTE_ICON_GRID_CLASS}>
                  {icons.map(icon => (
                    <NoteIconButton
                      key={icon.id}
                      icon={icon.id}
                      label={icon[lang]}
                      selected={icon.id === value}
                      color={color}
                      iconStyle={iconStyle}
                      onClick={() => onChange(icon.id)}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
