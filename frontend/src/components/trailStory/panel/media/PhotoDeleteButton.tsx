'use client'

import { ActionIcon } from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { CARD_ICON_CLASS } from './cardIcon'

interface Props {
  className?: string;
  name: string;
  onDelete: (byKeyboard: boolean) => void;
}

export function PhotoDeleteButton({ className, name, onDelete }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <ActionIcon
      variant="transparent"
      color="gray"
      size={32}
      className={clsx(CARD_ICON_CLASS, 'hover:text-(--mantine-color-error)! focus-visible:text-(--mantine-color-error)!', className)}
      aria-label={t('delete', { name })}
      // A click made by the keyboard has no click count.
      onClick={event => onDelete(event.detail === 0)}
    >
      <IconTrash
        aria-hidden
        size={17}
      />
    </ActionIcon>
  )
}
