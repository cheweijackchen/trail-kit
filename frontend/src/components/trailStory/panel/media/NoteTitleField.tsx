'use client'

import { TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useComposedInput } from '@/hooks/useComposedInput'
import { NOTE_MAX_LENGTH } from '@/lib/trailStory/notes'

interface Props {
  value: string;
  /** An emptied field is not passed on, and gets the last title back when it is left: a note always has one. */
  keepsTitle: boolean;
  onChange: (title: string) => void;
}

export function NoteTitleField({ value, keepsTitle, onChange }: Props) {
  const t = useTranslations('trail-story.media.notes')
  /** The emptied field; null shows the stored title. */
  const [empty, setEmpty] = useState<string | null>(null)
  const input = useComposedInput(empty ?? value, handleChange)

  function handleChange(next: string) {
    const held = keepsTitle && !next.trim()
    setEmpty(held ? next : null)
    if (!held) {
      onChange(next)
    }
  }

  return (
    <TextInput
      required
      label={t('title')}
      placeholder={t('titleHint')}
      maxLength={NOTE_MAX_LENGTH.title}
      classNames={{
        label: 'text-xs!',
        input: 'max-lg:h-11!',
      }}
      {...input}
      onBlur={() => setEmpty(null)}
    />
  )
}
