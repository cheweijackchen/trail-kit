'use client'

import { ColorSwatch } from '@mantine/core'
import { IconLink } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { CustomColorSwatch } from '@/components/colorSwatch/CustomColorSwatch'
import { SWATCH_FOCUS } from '@/components/colorSwatch/swatchClassNames'
import { SwatchRing } from '@/components/colorSwatch/SwatchRing'
import { ROUTE_PALETTE_IDS } from '@/lib/colorPalettes'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import { ROUTE_COLOR_IDS, type ShareColor } from '@/lib/shareImage/types'
import { Field } from '../Field'

const SWATCH_SIZE = 30
// The pseudo-element widens the click target to 44px; two neighbors only just touch at a gap of 8px.
const SWATCH_BUTTON = clsx('cursor-pointer disabled:cursor-default before:absolute before:-inset-[7px]', SWATCH_FOCUS)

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

/** Presets and a custom color for a route line. */
export function RouteColorField({ color, inherited, disabled = false, onChange, children }: Props) {
  const t = useTranslations('trail-story.style')

  return (
    <Field
      label={t('color')}
      value={inherited?.active ? inherited.label : undefined}
    >
      <div className="flex gap-2">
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
          selected={!inherited?.active && color.kind === 'custom'}
          label={t('colors.custom')}
          size={SWATCH_SIZE}
          disabled={disabled}
          className={SWATCH_BUTTON}
          onChange={next => onChange({
            kind: 'custom',
            value: next,
          })}
        />
        {ROUTE_COLOR_IDS.map((id) => {
          const active = !inherited?.active && color.kind === 'preset' && color.id === id
          return (
            <SwatchRing
              key={id}
              selected={active}
            >
              <ColorSwatch
                withShadow
                component="button"
                className={SWATCH_BUTTON}
                type="button"
                size={SWATCH_SIZE}
                color={getShareColorVariable(id)}
                disabled={disabled}
                aria-label={t(`colors.${id}`)}
                aria-pressed={active}
                title={t(`colors.${id}`)}
                onClick={() => onChange({
                  kind: 'preset',
                  id,
                })}
              />
            </SwatchRing>
          )
        })}
      </div>
      {children}
    </Field>
  )
}
