'use client'

import { Button } from '@mantine/core'
import { IconArrowUp, IconTrash } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'

const BUTTON_CLASS = 'h-8! px-2! text-(--mantine-color-text)! pointer-coarse:h-11!'

interface Props {
  name: string;
  /** Left out when no photo of the same place comes before it. */
  onMoveEarlier?: () => void;
  onDelete: (byKeyboard: boolean) => void;
}

/** First row below a card's header: in reach however long the settings are, and delete is away from the toggle. */
export function PhotoCardActions({ name, onMoveEarlier, onDelete }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <div className="flex items-center justify-between gap-2 border-0 border-b border-solid border-(--mantine-color-default-border) pb-1.5">
      <Button
        variant="subtle"
        color="gray"
        size="xs"
        className={clsx(BUTTON_CLASS, '-ml-2 hover:text-(--mantine-color-error)! focus-visible:text-(--mantine-color-error)!')}
        leftSection={(
          <IconTrash
            aria-hidden
            size={16}
          />
        )}
        aria-label={t('delete', { name })}
        // A click made by the keyboard has no click count.
        onClick={event => onDelete(event.detail === 0)}
      >
        {t('deleteAction')}
      </Button>
      {onMoveEarlier && (
        <Button
          variant="subtle"
          color="gray"
          size="xs"
          className={clsx(BUTTON_CLASS, '-mr-2 ml-auto')}
          leftSection={(
            <IconArrowUp
              aria-hidden
              size={16}
            />
          )}
          aria-label={t('moveEarlier', { name })}
          onClick={onMoveEarlier}
        >
          {t('moveEarlierAction')}
        </Button>
      )}
    </div>
  )
}
