'use client'

import { useElementSize } from '@mantine/hooks'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import type { PlaybarSection, TrailElevationProfile } from '@/lib/trailStory/playbar'
import classes from './Playbar.module.scss'
import { ProfileChart } from './ProfileChart'

/** Rough widths (px) used to drop a section name that would not fit. */
const WIDE_CHAR_PX = 12
const NARROW_CHAR_PX = 7
const LABEL_PADDING_PX = 6

function labelWidth(label: string): number {
  return [...label].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? WIDE_CHAR_PX : NARROW_CHAR_PX), LABEL_PADDING_PX)
}

const keyOf = ({ id, segment }: PlaybarSection) => (segment === undefined ? id : `${id}-${segment}`)

interface Props {
  sections: PlaybarSection[];
  /** One per travel block; null = no altitude, so a plain block. */
  profiles: readonly (TrailElevationProfile | null)[];
  /** Of the segments, when there are several. */
  names?: readonly string[];
  /** CSS color of the route of each travel block. */
  colors?: readonly string[];
  subscribeTime: (listener: (tMs: number) => void) => () => void;
}

export function PlaybarTimeline({ sections, profiles, names, colors, subscribeTime }: Props) {
  const t = useTranslations('trail-story.sections')
  const tPlaybar = useTranslations('trail-story.playbar')
  const { ref, width } = useElementSize()
  const fillRefs = useRef(new Map<string, HTMLElement | SVGElement>())

  useEffect(() => subscribeTime((tMs) => {
    sections.forEach((section) => {
      const { startMs, endMs } = section
      const share = Math.min(1, Math.max(0, (tMs - startMs) / (endMs - startMs)))
      fillRefs.current.get(keyOf(section))?.style.setProperty('--fill', String(share))
    })
  }), [subscribeTime, sections, profiles])

  const register = (key: string) => (element: HTMLElement | SVGElement | null) => {
    if (element) {
      fillRefs.current.set(key, element)
    } else {
      fillRefs.current.delete(key)
    }
  }

  /** The played part of a travel has the color of its route on the map. */
  function routeColor({ id, segment = 0 }: PlaybarSection) {
    const color = id === 'travel' ? colors?.[segment] : undefined
    return color === undefined ? undefined : { '--route-color': color } as React.CSSProperties
  }

  function renderSection(section: PlaybarSection) {
    const { id, ratio, segment = 0 } = section
    const key = keyOf(section)
    const name = names?.[segment]
    const fits = (label: string) => ratio * width >= labelWidth(label)

    if (id === 'transition') {
      const label = tPlaybar('transition', {
        from: name ?? '',
        to: names?.[segment + 1] ?? '',
      })
      return (
        <span
          ref={register(key)}
          role="img"
          aria-label={label}
          title={label}
          className={classes.transition}
        />
      )
    }
    if (id === 'travel') {
      const profile = profiles[segment]
      if (profile) {
        const chart = (
          <ProfileChart
            ref={register(key)}
            profile={profile}
            label={name === undefined ? tPlaybar('profileLabel') : tPlaybar('segmentProfileLabel', { name })}
          />
        )
        return name === undefined
          ? chart
          : (
            <div
              title={name}
              className="h-full"
            >
              {chart}
            </div>
          )
      }
      if (name !== undefined) {
        return (
          <span
            ref={register(key)}
            role="img"
            aria-label={name}
            title={name}
            className={classes.block}
          >
            {fits(name) ? name : ''}
          </span>
        )
      }
    }
    return (
      <span
        ref={register(key)}
        title={t(id)}
        className={classes.block}
      >
        {fits(t(id)) ? t(id) : ''}
      </span>
    )
  }

  return (
    // The padding is the slider thumb's radius, so a time sits at the same place in both.
    <div className="px-2.5">
      <div
        ref={ref}
        className={names ? 'relative h-8 max-lg:h-7' : 'flex h-8 gap-0.5 max-lg:h-7'}
      >
        {sections.map(section => (
          <div
            key={keyOf(section)}
            className={clsx(names ? 'absolute inset-y-0 min-w-0.5' : 'h-full min-w-0 shrink-0 grow-0', routeColor(section) && classes.route)}
            // Many blocks are placed by their times: a sliver keeps a visible width without pushing the others along.
            style={names
              ? {
                ...routeColor(section),
                left: `${(section.startMs / sections[sections.length - 1].endMs) * 100}%`,
                width: `calc(${section.ratio * 100}% - 2px)`,
              }
              : {
                ...routeColor(section),
                flexBasis: `calc(${section.ratio * 100}% - 2px)`,
              }}
          >
            {renderSection(section)}
          </div>
        ))}
      </div>
    </div>
  )
}
