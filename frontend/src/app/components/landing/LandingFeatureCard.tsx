'use client'

import { IconArrowRight } from '@tabler/icons-react'
import clsx from 'clsx'
import Image, { type StaticImageData } from 'next/image'
import { useTranslations } from 'next-intl'
import { Link } from '@/i18n/navigation'

interface Props {
  cardKey: 'peaks-tracker' | 'fit-file-viewer' | 'trail-map';
  image: StaticImageData;
  href: string;
  sizes: string;
  className?: string;
  imageClassName?: string;
}

export function LandingFeatureCard({ cardKey, image, href, sizes, className, imageClassName }: Props) {
  const t = useTranslations(`landing.feature-cards.cards.${cardKey}`)

  return (
    <article className={clsx('flex flex-col', className)}>
      <Image
        src={image}
        alt=""
        sizes={sizes}
        className={clsx('block h-auto w-full rounded-(--mantine-radius-sm) object-cover', imageClassName)}
      />
      <h3 className="m-0 mt-7 text-[26px] leading-[1.3] font-semibold">
        {t('title')}
      </h3>
      <p className="m-0 mt-3 max-w-[500px] text-base leading-[1.8] text-(--mantine-color-stone-4)">
        {t('description')}
      </p>
      <Link
        href={href}
        className="mt-3.5 inline-flex min-h-11 items-center gap-2.5 self-start text-[15px] font-semibold text-(--mantine-color-yellow-4) no-underline underline-offset-6 hover:underline"
      >
        {t('linkText')}
        <IconArrowRight
          size={18}
          stroke={1.75}
          aria-hidden="true"
        />
      </Link>
    </article>
  )
}
