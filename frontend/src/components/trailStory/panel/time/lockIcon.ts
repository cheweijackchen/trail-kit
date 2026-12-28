import clsx from 'clsx'

/** A bare lock: only its color answers the pointer. Its touch area is larger than the icon, so callers pull it in with margins. */
export function getLockIconClass(locked: boolean) {
  return clsx(
    'shrink-0 transition-colors disabled:bg-transparent!',
    'not-disabled:hover:text-(--mantine-color-yellow-7)! dark:not-disabled:hover:text-(--mantine-color-yellow-5)!',
    locked ? 'text-(--mantine-color-text)!' : 'not-disabled:text-(--ts-muted)!',
  )
}
