'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { NoteTrackModel } from '@/hooks/trailStory/useNoteTrack'
import { NoteBar } from './NoteBar'
import { NoteBubble } from './NoteBubble'
import type { useTimelineGestures } from '../camera/useTimelineGestures'
import classes from '../photo/PhotoTrack.module.scss'

interface Props {
  track: NoteTrackModel;
  gestures: ReturnType<typeof useTimelineGestures>;
  contentWidth: number;
}

/** The notes while another track is edited, to see only. */
export function NoteStrip({ track: { items, schedule }, gestures, contentWidth }: Props) {
  const t = useTranslations('trail-story.noteTrack')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const xAt = (ms: number) => (ms / schedule.durationMs) * contentWidth
  const hovered = items.find(item => item.note.id === hoveredId)

  return (
    <div
      role="img"
      aria-label={t('strip', { count: items.length })}
      data-testid="note-strip"
      className={clsx('relative mt-1 h-3 rounded-sm', classes.strip)}
      {...gestures.scrubHandlers(false)}
      onClick={gestures.handleTrackClick}
    >
      {items.map(item => (
        <span key={item.note.id}>
          <NoteBar
            item={item}
            left={xAt(item.startMs)}
            width={xAt(item.durationMs)}
          />
          <span
            className={clsx('absolute inset-y-0', item.hidden && '-translate-x-1/2')}
            style={{
              left: xAt(item.startMs),
              width: Math.max(8, xAt(item.durationMs)),
            }}
            onPointerEnter={() => setHoveredId(item.note.id)}
            onPointerLeave={() => setHoveredId(null)}
          />
        </span>
      ))}
      {hovered && (
        <NoteBubble
          item={hovered}
          x={xAt(hovered.startMs + (hovered.durationMs / 2))}
          contentWidth={contentWidth}
        />
      )}
    </div>
  )
}
