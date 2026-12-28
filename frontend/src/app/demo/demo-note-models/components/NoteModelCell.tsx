import { Paper } from '@mantine/core'
import clsx from 'clsx'
import type { NoteIcon } from '@/lib/trailStory/noteIcons'
import type { IconMarkerStyle } from '@/lib/trailStory/noteMarkerDraw'
import classes from '../noteModels.module.scss'
import type { FigureSize, MapTone } from '../types'
import { NoteMarkerCanvas } from './NoteMarkerCanvas'

interface Props {
  icon: NoteIcon;
  style: IconMarkerStyle;
  color: string;
  tone: MapTone;
  size: FigureSize;
}

export function NoteModelCell({ icon, style, color, tone, size }: Props) {
  return (
    <Paper
      withBorder
      className="flex flex-col overflow-hidden"
      data-note-model={icon.id}
    >
      <div className={clsx('flex grow items-center justify-center p-2', tone === 'dark' ? classes.darkMap : classes.lightMap)}>
        <NoteMarkerCanvas
          icon={icon}
          style={style}
          color={color}
          // The model is about 190 of the 228 units high: 84px of canvas shows it about 70px high, as in the video.
          className={size === 'video' ? 'h-21 w-auto' : 'h-auto w-full max-w-52'}
        />
      </div>
      <div className="px-2 py-1.5 text-center leading-tight wrap-anywhere">
        <div className="text-sm font-semibold">{icon.zh}</div>
        <div className="text-xs">{icon.en}</div>
        <div className="font-mono text-[11px] text-(--text-muted)">{icon.id}</div>
      </div>
    </Paper>
  )
}
