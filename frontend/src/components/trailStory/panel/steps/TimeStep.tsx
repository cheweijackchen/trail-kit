'use client'

import { ActionIcon, Button, Slider } from '@mantine/core'
import { IconLock, IconLockOpen } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { FLYOVER_PART_RANGES } from '@/lib/shareVideo/flyover/constants'
import type { FlyoverPartId } from '@/lib/shareVideo/types'
import { buildPhotoSchedule } from '@/lib/trailStory/photoTimeline'
import { getTrailTimeline, hasPickedLength } from '@/lib/trailStory/segments'
import { DEFAULT_TIMELINE_PARTS, resolvePartSeconds } from '@/lib/trailStory/settings'
import { getRouteBoundsMs } from '@/lib/trailStory/totalLength'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { Field } from '../Field'
import { SettingsAccordion } from '../SettingsAccordion'
import { getLockIconClass } from '../time/lockIcon'
import { PacingSettings } from '../time/PacingSettings'
import { TimelinePartRow } from '../time/TimelinePartRow'
import { TravelRow } from '../time/TravelRow'

const BEFORE_TRAVEL = ['intro'] as const
const AFTER_TRAVEL = ['outro', 'flat', 'hold'] as const

export function TimeStep() {
  const t = useTranslations('trail-story')
  const durationMs = useTrailStoryStore.use.durationMs()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const trailSegments = useTrailStoryStore.use.segments()
  const { updateSettings, setTotalLocked, setTotalMs } = useTrailStoryActions()
  const lockedTotalMs = useTrailStoryStore.use.lockedTotalMs()
  const photos = useTrailStoryStore.use.photos()
  const notes = useTrailStoryStore.use.notes()
  const { slowdown, leadSeconds } = useTrailStoryStore.use.noteSettings()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  // What the photos and notes add to the length of the video.
  const schedule = buildPhotoSchedule({
    photos,
    notes,
    slowdown,
    leadSeconds,
    segments: trailSegments,
    durationMs,
    timelineParts,
    travelPacing,
  })
  const extraMs = schedule.durationMs - schedule.contentDurationMs
  /** To the tenth, as shown. */
  const inSeconds = (ms: number) => Math.round(ms / 100) / 10
  const bounds = getRouteBoundsMs({
    segments: trailSegments,
    timelineParts,
  })
  const totalLocked = lockedTotalMs !== null
  const LockIcon = totalLocked ? IconLock : IconLockOpen
  const totalPicked = hasPickedLength(trailSegments)
  const seconds = (ms: number) => t('seconds', { value: Math.round(ms / 100) / 10 })

  const parts = resolvePartSeconds(timelineParts)
  const timeline = getTrailTimeline(trailSegments, durationMs, timelineParts)
  const { parts: segments } = timeline
  // The lengths the video really uses: a short video shortens what was picked.
  const effectiveMs = {
    intro: segments.introEnd,
    outro: segments.outroEnd - segments.travelEnd,
    flat: segments.flatTransitionEnd - segments.outroEnd,
    hold: segments.holdEnd - segments.flatTransitionEnd,
  }
  const shortened = Object.entries(effectiveMs).some(([id, ms]) => (parts[id as FlyoverPartId] * 1000) - ms > 1)
  const isDefault = Object.entries(DEFAULT_TIMELINE_PARTS).every(([id, part]) => {
    const current = timelineParts[id as FlyoverPartId]
    return current.enabled === part.enabled && current.seconds === part.seconds
  })

  function renderPart(id: FlyoverPartId) {
    return (
      <TimelinePartRow
        key={id}
        label={t(`sections.${id}`)}
        valueText={seconds(effectiveMs[id])}
        range={FLYOVER_PART_RANGES[id]}
        enabled={timelineParts[id].enabled}
        seconds={timelineParts[id].seconds}
        onChange={patch => updateSettings({
          timelineParts: {
            ...timelineParts,
            [id]: {
              ...timelineParts[id],
              ...patch,
            },
          },
        })}
      />
    )
  }

  return (
    // Tablets: two columns. The second row takes the slack, so the left items stay together.
    <div className="flex flex-col gap-6 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-start md:max-lg:grid-rows-[auto_1fr]">
      <div className="min-w-0">
        <Field
          label={t('time.total')}
          value={seconds(schedule.durationMs)}
          action={(
            <ActionIcon
              variant="transparent"
              color="gray"
              size={44}
              className={clsx('-my-3 -mr-3 self-center', getLockIconClass(totalLocked))}
              disabled={totalPicked || !trailSegments.length}
              aria-pressed={totalLocked}
              aria-label={t('time.lockTotal')}
              onClick={() => setTotalLocked(!totalLocked)}
            >
              <LockIcon
                aria-hidden
                size={18}
                stroke={1.8}
              />
            </ActionIcon>
          )}
        >
          <Slider
            thumbLabel={t('time.total')}
            min={Math.round((bounds.minMs + extraMs) / 1000)}
            max={Math.round((bounds.maxMs + extraMs) / 1000)}
            step={1}
            label={null}
            disabled={totalPicked}
            value={Math.round((lockedTotalMs ?? schedule.durationMs) / 1000)}
            onChange={value => setTotalMs(value * 1000)}
          />
          {extraMs > 50 && (
            <div className="text-xs font-medium">
              {t('time.composition', {
                route: inSeconds(schedule.contentDurationMs),
                extra: inSeconds(extraMs),
              })}
            </div>
          )}
          <div className="text-xs leading-relaxed text-(--ts-muted)">
            {t(totalPicked ? 'time.totalPicked' : totalLocked ? 'time.totalLocked' : 'time.totalHint')}
          </div>
        </Field>
      </div>

      <div className="min-w-0 md:max-lg:col-start-2 md:max-lg:row-span-2 md:max-lg:row-start-1">
        <Field label={t('time.sections')}>
          <ul className="m-0 flex list-none flex-col gap-0.5 overflow-hidden rounded-md p-0">
            {BEFORE_TRAVEL.map(renderPart)}
            <TravelRow timeline={timeline} />
            {AFTER_TRAVEL.map(renderPart)}
          </ul>
          {shortened && <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.shortened')}</div>}
          <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.sectionsHint')}</div>
          {trailSegments.length > 1 && <div className="text-xs leading-relaxed text-(--ts-muted)">{t('time.routesHint')}</div>}
          <Button
            variant="default"
            size="xs"
            className="self-start"
            disabled={isDefault}
            onClick={() => updateSettings({ timelineParts: DEFAULT_TIMELINE_PARTS })}
          >
            {t('time.reset')}
          </Button>
        </Field>
      </div>

      <div className="min-w-0">
        <SettingsAccordion>
          <PacingSettings />
        </SettingsAccordion>
      </div>
    </div>
  )
}
