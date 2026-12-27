'use client'

import { ActionIcon } from '@mantine/core'
import { IconPlayerPauseFilled, IconPlayerPlayFilled } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef } from 'react'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { timedExtent } from '@/lib/shareVideo/flyover/segmentTimeline'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { emptyPhotoSchedule, type PhotoSchedule, toVideoProfile, toVideoSections } from '@/lib/trailStory/photoTimeline'
import { computeElevationProfile, computePlaybarSections, computeSegmentProfiles } from '@/lib/trailStory/playbar'
import { resolvePartSeconds, resolveTrailTravelPacing, type TrailStoryTimelineParts } from '@/lib/trailStory/settings'
import { formatClock } from './formatClock'
import classes from './Playbar.module.scss'
import { PlaybarTimeline } from './PlaybarTimeline'

const DRAG_STEP_MS = 100
const KEY_STEP_MS = 1000
const KEY_DIRECTIONS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
}

export interface PlaybarSegment {
  /** What camera views name it by. */
  id?: string;
  name: string;
  data: ShareRenderData;
  /** The picked length of its travel. */
  travelSeconds?: number;
}

interface Props {
  className?: string;
  data: ShareRenderData;
  /** Two or more routes played one after another; `data` is then only their total and is not drawn. */
  segments?: readonly PlaybarSegment[];
  /** CSS color of each route, in playing order. */
  colors?: readonly string[];
  /** Of the route, without photos. */
  durationMs: number;
  /** Where the photos stop the video; the times shown and sought then include them. */
  schedule?: PhotoSchedule;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
  /** Merges the parts after the travel into one (narrow screens). */
  compact: boolean;
  isPlaying: boolean;
  disabled: boolean;
  onToggle: () => void;
  onSeek: (tMs: number) => void;
  getTime: () => number;
  subscribeTime: (listener: (tMs: number) => void) => () => void;
  /** Under the camera view timeline: the box around both draws the background, and the section strip would repeat it. */
  docked?: boolean;
}

export function Playbar({
  className, data, segments, colors, durationMs, timelineParts, travelPacing, compact, isPlaying, disabled, onToggle, onSeek, getTime, subscribeTime,
  docked = false, schedule: photoSchedule,
}: Props) {
  const t = useTranslations('trail-story.playbar')
  const inputRef = useRef<HTMLInputElement>(null)
  const clockRef = useRef<HTMLSpanElement>(null)
  const parts = useMemo(() => resolvePartSeconds(timelineParts), [timelineParts])
  const schedule = useMemo(() => photoSchedule ?? emptyPhotoSchedule(durationMs), [photoSchedule, durationMs])
  const totalMs = schedule.durationMs
  const contentSections = useMemo(() => computePlaybarSections(durationMs, {
    compact,
    parts,
    segments: segments?.map(timedExtent),
  }), [durationMs, compact, parts, segments])
  const sections = useMemo(() => toVideoSections(contentSections, schedule), [contentSections, schedule])
  /** One per travel block, in order. */
  const contentProfiles = useMemo(() => {
    if (!segments) {
      return [computeElevationProfile(data, durationMs, undefined, {
        parts,
        travelPacing: resolveTrailTravelPacing(travelPacing, data),
      })]
    }
    return computeSegmentProfiles(
      segments.map(segment => segment.data),
      contentSections.filter(section => section.id === 'travel'),
      { travelPacing },
    )
  }, [data, segments, contentSections, durationMs, parts, travelPacing])
  const profiles = useMemo(() => {
    const travels = sections.filter(section => section.id === 'travel')
    return contentProfiles.map((profile, i) => profile && travels[i] ? toVideoProfile(profile, travels[i], schedule) : profile)
  }, [contentProfiles, sections, schedule])

  // Per-frame updates go straight to the DOM: re-rendering React 60 times a second is not needed.
  useEffect(() => subscribeTime((tMs) => {
    const input = inputRef.current
    if (input) {
      input.value = String(Math.round(tMs))
      input.style.setProperty('--progress', `${(tMs / totalMs) * 100}%`)
      input.setAttribute('aria-valuetext', `${formatClock(tMs)} / ${formatClock(totalMs)}`)
    }
    if (clockRef.current) {
      clockRef.current.textContent = formatClock(tMs)
    }
  }), [subscribeTime, totalMs])

  function handleKeyDown(event: React.KeyboardEvent) {
    const direction = KEY_DIRECTIONS[event.key]
    if (direction) {
      event.preventDefault()
      onSeek(getTime() + (direction * KEY_STEP_MS))
    }
  }

  return (
    <div className={clsx('flex shrink-0 items-center gap-2 px-3 lg:gap-4 lg:px-4', docked ? 'h-14' : ['h-18 rounded-2xl', classes.bar], className)}>
      <ActionIcon
        size={44}
        radius="xl"
        disabled={disabled}
        aria-label={isPlaying ? t('pause') : t('play')}
        onClick={onToggle}
      >
        {isPlaying ? <IconPlayerPauseFilled size={20} /> : <IconPlayerPlayFilled size={20} />}
      </ActionIcon>
      <div className="flex min-w-0 flex-1 flex-col">
        {!docked && (
          <PlaybarTimeline
            sections={sections}
            profiles={profiles}
            names={segments?.map(segment => segment.name)}
            colors={colors}
            subscribeTime={subscribeTime}
          />
        )}
        <input
          ref={inputRef}
          type="range"
          className={classes.range}
          min={0}
          max={totalMs}
          step={DRAG_STEP_MS}
          defaultValue={0}
          disabled={disabled}
          aria-label={t('position')}
          onChange={event => onSeek(Number(event.currentTarget.value))}
          onKeyDown={handleKeyDown}
        />
      </div>
      <span className="font-mono text-sm font-medium whitespace-nowrap">
        <span ref={clockRef}>0:00</span>
        <span className="text-(--ts-muted)">
          {' / '}
          {formatClock(totalMs)}
        </span>
      </span>
    </div>
  )
}
