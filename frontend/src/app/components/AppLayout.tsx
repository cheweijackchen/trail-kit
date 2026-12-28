'use client'

import { AppShell } from '@mantine/core'
import clsx from 'clsx'
import { HEADER_HEIGHT } from '@/constants/layout'
import { AppFooter } from './AppFooter'
import { AppHeader } from './AppHeader'
import classes from './AppHeader.module.scss'

interface Props {
  children: React.ReactNode;
  /** Lets the page content run underneath a see-through header. */
  transparentHeader?: boolean;
}

export default function AppLayout({ children, transparentHeader = false }: Props) {
  return (
    <AppShell
      header={{
        height: HEADER_HEIGHT,
        offset: !transparentHeader,
      }}
    >
      <AppShell.Header
        withBorder={false}
        className={clsx('app-header', transparentHeader && classes.transparentShell)}
      >
        <AppHeader transparent={transparentHeader} />
      </AppShell.Header>
      <AppShell.Main className="flex">
        <div className="flex-1">
          {children}
        </div>
      </AppShell.Main>
      <AppFooter />
    </AppShell>
  )
}
