'use client'

import { useElementSize } from '@mantine/hooks'
import clsx from 'clsx'
import { type ComponentProps, useEffect, useEffectEvent, useMemo } from 'react'
import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import type { ShareColor } from '@/lib/shareImage/types'
import { computeElevationProfile, computeSegmentProfiles } from '@/lib/trailStory/playbar'
import { resolvePartSeconds, resolveTrailTravelPacing } from '@/lib/trailStory/settings'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { CameraTimeline } from './CameraTimeline'
import classes from './CameraTimeline.module.scss'
import { TimelineTab } from './TimelineTab'
import { Playbar } from '../Playbar'
import barClasses from '../Playbar.module.scss'

const toCssColor = (color: ShareColor) => (color.kind === 'custom' ? color.value : getShareColorVariable(color.id))

interface Props extends Omit<ComponentProps<typeof Playbar>, 'className' | 'docked' | 'colors'> {
  className?: string;
  editor: CameraViewEditor;
  expanded: boolean;
  /** The camera takes no views, so there is no tab to unfold the timeline with. */
  tabHidden: boolean;
  /** The media step: the timeline edits the photos, the camera views are only shown. */
  photoTrack?: boolean;
  onToggleExpanded: () => void;
  selectedNoteId?: string | null;
  onPickNote?: (id: string) => void;
  onHeight: (height: number) => void;
  onTabWidth: (width: number) => void;
}

/** The playbar with the timeline (camera views and photos) that unfolds above it, and the tab that unfolds it. */
export function CameraDock({
  className, editor, expanded, tabHidden, photoTrack = false, onToggleExpanded, onHeight, onTabWidth,
  selectedNoteId, onPickNote, ...playbar 
}: Props) {
  const { ref, height } = useElementSize()
  // The tab grows with the counts on it.
  const { ref: tabRef, width: tabWidth } = useElementSize()
  const flash = useTrailStoryStore.use.cameraTimelineFlash()
  const { endCameraTimelineFlash } = useTrailStoryActions()
  const { data, segments, timelineParts, travelPacing, compact, disabled } = playbar
  const photoCount = useTrailStoryStore.use.photos().length
  const noteCount = useTrailStoryStore.use.notes().length
  const notesTab = useTrailStoryStore.use.mediaKind() === 'notes' && photoTrack
  const trackColor = useTrailStoryStore.use.trackColor()
  const trailSegments = useTrailStoryStore.use.segments()
  // A single route is drawn in the common color, like on the map.
  const colors = trailSegments.length > 1
    ? trailSegments.map(({ color }) => toCssColor(color ?? trackColor))
    : [toCssColor(trackColor)]
  const { totalMs, travels, placed, unplaced } = editor
  const routes = useMemo(() => segments ?? [{ data }], [segments, data])
  /** One per travel of the editor. */
  const profiles = useMemo(() => {
    if (segments) {
      return computeSegmentProfiles(segments.map(segment => segment.data), travels, { travelPacing })
    }
    return [computeElevationProfile(data, totalMs, undefined, {
      parts: resolvePartSeconds(timelineParts),
      travelPacing: resolveTrailTravelPacing(travelPacing, data),
    })]
  }, [data, segments, travels, totalMs, timelineParts, travelPacing])

  useEffect(() => {
    if (height) {
      // Plus the border, which the content size leaves out.
      onHeight(Math.ceil(height) + (expanded ? 2 : 0))
    }
  }, [height, expanded, onHeight])

  // A view cannot be adjusted while its track is only shown.
  const dropSelection = useEffectEvent(() => editor.deselect())
  useEffect(() => {
    if (photoTrack) {
      dropSelection()
    }
  }, [photoTrack])

  useEffect(() => onTabWidth(Math.ceil(tabWidth)), [tabWidth, onTabWidth])

  return (
    <div className={className}>
      <div
        ref={tabRef}
        className="absolute bottom-full left-4"
      >
        {/* The box stays: its size is measured from the first mount on. */}
        {!tabHidden && (
          <TimelineTab
            expanded={expanded}
            photos={photoTrack}
            notes={notesTab}
            count={notesTab ? noteCount : photoTrack ? photoCount : placed.length}
            unplaced={photoTrack ? 0 : unplaced.length}
            disabled={disabled}
            onToggle={onToggleExpanded}
          />
        )}
      </div>
      <div
        ref={ref}
        className={clsx(expanded && ['relative rounded-2xl', barClasses.bar])}
      >
        {expanded && flash > 0 && (
          <div
            key={flash}
            aria-hidden
            className={clsx('pointer-events-none absolute inset-0 z-10 rounded-2xl', classes.highlight)}
            onAnimationEnd={endCameraTimelineFlash}
          />
        )}
        {expanded && (
          <CameraTimeline
            editor={editor}
            routes={routes}
            compact={compact}
            isPlaying={playbar.isPlaying}
            profiles={profiles}
            subscribeTime={playbar.subscribeTime}
            photoTrack={photoTrack}
            selectedNoteId={selectedNoteId}
            timelineParts={timelineParts}
            travelPacing={travelPacing}
            disabled={disabled}
            onPickNote={onPickNote}
            onSeek={playbar.onSeek}
            onToggle={playbar.onToggle}
          />
        )}
        <Playbar
          {...playbar}
          colors={colors}
          schedule={editor.schedule}
          docked={expanded}
        />
      </div>
    </div>
  )
}
