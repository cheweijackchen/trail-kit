'use client'

import { UnstyledButton } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { useSegmentNames } from '@/hooks/trailStory/useSegmentNames'
import type { SegmentTimeline } from '@/lib/shareVideo/flyover/segmentTimeline'
import { getMaxTravelSeconds } from '@/lib/trailStory/segments'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { RouteTimeRow } from './RouteTimeRow'

/** Up to this many routes their lengths are unfolded to start with. */
const UNFOLDED_ROUTES = 3

interface Props {
  timeline: SegmentTimeline;
}

/** The travel part: what is left of the total, unfolding into the length of each route when there are several. */
export function TravelRow({ timeline }: Props) {
  const t = useTranslations('trail-story')
  const segments = useTrailStoryStore.use.segments()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const trackColor = useTrailStoryStore.use.trackColor()
  const names = useSegmentNames(segments)
  const totalLocked = useTrailStoryStore.use.lockedTotalMs() !== null
  const freeCount = segments.filter(segment => segment.travelSeconds === null).length
  const { updateSegment } = useTrailStoryActions()
  /** Null until the row is folded or unfolded by hand. */
  const [openedByHand, setOpenedByHand] = useState<boolean | null>(null)
  const listId = useId()

  // Rounded at the boundaries, so the shown lengths add up to the shown total.
  const tenths = (ms: number) => Math.round(ms / 100)
  const span = (startMs: number, endMs: number) => tenths(endMs) - tenths(startMs)
  const seconds = (value: number) => t('seconds', { value: value / 10 })
  const travelText = seconds(span(timeline.parts.introEnd, timeline.parts.travelEnd))

  if (segments.length < 2) {
    return (
      <li className="flex min-h-10 items-center justify-between gap-2 bg-(--ts-soft) px-3 text-sm font-bold">
        <span>
          {t('sections.travel')}
          <span className="ml-2 text-xs font-normal text-(--ts-muted)">{t('time.travelRest')}</span>
        </span>
        <span className="font-mono text-[13px]">{travelText}</span>
      </li>
    )
  }

  const opened = openedByHand ?? segments.length <= UNFOLDED_ROUTES
  const transitionTenths = timeline.transitions.reduce((sum, { startMs, endMs }) => sum + span(startMs, endMs), 0)

  return (
    <li className="flex flex-col text-sm">
      <UnstyledButton
        aria-expanded={opened}
        aria-controls={opened ? listId : undefined}
        className="flex! min-h-11 items-center gap-2 bg-(--ts-soft)! px-3! text-sm! font-bold! -outline-offset-2!"
        onClick={() => setOpenedByHand(!opened)}
      >
        <IconChevronRight
          aria-hidden
          size={16}
          stroke={2}
          className={clsx('shrink-0 transition-transform', opened && 'rotate-90')}
        />
        <span className="min-w-0 flex-1">
          {t('sections.travel')}
          <span className="ml-2 text-xs font-normal text-(--ts-muted)">
            {t('time.routeCount', {
              count: segments.length,
              locked: segments.filter(segment => segment.travelSeconds !== null).length,
            })}
          </span>
        </span>
        <span className="shrink-0 font-mono text-[13px]">{travelText}</span>
      </UnstyledButton>
      {opened && (
        <div
          id={listId}
          className="flex flex-col bg-(--ts-inset) py-1 pr-1 pl-3"
        >
          <ul className="m-0 flex list-none flex-col p-0">
            {segments.map((segment, i) => {
              const { startMs, endMs } = timeline.travels[i]
              return (
                <RouteTimeRow
                  key={segment.id}
                  name={names[i]}
                  color={segment.color ?? trackColor}
                  effectiveSeconds={span(startMs, endMs) / 10}
                  pickedSeconds={segment.travelSeconds}
                  lockDisabled={totalLocked && freeCount === 1 && segment.travelSeconds === null}
                  maxSeconds={getMaxTravelSeconds(segments, segment.id, timelineParts)}
                  onChange={travelSeconds => updateSegment(segment.id, { travelSeconds })}
                />
              )
            })}
          </ul>
          {totalLocked && freeCount === 1 && <div className="pt-2 pr-12 text-xs leading-relaxed text-(--ts-muted)">{t('time.lastFreeRoute')}</div>}
          <div className="flex justify-between gap-2 py-2 pr-12 text-xs text-(--ts-muted)">
            <span>{t('time.transitions')}</span>
            <span className="font-mono">{seconds(transitionTenths)}</span>
          </div>
        </div>
      )}
    </li>
  )
}
