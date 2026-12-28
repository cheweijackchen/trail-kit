'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { isTrailTemplateAvailable, TRAIL_STORY_TEMPLATE_IDS, type TrailStoryTemplateId } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { TemplateGlyph } from './TemplateGlyph'

export function TemplatePicker({ selected }: { selected: string; }) {
  const t = useTranslations('trail-story.style')
  const data = useTrailStoryStore.use.data()
  const { updateSettings } = useTrailStoryActions()
  const isDisabled = (id: TrailStoryTemplateId) => !!data && !isTrailTemplateAvailable(id, data)

  return (
    <div className="flex flex-col gap-2">
      <div className="text-[13px] font-semibold">{t('template')}</div>
      <div className="grid grid-cols-3 gap-3 sm:max-lg:grid-cols-6">
        {TRAIL_STORY_TEMPLATE_IDS.map(id => (
          <UnstyledButton
            key={id}
            aria-pressed={id === selected}
            disabled={isDisabled(id)}
            className={clsx(
              'group flex! flex-col items-center gap-2 text-xs! disabled:opacity-40 disabled:cursor-not-allowed!',
              id === selected ? 'font-bold!' : 'font-medium!',
            )}
            onClick={() => updateSettings({ templateId: id })}
          >
            <span
              className={clsx(
                'block aspect-4/5 w-full overflow-hidden rounded-lg',
                'outline-2 outline-offset-2 outline-solid transition-[outline-color] motion-reduce:transition-none',
                id === selected
                  ? 'outline-(--mantine-color-yellow-5)'
                  : 'outline-transparent group-enabled:group-hover:outline-(--ts-border)',
              )}
            >
              <TemplateGlyph id={id} />
            </span>
            {t(`templates.${id}`)}
          </UnstyledButton>
        ))}
      </div>
      {isDisabled('flyoverElevation') && <div className="text-xs text-(--ts-muted)">{t('noElevation')}</div>}
      {isDisabled('flyoverPulse') && <div className="text-xs text-(--ts-muted)">{t('noHeartRate')}</div>}
    </div>
  )
}
