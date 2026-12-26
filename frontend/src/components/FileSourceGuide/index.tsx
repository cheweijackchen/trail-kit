'use client'

import { Button, Text } from '@mantine/core'
import { IconHelpCircle } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { FileSourceGuideModal } from './components/FileSourceGuideModal'
import { FILE_SOURCES } from './sources'

interface Props {
  className?: string;
  /** Off where the question is already the heading above. */
  showPrompt?: boolean;
}

export function FileSourceGuide({ className, showPrompt = true }: Props) {
  const t = useTranslations('file-source-guide')
  const [activeId, setActiveId] = useState<string | undefined>()

  const activeSource = FILE_SOURCES.find((source) => source.id === activeId)

  return (
    <>
      <div className={clsx('flex flex-wrap items-center gap-x-2 gap-y-1', className)}>
        {showPrompt && (
          <Text
            size="sm"
            c="dimmed"
          >
            {t('prompt')}
          </Text>
        )}
        {FILE_SOURCES.map((source) => (
          <Button
            key={source.id}
            variant="subtle"
            size="compact-sm"
            leftSection={<IconHelpCircle size={16} />}
            onClick={() => setActiveId(source.id)}
          >
            {t(`${source.id}.buttonLabel`)}
          </Button>
        ))}
      </div>
      <FileSourceGuideModal
        source={activeSource}
        opened={!!activeSource}
        onClose={() => setActiveId(undefined)}
      />
    </>
  )
}
