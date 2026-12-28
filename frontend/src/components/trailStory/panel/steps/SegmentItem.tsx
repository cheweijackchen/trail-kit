'use client'

import { useSortable } from '@dnd-kit/sortable'
import { ActionIcon, ColorSwatch, Menu, UnstyledButton } from '@mantine/core'
import { IconArrowDown, IconArrowUp, IconChevronDown, IconDotsVertical, IconGripVertical, IconTrash } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { formatShareDistanceKm } from '@/lib/shareImage/format'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import type { ShareColor } from '@/lib/shareImage/types'
import type { TrailSegment, TrailSegmentStyle } from '@/lib/trailStory/segments'
import { SegmentSettings } from './SegmentSettings'

interface Props {
  segment: TrailSegment;
  number: number;
  name: string;
  /** The color of the whole video. */
  trackColor: ShareColor;
  isFirst: boolean;
  isLast: boolean;
  disabled: boolean;
  onRename: (name: string) => void;
  onChange: (patch: Partial<TrailSegmentStyle>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}

const ITEM_CLASS = 'min-h-11'
/** Narrow to look at; on touch screens an unseen margin makes it 44px wide (the button must not clip it). */
const ROW_BUTTON_CLASS = clsx(
  'h-11! w-7! min-w-7! shrink-0 overflow-visible! enabled:hover:text-(--mantine-color-text)!',
  'pointer-coarse:after:absolute pointer-coarse:after:inset-y-0',
)

/** One segment of the list, unfolded for the settings of its own: dragged by its handle only, so the rest of the row still scrolls the panel. */
export function SegmentItem({
  segment, number, name, trackColor, isFirst, isLast, disabled,
  onRename, onChange, onMoveUp, onMoveDown, onDelete,
}: Props) {
  const t = useTranslations('trail-story.route')
  const { id, color, route } = segment
  const [opened, setOpened] = useState(false)
  const settingsId = useId()
  const shownColor = color ?? trackColor
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
    attributes: { roleDescription: t('dragRole') },
  })

  return (
    <li
      ref={setNodeRef}
      data-segment-index={number - 1}
      className={clsx('relative flex flex-col rounded-md bg-(--ts-inset)', isDragging && 'z-10 shadow-lg')}
      // Follows the pointer; a class cannot hold a value that changes on every move.
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
    >
      <div className="flex items-center gap-1 p-1">
        <ActionIcon
          {...attributes}
          {...listeners}
          ref={setActivatorNodeRef}
          variant="transparent"
          color="gray"
          className={clsx(ROW_BUTTON_CLASS, 'cursor-grab! touch-none! pointer-coarse:after:-left-3.5 pointer-coarse:after:-right-1')}
          disabled={disabled}
          aria-label={t('dragHandle', { name })}
        >
          <IconGripVertical
            aria-hidden
            size={20}
            stroke={1.8}
          />
        </ActionIcon>
        <span className="w-5 shrink-0 text-center font-mono text-[13px] font-medium text-(--ts-muted)">{number}</span>
        <UnstyledButton
          aria-expanded={opened}
          aria-controls={opened ? settingsId : undefined}
          className="flex! min-h-11 min-w-0 flex-1 items-center gap-2 pl-1!"
          onClick={() => setOpened(!opened)}
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              title={name}
              className="truncate text-sm font-bold"
            >
              {name}
            </span>
            <span className="font-mono text-xs text-(--ts-muted)">
              {formatShareDistanceKm(route.data.stats.distanceKm)}
              {' km'}
            </span>
          </span>
          <ColorSwatch
            aria-hidden
            withShadow
            color={shownColor.kind === 'custom' ? shownColor.value : getShareColorVariable(shownColor.id)}
            size={18}
          />
          <IconChevronDown
            aria-hidden
            size={16}
            stroke={1.8}
            className={clsx('shrink-0 transition-transform', opened && 'rotate-180')}
          />
        </UnstyledButton>
        <Menu
          withinPortal
          position="bottom-end"
        >
          <Menu.Target>
            <ActionIcon
              variant="transparent"
              color="gray"
              className={clsx(ROW_BUTTON_CLASS, 'pointer-coarse:after:-left-1 pointer-coarse:after:-right-3.5')}
              disabled={disabled}
              aria-label={t('more', { name })}
            >
              <IconDotsVertical
                aria-hidden
                size={20}
                stroke={1.8}
              />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              className={ITEM_CLASS}
              disabled={isFirst}
              leftSection={(
                <IconArrowUp
                  aria-hidden
                  size={16}
                />
              )}
              onClick={onMoveUp}
            >
              {t('moveUp')}
            </Menu.Item>
            <Menu.Item
              className={ITEM_CLASS}
              disabled={isLast}
              leftSection={(
                <IconArrowDown
                  aria-hidden
                  size={16}
                />
              )}
              onClick={onMoveDown}
            >
              {t('moveDown')}
            </Menu.Item>
            <Menu.Item
              className={ITEM_CLASS}
              color="red"
              leftSection={(
                <IconTrash
                  aria-hidden
                  size={16}
                />
              )}
              onClick={onDelete}
            >
              {t('delete')}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
      {opened && (
        <SegmentSettings
          id={settingsId}
          segment={segment}
          name={name}
          trackColor={trackColor}
          disabled={disabled}
          onRename={onRename}
          onChange={onChange}
        />
      )}
    </li>
  )
}
