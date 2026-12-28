import { Paper } from '@mantine/core'
import clsx from 'clsx'
import type { NoteIcon } from '@/lib/trailStory/noteIcons'
import classes from '../noteModels.module.scss'
import type { FigureSize, MapTone } from '../types'
import { NoteModelFigure } from './NoteModelFigure'

interface Props {
  icon: NoteIcon;
  color: string;
  tone: MapTone;
  size: FigureSize;
}

export function NoteModelCell({ icon, color, tone, size }: Props) {
  return (
    <Paper
      withBorder
      className="flex flex-col overflow-hidden"
      data-note-model={icon.id}
    >
      <div className={clsx('flex grow items-center justify-center p-2', tone === 'dark' ? classes.darkMap : classes.lightMap)}>
        <NoteModelFigure
          iconId={icon.id}
          color={color}
          label={icon.en}
          // The marker is 187 of the 212 units high: 80px of drawing shows it about 70px high, as in the video.
          className={size === 'video' ? 'h-20 w-auto' : 'h-auto w-full max-w-52'}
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
