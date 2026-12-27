'use client'

import { useTranslations } from 'next-intl'
import type { PickHover } from '@/hooks/trailStory/useMapPick'
import type { TrailNote } from '@/lib/trailStory/notes'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

interface Props {
  note: Pick<TrailNote, 'color'>;
  hover: PickHover;
}

/** The note's map pin, its point on the spot of the route it would go to. */
export function NotePickMarker({ note, hover }: Props) {
  const t = useTranslations('trail-story.media')
  const segment = useTrailStoryStore.use.segments().find(item => item.id === hover.position.segmentId)

  return (
    <div
      aria-hidden
      data-testid="pick-marker"
      className="pointer-events-none fixed z-20 flex -translate-x-1/2 -translate-y-full flex-col items-center gap-1"
      style={{
        left: hover.x,
        top: hover.y,
      }}
    >
      {segment && (
        <span className="rounded-md bg-(--mantine-color-white) px-1.5 py-0.5 text-xs font-bold whitespace-nowrap text-(--mantine-color-stone-9) shadow-lg">
          {t('mileage', { km: (hover.position.share * segment.route.data.stats.distanceKm).toFixed(1) })}
        </span>
      )}
      <svg
        width="32"
        height="42"
        viewBox="0 0 32 42"
        className="drop-shadow-md"
      >
        {/* The color is the note's own data. */}
        <path
          d="M16 41 C13 32 2 26 2 16 a14 14 0 1 1 28 0 C30 26 19 32 16 41 Z"
          fill={note.color}
          strokeWidth="2"
          strokeLinejoin="round"
          className="stroke-(--mantine-color-white)"
        />
        <circle
          cx="16"
          cy="16"
          r="5.5"
          strokeWidth="1"
          className="fill-(--mantine-color-white) stroke-(--mantine-color-stone-6)"
        />
      </svg>
    </div>
  )
}
