'use client'

import { useTranslations } from 'next-intl'

/** Why the video cannot be made yet. */
export function PhotosLoadingNote() {
  const t = useTranslations('trail-story.export')

  return (
    <div
      role="status"
      className="text-[13px] leading-relaxed text-(--ts-muted)"
    >
      {t('photosLoading')}
    </div>
  )
}
