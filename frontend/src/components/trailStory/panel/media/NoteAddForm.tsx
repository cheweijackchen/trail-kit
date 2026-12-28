'use client'

import { ActionIcon, Button, Paper } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { useLengthLimit } from '@/hooks/trailStory/useLengthLimit'
import { useNoteName } from '@/hooks/trailStory/useNoteName'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { NOTE_DRAFT_ID, type NoteForm } from '@/lib/trailStory/notes'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CARD_ICON_CLASS } from './cardIcon'
import { NoteFields } from './NoteFields'
import { PhotoPlaceControls } from './PhotoPlaceControls'
import { INVERSE_BUTTON_CLASS } from '../inverseButton'

interface Props {
  draft: NoteForm;
  media: TrailStoryMedia;
  mapReady: boolean;
  onCancel: () => void;
}

/** A new note being written; the preview shows it, and only "add" puts it in the video. */
export function NoteAddForm({ draft, media, mapReady, onCancel }: Props) {
  const t = useTranslations('trail-story.media')
  const notes = useTrailStoryStore.use.notes()
  const getLimit = useLengthLimit()
  const nameOf = useNoteName()
  const titleId = useId()
  const reasonId = useId()
  // Without a place it is counted against the shared limit alone.
  const limit = getLimit({
    notes: [...notes, {
      ...draft,
      id: NOTE_DRAFT_ID,
      position: draft.position ?? {
        segmentId: '',
        share: 0,
      },
    }],
  })
  const overLimit = limit !== null
  const reason = (limit && t(limit === 'stop-limit' ? 'errors.stopLimit' : 'errors.lockLimit'))
    || (!draft.position && t('notes.missing', { fields: t('notes.position') }))

  return (
    <Paper
      p="sm"
      withBorder={false}
      role="group"
      aria-labelledby={titleId}
      className="flex! flex-col gap-3 bg-(--ts-inset)!"
    >
      <div className="-my-1 -mr-1 flex items-center justify-between gap-2">
        <h3
          id={titleId}
          className="m-0 text-[13px] font-bold"
        >
          {t('notes.add')}
        </h3>
        <ActionIcon
          variant="transparent"
          color="gray"
          size={32}
          className={clsx(CARD_ICON_CLASS, 'hover:text-(--ts-muted)!')}
          aria-label={t('notes.cancelAdd')}
          onClick={onCancel}
        >
          <IconX
            aria-hidden
            size={17}
          />
        </ActionIcon>
      </div>
      <NoteFields
        value={draft}
        position={(
          <div className="flex flex-col gap-1.5">
            {!draft.position && <span className="text-xs font-semibold">{t('notes.position')}</span>}
            <PhotoPlaceControls
              item={{
                id: NOTE_DRAFT_ID,
                position: draft.position,
              }}
              name={nameOf(draft)}
              needRoute={t('notes.needRoute')}
              media={media}
              mapReady={mapReady}
            />
          </div>
        )}
        onChange={media.updateDraft}
      />
      {reason && (
        <div
          id={reasonId}
          role={overLimit ? 'alert' : undefined}
          className={overLimit ? 'text-xs leading-relaxed text-(--mantine-color-error)' : 'text-xs leading-relaxed text-(--ts-muted)'}
        >
          {reason}
        </div>
      )}
      <div className="flex gap-2">
        <Button
          variant="default"
          className="max-lg:h-11!"
          onClick={onCancel}
        >
          {t('notes.cancel')}
        </Button>
        <Button
          disabled={!!reason}
          aria-describedby={reason ? reasonId : undefined}
          classNames={{ root: `min-w-0 flex-1 max-lg:h-11! ${INVERSE_BUTTON_CLASS}` }}
          onClick={() => media.addDraft()}
        >
          {t('notes.add')}
        </Button>
      </div>
    </Paper>
  )
}
