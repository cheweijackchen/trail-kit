'use client'

import { useTranslations } from 'next-intl'
import { useSegmentNames } from '@/hooks/trailStory/useSegmentNames'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { groupPhotos, type TrailPhoto } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { PhotoCard } from './PhotoCard'

interface Props {
  media: TrailStoryMedia;
  mapReady: boolean;
  onDelete: (id: string, byKeyboard: boolean) => void;
}

interface Group {
  key: string;
  title: string;
  note: string;
  mileage: string | null;
  photos: readonly TrailPhoto[];
}

/** The unplaced photos, then those of every place in playing order. */
export function PhotoList({ media, mapReady, onDelete }: Props) {
  const t = useTranslations('trail-story.media')
  const photos = useTrailStoryStore.use.photos()
  const segments = useTrailStoryStore.use.segments()
  const names = useSegmentNames(segments)
  const unplaced = photos.filter(photo => !photo.position)

  const groups: Group[] = [
    ...(unplaced.length
      ? [{
        key: 'unplaced',
        title: t('unplaced'),
        note: t('unplacedNote', { count: unplaced.length }),
        mileage: null,
        photos: unplaced,
      }]
      : []),
    ...groupPhotos(photos, segments.map(segment => segment.id)).map((group) => {
      const i = segments.findIndex(segment => segment.id === group.position.segmentId)
      const mileage = t('mileage', { km: (group.position.share * segments[i].route.data.stats.distanceKm).toFixed(1) })
      return {
        // By its first photo's place, which adding or removing others leaves alone.
        key: `${group.position.segmentId}-${group.position.share}`,
        title: segments.length > 1 ? `${names[i]}・${mileage}` : mileage,
        note: group.photos.length > 1 ? t('sequence', { count: group.photos.length }) : '',
        mileage,
        photos: group.photos,
      }
    }),
  ]

  return groups.map(group => (
    <div
      key={group.key}
      className="flex flex-col gap-1.5"
    >
      <h3 className="m-0 flex flex-wrap items-baseline gap-x-2 text-[13px] font-bold wrap-anywhere">
        {group.title}
        <span className="text-xs font-normal text-(--ts-muted)">{group.note}</span>
      </h3>
      <ul
        aria-label={group.title}
        className="m-0 flex list-none flex-col gap-1.5 p-0"
      >
        {group.photos.map((photo, i) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            index={group.mileage === null ? null : i}
            mileage={group.mileage}
            media={media}
            mapReady={mapReady}
            onDelete={byKeyboard => onDelete(photo.id, byKeyboard)}
          />
        ))}
      </ul>
    </div>
  ))
}
