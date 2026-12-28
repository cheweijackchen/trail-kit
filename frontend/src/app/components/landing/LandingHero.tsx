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
    // As tall as the screen, so the title and the button are visible together without scrolling.
    <section className="relative flex min-h-(--hero-height) flex-col [--hero-height:clamp(620px,100svh,850px)] lg:[--hero-height:clamp(620px,100svh,1040px)]">
      {/* Below lg the photo ends above the description, so the text never covers the hiker. */}
      <div className="absolute inset-x-0 top-0 h-[calc(var(--hero-height)-240px)] overflow-hidden lg:h-full">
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
        className="relative flex w-full flex-1 flex-col justify-between gap-12 pt-22 pb-[clamp(20px,5vw,72px)] lg:pt-26"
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
