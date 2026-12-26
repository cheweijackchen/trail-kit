'use client'

import { ColorInput, ColorSwatch, UnstyledButton } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { getShareColorVariable, resolvePresetColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareColorId } from '@/lib/shareImage/types'
import { Field } from '../Field'

const PRESETS: ShareColorId[] = ['brand', 'white', 'black']
const HEX_PATTERN = /^#[0-9a-f]{6}$/i

interface Props {
  /** The color in effect. */
  color: ShareColor;
  /** The color comes from elsewhere, so no preset is marked as picked. */
  inherited?: boolean;
  /** Shown opposite the label. */
  valueText?: string;
  disabled?: boolean;
  onChange: (color: ShareColor) => void;
  children?: React.ReactNode;
}

/** Presets and a custom color for a route line. */
export function RouteColorField({ color, inherited = false, valueText, disabled = false, onChange, children }: Props) {
  const t = useTranslations('trail-story.style')
  const value = color.kind === 'custom' ? color.value : resolvePresetColor(color.id)
  // The field holds its own text while being typed in, and follows the store when the color changes elsewhere.
  const [draft, setDraft] = useState(value)
  const [syncedColor, setSyncedColor] = useState(value)
  if (value !== syncedColor) {
    setSyncedColor(value)
    setDraft(value)
  }

  function handleCustomColor(next: string) {
    if (HEX_PATTERN.test(next)) {
      // Marked as synced, so a short form such as #abc is not expanded under the cursor.
      setSyncedColor(next)
      onChange({
        kind: 'custom',
        value: next,
      })
    }
  }

  return (
    <Field
      label={t('color')}
      value={valueText}
    >
      <div className="flex gap-2">
        {PRESETS.map((id) => {
          const active = !inherited && color.kind === 'preset' && color.id === id
          return (
            <UnstyledButton
              key={id}
              aria-label={t(`colors.${id}`)}
              aria-pressed={active}
              disabled={disabled}
              className={clsx(
                'flex! size-11 items-center justify-center rounded-full! border-2! border-solid!',
                active ? 'border-(--mantine-color-text)!' : 'border-transparent!',
              )}
              onClick={() => onChange({
                kind: 'preset',
                id,
              })}
            >
              <ColorSwatch
                withShadow
                color={getShareColorVariable(id)}
                size={30}
              />
            </UnstyledButton>
          )
        })}
      </div>
      <ColorInput
        aria-label={t('colors.custom')}
        placeholder={t('colors.custom')}
        format="hex"
        withEyeDropper={false}
        popoverProps={{ withinPortal: true }}
        disabled={disabled}
        value={draft}
        onChange={setDraft}
        onChangeEnd={handleCustomColor}
      />
      {children}
    </Field>
  )
}
