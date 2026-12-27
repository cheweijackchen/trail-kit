import clsx from 'clsx'
import type { PhotoCrop } from '@/lib/trailStory/photos'

/** The corner brackets and side bars of the box, where its handles are. */
const GRIPS = [
  'top-0 left-0 h-4 w-4 border-t-4 border-l-4',
  'top-0 right-0 h-4 w-4 border-t-4 border-r-4',
  'bottom-0 left-0 h-4 w-4 border-b-4 border-l-4',
  'bottom-0 right-0 h-4 w-4 border-r-4 border-b-4',
  'top-0 left-1/2 w-5 -translate-x-1/2 border-t-4',
  'bottom-0 left-1/2 w-5 -translate-x-1/2 border-b-4',
  'top-1/2 left-0 h-5 -translate-y-1/2 border-l-4',
  'top-1/2 right-0 h-5 -translate-y-1/2 border-r-4',
]

/** The box: everything outside it darkened, thirds inside it. */
export function CropMarks({ crop }: { crop: PhotoCrop; }) {
  return (
    <div
      aria-hidden
      data-testid="crop-box"
      className="pointer-events-none absolute border border-solid border-(--mantine-color-white) ring-[999px] ring-black/60"
      style={{
        left: `${crop.x * 100}%`,
        top: `${crop.y * 100}%`,
        width: `${crop.width * 100}%`,
        height: `${crop.height * 100}%`,
      }}
    >
      <div className="absolute inset-x-0 inset-y-1/3 border-0 border-y border-solid border-(--mantine-color-white) opacity-40" />
      <div className="absolute inset-x-1/3 inset-y-0 border-0 border-x border-solid border-(--mantine-color-white) opacity-40" />
      {GRIPS.map(grip => (
        <span
          key={grip}
          className={clsx('absolute border-0 border-solid border-(--mantine-color-white)', grip)}
        />
      ))}
    </div>
  )
}
