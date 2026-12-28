'use client'

import { Container } from '@mantine/core'
import { useTranslations } from 'next-intl'

const STAT_KEYS = ['tools', 'peaks', 'formats', 'planning'] as const

export function LandingWhyTrailKit() {
  const t = useTranslations('landing.why-trailkit')

  return (
    <section className="py-14 md:py-[clamp(80px,8vw,120px)]">
      <Container size="xl">
        <h2 className="m-0 text-2xl md:text-[clamp(28px,2.8vw,40px)] leading-[1.4] font-semibold">
          {t('title')}
        </h2>
        <p className="m-0 mt-2.5 text-[15px] md:mt-3.5 md:text-[17px] leading-[1.8] text-(--mantine-color-stone-4)">
          {t('description')}
        </p>

        <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-6 md:mt-14 md:gap-x-8 md:gap-y-10 lg:grid-cols-4">
          {STAT_KEYS.map(key => (
            <div
              key={key}
              className="flex flex-col gap-1 md:gap-2.5"
            >
              <span className="text-2xl leading-[1.3] font-semibold whitespace-nowrap md:text-[40px]">
                {t(`stats.${key}.value`)}
              </span>
              <span className="text-sm text-(--mantine-color-stone-4) md:text-base">
                {t(`stats.${key}.label`)}
              </span>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
