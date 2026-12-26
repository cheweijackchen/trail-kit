'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useSyncExternalStore } from 'react'
import { Taiwan100MountainPeak } from '@/constants/peaks'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { readMapNames, subscribeMapNames } from '@/lib/shareVideo/flyover/loadedMapNames'
import { englishPeakName } from '@/lib/shareVideo/flyover/mapLabelData'
import type { CameraSuggestion } from '@/lib/trailStory/cameraSuggestions'

export interface CameraSegmentRoute {
  /** Absent for a video of one route. */
  id?: string;
  data: ShareRenderData;
}

/**
 * What to call a suggestion. English summit names are those of the map's peak labels, when the map has loaded them;
 * otherwise the Chinese name stays.
 */
export function useSuggestionNames(routes: readonly CameraSegmentRoute[]) {
  const t = useTranslations('trail-story.cameraViews')
  const chinese = useLocale().startsWith('zh')
  // Only to render again as the names of the routes come in.
  useSyncExternalStore(
    subscribeMapNames,
    () => routes.filter(route => readMapNames(route.data.trackPoints)).length,
    () => 0,
  )

  return (suggestion: CameraSuggestion): string => {
    if (suggestion.kind === 'highest') {
      return t('highest')
    }
    const { data } = routes.find(route => route.id === suggestion.segmentId) ?? routes[0]
    const features = readMapNames(data.trackPoints)
    const english = !chinese && features ? englishPeakName(suggestion.peakId, features) : null
    return english ?? Taiwan100MountainPeak[suggestion.peakId].name
  }
}
