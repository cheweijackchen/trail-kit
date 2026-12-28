'use client'

import { TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useComposedInput } from '@/hooks/useComposedInput'
import { NOTE_MAX_LENGTH } from '@/lib/trailStory/notes'

interface Props {
  value: string;
  onChange: (title: string) => void;
}

export function NoteTitleField({ value, onChange }: Props) {
  const t = useTranslations('trail-story.media.notes')
  const input = useComposedInput(value, onChange)

  return (
    <TextInput
      label={t('title')}
      description={t('optional')}
      placeholder={t('titleHint')}
      maxLength={NOTE_MAX_LENGTH.title}
      classNames={{
        label: 'text-xs!',
        input: 'max-lg:h-11!',
      }}
      inputWrapperOrder={['label', 'input', 'description', 'error']}
      {...input}
    />
  )
}
