'use client'

import { useTranslations } from 'next-intl'
import type { FlyoverBaseMap } from '@/lib/shareVideo/types'
import { BaseMapGlyph } from './BaseMapGlyph'
import { GlyphPicker } from '../GlyphPicker'

const BASE_MAPS: FlyoverBaseMap[] = ['satellite', 'standard']

interface Props {
  value: FlyoverBaseMap;
  onChange: (value: FlyoverBaseMap) => void;
}

export function BaseMapPicker({ value, onChange }: Props) {
  const t = useTranslations('trail-story.map')

  return (
    <GlyphPicker
      label={t('baseMap')}
      value={value}
      options={BASE_MAPS.map(id => ({
        id,
        label: t(`baseMaps.${id}`),
        glyph: <BaseMapGlyph id={id} />,
      }))}
      onChange={onChange}
    />
  )
}
