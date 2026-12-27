'use client'

import clsx from 'clsx'
import { useEffect, useRef } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import type { PhotoTrackModel } from '@/hooks/trailStory/usePhotoTrack'
import { layoutPhotoHits } from '@/lib/trailStory/photoTrack'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import { PhotoBlock } from './PhotoBlock'
import classes from './PhotoTrack.module.scss'
import type { useTimelineGestures } from '../camera/useTimelineGestures'
import { ElevationArea } from '../ElevationArea'

/** The least that is given to press on, where there is room. */
const MIN_HIT_PX = 28

interface Props {
  track: PhotoTrackModel;
  /** Scrubbing and tapping the track between the photos. */
  gestures: ReturnType<typeof useTimelineGestures>;
  contentWidth: number;
  travels: CameraViewEditor['travels'];
  /** One per travel; null = no altitude. */
  profiles: readonly (TrailElevationProfile | null)[];
}

/** The photo track while it is the one being edited. */
export function PhotoTrack({ track, gestures, contentWidth, travels, profiles }: Props) {
  const { blocks, renderOrder, schedule, focusRef } = track
  const ref = useRef<HTMLDivElement>(null)
  const boxes = blocks.map(block => ({
    left: (block.startMs / schedule.durationMs) * contentWidth,
    width: (block.durationMs / schedule.durationMs) * contentWidth,
  }))
  const hits = layoutPhotoHits(boxes, contentWidth, MIN_HIT_PX)

  useEffect(() => {
    const request = focusRef.current
    if (request) {
      focusRef.current = null
      const attribute = request.mode === 'move' ? 'data-photo-id' : 'data-photo-handle'
      ref.current?.querySelector<HTMLElement>(`[${attribute}="${request.id}"]`)?.focus({ preventScroll: true })
    }
  })

  return (
    <div
      ref={ref}
      data-testid="photo-track"
      className={clsx('relative h-13', classes.lane)}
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
      {contentWidth > 0 && renderOrder.map(i => (
        <PhotoBlock
          key={blocks[i].photo.id}
          block={blocks[i]}
          box={boxes[i]}
          hit={hits[i]}
          track={track}
        />
      ))}
    </div>
  )
}
