import clsx from 'clsx'
import { getCropRect } from '@/lib/trailStory/photoLayout'
import type { PhotoCrop, PhotoImage } from '@/lib/trailStory/photos'

interface Props {
  className?: string;
  image: PhotoImage;
  crop: PhotoCrop;
  /** The box the cropped picture is fitted into, in CSS pixels. */
  maxWidth: number;
  maxHeight: number;
}

/** The part of a photo its crop shows, at the crop's own shape. */
export function CroppedPhoto({ className, image, crop, maxWidth, maxHeight }: Props) {
  const rect = getCropRect(image.width, image.height, crop)
  const width = Math.min(maxWidth, maxHeight * (rect.width / rect.height))

  return (
    <span
      className={clsx('relative block max-w-full overflow-hidden', className)}
      style={{
        width,
        aspectRatio: rect.width / rect.height,
      }}
    >
      {/* A local object URL: nothing for next/image to optimize. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.url}
        alt=""
        draggable={false}
        className="absolute max-w-none"
        style={{
          width: `${(image.width / rect.width) * 100}%`,
          left: `${(-rect.x / rect.width) * 100}%`,
          top: `${(-rect.y / rect.height) * 100}%`,
        }}
      />
    </span>
  )
}
