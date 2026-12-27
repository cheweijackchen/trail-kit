'use client'

import { ColorSwatch } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { CustomColorSwatch } from '@/components/colorSwatch/CustomColorSwatch'
import { SWATCH_FOCUS } from '@/components/colorSwatch/swatchClassNames'
import { SwatchRing } from '@/components/colorSwatch/SwatchRing'
import { NOTE_PALETTE_IDS } from '@/lib/colorPalettes'
import { NOTE_COLORS } from '@/lib/trailStory/notes'

const SWATCH_SIZE = 30
// The pseudo-element widens the click target to 42px; two neighbors only just touch at a gap of 6px.
const SWATCH_BUTTON = clsx('cursor-pointer before:absolute before:-inset-[6px]', SWATCH_FOCUS)
const PRESETS = Object.entries(NOTE_COLORS) as [keyof typeof NOTE_COLORS, string][]

interface Props {
  value: string;
  onChange: (color: string) => void;
}

/** A color of one's own, then the preset colors. */
export function NoteColorField({ value, onChange }: Props) {
  const t = useTranslations('trail-story.media.notes')
  const preset = PRESETS.find(([, color]) => color.toLowerCase() === value.toLowerCase())

  return (
    <div
      role="group"
      aria-label={t('color')}
      className="flex flex-col gap-1.5"
    >
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold">{t('color')}</span>
        <span className="text-(--ts-muted)">{preset ? t(`colors.${preset[0]}`) : t('colors.custom')}</span>
      </div>
      <div className="flex flex-wrap gap-1.5 py-0.5">
        <CustomColorSwatch
          applyOnDragEnd
          palettes={NOTE_PALETTE_IDS}
          color={{
            kind: 'custom',
            value,
          }}
          selected={!preset}
          label={t('colors.custom')}
          size={SWATCH_SIZE}
          className={SWATCH_BUTTON}
          onChange={onChange}
        />
        {PRESETS.map(([id, color]) => (
          <SwatchRing
            key={id}
            selected={preset?.[0] === id}
          >
            <ColorSwatch
              withShadow
              component="button"
              type="button"
              className={SWATCH_BUTTON}
              size={SWATCH_SIZE}
              color={color}
              aria-label={t(`colors.${id}`)}
              aria-pressed={preset?.[0] === id}
              title={t(`colors.${id}`)}
              onClick={() => onChange(color)}
            />
          </SwatchRing>
        ))}
      </div>
    </div>
  )
}
