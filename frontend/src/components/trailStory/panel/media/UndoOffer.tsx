'use client'

import { Button } from '@mantine/core'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

interface Props {
  /** The latest thing deleted; absent = nothing to offer. A new object restarts the time. */
  item?: object;
  /** What was deleted, as the offer calls it. */
  name: string;
  /** Said when what came back is not at its place again. */
  unplacedMessage: string;
  duration: number;
  locked: boolean;
  /** A new value moves the focus to the undo button. */
  focusRequest: number;
  /** False when it did not get its place back. */
  onUndo: () => boolean;
  /** The offer ran out. */
  onExpire: () => void;
}

/** One "deleted, undo?" for a while. The time stands still while it is pointed at or has the focus. */
export function UndoOffer({ item, name, unplacedMessage, duration, locked, focusRequest, onUndo, onExpire }: Props) {
  const t = useTranslations('trail-story.media.undo')
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  /** Says that it came back, but not to its place. */
  const [unplaced, setUnplaced] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const held = hovered || focused || locked

  // The offer can also go away by itself (a new item took the place), without telling that it lost either.
  if (!item && (hovered || focused)) {
    setHovered(false)
    setFocused(false)
  }

  useEffect(() => {
    if (focusRequest) {
      buttonRef.current?.focus()
    }
  }, [focusRequest])

  // Each delete starts the time anew.
  useEffect(() => {
    if (!item || held) {
      return
    }
    const timer = window.setTimeout(onExpire, duration)
    return () => window.clearTimeout(timer)
  }, [item, held, duration, onExpire])

  useEffect(() => {
    if (!unplaced) {
      return
    }
    const timer = window.setTimeout(() => setUnplaced(false), duration)
    return () => window.clearTimeout(timer)
  }, [unplaced, duration])

  return (
    <>
      {unplaced && (
        <div className="pointer-events-auto rounded-md bg-(--surface-inverse) px-3 py-2 text-[13px] leading-relaxed text-(--text-inverse) shadow-lg">
          {unplacedMessage}
        </div>
      )}
      {item && (
        <div
          className="pointer-events-auto flex items-center gap-2 rounded-md bg-(--surface-inverse) py-1.5 pr-1.5 pl-3 text-[13px] text-(--text-inverse) shadow-lg"
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          <span className="min-w-0 flex-1 truncate">{t('deleted', { name })}</span>
          <Button
            ref={buttonRef}
            variant="default"
            size="xs"
            className="h-9! shrink-0 max-lg:h-11!"
            disabled={locked}
            onClick={() => setUnplaced(!onUndo())}
          >
            {t('action')}
          </Button>
        </div>
      )}
    </>
  )
}
