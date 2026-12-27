'use client'

import { useTranslations } from 'next-intl'
import { CroppedPhoto } from '@/components/trailStory/panel/media/CroppedPhoto'
import type { PickHover } from '@/hooks/trailStory/useMapPick'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

const THUMBNAIL_PX = 64

interface Props {
  photo: TrailPhoto;
  hover: PickHover;
}

/** The photo standing on the point of the route it would go to. */
export function PhotoPickMarker({ photo, hover }: Props) {
  const t = useTranslations('trail-story.media')
  const segment = useTrailStoryStore.use.segments().find(item => item.id === hover.position.segmentId)

  return (
    <div
      aria-hidden
      data-testid="pick-marker"
      // Its dot, not its edge, sits on the point.
      className="pointer-events-none fixed z-20 flex -translate-x-1/2 -translate-y-[calc(100%-9px)] flex-col items-center"
      style={{
        left: hover.x,
        top: hover.y,
      }}
    >
      <span className="flex flex-col items-center rounded-lg bg-(--mantine-color-white) p-0.75 text-(--mantine-color-stone-9) shadow-lg">
        <CroppedPhoto
          className="rounded-[5px]"
          image={photo.image}
          crop={photo.crop}
          maxWidth={THUMBNAIL_PX}
          maxHeight={THUMBNAIL_PX}
        />
        {segment && (
          <span className="px-1 pt-0.75 text-xs font-bold whitespace-nowrap">
            {t('mileage', { km: (hover.position.share * segment.route.data.stats.distanceKm).toFixed(1) })}
          </span>
        )}
      </span>
      <span className="h-3.5 w-0.5 bg-(--mantine-color-white)" />
      <span className="h-4.5 w-4.5 rounded-full border-4 border-solid border-(--mantine-color-white) bg-(--mantine-color-yellow-5)" />
    </div>
  )
}
