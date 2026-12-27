'use client'

import { useTranslations } from 'next-intl'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { PhotoCaptionField } from './PhotoCaptionField'
import { PhotoRatioPicker } from './PhotoRatioPicker'
import { SecondsStepper } from './SecondsStepper'

interface Props {
  photo: TrailPhoto;
  media: TrailStoryMedia;
}

export function PhotoEditor({ photo, media }: Props) {
  const t = useTranslations('trail-story.media')

  return (
    <div className="flex flex-col gap-3">
      <PhotoCaptionField
        value={photo.caption}
        onChange={caption => media.update(photo.id, { caption })}
      />
      <PhotoRatioPicker
        photo={photo}
        onChange={crop => media.update(photo.id, { crop })}
      />
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span>{t('seconds')}</span>
        <SecondsStepper
          label={t('secondsOf', { name: photo.name })}
          value={photo.seconds}
          onChange={seconds => media.update(photo.id, { seconds })}
        />
      </div>
    </div>
  )
}
