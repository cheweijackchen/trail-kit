'use client'

import { Progress } from '@mantine/core'
import { IconCheck, IconDownload, IconMovie, IconShare } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { VideoUnsupportedAlert } from '@/components/ActivityShareDialog/components/video/VideoUnsupportedAlert'
import { ActionButton } from './ActionButton'
import type { VideoOutput } from './useVideoOutput'

const ICON_SIZE = 18
const ICON_ONLY_SIZE = 20

interface Props {
  output: VideoOutput;
  /** One row, with sharing as an icon (phones). */
  singleRow?: boolean;
  /** Leaves the finished video (phones). */
  onFinish?: () => void;
}

/** Make the video, follow or cancel it, then download or share it. */
export function VideoActions({ output, singleRow = false, onFinish }: Props) {
  const t = useTranslations('trail-recap.preview')
  const tShare = useTranslations('fit-file-viewer.share')
  const { template, capability, making, done } = output

  if (making) {
    const percent = Math.round(output.progress * 100)
    return (
      <div className="flex w-full flex-col gap-3">
        <div className="flex items-center justify-between text-sm">
          <span>{t('making')}</span>
          <span className="tabular-nums">{`${percent}%`}</span>
        </div>
        <Progress
          value={percent}
          aria-label={t('making')}
        />
        <div className="flex">
          <ActionButton onClick={output.cancel}>{tShare('video.cancel')}</ActionButton>
        </div>
      </div>
    )
  }

  if (done) {
    return (
      <div className="flex w-full flex-wrap gap-2">
        <ActionButton
          primary
          singleRow={singleRow}
          icon={<IconDownload size={ICON_SIZE} />}
          onClick={output.download}
        >
          {tShare('video.download')}
        </ActionButton>
        {output.canShare && (
          <ActionButton
            iconOnly={singleRow}
            icon={<IconShare size={singleRow ? ICON_ONLY_SIZE : ICON_SIZE} />}
            onClick={output.share}
          >
            {tShare('systemShare')}
          </ActionButton>
        )}
        {onFinish && (
          <ActionButton
            singleRow={singleRow}
            icon={<IconCheck size={ICON_SIZE} />}
            onClick={onFinish}
          >
            {t('finish')}
          </ActionButton>
        )}
      </div>
    )
  }

  return (
    <div className="flex w-full flex-wrap gap-2">
      <ActionButton
        primary
        singleRow={singleRow}
        icon={<IconMovie size={ICON_SIZE} />}
        disabled={!output.canMake}
        onClick={output.make}
      >
        {t('make')}
      </ActionButton>
      {template && capability && capability !== 'supported' && (
        <div className="w-full">
          <VideoUnsupportedAlert
            capability={capability}
            template={template}
          />
        </div>
      )}
    </div>
  )
}
