'use client'

import { Container } from '@mantine/core'
import { useTranslations } from 'next-intl'

const STAT_KEYS = ['tools', 'peaks', 'formats', 'planning'] as const

export function LandingWhyTrailKit() {
  const t = useTranslations('landing.why-trailkit')

  return (
    <section className="py-[clamp(80px,8vw,120px)]">
      <Container size="xl">
        <h2 className="m-0 text-[clamp(28px,2.8vw,40px)] leading-[1.4] font-semibold">
          {t('title')}
        </h2>
        <p className="m-0 mt-3.5 text-[17px] leading-[1.8] text-(--mantine-color-stone-4)">
          {t('description')}
        </p>

        <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-8 gap-y-10">
          {STAT_KEYS.map(key => (
            <div
              key={key}
              className="flex flex-col gap-2.5"
            >
              <span className="text-[40px] leading-[1.3] font-semibold whitespace-nowrap">
                {t(`stats.${key}.value`)}
              </span>
              <span className="text-base text-(--mantine-color-stone-4)">
                {t(`stats.${key}.label`)}
              </span>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
