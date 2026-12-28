'use client'

import { ActionIcon, NumberInput } from '@mantine/core'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { PHOTO_SECONDS } from '@/lib/trailStory/photos'

/** In the text color: only a button at its limit looks faded. */
const BUTTON_CLASS = 'h-8.5! w-8.5! max-lg:h-10! max-lg:w-10! text-(--mantine-color-text)! disabled:bg-transparent! disabled:opacity-35'

interface Props {
  /** Name of the input. */
  label: string;
  value: number;
  /** Absent = the display time of a photo. */
  range?: { min: number; max: number; step: number; };
  disabled?: boolean;
  /** False when the time is refused. */
  onChange: (seconds: number) => unknown;
}

/** A display time with − / + around a field that can be typed into. */
export function SecondsStepper({ label, value, range = PHOTO_SECONDS, disabled, onChange }: Props) {
  const t = useTranslations('trail-story.media')
  /** What is being typed; null shows the stored value. */
  const [draft, setDraft] = useState<number | string | null>(null)

  const { min, max, step } = range

  function clamp(seconds: number) {
    return Math.min(max, Math.max(min, Math.round(seconds / step) * step))
  }

  function handleType(next: number | string) {
    setDraft(next)
    // "2." stays a string, and "1" on the way to "10" is a value of its own.
    if (typeof next === 'number' && next >= min && next <= max) {
      onChange(next)
    }
  }

  function handleBlur() {
    const typed = draft === null || draft === '' ? NaN : Number(draft)
    if (Number.isFinite(typed)) {
      onChange(clamp(typed))
    }
    setDraft(null)
  }

  function handleStep(delta: number) {
    setDraft(null)
    onChange(clamp(value + delta))
  }

  return (
    <div className="flex shrink-0 items-center rounded-md border border-solid border-(--mantine-color-default-border) bg-(--mantine-color-default)">
      <ActionIcon
        variant="subtle"
        color="gray"
        className={BUTTON_CLASS}
        aria-label={t('secondsDown')}
        disabled={disabled || value <= min}
        onClick={() => handleStep(-step)}
      >
        <IconMinus
          aria-hidden
          size={16}
        />
      </ActionIcon>
      <NumberInput
        hideControls
        disabled={disabled}
        aria-label={label}
        variant="unstyled"
        inputMode="decimal"
        allowNegative={false}
        decimalScale={1}
        step={step}
        min={min}
        max={max}
        clampBehavior="none"
        value={draft ?? value}
        classNames={{
          root: 'w-7',
          input: 'p-0! text-center! font-mono! text-[13px]!',
        }}
        onChange={handleType}
        onBlur={handleBlur}
      />
      <span
        aria-hidden
        className="text-xs"
      >
        {t('secondsUnit')}
      </span>
      <ActionIcon
        variant="subtle"
        color="gray"
        className={BUTTON_CLASS}
        aria-label={t('secondsUp')}
        disabled={disabled || value >= max}
        onClick={() => handleStep(step)}
      >
        <IconPlus
          aria-hidden
          size={16}
        />
      </ActionIcon>
    </div>
  )
}
