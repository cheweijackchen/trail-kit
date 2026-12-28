'use client'

import {
  Box,
  Burger,
  Button,
  Container,
  Group,
  Text,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import clsx from 'clsx'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { useScrolledPast } from '@/hooks/useScrolledPast'
import { Link, usePathname } from '@/i18n/navigation'
import classes from './AppHeader.module.scss'
import { useAppHeaderCta } from './AppHeaderCtaContext'
import { AppNavDrawer } from './AppNavDrawer'
import { HeaderToolMenu } from './HeaderToolMenu'
import { TOOL_GROUPS } from './toolGroups'

interface Props {
  transparent?: boolean;
}

export function AppHeader({ transparent = false }: Props) {
  const t = useTranslations('landing')
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] = useDisclosure(false)
  const cta = useAppHeaderCta()
  const isScrolled = useScrolledPast(8)
  // The landing page is always dark, so a scheme toggle would do nothing there.
  const isHome = usePathname() === '/'

  return (
    <>
      <header
        className={clsx(
          'h-15 w-full',
          transparent && classes.transparent,
          transparent && isScrolled && classes.scrolled,
        )}
        style={transparent ? undefined : {
          backgroundColor: 'var(--mantine-color-body)',
          borderBottom: '1px solid light-dark(var(--mantine-color-gray-3), var(--mantine-color-dark-4))',
        }}
      >
        <Container
          size="xl"
          h="100%"
        >
          <Group
            justify="space-between"
            wrap="nowrap"
            h="100%"
          >
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2.5 no-underline"
            >
              <Image
                src="/logo.webp"
                alt="TrailKit"
                width={100}
                height={32}
                className="h-8 w-auto dark:invert"
              />
              <Text
                fw={700}
                size="lg"
                style={{
                  letterSpacing: -0.5,
                  color: transparent ? 'var(--mantine-color-white)' : 'var(--text-emphasis)',
                }}
              >
                {t('header.brand')}
              </Text>
            </Link>

            <Group
              h="100%"
              gap={0}
              wrap="nowrap"
              visibleFrom="lg"
            >
              {TOOL_GROUPS.map(group => (
                <HeaderToolMenu
                  key={group.key}
                  group={group}
                />
              ))}

              <Button
                component={Link}
                href="/about"
                variant="subtle"
                c="bright"
                className={classes.link}
              >
                {t('header.about')}
              </Button>
            </Group>

            <Group wrap="nowrap">
              <Box visibleFrom="lg">
                <div className="flex items-center gap-1">
                  <LanguageSwitcher />
                  {!isHome && <ThemeSwitch />}
                </div>
              </Box>
              {cta}
              <Burger
                hiddenFrom="lg"
                aria-label="Toggle navigation"
                color={transparent ? 'white' : undefined}
                opened={drawerOpened}
                onClick={toggleDrawer}
              />
            </Group>
          </Group>
        </Container>
      </header>

      <AppNavDrawer
        opened={drawerOpened}
        onClose={closeDrawer}
      />
    </>
  )
}
