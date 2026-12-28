import type { CSSVariablesResolver } from '@mantine/core'

export const mantineCssVariableResolver: CSSVariablesResolver = () => ({
  variables: {
    '--color-sepia-9': '#3d3228',
    '--day-plan-summary-border': '#E8D4A8',
    '--landing-ground': '#1c1817',
    '--landing-ground-deep': '#141110',
    '--landing-sky-shade': '#182234',
  },
  light: {
    '--text-emphasis': '#1A1A1A',
    '--text-secondary': '#5A5A5A',
    '--text-subtitle': '#8C8C8C',
    '--text-muted': '#B0B0B0',
    '--surface-inverse': 'var(--mantine-color-stone-9)',
    '--surface-inverse-hover': 'var(--mantine-color-stone-8)',
    '--text-inverse': 'var(--mantine-color-white)',
  },
  dark: {
    '--text-emphasis': '#F0F0F0',
    '--text-secondary': '#A8A8A8',
    '--text-subtitle': '#7A7A7A',
    '--text-muted': '#5A5A5A',
    '--surface-inverse': 'var(--mantine-color-stone-2)',
    '--surface-inverse-hover': 'var(--mantine-color-stone-3)',
    '--text-inverse': 'var(--mantine-color-stone-9)',
  },
})
