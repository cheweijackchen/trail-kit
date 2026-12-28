'use client'

import { ColorSwatch } from '@mantine/core'
import { IconLink } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { CustomColorSwatch } from '@/components/colorSwatch/CustomColorSwatch'
import { SWATCH_FOCUS } from '@/components/colorSwatch/swatchClassNames'
import { SwatchRing } from '@/components/colorSwatch/SwatchRing'
import { ROUTE_PALETTE_IDS, ROUTE_PRESET_COLORS } from '@/lib/colorPalettes'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import type { ShareColor } from '@/lib/shareImage/types'
import { Field } from '../Field'

const SWATCH_SIZE = 30
const PRESETS = Object.entries(ROUTE_PRESET_COLORS) as [keyof typeof ROUTE_PRESET_COLORS, string][]
// The pseudo-element widens the click target to 42px; two neighbors only just touch at a gap of 6px.
const SWATCH_BUTTON = clsx('cursor-pointer disabled:cursor-default before:absolute before:-inset-[6px]', SWATCH_FOCUS)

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

function swatchColor(color: ShareColor) {
  return color.kind === 'custom' ? color.value : getShareColorVariable(color.id)
}

/** A custom color, the brand color and a few retro ones for a route line. */
export function RouteColorField({ color, inherited, disabled = false, onChange, children }: Props) {
  const t = useTranslations('trail-story.style')
  const brandActive = !inherited?.active && color.kind === 'preset' && color.id === 'brand'
  const customValue = !inherited?.active && color.kind === 'custom' ? color.value : null
  const preset = PRESETS.find(([, value]) => value.toLowerCase() === customValue?.toLowerCase())

  return (
    <Field
      label={t('color')}
      value={inherited?.active ? inherited.label : undefined}
    >
      <div className="flex flex-wrap gap-x-1.5 gap-y-3">
        {inherited && (
          <SwatchRing selected={inherited.active}>
            <ColorSwatch
              withShadow
              component="button"
              className={SWATCH_BUTTON}
              type="button"
              size={SWATCH_SIZE}
              color={swatchColor(inherited.color)}
              disabled={disabled}
              aria-label={inherited.label}
              aria-pressed={inherited.active}
              title={inherited.label}
              onClick={inherited.onSelect}
            >
              {/* On a disc of its own, so it can be seen on any color. */}
              <span className="absolute -right-[7px] -bottom-[7px] flex size-4 items-center justify-center rounded-full bg-(--ts-surface) text-(--mantine-color-text)">
                <IconLink
                  aria-hidden
                  size={12}
                  stroke={2}
                />
              </span>
            </ColorSwatch>
          </SwatchRing>
        )}
        <CustomColorSwatch
          applyOnDragEnd
          palettes={ROUTE_PALETTE_IDS}
          color={color}
          selected={customValue !== null && !preset}
          label={t('colors.custom')}
          size={SWATCH_SIZE}
          disabled={disabled}
          className={SWATCH_BUTTON}
          onChange={next => onChange({
            kind: 'custom',
            value: next,
          })}
        />
        <SwatchRing selected={brandActive}>
          <ColorSwatch
            withShadow
            component="button"
            className={SWATCH_BUTTON}
            type="button"
            size={SWATCH_SIZE}
            color={getShareColorVariable('brand')}
            disabled={disabled}
            aria-label={t('colors.brand')}
            aria-pressed={brandActive}
            title={t('colors.brand')}
            onClick={() => onChange({
              kind: 'preset',
              id: 'brand',
            })}
          />
        </SwatchRing>
        {PRESETS.map(([id, value]) => (
          <SwatchRing
            key={id}
            selected={preset?.[0] === id}
          >
            <ColorSwatch
              withShadow
              component="button"
              className={SWATCH_BUTTON}
              type="button"
              size={SWATCH_SIZE}
              color={value}
              disabled={disabled}
              aria-label={t(`colors.${id}`)}
              aria-pressed={preset?.[0] === id}
              title={t(`colors.${id}`)}
              onClick={() => onChange({
                kind: 'custom',
                value,
              })}
            />
          </SwatchRing>
        ))}
      </div>
      {children}
    </Field>
  )
}
