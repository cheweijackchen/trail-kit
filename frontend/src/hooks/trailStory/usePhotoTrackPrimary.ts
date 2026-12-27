'use client'

import { useState } from 'react'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

/**
 * Whether the timeline edits the photos rather than the camera views: on the media step, and after its panel is
 * closed (narrow screens close it to show the timeline).
 */
export function usePhotoTrackPrimary(): boolean {
  const activeStep = useTrailStoryStore.use.activeStep()
  const [lastStep, setLastStep] = useState(activeStep)
  if (activeStep && activeStep !== lastStep) {
    setLastStep(activeStep)
  }
  return (activeStep ?? lastStep) === 'media'
}
