'use client'

import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@/i18n/navigation'

interface Props {
  href: string;
  children: React.ReactNode;
}

/** The landing page's primary button: a label followed by a yellow arrow block. */
export function LandingActionLink({ href, children }: Props) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-15 items-center gap-7 overflow-hidden rounded-(--mantine-radius-sm) bg-(--mantine-color-stone-0) pl-6.5 text-base font-semibold text-(--landing-ground) no-underline hover:bg-(--mantine-color-yellow-1) focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-(--mantine-color-yellow-5)"
    >
      {children}
      <span className="grid size-15 place-items-center bg-(--mantine-color-yellow-5)">
        <IconArrowRight
          size={18}
          stroke={1.75}
          aria-hidden="true"
        />
      </span>
    </Link>
  )
}
