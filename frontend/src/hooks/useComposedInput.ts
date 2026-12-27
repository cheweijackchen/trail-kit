'use client'

import { type ChangeEvent, type CompositionEvent, useRef, useState } from 'react'

type TextElement = HTMLInputElement | HTMLTextAreaElement

/**
 * Props of a text field whose stored value may be cut or rewritten. While an input method composes, the field keeps its
 * own text and nothing is passed on: rewriting it then would break the composition.
 */
export function useComposedInput(value: string, onChange: (text: string) => void) {
  /** The text being composed; null shows the stored value. */
  const [draft, setDraft] = useState<string | null>(null)
  const composingRef = useRef(false)

  return {
    value: draft ?? value,
    onChange(event: ChangeEvent<TextElement>) {
      const text = event.currentTarget.value
      if (composingRef.current) {
        setDraft(text)
      } else {
        onChange(text)
      }
    },
    onCompositionStart() {
      composingRef.current = true
    },
    onCompositionEnd(event: CompositionEvent<TextElement>) {
      composingRef.current = false
      setDraft(null)
      onChange(event.currentTarget.value)
    },
  }
}
