'use client'

import { Container } from '@mantine/core'
import { useTranslations } from 'next-intl'
import peaksImage from '@/assets/landing/peaks-contour.svg'
import watchImage from '@/assets/photos/garmin-955.webp'
import mountRainierImage from '@/assets/photos/mount-rainer-wilderness.webp'
import { LandingFeatureCard } from './LandingFeatureCard'
import { LandingToolList } from './LandingToolList'

export function LandingFeatureCards() {
  const t = useTranslations('landing.feature-cards')

  return (
    <section
      id="tools"
      className="py-[clamp(80px,7vw,104px)]"
    >
      <Container size="xl">
        <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-6">
          <h2 className="m-0 text-[clamp(36px,4.4vw,60px)] leading-[1.2] font-semibold">
            {t('title')}
          </h2>
          <p className="m-0 max-w-[340px] text-[17px] leading-[1.8] text-(--mantine-color-stone-4)">
            {t('description')}
          </p>
        </div>

        {/* DOM order is the single-column order; from md up the tool list moves left of the map. */}
        <div className="mt-18 grid grid-cols-1 gap-x-8 gap-y-24 md:grid-cols-12">
          <LandingFeatureCard
            cardKey="peaks-tracker"
            image={peaksImage}
            href="/peaks"
            sizes="(min-width: 768px) 58vw, 100vw"
            className="md:col-span-7"
            imageClassName="aspect-[16/10]"
          />
          <LandingFeatureCard
            cardKey="fit-file-viewer"
            image={watchImage}
            href="/fit-file-viewer"
            sizes="(min-width: 768px) 42vw, 100vw"
            className="md:col-span-5"
            imageClassName="aspect-[1.128] object-[40%_50%]"
          />
          <LandingFeatureCard
            cardKey="trail-map"
            image={mountRainierImage}
            href="/map"
            sizes="(min-width: 768px) 58vw, 100vw"
            className="md:order-last md:col-span-7"
            imageClassName="aspect-video"
          />
          <LandingToolList className="md:col-span-5" />
        </div>
      </Container>
    </section>
  )
}
