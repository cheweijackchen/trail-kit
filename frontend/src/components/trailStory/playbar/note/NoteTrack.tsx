'use client'

import { useMediaQuery } from '@mantine/hooks'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { NoteTrackModel } from '@/hooks/trailStory/useNoteTrack'
import { layoutPhotoHits } from '@/lib/trailStory/photoTrack'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { NoteBlock } from './NoteBlock'
import { NoteBubble } from './NoteBubble'
import type { useTimelineGestures } from '../camera/useTimelineGestures'
import { ElevationArea } from '../ElevationArea'
import classes from '../photo/PhotoTrack.module.scss'

/** The least that is given to press on, where there is room: with a mouse and with a finger. */
const MIN_HIT_PX = 28
const MIN_TOUCH_PX = 44

interface Props {
  track: NoteTrackModel;
  gestures: ReturnType<typeof useTimelineGestures>;
  contentWidth: number;
  /** One per travel; null = no altitude. */
  profiles: readonly (TrailElevationProfile | null)[];
  /** The note whose card is open. */
  selectedId: string | null;
}

/** The note track while it is the one being edited. */
export function NoteTrack({ track, gestures, contentWidth, profiles, selectedId }: Props) {
  const t = useTranslations('trail-story.photoTrack')
  const segments = useTrailStoryStore.use.segments()
  const coarse = useMediaQuery('(pointer: coarse)')
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const { items, renderOrder, schedule, travels, preview } = track
  const boxes = items.map(item => ({
    left: (item.startMs / schedule.durationMs) * contentWidth,
    width: (item.durationMs / schedule.durationMs) * contentWidth,
  }))
  const hits = layoutPhotoHits(boxes, contentWidth, coarse ? MIN_TOUCH_PX : MIN_HIT_PX)
  const activeId = preview?.id ?? hoveredId
  const active = items.findIndex(item => item.note.id === activeId)

  return (
    <div
      data-testid="note-track"
      className={clsx('relative h-7 pointer-coarse:h-11', classes.lane)}
      {...gestures.scrubHandlers(false)}
      onPointerMove={(event) => {
        gestures.scrubHandlers(false).onPointerMove(event)
        track.dragHandlers.onPointerMove(event)
      }}
      onPointerUp={(event) => {
        gestures.scrubHandlers(false).onPointerUp()
        track.dragHandlers.onPointerUp(event)
      }}
      onPointerCancel={(event) => {
        gestures.scrubHandlers(false).onPointerCancel()
        track.dragHandlers.onPointerCancel(event)
      }}
      onClick={gestures.handleTrackClick}
    >
      <ElevationArea
        travels={travels}
        profiles={profiles}
        schedule={schedule}
      />
      {contentWidth > 0 && renderOrder.map((i) => {
        const item = items[i]
        const { position } = item.note
        const segment = segments.find(other => other.id === position?.segmentId)
        return (
          <NoteBlock
            key={item.note.id}
            item={item}
            box={boxes[i]}
            hit={hits[i]}
            selected={selectedId === item.note.id}
            place={segment ? t('km', { value: (position!.share * segment.route.data.stats.distanceKm).toFixed(1) }) : ''}
            track={track}
            onHover={setHoveredId}
          />
        )
      })}
      {active >= 0 && (
        <NoteBubble
          item={items[active]}
          x={boxes[active].left + (boxes[active].width / 2)}
          contentWidth={contentWidth}
        />
      )}
    </div>
  )
}
