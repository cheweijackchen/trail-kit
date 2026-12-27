'use client'

import { UnstyledButton } from '@mantine/core'
import { IconCrop } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { PhotoRatio } from '@/lib/trailStory/photos'
import { RatioSegments } from './RatioSegments'

const RATIOS = ['original', '1:1', '4:3', '3:4'] as const

interface Props {
  /** Null = a crop of one's own. */
  value: PhotoRatio | null;
  /** Width / height of the photo itself. */
  photoAspect: number;
  onSelect: (ratio: PhotoRatio) => void;
  onCrop: () => void;
}

/** How the shape of a photo is picked: the ratios side by side, and a button for a crop of one's own. */
export function PhotoRatioOptions({ value, photoAspect, onSelect, onCrop }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold">{t('ratio')}</span>
      <div className="flex gap-1.5">
        <RatioSegments
          className="min-w-0 flex-1"
          ratios={RATIOS}
          value={value}
          photoAspect={photoAspect}
          onChange={onSelect}
        />
        <UnstyledButton
          aria-pressed={value === null}
          className={clsx(
            'flex! w-12 shrink-0 flex-col items-center justify-center gap-1 rounded-md! text-[11px]! font-semibold!',
            value === null ? 'bg-(--mantine-color-body)! shadow-sm dark:bg-(--mantine-color-dark-3)!' : 'bg-(--ts-border)! dark:bg-(--mantine-color-dark-8)!',
          )}
          onClick={onCrop}
        >
          <IconCrop
            aria-hidden
            size={18}
          />
          {t('cropAction')}
        </UnstyledButton>
      </div>
    </div>
  )
}
