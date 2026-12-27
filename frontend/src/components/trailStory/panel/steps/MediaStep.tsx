'use client'

import { SegmentedControl } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { ComingSoon } from '../media/ComingSoon'
import { PhotoPanel } from '../media/PhotoPanel'

const KINDS = ['photos', 'videos', 'notes'] as const

interface Props {
  media: TrailStoryMedia;
  /** While a video is being made nothing about the photos can change. */
  locked: boolean;
  /** False while there is no map to click on. */
  mapReady: boolean;
}

export function MediaStep({ media, locked, mapReady }: Props) {
  const t = useTranslations('trail-story.media')
  const [kind, setKind] = useState<typeof KINDS[number]>('photos')
  const selectedPhotoId = useTrailStoryStore.use.selectedPhotoId()
  const [shownSelection, setShownSelection] = useState(selectedPhotoId)

  // A photo picked on the track brings its card into sight.
  if (shownSelection !== selectedPhotoId) {
    setShownSelection(selectedPhotoId)
    if (selectedPhotoId) {
      setKind('photos')
    }
  }

  // Photos left out of a pick or a drop are reported on the photo tab.
  const [shownSkipped, setShownSkipped] = useState(media.skippedFiles)
  if (shownSkipped !== media.skippedFiles) {
    setShownSkipped(media.skippedFiles)
    if (media.skippedFiles > 0) {
      setKind('photos')
    }
  }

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
        data={KINDS.map(value => ({
          value,
          label: t(`kinds.${value}`),
        }))}
        classNames={{
          root: 'bg-(--ts-inset)!',
          indicator: 'bg-(--surface-inverse)!',
          // The indicator takes the size of the label, so the label fills its third.
          label: 'flex! min-h-9 w-full items-center justify-center font-semibold! data-active:text-(--text-inverse)! max-lg:min-h-11',
        }}
        onChange={value => setKind(value as typeof KINDS[number])}
      />
      {kind === 'photos'
        ? (
          <PhotoPanel
            media={media}
            mapReady={mapReady}
          />
        )
        : <ComingSoon kind={kind} />}
    </fieldset>
  )
}
