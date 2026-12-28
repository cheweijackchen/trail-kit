'use client'

import { Button, Paper } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { INVERSE_BUTTON_CLASS } from '../inverseButton'
import { SecondsStepper } from './SecondsStepper'

interface Props {
  /** Why "apply to all" was refused. */
  error: string | null;
  onApplyAll: () => void;
}

/** The display time of new photos, and giving it to every photo: nothing here changes a photo until it is applied. */
export function PhotoSecondsBar({ error, onApplyAll }: Props) {
  const t = useTranslations('trail-story.media')
  const photoSeconds = useTrailStoryStore.use.photoSeconds()
  const { setPhotoSeconds } = useTrailStoryActions()
  const titleId = useId()

  return (
    <Paper
      p="sm"
      role="group"
      aria-labelledby={titleId}
      className="flex! flex-col gap-2 md:max-lg:grid! md:max-lg:grid-cols-2 md:max-lg:gap-x-6"
    >
      <div className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-semibold md:max-lg:col-span-2">
        <span id={titleId}>{t('defaultSeconds')}</span>
        <span className="text-xs font-normal text-(--ts-muted)">{t('defaultSecondsHint')}</span>
      </div>
      {/* On tablets in the left column only: across the panel the button would be far too long. */}
      <div className="flex min-w-0 gap-2">
        <SecondsStepper
          label={t('defaultSeconds')}
          value={photoSeconds}
          onChange={setPhotoSeconds}
        />
        <Button
          classNames={{ root: `h-auto! min-h-9 min-w-0 flex-1 px-1! ${INVERSE_BUTTON_CLASS}` }}
          onClick={onApplyAll}
        >
          {t('applyAll')}
        </Button>
      </div>
      {error && (
        <div
          role="alert"
          className="text-xs leading-relaxed text-(--mantine-color-error) md:max-lg:col-span-2"
        >
          {error}
        </div>
      )}
    </Paper>
  )
}
