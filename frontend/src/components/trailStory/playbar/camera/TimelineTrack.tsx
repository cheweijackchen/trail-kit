'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { toVideoMs } from '@/lib/trailStory/photoTimeline'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import classes from './CameraTimeline.module.scss'
import { SuggestionMarks } from './SuggestionMarks'
import { TimelineBlock } from './TimelineBlock'
import type { CameraSegmentRoute } from './useSuggestionNames'
import type { useTimelineGestures } from './useTimelineGestures'

/** Rough width (px) of one character of a part's name, to drop a name that would not fit. */
const CHAR_PX = 8

interface Props {
  editor: CameraViewEditor;
  /** The routes of the segments in playing order, or the only one. */
  routes: readonly (CameraSegmentRoute & { name?: string; })[];
  gestures: ReturnType<typeof useTimelineGestures>;
  /** One per travel; null = no altitude. */
  profiles: readonly (TrailElevationProfile | null)[];
  contentWidth: number;
  /** What the scroller shows at once. */
  viewWidth: number;
  compact: boolean;
}

/** The track: the altitude profile, the parts that take no views, the turns and the views. */
export function TimelineTrack({ editor, routes, gestures, profiles, contentWidth, viewWidth, compact }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const tPlaybar = useTranslations('trail-story.playbar')
  const { totalMs, travels, regions, placed, ramps, selected, schedule } = editor
  // Positions are in video time, what is placed on them in content time.
  const videoTotalMs = schedule.durationMs
  const shownMs = (ms: number, after = false) => toVideoMs(schedule, ms, { after })
  const xAt = (ms: number, after = false) => (shownMs(ms, after) / videoTotalMs) * contentWidth
  const percent = (ms: number, after = false) => ((shownMs(ms, after) / videoTotalMs) * 100).toFixed(2)

  const areas = travels.map((travel, i) => {
    const line = profiles[i]?.points.flatMap((p) => {
      const y = (58 - (p.level * 46)).toFixed(1)
      return [`${percent(p.timeMs)},${y}`, `${percent(p.timeMs, true)},${y}`]
    })
    return line && `${percent(travel.startMs)},60 ${line.join(' ')} ${percent(travel.endMs, true)},60`
  })

  /** What takes no views: both ends of the video, and between the segments. */
  const zones = [
    {
      name: t('intro'),
      from: 0,
      to: regions[0].startMs,
    },
    ...regions.slice(1).map((region, i) => ({
      name: '',
      from: regions[i].endMs,
      to: region.startMs,
    })),
    {
      name: t('outro'),
      from: regions[regions.length - 1].endMs,
      to: totalMs,
    },
  ]
  const transitions = travels.slice(1).map((travel, i) => ({
    from: travels[i].endMs,
    to: travel.startMs,
    label: tPlaybar('transition', {
      from: routes[i]?.name ?? '',
      to: routes[i + 1]?.name ?? '',
    }),
  }))
  const turns = placed.flatMap((view, i) => {
    const ramp = ramps[i]
    const into = {
      key: `in-${view.id}`,
      from: ramp.inStartMs,
      to: view.startMs,
      className: ramp.direct ? classes.turn : classes.rampIn,
    }
    // A direct turn to the next view is drawn as that view's way in.
    return ramps[i + 1]?.direct
      ? [into]
      : [into, {
        key: `out-${view.id}`,
        from: view.endMs,
        to: ramp.outEndMs,
        className: classes.rampOut,
      }]
  })
  return (
    <div
      className={clsx('relative h-16', classes.track)}
      {...gestures.scrubHandlers(false)}
      onClick={gestures.handleTrackClick}
    >
      {areas.some(Boolean) && (
        <svg
          aria-hidden
          viewBox="0 0 100 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
        >
          {areas.map((area, i) => area && (
            <polygon
              key={travels[i].segmentId ?? i}
              points={area}
              fill="var(--mantine-color-white)"
            />
          ))}
        </svg>
      )}
      {zones.map(zone => (
        <div
          key={zone.from}
          className={clsx('pointer-events-none absolute inset-y-0 flex items-center justify-center overflow-hidden text-xs whitespace-nowrap', classes.dim)}
          style={{
            left: xAt(zone.from, zone.from > 0),
            width: xAt(zone.to, zone.to === totalMs) - xAt(zone.from, zone.from > 0),
          }}
        >
          {xAt(zone.to) - xAt(zone.from) >= zone.name.length * CHAR_PX ? zone.name : ''}
        </div>
      ))}
      {transitions.map(transition => (
        <div
          key={transition.from}
          role="img"
          aria-label={transition.label}
          title={transition.label}
          className={clsx('absolute inset-y-0', classes.between)}
          style={{
            left: xAt(transition.from, true),
            width: xAt(transition.to) - xAt(transition.from, true),
          }}
        />
      ))}
      {turns.map(turn => (
        <div
          key={turn.key}
          aria-hidden
          className={clsx('pointer-events-none absolute inset-y-0.5', turn.className)}
          style={{
            left: xAt(turn.from),
            width: xAt(turn.to) - xAt(turn.from),
          }}
        />
      ))}
      {/* Before the views, which cover a mark where they meet. */}
      <SuggestionMarks
        editor={editor}
        routes={routes}
        contentWidth={contentWidth}
      />
      {placed.map((view, i) => (
        <TimelineBlock
          key={view.id}
          id={view.id}
          index={i + 1}
          left={xAt(view.startMs)}
          width={xAt(view.endMs) - xAt(view.startMs)}
          range={view}
          shownStartMs={shownMs(view.startMs)}
          totalMs={videoTotalMs}
          selected={selected?.id === view.id}
          onPointerDown={(event, mode) => gestures.startDrag(event, mode, view)}
          onSelect={() => gestures.selectByClick(view.id)}
          onKeyDown={(event, mode) => gestures.handleViewKey(event, mode, view)}
        />
      ))}
      {!placed.length && contentWidth > 0 && (
        // Along the bottom, under the chips of the suggestions, and as wide as what is in sight at first.
        <div
          className="pointer-events-none absolute bottom-0.5 left-0 flex justify-center text-xs font-medium whitespace-nowrap lg:text-sm"
          style={{ width: compact ? viewWidth : contentWidth }}
        >
          {t(compact ? 'guideCompact' : 'guide')}
        </div>
      )}
    </div>
  )
}
