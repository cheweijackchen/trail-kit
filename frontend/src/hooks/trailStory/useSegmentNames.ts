'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { resolveSegmentNames, type TrailSegment } from '@/lib/trailStory/segments'

/** The names to show, in the order of `segments`; "Day N" in the interface language unless English is asked for. */
export function useSegmentNames(segments: readonly TrailSegment[], { english = false }: { english?: boolean; } = {}): string[] {
  const t = useTranslations('trail-story.route')
  return useMemo(() => resolveSegmentNames(segments).map((name) => {
    if (name.kind === 'text') {
      return name.text
    }
    return english ? `Day ${name.day}` : t('day', { day: name.day })
  }), [segments, english, t])
}
