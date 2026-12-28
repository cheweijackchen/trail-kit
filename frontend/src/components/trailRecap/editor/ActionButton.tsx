import { ActionIcon, Button } from '@mantine/core'
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { FOCUS_RING } from '../focusRing'
import { ICON_BUTTON } from '../iconButton'

interface Props {
  primary?: boolean;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** All buttons share one row (phones), so the main one takes what the others leave. */
  singleRow?: boolean;
  /** A square button showing the icon only; the text becomes its accessible name. */
  iconOnly?: boolean;
  onClick: () => void;
  children: string;
}

/** A button of the preview's action area: the one main action in yellow, the others plain. */
export function ActionButton({ primary = false, icon, loading, disabled, singleRow = false, iconOnly = false, onClick, children }: Props) {
  if (iconOnly) {
    return (
      <ActionIcon
        variant="default"
        size={44}
        loading={loading}
        disabled={disabled}
        aria-label={children}
        className={ICON_BUTTON}
        onClick={onClick}
      >
        {icon}
      </ActionIcon>
    )
  }

  return (
    <Button
      variant={primary ? 'filled' : 'default'}
      leftSection={icon}
      loading={loading}
      disabled={disabled}
      className={clsx(
        'h-11! px-2!',
        // In one row the text is never cut off: what does not fit moves to the next line.
        singleRow ? ['flex-auto', primary && 'grow-999!'] : ['min-w-0 flex-1', primary && 'basis-full'],
        primary && !disabled && 'text-white!',
        FOCUS_RING,
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
