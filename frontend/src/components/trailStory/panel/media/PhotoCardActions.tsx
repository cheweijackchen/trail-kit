'use client'

import { Button } from '@mantine/core'
import { IconArrowUp } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { PhotoDeleteButton } from './PhotoDeleteButton'

interface Props {
  name: string;
  /** Left out when no photo of the same place comes before it. */
  onMoveEarlier?: () => void;
  onDelete: (byKeyboard: boolean) => void;
}

/** First row below a card's header: in reach however long the settings are. */
export function PhotoCardActions({ name, onMoveEarlier, onDelete }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <div className="flex items-center justify-between gap-2 border-0 border-b border-solid border-(--mantine-color-default-border) pb-1.5">
      {onMoveEarlier && (
        <Button
          variant="subtle"
          color="gray"
          size="xs"
          className="-ml-2 h-8! px-2! text-(--mantine-color-text)! pointer-coarse:h-11!"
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
      <PhotoDeleteButton
        className="-mr-1 ml-auto"
        name={name}
        onDelete={onDelete}
      />
    </div>
  )
}
