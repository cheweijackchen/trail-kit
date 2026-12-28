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
    // Tablets: the shape of the photo beside its caption and time.
    <div className="flex flex-col gap-3 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-start md:max-lg:gap-x-6">
      <div className="min-w-0">
        <PhotoCaptionField
          value={photo.caption}
          onChange={caption => media.update(photo.id, { caption })}
        />
      </div>
      <div className="min-w-0 md:max-lg:col-start-2 md:max-lg:row-span-2 md:max-lg:row-start-1">
        <PhotoRatioPicker
          photo={photo}
          onChange={crop => media.update(photo.id, { crop })}
        />
      </div>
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
