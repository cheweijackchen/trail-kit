'use client'

import { ColorSwatch } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useId } from 'react'
import { COLOR_PALETTES, PALETTE_HUES, type PaletteId } from '@/lib/colorPalettes'
import { SWATCH_FOCUS } from './swatchClassNames'
import { SwatchRing } from './SwatchRing'

const SWATCH_SIZE = 30
// An edge in the text color, so near-white and dark gray show up in both color schemes.
const SWATCH_EDGE = 'shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--mantine-color-text)_30%,transparent)]!'

interface Props {
  /** The palettes to list, in order. */
  palettes: readonly PaletteId[];
  /** The hex color in effect. */
  value: string;
  onSelect: (color: string) => void;
}

/** Ready-made swatches, one named group per palette. */
export function PaletteList({ palettes, value, onSelect }: Props) {
  const t = useTranslations('color-picker')
  const id = useId()

  return (
    <div className="flex flex-col gap-4">
      {palettes.map(palette => (
        <div
          key={palette}
          role="group"
          aria-labelledby={`${id}-${palette}`}
        >
          <div
            id={`${id}-${palette}`}
            className="mb-2 text-xs font-semibold"
          >
            {t(`palettes.${palette}`)}
          </div>
          <div className="grid grid-cols-[repeat(5,auto)] justify-between gap-y-2 px-0.5">
            {COLOR_PALETTES[palette].map((color, index) => {
              const selected = color.toLowerCase() === value.toLowerCase()
              const name = `${t(`palettes.${palette}`)} ${t(`hues.${PALETTE_HUES[index]}`)}`
              return (
                <SwatchRing
                  key={color}
                  selected={selected}
                >
                  <ColorSwatch
                    withShadow
                    component="button"
                    type="button"
                    className={clsx('cursor-pointer', SWATCH_FOCUS)}
                    classNames={{ shadowOverlay: SWATCH_EDGE }}
                    size={SWATCH_SIZE}
                    color={color}
                    aria-label={name}
                    aria-pressed={selected}
                    title={name}
                    onClick={() => onSelect(color)}
                  />
                </SwatchRing>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
