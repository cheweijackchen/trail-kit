'use client'

import { Button, CloseButton, TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { INVERSE_BUTTON_CLASS } from '../inverseButton'

interface Props {
  /** Why the last coordinate was not taken. */
  error: string | null;
  /** Grows with every request for the field, which then takes the focus. */
  focusRequest: number;
  /** False when it is not taken. */
  onSubmit: (text: string) => boolean;
  /** It was taken, or given up. */
  onDone: () => void;
}

export function PhotoCoordinateForm({ error, focusRequest, onSubmit, onDone }: Props) {
  const t = useTranslations('trail-story.media')
  const [text, setText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [focusRequest])

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (onSubmit(text)) {
      onDone()
    }
  }

  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={handleSubmit}
    >
      <div className="flex gap-1.5">
        <TextInput
          ref={inputRef}
          aria-label={t('coordinateLabel')}
          aria-invalid={!!error}
          placeholder="24.47550, 121.21350"
          className="min-w-0 flex-1"
          classNames={{ input: 'font-mono! text-xs! max-lg:h-11!' }}
          value={text}
          onChange={event => setText(event.currentTarget.value)}
        />
        <Button
          type="submit"
          size="xs"
          className={`h-9! max-lg:h-11! ${INVERSE_BUTTON_CLASS}`}
        >
          {t('coordinateApply')}
        </Button>
        <CloseButton
          size={36}
          iconSize={16}
          aria-label={t('coordinateCancel')}
          className="max-lg:h-11! max-lg:w-11!"
          onClick={onDone}
        />
      </div>
      {error
        ? (
          <div
            role="alert"
            className="text-xs leading-relaxed text-(--mantine-color-error)"
          >
            {error}
          </div>
        )
        : <div className="text-xs leading-relaxed text-(--ts-muted)">{t('coordinateHint')}</div>}
    </form>
  )
}
