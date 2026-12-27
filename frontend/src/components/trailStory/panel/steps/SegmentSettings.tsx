'use client'

import { TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { ShareColor } from '@/lib/shareImage/types'
import type { TrailSegment, TrailSegmentStyle } from '@/lib/trailStory/segments'
import { RouteColorField } from '../style/RouteColorField'

interface Props {
  id: string;
  segment: TrailSegment;
  name: string;
  /** The color of the whole video, used until the segment has its own. */
  trackColor: ShareColor;
  disabled: boolean;
  onRename: (name: string) => void;
  onChange: (patch: Partial<TrailSegmentStyle>) => void;
}

/** What can be set for one segment only; everything else is shared by the whole video. */
export function SegmentSettings({ id, segment, name, trackColor, disabled, onRename, onChange }: Props) {
  const t = useTranslations('trail-story')
  const { color } = segment
  // Holds the text while it is typed; follows the name when that changes elsewhere.
  const [draft, setDraft] = useState(name)
  const [syncedName, setSyncedName] = useState(name)
  if (name !== syncedName) {
    setSyncedName(name)
    setDraft(name)
  }

  function handleNameDone() {
    // Leaving the default name unchanged must not freeze it: "Day N" still follows the order.
    if (draft !== name) {
      onRename(draft)
      setDraft(name)
    }
  }

  return (
    <div
      id={id}
      className="flex flex-col gap-5 border-0 border-t border-solid border-(--ts-border) p-3"
    >
      <TextInput
        label={t('route.renameTitle')}
        description={t('route.renameHint')}
        disabled={disabled}
        value={draft}
        onChange={event => setDraft(event.currentTarget.value)}
        onBlur={handleNameDone}
        onKeyDown={(event) => {
          // Enter also confirms a word of an input method, which must not end the edit.
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            handleNameDone()
          }
        }}
      />
      <RouteColorField
        color={color ?? trackColor}
        inherited={{
          color: trackColor,
          label: t('route.followTrack'),
          active: color === null,
          onSelect: () => onChange({ color: null }),
        }}
        disabled={disabled}
        onChange={next => onChange({ color: next })}
      />
    </div>
  )
}
