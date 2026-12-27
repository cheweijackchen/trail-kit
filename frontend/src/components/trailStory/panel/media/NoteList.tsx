'use client'

import { useTranslations } from 'next-intl'
import { useSegmentNames } from '@/hooks/trailStory/useSegmentNames'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import type { TrailNote } from '@/lib/trailStory/notes'
import { groupByPlace } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { NoteCard } from './NoteCard'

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
  notes: readonly TrailNote[];
}

/** The unplaced notes, then those of every place in playing order. */
export function NoteList({ media, mapReady, onDelete }: Props) {
  const t = useTranslations('trail-story.media')
  const notes = useTrailStoryStore.use.notes()
  const segments = useTrailStoryStore.use.segments()
  const names = useSegmentNames(segments)
  const unplaced = notes.filter(note => !note.position)

  const groups: Group[] = [
    ...(unplaced.length
      ? [{
        key: 'unplaced',
        title: t('unplaced'),
        note: t('notes.unplacedNote', { count: unplaced.length }),
        mileage: null,
        notes: unplaced,
      }]
      : []),
    ...groupByPlace(notes, segments.map(segment => segment.id)).map(({ position, items }) => {
      const i = segments.findIndex(segment => segment.id === position.segmentId)
      const mileage = t('mileage', { km: (position.share * segments[i].route.data.stats.distanceKm).toFixed(1) })
      return {
        // By its first note's place, which adding or removing others leaves alone.
        key: `${position.segmentId}-${position.share}`,
        title: segments.length > 1 ? `${names[i]}・${mileage}` : mileage,
        note: items.length > 1 ? t('notes.sequence', { count: items.length }) : '',
        mileage,
        notes: items,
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
        {group.notes.map((note, i) => (
          <NoteCard
            key={note.id}
            note={note}
            index={group.mileage === null ? null : i}
            mileage={group.mileage}
            media={media}
            mapReady={mapReady}
            onDelete={byKeyboard => onDelete(note.id, byKeyboard)}
          />
        ))}
      </ul>
    </div>
  ))
}
