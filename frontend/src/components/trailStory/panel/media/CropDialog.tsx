'use client'

import { Button, Modal } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { setCropRatio } from '@/lib/trailStory/photoCrop'
import { DEFAULT_PHOTO_CROP, PHOTO_RATIOS, type PhotoCrop, type PhotoImage, type PhotoRatio } from '@/lib/trailStory/photos'
import { CropStage } from './CropStage'
import { RatioSegments } from './RatioSegments'

interface Props {
  image: PhotoImage;
  /** Where the dialog starts from. */
  crop: PhotoCrop;
  onApply: (crop: PhotoCrop) => void;
  onClose: () => void;
}

/** Mounted while open; nothing changes until "apply". */
export function CropDialog({ image, crop, onApply, onClose }: Props) {
  const t = useTranslations('trail-story.media.crop')
  const [draft, setDraft] = useState(crop)

  return (
    <Modal
      opened
      centered
      title={t('title')}
      closeButtonProps={{ 'aria-label': t('close') }}
      classNames={{ title: 'font-bold!' }}
      onClose={onClose}
    >
      <div className="flex flex-col gap-3">
        <RatioSegments
          ratios={Object.keys(PHOTO_RATIOS) as PhotoRatio[]}
          value={draft.ratio}
          photoAspect={image.width / image.height}
          onChange={ratio => setDraft(current => setCropRatio(current, ratio, image))}
        />
        <CropStage
          image={image}
          crop={draft}
          onChange={setDraft}
        />
        <div className="text-xs text-(--mantine-color-dimmed)">{t('hint')}</div>
        <div className="flex justify-end gap-2">
          <Button
            variant="default"
            className="mr-auto h-11! px-3!"
            onClick={() => setDraft(DEFAULT_PHOTO_CROP)}
          >
            {t('reset')}
          </Button>
          <Button
            variant="default"
            className="h-11! px-3!"
            onClick={onClose}
          >
            {t('cancel')}
          </Button>
          <Button
            className="h-11! px-3!"
            onClick={() => onApply(draft)}
          >
            {t('apply')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
