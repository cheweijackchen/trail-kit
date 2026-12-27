'use client'

import { SegmentedControl } from '@mantine/core'
import { IconArrowsDiagonal } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { PHOTO_RATIOS, type PhotoRatio } from '@/lib/trailStory/photos'
import { RatioShape } from './RatioShape'

interface Props {
  className?: string;
  ratios: readonly PhotoRatio[];
  /** Null when none of them is what the photo has. */
  value: PhotoRatio | null;
  /** Width / height of the photo itself. */
  photoAspect: number;
  onChange: (ratio: PhotoRatio) => void;
}

/** One ratio out of several, each drawn as its shape: a radio group, the picked one raised. */
export function RatioSegments({ className, ratios, value, photoAspect, onChange }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <SegmentedControl
      fullWidth
      withItemsBorders={false}
      aria-label={t('ratio')}
      // A value that is no item leaves every item unpicked.
      value={value ?? ''}
      data={ratios.map(ratio => ({
        value: ratio,
        label: (
          <RatioShape
            aspect={PHOTO_RATIOS[ratio] ?? photoAspect}
            label={ratio === 'original' || ratio === 'free' ? t(`crop.${ratio}`) : ratio}
            dashed={ratio === 'original'}
            icon={ratio === 'free' ? (
              <IconArrowsDiagonal
                aria-hidden
                size={18}
              />
            ) : undefined}
          />
        ),
      }))}
      classNames={{
        // Not a `--ts-*` variable: the crop dialog is outside their scope.
        root: clsx('bg-(--mantine-color-stone-2)! dark:bg-(--mantine-color-dark-8)!', className),
        indicator: 'bg-(--mantine-color-body)! dark:bg-(--mantine-color-dark-3)!',
        label: 'flex! h-12 w-full items-center justify-center px-0!',
      }}
      onChange={ratio => onChange(ratio as PhotoRatio)}
    />
  )
}
