import { LOCALES } from '@/i18n/routing'

/** Every pathname that renders the landing page. */
export const HOME_PATHS: readonly string[] = LOCALES.flatMap(locale => [`/${locale}`, `/${locale}/`])

export function isHomePath(pathname: string): boolean {
  return HOME_PATHS.includes(pathname)
}
