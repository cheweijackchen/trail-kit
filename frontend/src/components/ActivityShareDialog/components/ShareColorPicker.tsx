'use client'

import { ColorSwatch } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { CustomColorSwatch } from '@/components/colorSwatch/CustomColorSwatch'
import { SWATCH_FOCUS } from '@/components/colorSwatch/swatchClassNames'
import { SwatchRing } from '@/components/colorSwatch/SwatchRing'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import { SHARE_COLOR_IDS, type ShareColor } from '@/lib/shareImage/types'

interface Props {
  value: ShareColor;
  onChange: (value: ShareColor) => void;
  /** Reports whether the custom-color popover is open. */
  onOpenChange?: (opened: boolean) => void;
}

export function ShareColorPicker({ value, onChange, onOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex gap-2">
      <CustomColorSwatch
        color={value}
        selected={value.kind === 'custom'}
        label={t('colors.custom')}
        size={28}
        onChange={next => onChange({
          kind: 'custom',
          value: next,
        })}
        onOpenChange={onOpenChange}
      />
      {SHARE_COLOR_IDS.map((id) => {
        const selected = value.kind === 'preset' && value.id === id
        return (
          <SwatchRing
            key={id}
            selected={selected}
          >
            <ColorSwatch
              withShadow
              component="button"
              className={clsx('cursor-pointer', SWATCH_FOCUS)}
              type="button"
              size={28}
              color={getShareColorVariable(id)}
              aria-label={t(`colors.${id}`)}
              aria-pressed={selected}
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
  )
}
