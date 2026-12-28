'use client'

import { Container } from '@mantine/core'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import nanhuCirque from '@/assets/nanhu-cirque.webp'
import { Link } from '@/i18n/navigation'
import { LandingActionLink } from './LandingActionLink'
import classes from './LandingCTA.module.scss'

export function LandingCTA() {
  const t = useTranslations('landing.cta')

  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-[440px] md:h-full">
        <Image
          fill
          src={nanhuCirque}
          alt=""
          sizes="(max-width: 768px) 170vw, 100vw"
          className="object-cover object-[70%_60%]"
        />
        <div className={`absolute inset-0 ${classes.shade}`} />
      </div>

      <Container
        size="xl"
        className="relative pt-[440px] pb-10 md:py-[clamp(120px,14vw,210px)]"
      >
        <h2 className="m-0 text-[clamp(38px,4.6vw,66px)] leading-[1.35] font-semibold whitespace-pre-line text-balance">
          {t('title')}
        </h2>
        <p className="m-0 mt-6 max-w-[460px] text-lg leading-[1.9] text-(--mantine-color-stone-2)">
          {t('description')}
        </p>
        <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3">
          <LandingActionLink href="/hiking-trail-planner">
            {t('ctaPrimary')}
          </LandingActionLink>
          <Link
            href="/hiking-trail-planner#example-trails"
            className="inline-flex min-h-15 items-center text-[17px] font-semibold text-(--mantine-color-stone-0) no-underline underline-offset-6 hover:underline"
          >
            {t('ctaSecondary')}
          </Link>
        </div>
      </Container>
    </section>
  )
}
