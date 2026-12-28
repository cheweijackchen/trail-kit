'use client'

import { IconCopy, IconDownload, IconShare } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { ActionButton } from './ActionButton'
import type { ImageOutput } from './useImageOutput'

const ICON_SIZE = 18
const ICON_ONLY_SIZE = 20

interface Props {
  output: ImageOutput;
  /** One row, with sharing and copying as icons (phones). */
  singleRow?: boolean;
}

/** Download, share or copy the image. */
export function ImageActions({ output, singleRow = false }: Props) {
  const tShare = useTranslations('fit-file-viewer.share')

  return (
    <div className="flex w-full flex-wrap gap-2">
      <ActionButton
        primary
        singleRow={singleRow}
        icon={<IconDownload size={ICON_SIZE} />}
        loading={output.preparing}
        onClick={output.download}
      >
        {tShare('download')}
      </ActionButton>
      {output.canShare && (
        <ActionButton
          iconOnly={singleRow}
          icon={<IconShare size={singleRow ? ICON_ONLY_SIZE : ICON_SIZE} />}
          loading={output.preparing}
          onClick={output.share}
        >
          {tShare('systemShare')}
        </ActionButton>
      )}
      {output.canCopy && (
        <ActionButton
          iconOnly={singleRow}
          icon={<IconCopy size={singleRow ? ICON_ONLY_SIZE : ICON_SIZE} />}
          loading={output.preparing}
          onClick={output.copy}
        >
          {tShare('copy')}
        </ActionButton>
      )}
    </div>
  )
}
