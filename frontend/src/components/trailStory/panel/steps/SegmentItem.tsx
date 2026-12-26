'use client'

import { useSortable } from '@dnd-kit/sortable'
import { ActionIcon, Menu } from '@mantine/core'
import { IconArrowDown, IconArrowUp, IconDotsVertical, IconGripVertical, IconPencil, IconTrash } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { formatShareDistanceKm, formatShareMeters } from '@/lib/shareImage/format'
import type { ShareStats } from '@/lib/shareImage/types'

interface Props {
  id: string;
  number: number;
  name: string;
  stats: ShareStats;
  isFirst: boolean;
  isLast: boolean;
  disabled: boolean;
  onRename: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}

const ITEM_CLASS = 'min-h-11'

/** One segment of the list: dragged by its handle only, so the rest of the row still scrolls the panel. */
export function SegmentItem({ id, number, name, stats, isFirst, isLast, disabled, onRename, onMoveUp, onMoveDown, onDelete }: Props) {
  const t = useTranslations('trail-story.route')
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
    attributes: { roleDescription: t('dragRole') },
  })

  return (
    <li
      ref={setNodeRef}
      data-segment-index={number - 1}
      className={clsx('relative flex items-center gap-1 rounded-md bg-(--ts-inset) py-1 pr-1', isDragging && 'z-10 shadow-lg')}
      // Follows the pointer; a class cannot hold a value that changes on every move.
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
    >
      <ActionIcon
        {...attributes}
        {...listeners}
        ref={setActivatorNodeRef}
        variant="subtle"
        color="gray"
        size={44}
        className="shrink-0 cursor-grab! touch-none!"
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
      <div className="flex min-w-0 flex-1 flex-col pl-1">
        <span
          title={name}
          className="truncate text-sm font-bold"
        >
          {name}
        </span>
        <span className="flex flex-wrap gap-x-3 font-mono text-xs text-(--ts-muted)">
          <span>
            {formatShareDistanceKm(stats.distanceKm)}
            {' km'}
          </span>
          {stats.ascentM !== null && <span>{t('ascent', { ascent: formatShareMeters(stats.ascentM) })}</span>}
        </span>
      </div>
      <Menu
        withinPortal
        position="bottom-end"
      >
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            size={44}
            className="shrink-0"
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
            leftSection={(
              <IconPencil
                aria-hidden
                size={16}
              />
            )}
            onClick={onRename}
          >
            {t('rename')}
          </Menu.Item>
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
    </li>
  )
}
