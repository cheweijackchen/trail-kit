import { getCropRect } from '@/lib/trailStory/photoLayout'
import type { TrailPhoto } from '@/lib/trailStory/photos'

/** The part of the photo the video shows, filling its box. */
export function PhotoThumbnail({ photo: { image, crop } }: { photo: TrailPhoto; }) {
  const { x, y, width, height } = getCropRect(image.width, image.height, crop)
  return (
    <svg
      aria-hidden
      viewBox={`${x} ${y} ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
    >
      <image
        href={image.url}
        width={image.width}
        height={image.height}
        preserveAspectRatio="none"
      />
    </svg>
  )
}
