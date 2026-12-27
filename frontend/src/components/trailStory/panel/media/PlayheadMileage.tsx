'use client'

/** Rendered with the open menu, so it reads where the playhead is then. */
export function PlayheadMileage({ getMileage }: { getMileage: () => string | null; }) {
  return <span className="text-xs text-(--mantine-color-dimmed)">{getMileage()}</span>
}
