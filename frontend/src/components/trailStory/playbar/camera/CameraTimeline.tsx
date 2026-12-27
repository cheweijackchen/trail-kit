'use client'

import { useElementSize } from '@mantine/hooks'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { useNoteTrack } from '@/hooks/trailStory/useNoteTrack'
import { usePhotoTrack } from '@/hooks/trailStory/usePhotoTrack'
import type { FlyoverTravelPacing } from '@/lib/shareVideo/types'
import { toVideoMs } from '@/lib/trailStory/photoTimeline'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'
import type { TrailStoryTimelineParts } from '@/lib/trailStory/settings'
import { timelineTicks, timelineWidth } from '@/lib/trailStory/timelineScale'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import classes from './CameraTimeline.module.scss'
import { TimelineToolbar } from './TimelineToolbar'
import { TimelineTrack } from './TimelineTrack'
import type { CameraSegmentRoute } from './useSuggestionNames'
import { useTimelineGestures } from './useTimelineGestures'
import { useTimelinePlayhead } from './useTimelinePlayhead'
import { NoteStrip } from '../note/NoteStrip'
import { NoteTrack } from '../note/NoteTrack'
import { CameraStrip } from '../photo/CameraStrip'
import { PhotoStrip } from '../photo/PhotoStrip'
import { PhotoTrack } from '../photo/PhotoTrack'
import photoClasses from '../photo/PhotoTrack.module.scss'

const PAD_PX = 12
/** Before the tracks instead, where their names go. */
const LABEL_PAD_PX = 56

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
  /** The photos are the track being edited; else the camera views are. */
  photoTrack?: boolean;
  timelineParts: TrailStoryTimelineParts;
  travelPacing: FlyoverTravelPacing;
  disabled: boolean;
  onToggle: () => void;
  /** The note whose card is open, and picking another one. */
  selectedNoteId?: string | null;
  onPickNote?: (id: string) => void;
}

/** The timeline: one time scale with a track for the camera views, one for the photos and one for the notes. */
export function CameraTimeline({
  editor, routes, compact, isPlaying, profiles, subscribeTime, onSeek, photoTrack = false, timelineParts, travelPacing, disabled, onToggle,
  selectedNoteId = null, onPickNote,
}: Props) {
  const t = useTranslations('trail-story.cameraViews')
  const tPhoto = useTranslations('trail-story.photoTrack')
  const tNote = useTranslations('trail-story.noteTrack')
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
  const mediaKind = useTrailStoryStore.use.mediaKind()
  const hasNotes = useTrailStoryStore(s => s.notes.some(note => note.position))
  /** The notes are the track being edited. */
  const editsNotes = photoTrack && mediaKind === 'notes'
  const showsNotes = editsNotes || hasNotes
  const hasPhotos = schedule.stops.length > 0
  // Without photos and notes, off the media step, there is one track, which needs no name.
  const twoTracks = photoTrack || hasPhotos || showsNotes
  // On a narrow screen the names would take room from the tracks.
  const padStart = twoTracks && !compact ? LABEL_PAD_PX : PAD_PX
  const viewWidth = Math.max(0, scrollerWidth - padStart - PAD_PX)
  const contentWidth = timelineWidth(viewWidth, totalMs, compact)
  const xAt = (ms: number) => (ms / totalMs) * contentWidth
  const shownMs = (contentMs: number) => toVideoMs(schedule, contentMs)

  const gestures = useTimelineGestures({
    editor,
    contentRef,
    contentWidth,
    onSeek,
  })
  const photos = usePhotoTrack({
    schedule,
    timelineParts,
    travelPacing,
    contentRef,
    contentWidth,
    isPlaying,
    disabled,
    onToggle,
    onSeek,
  })
  const noteTrack = useNoteTrack({
    schedule,
    timelineParts,
    travelPacing,
    contentWidth,
    isPlaying,
    disabled,
    onToggle,
    onPick: onPickNote,
  })
  const { scrollerRef, playheadRef, addRef, slotKind, placeAddButton } = useTimelinePlayhead({
    editor,
    contentWidth,
    padding: padStart,
    isPlaying,
    isHeld: () => gestures.isHeld() || photos.isHeld() || noteTrack.isHeld(),
    subscribeTime,
  })
  const dragged = placed.find(view => view.id === gestures.dragging)
  const slowed = useTrailStoryStore(s => s.notes.some(note => note.position && note.pacing === 'slow'))
  /** What refused the last change on the edited track, or would refuse the one being dragged. */
  const refusal = photoTrack ? (editsNotes ? noteTrack.refusal : photos.refusal) : null
  const refusedMove = editsNotes ? noteTrack.refusedMove : photos.refusedMove
  const lockMessage = refusedMove ? 'lockLimitMove' : 'lockLimit'
  const sharedLimit = slowed ? 'overLimitWithNotes' : 'overLimit'
  /** The names of the tracks, top to bottom, with the height of each. */
  const strip = 'mt-1 h-3'
  const noteName = tNote('track')
  const photoName = tPhoto('track')
  const cameraName = tPhoto('cameraTrack')
  const photoStrip = hasPhotos ? [[photoName, strip]] : []
  const noteStrip = showsNotes ? [[noteName, strip]] : []
  const names = editsNotes
    ? [[noteName, 'h-7 pointer-coarse:h-11'], ...photoStrip, [cameraName, strip]]
    : photoTrack
      ? [[photoName, 'h-13'], ...noteStrip, [cameraName, strip]]
      : [[cameraName, 'h-16'], ...photoStrip, ...noteStrip]

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={editsNotes ? tNote('timeline') : photoTrack ? tPhoto('timeline') : t('timeline')}
      className="relative px-1 pt-2 select-none"
    >
      {!photoTrack && (
        <TimelineToolbar
          addRef={addRef}
          editor={editor}
          slotKind={slotKind}
          isPlaying={isPlaying}
          compact={compact}
        />
      )}
      {/* Always there, so that what appears in it is read out. It floats over the timeline and takes no room. */}
      <div
        role="status"
        className="pointer-events-none absolute inset-x-2 top-0 z-50 flex justify-center"
      >
        {refusal && (
          <span className={clsx('rounded px-1.5 py-0.5 text-center text-xs font-medium', photoClasses.refusal)}>
            {tPhoto(refusal === 'lock-limit' ? lockMessage : sharedLimit)}
          </span>
        )}
      </div>
      {padStart === LABEL_PAD_PX && (
        // Placed from the bottom: the rows above differ between the two layouts, those of the tracks do not.
        <div
          aria-hidden
          className={clsx('pointer-events-none absolute bottom-1 left-2 flex flex-col text-xs font-bold', photoClasses.label)}
        >
          {names.map(([name, height]) => (
            <span
              key={name}
              className={clsx('flex items-center', height)}
            >
              {name}
            </span>
          ))}
        </div>
      )}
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
            width: contentWidth + padStart + PAD_PX,
            paddingInlineStart: padStart,
            paddingInlineEnd: PAD_PX,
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
            {editsNotes && (
              <>
                <NoteTrack
                  track={noteTrack}
                  gestures={gestures}
                  contentWidth={contentWidth}
                  profiles={profiles}
                  selectedId={selectedNoteId}
                />
                {hasPhotos && (
                  <PhotoStrip
                    track={photos}
                    gestures={gestures}
                    contentWidth={contentWidth}
                  />
                )}
              </>
            )}
            {photoTrack && !editsNotes && (
              <>
                <PhotoTrack
                  track={photos}
                  gestures={gestures}
                  contentWidth={contentWidth}
                  travels={editor.travels}
                  profiles={profiles}
                />
                {showsNotes && (
                  <NoteStrip
                    track={noteTrack}
                    gestures={gestures}
                    contentWidth={contentWidth}
                  />
                )}
              </>
            )}
            {photoTrack && (
              <CameraStrip
                editor={editor}
                schedule={editsNotes ? noteTrack.schedule : photos.schedule}
                gestures={gestures}
                contentWidth={contentWidth}
              />
            )}
            {!photoTrack && (
              <>
                <TimelineTrack
                  editor={editor}
                  routes={routes}
                  gestures={gestures}
                  profiles={profiles}
                  contentWidth={contentWidth}
                  viewWidth={viewWidth}
                  compact={compact}
                />
                {hasPhotos && (
                  <PhotoStrip
                    track={photos}
                    gestures={gestures}
                    contentWidth={contentWidth}
                  />
                )}
                {showsNotes && (
                  <NoteStrip
                    track={noteTrack}
                    gestures={gestures}
                    contentWidth={contentWidth}
                  />
                )}
              </>
            )}
            <div
              ref={playheadRef}
              aria-hidden
              className={clsx('pointer-events-none absolute inset-y-0 z-30 w-0.5 -translate-x-1/2', classes.playhead)}
            />
            {photos.preview?.mode === 'move' && photos.preview.position && (
              <span
                aria-hidden
                className={clsx('pointer-events-none absolute top-0 z-40 -translate-x-1/2 rounded px-1.5 py-0.5 font-mono text-xs font-medium whitespace-nowrap', photoClasses.bubble)}
                style={{ left: Math.min(contentWidth - 60, Math.max(60, photos.preview.x)) }}
              >
                {photos.placeLabel(photos.preview.position)}
              </span>
            )}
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
