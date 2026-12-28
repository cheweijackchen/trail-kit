import { Title } from '@mantine/core'
import clsx from 'clsx'
import type { NoteIcon } from '@/lib/trailStory/noteIcons'
import type { IconMarkerStyle } from '@/lib/trailStory/noteMarkerDraw'
import type { FigureSize, MapTone, ModelColor } from '../types'
import { NoteModelCell } from './NoteModelCell'

interface Props {
  title: string;
  subtitle: string;
  icons: readonly NoteIcon[];
  /** Where the first of these icons comes among all of them, so that the mixed colors run on across sections. */
  offset: number;
  style: IconMarkerStyle;
  color: ModelColor;
  palette: readonly string[];
  tone: MapTone;
  size: FigureSize;
}

export function NoteModelSection({ title, subtitle, icons, offset, style, color, palette, tone, size }: Props) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <Title order={3}>{title}</Title>
        <span className="text-sm text-(--text-muted)">
          {subtitle} · {icons.length}
        </span>
      </div>
      <div
        className={clsx(
          'grid gap-2',
          size === 'video'
            ? 'grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]'
            : 'grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]',
        )}
      >
        {icons.map((icon, index) => (
          <NoteModelCell
            key={icon.id}
            icon={icon}
            style={style}
            color={color === 'mixed' ? palette[(offset + index) % palette.length] : color}
            tone={tone}
            size={size}
          />
        ))}
      </div>
    </section>
  )
}
