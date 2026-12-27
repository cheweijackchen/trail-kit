'use client'

import { Button } from '@mantine/core'
import { IconPlus } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { NOTE_MAX_COUNT } from '@/lib/trailStory/notes'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { NoteAddForm } from './NoteAddForm'
import { NoteList } from './NoteList'
import { NoteSettingsSection } from './NoteSettingsSection'
import { INVERSE_BUTTON_CLASS } from '../inverseButton'

interface Props {
  media: TrailStoryMedia;
  mapReady: boolean;
}

export function NotePanel({ media, mapReady }: Props) {
  const t = useTranslations('trail-story.media.notes')
  const notes = useTrailStoryStore.use.notes()
  const draft = useTrailStoryStore.use.noteDraft()
  const addRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const full = notes.length >= NOTE_MAX_COUNT

  function handleCancel() {
    media.cancelNote()
    // The button is back once the form is gone.
    requestAnimationFrame(() => addRef.current?.focus({ preventScroll: true }))
  }

  /** The card after the deleted one takes the focus, or the one before it; without any, the add button. */
  function handleDelete(id: string, byKeyboard: boolean) {
    // By keyboard it goes on to "undo" instead.
    if (!byKeyboard) {
      const cards = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[data-note-id]') ?? [])
      const i = cards.findIndex(card => card.dataset.noteId === id)
      const neighbour = cards[i + 1] ?? cards[i - 1]
      const target = neighbour?.querySelector<HTMLElement>('[data-note-focus]') ?? addRef.current
      target?.focus({ preventScroll: true })
    }
    media.deleteNote(id, byKeyboard)
  }

  return (
    <div
      ref={panelRef}
      className="flex flex-col gap-4"
    >
      {draft
        ? (
          <NoteAddForm
            draft={draft}
            media={media}
            mapReady={mapReady}
            onCancel={handleCancel}
          />
        )
        : (
          <div className="flex flex-col gap-1.5">
            <Button
              ref={addRef}
              fullWidth
              disabled={full}
              leftSection={(
                <IconPlus
                  aria-hidden
                  size={16}
                />
              )}
              classNames={{ root: `max-lg:h-11! ${INVERSE_BUTTON_CLASS}` }}
              onClick={media.startNote}
            >
              {t('add')}
            </Button>
            {full && <div className="text-xs leading-relaxed text-(--ts-muted)">{t('full', { max: NOTE_MAX_COUNT })}</div>}
          </div>
        )}
      {notes.length > 0
        ? (
          <NoteList
            media={media}
            mapReady={mapReady}
            onDelete={handleDelete}
          />
        )
        : !draft && <div className="py-4 text-center text-xs leading-relaxed text-(--ts-muted)">{t('empty')}</div>}
      <NoteSettingsSection />
    </div>
  )
}
