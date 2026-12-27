'use client'

import { useTranslations } from 'next-intl'

export function ComingSoon({ kind }: { kind: 'videos' | 'notes'; }) {
  const t = useTranslations('trail-story.media')

  return (
    <div className="flex flex-col gap-1.5 rounded-md bg-(--ts-inset) px-4 py-10 text-center">
      <span className="font-bold">{t('soon.title')}</span>
      <span className="text-xs leading-relaxed text-(--ts-muted)">{t(`soon.${kind}`)}</span>
    </div>
  )
}
