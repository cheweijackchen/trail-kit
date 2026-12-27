'use client'

import { Button } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useSegmentNames } from '@/hooks/trailStory/useSegmentNames'
import type { RouteCandidate } from '@/lib/trailStory/photoLocate'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

interface Props {
  candidates: readonly RouteCandidate[];
  onChoose: (candidate: RouteCandidate) => void;
  onCancel: () => void;
}

/** The route passes the spot more than once: which of the passes. */
export function PhotoCandidateList({ candidates, onChoose, onCancel }: Props) {
  const t = useTranslations('trail-story.media')
  const segments = useTrailStoryStore.use.segments()
  const names = useSegmentNames(segments)

  return (
    <div
      role="group"
      aria-label={t('choose')}
      className="flex flex-col gap-1.5"
    >
      <span className="text-xs font-semibold">{t('choose')}</span>
      {candidates.map((candidate, i) => {
        const distance = t('mileage', { km: candidate.distanceKm.toFixed(1) })
        const index = segments.findIndex(segment => segment.id === candidate.position.segmentId)
        return (
          <Button
            key={`${candidate.position.segmentId}-${candidate.position.share}`}
            autoFocus={i === 0}
            variant="default"
            size="xs"
            className="h-9! max-lg:h-11!"
            onClick={() => onChoose(candidate)}
          >
            {segments.length > 1 ? `${names[index]}・${distance}` : distance}
          </Button>
        )
      })}
      <Button
        variant="subtle"
        color="gray"
        size="xs"
        className="h-9! text-(--ts-muted)! max-lg:h-11!"
        onClick={onCancel}
      >
        {t('pick.cancel')}
      </Button>
    </div>
  )
}
