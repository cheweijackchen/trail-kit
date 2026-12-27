'use client'

import { useState } from 'react'
import { getPlainRatio, setCropRatio } from '@/lib/trailStory/photoCrop'
import { DEFAULT_PHOTO_CROP, type PhotoCrop, type TrailPhoto } from '@/lib/trailStory/photos'
import { CropDialog } from './CropDialog'
import { PhotoRatioOptions } from './PhotoRatioOptions'

interface Props {
  photo: TrailPhoto;
  onChange: (crop: PhotoCrop) => void;
}

/** What picking a shape does to the photo. */
export function PhotoRatioPicker({ photo, onChange }: Props) {
  const [cropping, setCropping] = useState(false)
  const plain = getPlainRatio(photo.crop, photo.image)

  return (
    <>
      <PhotoRatioOptions
        // The row has no 16:9, which only the dialog offers.
        value={plain === '16:9' ? null : plain}
        photoAspect={photo.image.width / photo.image.height}
        // The box starts anew.
        onSelect={ratio => onChange(setCropRatio(DEFAULT_PHOTO_CROP, ratio, photo.image))}
        onCrop={() => setCropping(true)}
      />
      {cropping && (
        <CropDialog
          image={photo.image}
          crop={photo.crop}
          onClose={() => setCropping(false)}
          onApply={(crop) => {
            onChange(crop)
            setCropping(false)
          }}
        />
      )}
    </>
  )
}
