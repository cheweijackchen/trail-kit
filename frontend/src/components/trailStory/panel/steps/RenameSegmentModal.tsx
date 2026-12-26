'use client'

import { Button, Modal, TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

interface Props {
  /** The name in the field at first. */
  name: string;
  onSave: (name: string) => void;
  onClose: () => void;
}

/** Mount it to open it. */
export function RenameSegmentModal({ name, onSave, onClose }: Props) {
  const t = useTranslations('trail-story.route')
  const [value, setValue] = useState(name)

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    onSave(value)
  }

  return (
    <Modal
      centered
      opened
      title={<span className="font-bold">{t('rename')}</span>}
      withCloseButton={false}
      onClose={onClose}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
      >
        <TextInput
          data-autofocus
          label={t('renameTitle')}
          description={t('renameHint')}
          value={value}
          onChange={event => setValue(event.currentTarget.value)}
        />
        <div className="flex justify-end gap-2">
          <Button
            variant="default"
            onClick={onClose}
          >
            {t('cancel')}
          </Button>
          <Button type="submit">{t('save')}</Button>
        </div>
      </form>
    </Modal>
  )
}
