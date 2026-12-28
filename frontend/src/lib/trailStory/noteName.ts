/** What a note is called in the panel and on the timeline, now that none of its texts is required. */
import { getNoteIcon } from './noteIcons'
import type { TrailNote } from './notes'

type Named = Pick<TrailNote, 'title' | 'subtitle' | 'icon'>

/** Its title, else its subtitle, else the name of its icon in `lang`, else `fallback`. */
export function getNoteName({ title, subtitle, icon }: Named, lang: 'zh' | 'en', fallback: string): string {
  return title.trim() || subtitle.trim() || getNoteIcon(icon)?.[lang] || fallback
}
