'use client'

import { Switch } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

/** Whether the photo markers stay on the route after their photos have been shown. */
export function KeepPhotoPinsSwitch() {
  const t = useTranslations('trail-story.media')
  const keep = useTrailStoryStore.use.keepPhotoPins()
  const { setKeepPhotoPins } = useTrailStoryActions()

  return (
    <Switch
      label={t('keepPins')}
      classNames={{ label: 'text-[13px]!' }}
      checked={keep}
      onChange={event => setKeepPhotoPins(event.currentTarget.checked)}
    />
  )
}
