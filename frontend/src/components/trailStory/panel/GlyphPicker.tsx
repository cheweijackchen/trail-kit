'use client'

import { UnstyledButton } from '@mantine/core'
import clsx from 'clsx'

const SELECTED_COLORS = clsx(
  '[--glyph-halo:var(--mantine-color-white)] [--glyph-ink:var(--mantine-color-gray-7)] [--glyph-road:var(--mantine-color-gray-7)]',
  '[--glyph-sheet:var(--mantine-color-yellow-1)] [--glyph-block:var(--mantine-color-yellow-3)]',
  '[--glyph-accent:var(--mantine-color-yellow-5)] [--glyph-accent-shade:var(--mantine-color-yellow-7)]',
  '[--glyph-bold:var(--mantine-color-yellow-5)] [--glyph-night:var(--mantine-color-gray-7)] [--glyph-night-road:var(--mantine-color-yellow-5)]',
)

const IDLE_COLORS = clsx(
  '[--glyph-halo:var(--ts-surface)] [--glyph-ink:var(--mantine-color-gray-6)] [--glyph-road:var(--mantine-color-gray-5)]',
  '[--glyph-sheet:var(--mantine-color-gray-2)] [--glyph-block:var(--mantine-color-gray-3)]',
  '[--glyph-accent:var(--mantine-color-gray-5)] [--glyph-accent-shade:var(--mantine-color-gray-6)]',
  '[--glyph-bold:var(--mantine-color-gray-4)] [--glyph-night:var(--mantine-color-gray-6)] [--glyph-night-road:var(--mantine-color-gray-4)]',
  'dark:[--glyph-ink:var(--mantine-color-dark-1)] dark:[--glyph-road:var(--mantine-color-dark-5)]',
  'dark:[--glyph-sheet:var(--mantine-color-dark-3)] dark:[--glyph-block:var(--mantine-color-dark-4)]',
  'dark:[--glyph-accent:var(--mantine-color-dark-2)] dark:[--glyph-accent-shade:var(--mantine-color-dark-1)]',
  'dark:[--glyph-bold:var(--mantine-color-dark-4)] dark:[--glyph-night:var(--mantine-color-dark-5)] dark:[--glyph-night-road:var(--mantine-color-dark-3)]',
)

/** For pictures with colors of their own: a neutral tile, and the border and label say which is picked. */
const NEUTRAL_TILE = 'border border-solid bg-(--mantine-color-stone-1) dark:bg-(--mantine-color-dark-6)'
const NEUTRAL_SELECTED = 'border-(--surface-inverse) shadow-[0_0_0_1px_var(--surface-inverse)]'
const NEUTRAL_IDLE = 'border-(--mantine-color-default-border) group-hover:border-(--mantine-color-dimmed)'

interface Props<Value extends string> {
  /** Accessible name of the group. */
  label: string;
  value: Value;
  /** A glyph draws with the `--glyph-*` colors, which follow whether it is selected. */
  options: readonly { id: Value; label: string; glyph: React.ReactNode; }[];
  onChange: (value: Value) => void;
  /** Sets the columns, for pictures of another size. */
  className?: string;
  disabled?: boolean;
  /** 'accent' shows the picked one in yellow and the others gray; 'neutral' keeps the colors of the pictures. */
  tone?: 'accent' | 'neutral';
}

/** One choice among small pictures. */
export function GlyphPicker<Value extends string>({ label, value, options, onChange, className = 'grid-cols-[repeat(3,minmax(0,6rem))]', disabled, tone = 'accent' }: Props<Value>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={clsx('grid gap-3', className)}
    >
      {options.map((option) => {
        const selected = option.id === value
        const neutral = tone === 'neutral'
        return (
          <UnstyledButton
            key={option.id}
            aria-pressed={selected}
            disabled={disabled}
            className={clsx(
              'group flex! flex-col items-center gap-1.5 text-xs! disabled:cursor-default! disabled:opacity-40',
              !neutral && 'font-medium!',
              neutral && (selected ? 'font-bold! text-(--mantine-color-text)!' : 'font-medium! text-(--mantine-color-dimmed)!'),
            )}
            onClick={() => onChange(option.id)}
          >
            <span
              className={clsx(
                'block aspect-square w-full overflow-hidden rounded-md',
                neutral
                  ? [NEUTRAL_TILE, selected ? NEUTRAL_SELECTED : NEUTRAL_IDLE]
                  : [
                    'border border-solid border-(--ts-border) bg-(--ts-surface) outline-2 outline-offset-2 outline-solid',
                    selected ? ['outline-(--mantine-color-yellow-5)', SELECTED_COLORS] : ['outline-transparent', IDLE_COLORS],
                  ],
              )}
            >
              {option.glyph}
            </span>
            {option.label}
          </UnstyledButton>
        )
      })}
    </div>
  )
}
