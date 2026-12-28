'use client'

import { Textarea } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { PHOTO_CAPTION_MAX_LENGTH, sanitizeCaption } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

interface Props {
  value: string;
  onChange: (caption: string) => void;
}

/**
 * One line of text shown with the photo. While an input method composes, the field is left alone: cutting or rewriting it
 * then would break the composition.
 */
export function PhotoCaptionField({ value, onChange }: Props) {
  const t = useTranslations('trail-story.media')
  const placement = useTrailStoryStore.use.captionPlacement()
  /** What the field shows while it has the focus; null = the stored caption. */
  const [draft, setDraft] = useState<string | null>(null)
  const composingRef = useRef(false)
  const text = draft ?? value

  function commit(next: string) {
    const caption = sanitizeCaption(next)
    setDraft(caption)
    onChange(caption)
  }

  return (
    <Textarea
      label={(
        <span className="flex justify-between gap-2">
          <span>{t('caption')}</span>
          <span className="font-normal text-(--ts-muted)">{`${Array.from(text).length}/${PHOTO_CAPTION_MAX_LENGTH}`}</span>
        </span>
      )}
      classNames={{
        label: 'w-full! text-xs! font-semibold! md:max-lg:block!',
        input: 'text-[13px]!',
      }}
      placeholder={t(placement === 'below' ? 'captionPlaceholderBelow' : 'captionPlaceholder')}
      rows={2}
      value={text}
      onChange={(event) => {
        const next = event.currentTarget.value
        if (composingRef.current) {
          setDraft(next)
        } else {
          commit(next)
        }
      }}
      onCompositionStart={() => {
        composingRef.current = true
      }}
      onCompositionEnd={(event) => {
        composingRef.current = false
        commit(event.currentTarget.value)
      }}
      onKeyDown={(event) => {
        // Enter confirms an input method's candidate; otherwise it would add a line, which a caption has none of.
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
          event.preventDefault()
        }
      }}
      onBlur={() => setDraft(null)}
    />
  )
}
