'use client'

import { Container } from '@mantine/core'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'
import { TOOL_GROUPS } from './toolGroups'

const GITHUB_URL = 'https://github.com/cheweijackchen/trail-kit'

export function AppFooter() {
  const t = useTranslations('landing')

  const columns = [
    ...TOOL_GROUPS.map(group => ({
      key: group.key,
      title: t(`header.groups.${group.key}`),
      links: group.tools.map(tool => ({
        href: tool.href as string,
        label: t(`header.toolsDropdown.${tool.key}.title`),
      })),
    })),
    {
      key: 'resources',
      title: t('footer.resources'),
      links: [
        {
          href: '/about',
          label: t('header.about'),
        },
        {
          href: GITHUB_URL,
          label: 'GitHub',
        },
      ],
    },
  ]

  return (
    <footer className="app-footer bg-(--landing-ground-deep) text-(--mantine-color-stone-0)">
      <Container
        size="xl"
        className="pt-16 pb-8"
      >
        <div className="flex flex-wrap justify-between gap-12">
          <div className="max-w-[320px]">
            <Link
              href="/"
              className="flex w-fit items-center gap-2.5 text-lg font-bold text-(--mantine-color-stone-0) no-underline"
            >
              <Image
                src="/logo.webp"
                alt=""
                width={100}
                height={32}
                className="h-7 w-auto invert"
              />
              {t('header.brand')}
            </Link>
            <p className="m-0 mt-5 text-[15px] leading-[1.8] text-(--mantine-color-stone-5)">
              {t('footer.tagline')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-18 gap-y-8 sm:flex">
            {columns.map(column => (
              <div
                key={column.key}
                className="flex flex-col"
              >
                <span className="mb-2.5 text-sm text-(--mantine-color-stone-5)">
                  {column.title}
                </span>
                {column.links.map(link => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="text-[15px] leading-8 text-(--mantine-color-stone-0) no-underline underline-offset-6 hover:underline"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>

        <p className="m-0 mt-14 border-t border-(--mantine-color-stone-9) pt-6 text-sm text-(--mantine-color-stone-5)">
          {t('footer.copyright')}
        </p>
      </Container>
    </footer>
  )
}
