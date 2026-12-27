'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import type { NoteIconStyle } from '@/lib/trailStory/notes'
import { getNoteSwatchStyle } from '@/lib/trailStory/noteStyle'
import { NoteIconSvg } from './NoteIconSvg'

interface Props {
  icon: string | null;
  label: string;
  selected: boolean;
  /** Of the note, which the selected icon stands on. */
  color: string;
  iconStyle: NoteIconStyle;
  onClick: () => void;
}

export function NoteIconButton({ icon, label, selected, color, iconStyle, onClick }: Props) {
  return (
    <UnstyledButton
      aria-label={label}
      aria-pressed={selected}
      title={label}
      className={clsx(
        'flex! aspect-square min-h-10 w-full items-center justify-center rounded-md border-2! border-solid! max-lg:min-h-11',
        selected ? 'border-(--mantine-color-text)!' : 'border-transparent! bg-(--ts-surface)!',
      )}
      // The color is the note's own data.
      style={selected ? getNoteSwatchStyle(color, iconStyle, icon) : undefined}
      onClick={onClick}
    >
      {icon === null
        ? <span className="text-xs font-semibold">{label}</span>
        : (
          <NoteIconSvg
            icon={icon}
            size={20}
          />
        )}
    </UnstyledButton>
  )
}
