'use client'

import { ColorSwatch } from '@mantine/core'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { SWATCH_FOCUS } from '@/components/colorSwatch/swatchClassNames'
import { SwatchRing } from '@/components/colorSwatch/SwatchRing'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import { SHARE_TEXT_COLOR_IDS, type ShareTextColorId } from '@/lib/shareImage/types'

interface Props {
  value: ShareTextColorId;
  onChange: (value: ShareTextColorId) => void;
}

/** Text can only be white or black. */
export function ShareTextColorPicker({ value, onChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex gap-2">
      {SHARE_TEXT_COLOR_IDS.map(id => (
        <SwatchRing
          key={id}
          selected={value === id}
        >
          <ColorSwatch
            withShadow
            component="button"
            className={clsx('cursor-pointer', SWATCH_FOCUS)}
            type="button"
            size={28}
            color={getShareColorVariable(id)}
            aria-label={`${t('textColor')}: ${t(`colors.${id}`)}`}
            aria-pressed={value === id}
            title={t(`colors.${id}`)}
            onClick={() => onChange(id)}
          />
        </SwatchRing>
      ))}
    </div>
  )
}
