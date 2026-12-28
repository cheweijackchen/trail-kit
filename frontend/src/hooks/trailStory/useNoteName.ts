'use client'

import { useLocale, useTranslations } from 'next-intl'
import { getNoteName } from '@/lib/trailStory/noteName'

/** `getNoteName` in the language of the interface. */
export function useNoteName() {
  const t = useTranslations('trail-story.media.notes')
  const lang = useLocale().startsWith('zh') ? 'zh' : 'en'
  return (note: Parameters<typeof getNoteName>[0]) => getNoteName(note, lang, t('untitled'))
}
