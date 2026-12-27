'use client'

import { Button } from '@mantine/core'
import { IconArrowUp } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'

interface Props {
  name: string;
  onClick: () => void;
}

/** Sits in a label's row without making it taller; on touch screens the taps above it count too. */
export function PhotoMoveEarlierButton({ name, onClick }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <Button
      variant="subtle"
      color="gray"
      size="xs"
      className="-my-1.5 -mr-2 h-7! overflow-visible! px-2! text-(--mantine-color-text)! pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-top-4 pointer-coarse:after:bottom-0"
      leftSection={(
        <IconArrowUp
          aria-hidden
          size={14}
        />
      )}
      aria-label={t('moveEarlier', { name })}
      onClick={onClick}
    >
      {t('moveEarlierAction')}
    </Button>
  )
}
