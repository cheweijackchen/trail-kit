'use client'
import { MantineProvider } from '@mantine/core'
import { useIsomorphicEffect } from '@mantine/hooks'
import { Notifications } from '@mantine/notifications'
// This component sits outside NextIntlClientProvider, so the locale-aware `usePathname` is unavailable.
import { usePathname } from 'next/navigation'
import { isHomePath } from '@/lib/homePath'
import { mantineCssVariableResolver } from '@/styles/cssVariableResolver'
import theme from '@/styles/theme'

export function RootProvider({ children }: { children: React.ReactNode; }) {
  const isHome = isHomePath(usePathname())

  // On mount MantineProvider first applies the stored scheme and only forces dark in a later effect.
  // Re-applying it here, before paint, keeps light-scheme users from seeing the landing page flash.
  useIsomorphicEffect(() => {
    if (isHome) {
      document.documentElement.setAttribute('data-mantine-color-scheme', 'dark')
    }
  }, [])

  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={mantineCssVariableResolver}
      forceColorScheme={isHome ? 'dark' : undefined}
    >
      {children}
      <Notifications />
    </MantineProvider>
  )
}
