'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { MEDIA_KINDS, type MediaKind } from '@/store/trailStory/trailStorySlice'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { ComingSoon } from '../media/ComingSoon'
import { NotePanel } from '../media/NotePanel'
import { PhotoPanel } from '../media/PhotoPanel'

interface Props {
  media: TrailStoryMedia;
  /** While a video is being made nothing about the photos and notes can change. */
  locked: boolean;
  /** False while there is no map to click on. */
  mapReady: boolean;
}

export function MediaStep({ media, locked, mapReady }: Props) {
  const t = useTranslations('trail-story.media')
  const kind = useTrailStoryStore.use.mediaKind()
  const { setMediaKind } = useTrailStoryActions()

  return (
    <fieldset
      disabled={locked}
      className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0"
    >
      <SegmentedControl
        fullWidth
        aria-label={t('kindLabel')}
        disabled={locked}
        value={kind}
        data={MEDIA_KINDS.map(value => ({
          value,
          label: t(`kinds.${value}`),
        }))}
        classNames={{
          root: 'bg-(--ts-inset)!',
          indicator: 'bg-(--surface-inverse)!',
          // The indicator takes the size of the label, so the label fills its third.
          label: 'flex! min-h-9 w-full items-center justify-center font-semibold! data-active:text-(--text-inverse)! max-lg:min-h-11',
        }}
        onChange={value => setMediaKind(value as MediaKind)}
      />
      {kind === 'photos' && (
        <PhotoPanel
          media={media}
          mapReady={mapReady}
        />
      )}
      {kind === 'videos' && <ComingSoon kind={kind} />}
      {kind === 'notes' && (
        <NotePanel
          media={media}
          mapReady={mapReady}
        />
      )}
    </fieldset>
  )
}
