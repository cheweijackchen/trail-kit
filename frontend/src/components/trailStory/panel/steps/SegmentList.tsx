'use client'

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type Announcements, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import { useSegmentNames } from '@/hooks/trailStory/useSegmentNames'
import { getMaxTravelSeconds, getTravelSeconds } from '@/lib/trailStory/segments'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { SegmentItem } from './SegmentItem'

interface Props {
  labelledBy: string;
  disabled: boolean;
  onRemove: (id: string) => void;
}

/** The segments in playing order, reordered by dragging or from each one's menu. */
export function SegmentList({ labelledBy, disabled, onRemove }: Props) {
  const t = useTranslations('trail-story.route')
  const segments = useTrailStoryStore.use.segments()
  const names = useSegmentNames(segments)
  const trackColor = useTrailStoryStore.use.trackColor()
  const durationMs = useTrailStoryStore.use.durationMs()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const { moveSegment, renameSegment, updateSegment } = useTrailStoryActions()
  const travelSeconds = getTravelSeconds(segments, durationMs, timelineParts)
  /** The place last announced, so picking a segment up is not followed by "moved to where it was". */
  const overRef = useRef<string | number | null>(null)
  const sensors = useSensors(
    // A small distance keeps a plain tap on the handle from being a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const indexOf = (id: string | number) => segments.findIndex(segment => segment.id === id)

  const describe = (key: 'dragStart' | 'dragOver' | 'dragEnd', activeId: string | number, overId: string | number) => t(key, {
    name: names[indexOf(activeId)] ?? '',
    position: indexOf(overId) + 1,
    count: segments.length,
  })
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      overRef.current = active.id
      return describe('dragStart', active.id, active.id)
    },
    onDragOver: ({ active, over }) => {
      if (!over || over.id === overRef.current) {
        return undefined
      }
      overRef.current = over.id
      return describe('dragOver', active.id, over.id)
    },
    onDragEnd: ({ active, over }) => describe('dragEnd', active.id, over?.id ?? active.id),
    onDragCancel: ({ active }) => t('dragCancel', { name: names[indexOf(active.id)] ?? '' }),
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (over && !disabled) {
      moveSegment(String(active.id), indexOf(over.id))
    }
  }

  return (
    <DndContext
      id="trail-story-segments"
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements,
        screenReaderInstructions: { draggable: t('dragInstructions') },
      }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={segments.map(segment => segment.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul
          aria-labelledby={labelledBy}
          className="m-0 flex list-none flex-col gap-2 p-0"
        >
          {segments.map((segment, i) => (
            <SegmentItem
              key={segment.id}
              segment={segment}
              number={i + 1}
              name={names[i]}
              trackColor={trackColor}
              effectiveSeconds={travelSeconds[i]}
              maxSeconds={getMaxTravelSeconds(segments, segment.id, timelineParts)}
              othersAuto={segments.some(other => other.id !== segment.id && other.travelSeconds === null)}
              isFirst={i === 0}
              isLast={i === segments.length - 1}
              disabled={disabled}
              onRename={name => renameSegment(segment.id, name)}
              onChange={patch => updateSegment(segment.id, patch)}
              onMoveUp={() => moveSegment(segment.id, i - 1)}
              onMoveDown={() => moveSegment(segment.id, i + 1)}
              onDelete={() => onRemove(segment.id)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
