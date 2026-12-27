'use client'

import { Button, Paper } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { useLengthLimit } from '@/hooks/trailStory/useLengthLimit'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { NOTE_DRAFT_ID, type NoteForm } from '@/lib/trailStory/notes'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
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
  const titleId = useId()
  const reasonId = useId()
  const missing = [
    ...(draft.title.trim() ? [] : [t('notes.title')]),
    ...(draft.position ? [] : [t('notes.position')]),
  ]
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
    || (missing.length > 0 && t('notes.missing', { fields: missing.join(t('notes.listSeparator')) }))

  return (
    <Paper
      p="sm"
      withBorder={false}
      role="group"
      aria-labelledby={titleId}
      className="flex! flex-col gap-3 bg-(--ts-inset)!"
    >
      <h3
        id={titleId}
        className="m-0 text-[13px] font-bold"
      >
        {t('notes.add')}
      </h3>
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
              name={draft.title || t('notes.untitled')}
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
