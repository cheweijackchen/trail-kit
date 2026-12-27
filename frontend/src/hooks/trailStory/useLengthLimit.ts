'use client'

import { getLengthLimit, type TotalLengthState } from '@/lib/trailStory/totalLength'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

/** Which limit a change would run into, before it is made. */
export function useLengthLimit() {
  const photos = useTrailStoryStore.use.photos()
  const notes = useTrailStoryStore.use.notes()
  const noteSettings = useTrailStoryStore.use.noteSettings()
  const segments = useTrailStoryStore.use.segments()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const lockedTotalMs = useTrailStoryStore.use.lockedTotalMs()

  return (changed: Partial<Pick<TotalLengthState, 'photos' | 'notes'>>) => getLengthLimit({
    photos,
    notes,
    noteSettings,
    segments,
    timelineParts,
    travelPacing,
  }, changed, lockedTotalMs)
}
