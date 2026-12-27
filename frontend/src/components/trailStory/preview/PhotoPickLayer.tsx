'use client'

import { ActionIcon } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { useMapPick } from '@/hooks/trailStory/useMapPick'
import type { TrailNote } from '@/lib/trailStory/notes'
import type { Projector } from '@/lib/trailStory/photoPick'
import type { TrailPhoto } from '@/lib/trailStory/photos'
import { NotePickMarker } from './NotePickMarker'
import { PhotoPickMarker } from './PhotoPickMarker'

interface Props {
  /** Places the pill. */
  className?: string;
  style?: React.CSSProperties;
  canvas: HTMLCanvasElement | null;
  /** Shares (0..1) of the canvas; null while the map is not drawn yet. */
  projectStage?: Projector;
  /** The photo being placed, or the note. */
  photo?: TrailPhoto;
  note?: Pick<TrailNote, 'color'>;
  onPick: (project: Projector, at: { x: number; y: number; }, maxDistancePx: number) => boolean;
  onCancel: () => void;
}

/** "Pick on the map": the pill at the bottom, and the photo that follows the mouse along the route. */
export function PhotoPickLayer({ className, style, canvas, projectStage, photo, note, onPick, onCancel }: Props) {
  const t = useTranslations('trail-story.media.pick')
  const [problem, setProblem] = useState<'tooFar' | 'notReady' | null>(null)
  const hover = useMapPick({
    canvas,
    projectStage,
    onPick,
    onMiss: setProblem,
  })

  return (
    <>
      {hover && note && (
        <NotePickMarker
          note={note}
          hover={hover}
        />
      )}
      {hover && photo && (
        <PhotoPickMarker
          photo={photo}
          hover={hover}
        />
      )}
      {/* Dark on the map in both color schemes, like the playbar. */}
      <div
        className={clsx('flex w-max max-w-[calc(100%-1rem)] items-center gap-2 rounded-full bg-(--mantine-color-stone-9)/85 py-1 pr-1 pl-4 text-(--mantine-color-white) shadow-md', className)}
        style={style}
      >
        <div
          role="status"
          className="min-w-0 text-[13px] font-semibold"
        >
          {t(problem ?? (note ? 'notePrompt' : 'prompt'))}
        </div>
        <ActionIcon
          autoFocus
          variant="transparent"
          className="h-9! w-9! shrink-0 rounded-full! text-(--mantine-color-white)! max-lg:h-11! max-lg:w-11!"
          aria-label={t('cancel')}
          onClick={onCancel}
        >
          <IconX
            aria-hidden
            size={18}
          />
        </ActionIcon>
      </div>
    </>
  )
}
