'use client'

import { ColorInput, ColorSwatch, isLightColor, UnstyledButton } from '@mantine/core'
import { IconCheck, IconLink } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { getShareColorVariable, resolvePresetColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor, ShareColorId } from '@/lib/shareImage/types'
import { Field } from '../Field'

const PRESETS: ShareColorId[] = ['brand', 'white', 'black']
const HEX_PATTERN = /^#[0-9a-f]{6}$/i
/** Above this luminance (0 to 1) a white check can no longer be seen; the brand yellow is well below. */
const NEAR_WHITE_LUMINANCE = 0.8

interface InheritedColor {
  /** The color that is followed. */
  color: ShareColor;
  label: string;
  active: boolean;
  onSelect: () => void;
}

interface Props {
  /** The color in effect. */
  color: ShareColor;
  /** Adds a first choice that follows a color set elsewhere. */
  inherited?: InheritedColor;
  disabled?: boolean;
  onChange: (color: ShareColor) => void;
  children?: React.ReactNode;
}

// The focus ring sits on the swatch, so the default outline of the button is turned off.
const SWATCH_BUTTON = 'group flex! size-11 items-center justify-center rounded-full! outline-none!'
const SWATCH_FOCUS = 'group-focus-visible:outline-2! group-focus-visible:outline-solid! group-focus-visible:outline-offset-2! group-focus-visible:outline-(--mantine-color-yellow-5)!'

function swatchColor(color: ShareColor) {
  return color.kind === 'custom' ? color.value : getShareColorVariable(color.id)
}

/** Marks the selected swatch: a white check, or a black one on white and near-white colors. */
function SelectedCheck({ color }: { color: ShareColor; }) {
  const isNearWhite = isLightColor(color.kind === 'custom' ? color.value : resolvePresetColor(color.id), NEAR_WHITE_LUMINANCE)
  return (
    <IconCheck
      aria-hidden
      size={16}
      stroke={3}
      className={isNearWhite ? 'text-black' : 'text-white'}
    />
  )
}

/** Presets and a custom color for a route line. */
export function RouteColorField({ color, inherited, disabled = false, onChange, children }: Props) {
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
      value={inherited?.active ? inherited.label : undefined}
    >
      <div className="flex gap-2">
        {inherited && (
          <UnstyledButton
            aria-label={inherited.label}
            aria-pressed={inherited.active}
            title={inherited.label}
            disabled={disabled}
            className={clsx(SWATCH_BUTTON, 'relative')}
            onClick={inherited.onSelect}
          >
            <ColorSwatch
              withShadow
              color={swatchColor(inherited.color)}
              size={30}
              className={SWATCH_FOCUS}
            >
              {inherited.active && <SelectedCheck color={inherited.color} />}
            </ColorSwatch>
            {/* On a disc of its own, so it can be seen on any color. */}
            <span className="absolute right-0 bottom-0 flex size-4 items-center justify-center rounded-full bg-(--ts-surface) text-(--mantine-color-text)">
              <IconLink
                aria-hidden
                size={12}
                stroke={2}
              />
            </span>
          </UnstyledButton>
        )}
        {PRESETS.map((id) => {
          const active = !inherited?.active && color.kind === 'preset' && color.id === id
          return (
            <UnstyledButton
              key={id}
              aria-label={t(`colors.${id}`)}
              aria-pressed={active}
              disabled={disabled}
              className={SWATCH_BUTTON}
              onClick={() => onChange({
                kind: 'preset',
                id,
              })}
            >
              <ColorSwatch
                withShadow
                color={getShareColorVariable(id)}
                size={30}
                className={SWATCH_FOCUS}
              >
                {active && (
                  <SelectedCheck
                    color={{
                      kind: 'preset',
                      id,
                    }}
                  />
                )}
              </ColorSwatch>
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
