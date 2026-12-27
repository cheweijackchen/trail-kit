'use client'

import { ActionIcon, ColorSwatch } from '@mantine/core'
import { IconLock, IconLockOpen } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { getShareColorVariable } from '@/lib/shareImage/resolveStyle'
import type { ShareColor } from '@/lib/shareImage/types'
import { FLYOVER_SEGMENT_MIN_SECONDS } from '@/lib/shareVideo/flyover/constants'
import { LevelSlider } from '../LevelSlider'

interface Props {
  name: string;
  color: ShareColor;
  /** How long the route travels in the video now. */
  effectiveSeconds: number;
  /** The locked length; null = a share of what is left. */
  pickedSeconds: number | null;
  maxSeconds: number;
  /** The last route that has to stay free: it cannot be locked. */
  lockDisabled?: boolean;
  /** A length locks the route, null sets it free. */
  onChange: (travelSeconds: number | null) => void;
}

/** The length of one route: its lock and its slider. */
export function RouteTimeRow({ name, color, effectiveSeconds, pickedSeconds, maxSeconds, lockDisabled = false, onChange }: Props) {
  const t = useTranslations('trail-story')
  const locked = pickedSeconds !== null
  const Icon = locked ? IconLock : IconLockOpen
  const shownSeconds = t('seconds', { value: effectiveSeconds })

  return (
    <li className="flex flex-col border-0 border-b border-solid border-(--ts-border) py-1">
      <div className="flex items-center gap-2">
        <ColorSwatch
          aria-hidden
          withShadow
          color={color.kind === 'custom' ? color.value : getShareColorVariable(color.id)}
          size={10}
          className="shrink-0"
        />
        <span
          title={name}
          className="min-w-0 flex-1 truncate"
        >
          {name}
        </span>
        <span className="shrink-0 font-mono text-[13px]">{shownSeconds}</span>
        <ActionIcon
          variant="subtle"
          color="gray"
          size={44}
          className={clsx('shrink-0', locked ? 'bg-(--ts-soft)! text-(--mantine-color-text)!' : 'text-(--ts-muted)!')}
          disabled={lockDisabled}
          aria-pressed={locked}
          aria-label={t('time.lockRoute', { name })}
          onClick={() => onChange(locked ? null : Math.round(effectiveSeconds))}
        >
          <Icon
            aria-hidden
            size={18}
            stroke={1.8}
          />
        </ActionIcon>
      </div>
      <LevelSlider
        className="py-1 pr-2"
        thumbLabel={t('time.routeLength', { name })}
        valueText={shownSeconds}
        min={FLYOVER_SEGMENT_MIN_SECONDS}
        max={maxSeconds}
        step={1}
        disabled={lockDisabled}
        value={pickedSeconds ?? Math.round(effectiveSeconds)}
        onChange={onChange}
      />
    </li>
  )
}
