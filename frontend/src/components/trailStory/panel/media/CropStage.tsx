'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useCropBox } from '@/hooks/trailStory/useCropBox'
import { CROP_HANDLES, type CropHandle } from '@/lib/trailStory/photoCrop'
import type { PhotoCrop, PhotoImage } from '@/lib/trailStory/photos'
import { CropMarks } from './CropMarks'

const MAX_HEIGHT = 270
/** The box itself between the handles around it, in reading order of the 3 x 3 grid they make. */
const ZONES: (CropHandle | null)[] = [...CROP_HANDLES.slice(0, 4), null, ...CROP_HANDLES.slice(4)]
const CURSORS: Record<CropHandle, string> = {
  nw: 'cursor-nwse-resize',
  se: 'cursor-nwse-resize',
  ne: 'cursor-nesw-resize',
  sw: 'cursor-nesw-resize',
  n: 'cursor-ns-resize',
  s: 'cursor-ns-resize',
  w: 'cursor-ew-resize',
  e: 'cursor-ew-resize',
}
const ZONE_CLASS = 'touch-none rounded-sm outline-offset-[-2px] outline-(--mantine-color-yellow-5) focus-visible:outline-2 focus-visible:outline-solid'

/**
 * Where the 44px handles are, along one direction: around the box, half over its sides. A box too small for that
 * pushes them outwards, so that they never cover each other and its inside stays free to drag; `reach` is how far
 * they may stick out of the photo.
 */
function getZoneSpan(start: number, size: number, reach: number) {
  const length = `max(132px, ${size * 100}% + 44px)`
  return {
    length,
    start: `clamp(-${reach}px, ${(start + (size / 2)) * 100}% - ${length} / 2, 100% + ${reach}px - ${length})`,
  }
}

interface Props {
  image: PhotoImage;
  crop: PhotoCrop;
  onChange: (update: (crop: PhotoCrop) => PhotoCrop) => void;
}

/** The whole photo with the box of what is kept: pulled by its sides and corners, moved by its inside. */
export function CropStage({ image, crop, onChange }: Props) {
  const t = useTranslations('trail-story.media.crop')
  const { frameRef, getZoneProps } = useCropBox(image, onChange)
  const across = getZoneSpan(crop.x, crop.width, 32)
  const down = getZoneSpan(crop.y, crop.height, 52)

  return (
    // The padding takes the handles of a box at the photo's edge.
    <div className="flex justify-center overflow-hidden rounded-md bg-(--mantine-color-stone-9) px-8 py-13 select-none">
      <div
        ref={frameRef}
        className="relative max-w-full"
        style={{
          width: MAX_HEIGHT * (image.width / image.height),
          aspectRatio: image.width / image.height,
        }}
      >
        <div className="absolute inset-0 overflow-hidden">
          {/* A local object URL: nothing for next/image to optimize. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt=""
            draggable={false}
            className="h-full w-full"
          />
          <CropMarks crop={crop} />
        </div>
        <div
          className="absolute grid grid-cols-[44px_1fr_44px] grid-rows-[44px_1fr_44px]"
          style={{
            left: across.start,
            width: across.length,
            top: down.start,
            height: down.length,
          }}
        >
          {ZONES.map(handle => (handle
            ? (
              <button
                key={handle}
                type="button"
                aria-label={t(`handles.${handle}`)}
                className={clsx(ZONE_CLASS, CURSORS[handle], 'border-0 bg-transparent p-0')}
                {...getZoneProps(handle)}
              />
            )
            : (
              <div
                key="box"
                role="application"
                tabIndex={0}
                aria-label={t('box')}
                className={clsx(ZONE_CLASS, 'cursor-move')}
                {...getZoneProps(null)}
              />
            )))}
        </div>
      </div>
    </div>
  )
}
