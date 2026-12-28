'use client'

import { Container } from '@mantine/core'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import heroImage from '@/assets/hero.webp'
import { LandingActionLink } from './LandingActionLink'
import classes from './LandingHero.module.scss'

export function LandingHero() {
  const t = useTranslations('landing.hero')

  return (
    <section className="relative flex min-h-[850px] flex-col lg:min-h-[clamp(860px,66.7vw,1040px)]">
      {/* Below lg the photo ends above the description, so the text never covers the hiker. */}
      <div className="absolute inset-x-0 top-0 h-[610px] overflow-hidden lg:h-full">
        <Image
          fill
          priority
          src={heroImage}
          alt=""
          sizes="(max-width: 768px) 235vw, 100vw"
          className="object-cover object-bottom"
        />
        <div className={`absolute inset-0 ${classes.shade}`} />
      </div>

      <Container
        size="xl"
        className="relative flex w-full flex-1 flex-col justify-between gap-12 pt-30 pb-[clamp(0px,5.5vw,80px)] md:pt-36"
      >
        <h1 className="m-0 text-[clamp(48px,7vw,100px)] leading-[1.14] font-semibold tracking-[-0.01em] whitespace-pre-line text-balance">
          {t('title')}
        </h1>

        <div className="w-full max-w-[420px] lg:self-end">
          <p className="m-0 mb-6 text-[17px] leading-[1.8]">
            {t('description')}
          </p>
          <LandingActionLink href="/tools">
            {t('ctaPrimary')}
          </LandingActionLink>
        </div>
      </Container>
    </section>
  )
}
