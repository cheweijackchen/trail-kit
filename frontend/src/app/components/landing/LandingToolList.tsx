'use client'

import { IconArrowRight } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { TOOL_GROUPS, type Tool } from '../toolGroups'

// The tools that have no picture card of their own.
const LISTED_KEYS: Tool['key'][] = ['hikingTrailPlanner', 'trailStory', 'trailRecap']

const ALL_TOOLS: Tool[] = TOOL_GROUPS.flatMap<Tool>(group => [...group.tools])
const LISTED_TOOLS = LISTED_KEYS.flatMap(key => ALL_TOOLS.filter(tool => tool.key === key))

interface Props {
  className?: string;
}

export function LandingToolList({ className }: Props) {
  const t = useTranslations('landing.header.toolsDropdown')

  return (
    <div className={clsx('flex flex-col border-b border-(--mantine-color-stone-8)', className)}>
      {LISTED_TOOLS.map(tool => (
        <Link
          key={tool.key}
          href={tool.href}
          className="grid flex-1 grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-6 gap-y-2 border-t border-(--mantine-color-stone-8) py-6.5 text-(--mantine-color-stone-0) no-underline underline-offset-6 hover:underline"
        >
          <span className="text-[22px] font-semibold">
            {t(`${tool.key}.title`)}
          </span>
          <IconArrowRight
            size={18}
            stroke={1.75}
            aria-hidden="true"
          />
          <span className="text-[15px] leading-[1.7] text-(--mantine-color-stone-4)">
            {t(`${tool.key}.description`)}
          </span>
        </Link>
      ))}
    </div>
  )
}
