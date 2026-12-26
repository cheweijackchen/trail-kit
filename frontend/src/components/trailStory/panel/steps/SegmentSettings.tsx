'use client'

import { Button, TextInput } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { ShareColor } from '@/lib/shareImage/types'
import { FLYOVER_SEGMENT_MIN_SECONDS } from '@/lib/shareVideo/flyover/constants'
import type { TrailSegment, TrailSegmentStyle } from '@/lib/trailStory/segments'
import { Field } from '../Field'
import { LevelSlider } from '../LevelSlider'
import { RouteColorField } from '../style/RouteColorField'

interface Props {
  id: string;
  segment: TrailSegment;
  name: string;
  /** The color of the whole video, used until the segment has its own. */
  trackColor: ShareColor;
  /** How long the segment travels in the video now. */
  effectiveSeconds: number;
  maxSeconds: number;
  /** Some other segment has no picked length, so it takes up the difference. */
  othersAuto: boolean;
  disabled: boolean;
  onRename: (name: string) => void;
  onChange: (patch: Partial<TrailSegmentStyle>) => void;
}

/** What can be set for one segment only; everything else is shared by the whole video. */
export function SegmentSettings({ id, segment, name, trackColor, effectiveSeconds, maxSeconds, othersAuto, disabled, onRename, onChange }: Props) {
  const t = useTranslations('trail-story')
  const { color, travelSeconds } = segment
  // Holds the text while it is typed; follows the name when that changes elsewhere.
  const [draft, setDraft] = useState(name)
  const [syncedName, setSyncedName] = useState(name)
  if (name !== syncedName) {
    setSyncedName(name)
    setDraft(name)
  }
  const shownSeconds = t('seconds', { value: Math.round(effectiveSeconds * 10) / 10 })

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
      <Field
        label={t('route.travelSeconds')}
        value={travelSeconds === null ? t('route.autoSeconds', { value: shownSeconds }) : shownSeconds}
        action={travelSeconds === null
          ? null
          : (
            <Button
              variant="default"
              size="compact-xs"
              className="h-6!"
              disabled={disabled}
              onClick={() => onChange({ travelSeconds: null })}
            >
              {t('route.useAutoSeconds')}
            </Button>
          )}
      >
        <LevelSlider
          className="py-1"
          thumbLabel={t('route.travelSeconds')}
          valueText={shownSeconds}
          min={FLYOVER_SEGMENT_MIN_SECONDS}
          max={maxSeconds}
          step={1}
          disabled={disabled}
          value={travelSeconds ?? Math.round(effectiveSeconds)}
          onChange={value => onChange({ travelSeconds: value })}
        />
        <div className="text-xs leading-relaxed text-(--ts-muted)">
          {t(othersAuto ? 'route.secondsShared' : 'route.secondsAdded')}
        </div>
      </Field>
    </div>
  )
}
