'use client'

import { Title } from '@mantine/core'
import { useState } from 'react'
import { COLOR_PALETTES } from '@/lib/colorPalettes'
import { NOTE_ICON_CATEGORIES, NOTE_ICONS } from '@/lib/trailStory/noteIcons'
import { NoteModelControls } from './components/NoteModelControls'
import { NoteModelSection } from './components/NoteModelSection'
import type { FigureSize, MapTone, ModelColor } from './types'

const PALETTE = COLOR_PALETTES.retro

const SECTIONS = NOTE_ICON_CATEGORIES.map(category => ({
  ...category,
  icons: NOTE_ICONS.filter(icon => icon.category === category.id),
}))

export default function DemoNoteModelsPage() {
  const [color, setColor] = useState<ModelColor>('mixed')
  const [tone, setTone] = useState<MapTone>('light')
  const [size, setSize] = useState<FigureSize>('large')

  return (
    <div className="flex flex-col gap-6">
      <Title order={2}>Note marker models ({NOTE_ICONS.length})</Title>
      <div className="z-10 border-b border-(--mantine-color-default-border) bg-(--mantine-color-body) py-3 md:sticky md:top-15">
        <NoteModelControls
          color={color}
          palette={PALETTE}
          tone={tone}
          size={size}
          onColorChange={setColor}
          onToneChange={setTone}
          onSizeChange={setSize}
        />
      </div>
      {SECTIONS.map((section, index) => (
        <NoteModelSection
          key={section.id}
          title={section.zh}
          subtitle={section.en}
          icons={section.icons}
          offset={SECTIONS.slice(0, index).reduce((count, previous) => count + previous.icons.length, 0)}
          color={color}
          palette={PALETTE}
          tone={tone}
          size={size}
        />
      ))}
    </div>
  )
}
