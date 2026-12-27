'use client'

import { ActionIcon, NumberInput } from '@mantine/core'
import { IconMinus, IconPlus } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { clampPhotoSeconds, PHOTO_SECONDS } from '@/lib/trailStory/photos'

/** In the text color: only a button at its limit looks faded. */
const BUTTON_CLASS = 'h-8.5! w-8.5! max-lg:h-10! max-lg:w-10! text-(--mantine-color-text)! disabled:bg-transparent! disabled:opacity-35'

interface Props {
  /** Name of the input. */
  label: string;
  value: number;
  /** False when the time is refused. */
  onChange: (seconds: number) => unknown;
}

/** A display time with − / + around a field that can be typed into. */
export function SecondsStepper({ label, value, onChange }: Props) {
  const t = useTranslations('trail-story.media')
  /** What is being typed; null shows the stored value. */
  const [draft, setDraft] = useState<number | string | null>(null)

  function handleType(next: number | string) {
    setDraft(next)
    // "2." stays a string, and "1" on the way to "10" is a value of its own.
    if (typeof next === 'number' && next >= PHOTO_SECONDS.min && next <= PHOTO_SECONDS.max) {
      onChange(next)
    }
  }

  function handleBlur() {
    const typed = draft === null || draft === '' ? NaN : Number(draft)
    if (Number.isFinite(typed)) {
      onChange(clampPhotoSeconds(typed))
    }
    setDraft(null)
  }

  function handleStep(delta: number) {
    setDraft(null)
    onChange(clampPhotoSeconds(value + delta))
  }

  return (
    <div className="flex shrink-0 items-center rounded-md border border-solid border-(--mantine-color-default-border) bg-(--mantine-color-default)">
      <ActionIcon
        variant="subtle"
        color="gray"
        className={BUTTON_CLASS}
        aria-label={t('secondsDown')}
        disabled={value <= PHOTO_SECONDS.min}
        onClick={() => handleStep(-PHOTO_SECONDS.step)}
      >
        <IconMinus
          aria-hidden
          size={16}
        />
      </ActionIcon>
      <NumberInput
        hideControls
        aria-label={label}
        variant="unstyled"
        inputMode="decimal"
        allowNegative={false}
        decimalScale={1}
        step={PHOTO_SECONDS.step}
        min={PHOTO_SECONDS.min}
        max={PHOTO_SECONDS.max}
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
        disabled={value >= PHOTO_SECONDS.max}
        onClick={() => handleStep(PHOTO_SECONDS.step)}
      >
        <IconPlus
          aria-hidden
          size={16}
        />
      </ActionIcon>
    </div>
  )
}
