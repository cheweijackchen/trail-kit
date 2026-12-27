'use client'

import { useElementSize } from '@mantine/hooks'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { toVideoMs } from '@/lib/trailStory/photoTimeline'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import { timelineTicks, timelineWidth } from '@/lib/trailStory/timelineScale'
import classes from './CameraTimeline.module.scss'
import { TimelineToolbar } from './TimelineToolbar'
import { TimelineTrack } from './TimelineTrack'
import type { CameraSegmentRoute } from './useSuggestionNames'
import { useTimelineGestures } from './useTimelineGestures'
import { useTimelinePlayhead } from './useTimelinePlayhead'

const PAD_PX = 12

interface Props {
  editor: CameraViewEditor;
  /** The routes of the segments in playing order, or the only one. */
  routes: readonly (CameraSegmentRoute & { name?: string; })[];
  compact: boolean;
  isPlaying: boolean;
  /** One per travel; null = no altitude. */
  profiles: readonly (TrailElevationProfile | null)[];
  subscribeTime: (listener: (tMs: number) => void) => () => void;
  onSeek: (tMs: number) => void;
}

export function CameraTimeline({ editor, routes, compact, isPlaying, profiles, subscribeTime, onSeek }: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const { placed, focusRequestRef, schedule } = editor
  // The timeline is drawn in video time; views are kept in content time.
  const totalMs = schedule.durationMs
  const rootRef = useRef<HTMLDivElement>(null)
  // A button that did something is often gone afterwards; the focus goes where the keyboard can carry on.
  useEffect(() => {
    const request = focusRequestRef.current
    if (!request) {
      return
    }
    const target = rootRef.current?.querySelector<HTMLElement>(request.viewId
      ? `[data-view-id="${request.viewId}"]`
      : '[data-add-view] button:enabled')
    if (target) {
      focusRequestRef.current = null
      target.focus({ preventScroll: true })
    }
  })
  const { ref: sizeRef, width: scrollerWidth } = useElementSize()
  const contentRef = useRef<HTMLDivElement>(null)
  const viewWidth = Math.max(0, scrollerWidth - (PAD_PX * 2))
  const contentWidth = timelineWidth(viewWidth, totalMs, compact)
  const xAt = (ms: number) => (ms / totalMs) * contentWidth
  const shownMs = (contentMs: number) => toVideoMs(schedule, contentMs)

  const gestures = useTimelineGestures({
    editor,
    contentRef,
    contentWidth,
    onSeek,
  })
  const { scrollerRef, playheadRef, addRef, slotKind, placeAddButton } = useTimelinePlayhead({
    editor,
    contentWidth,
    padding: PAD_PX,
    isPlaying,
    isHeld: gestures.isHeld,
    subscribeTime,
  })
  const dragged = placed.find(view => view.id === gestures.dragging)

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={t('timeline')}
      className="px-1 pt-2 select-none"
    >
      <TimelineToolbar
        addRef={addRef}
        editor={editor}
        slotKind={slotKind}
        isPlaying={isPlaying}
        compact={compact}
      />
      <div
        ref={(element) => {
          scrollerRef.current = element
          sizeRef.current = element
        }}
        className={clsx('w-full', classes.scroller)}
        onScroll={placeAddButton}
      >
        <div
          className="pb-1"
          style={{
            width: contentWidth + (PAD_PX * 2),
            paddingInline: PAD_PX,
          }}
        >
          <div
            ref={contentRef}
            className="relative"
            {...gestures.dragHandlers}
          >
            <div
              className={clsx('relative h-6', classes.ruler)}
              {...gestures.scrubHandlers(true)}
            >
              {timelineTicks(totalMs, contentWidth).map(tick => (
                <span
                  key={tick}
                  className={clsx('pointer-events-none absolute bottom-0 h-3.5 pl-1 font-mono text-xs leading-none', classes.tick)}
                  style={{ left: xAt(tick * 1000) }}
                >
                  {/* The last label would stick out of the end. */}
                  {contentWidth - xAt(tick * 1000) > 24 ? tick : ''}
                </span>
              ))}
            </div>
            <TimelineTrack
              editor={editor}
              routes={routes}
              gestures={gestures}
              profiles={profiles}
              contentWidth={contentWidth}
              viewWidth={viewWidth}
              compact={compact}
            />
            <div
              ref={playheadRef}
              aria-hidden
              className={clsx('pointer-events-none absolute inset-y-0 z-30 w-0.5 -translate-x-1/2', classes.playhead)}
            />
            {dragged && (
              <span
                aria-hidden
                className={clsx('pointer-events-none absolute top-0 z-40 -translate-x-1/2 rounded px-1.5 py-0.5 font-mono text-xs font-medium whitespace-nowrap', classes.bubble)}
                style={{ left: Math.min(contentWidth - 70, Math.max(70, xAt((shownMs(dragged.startMs) + shownMs(dragged.endMs)) / 2))) }}
              >
                {`${(shownMs(dragged.startMs) / 1000).toFixed(1)}–${(shownMs(dragged.endMs) / 1000).toFixed(1)} ・ ${t('seconds', { value: ((dragged.endMs - dragged.startMs) / 1000).toFixed(1) })}`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
