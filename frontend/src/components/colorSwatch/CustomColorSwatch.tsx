'use client'

import { ColorPicker, ColorSwatch, isLightColor, Popover, TextInput } from '@mantine/core'
import { IconColorPicker } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from 'react'
import { normalizeHexInput, parseOpaqueColor, toHex } from '@/lib/shareImage/color'
import { resolveShareColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor } from '@/lib/shareImage/types'
import { SWATCH_FOCUS } from './swatchClassNames'
import { SwatchRing } from './SwatchRing'

/** Up to this luminance (0 to 1) a white icon keeps a contrast of 3:1; lighter colors get a black one. */
const WHITE_ICON_MAX_LUMINANCE = 0.3

interface Props {
  /** The color in effect, which the picker starts from. */
  color: ShareColor;
  selected: boolean;
  /** Accessible name of the swatch. */
  label: string;
  size: number;
  disabled?: boolean;
  /** Applies a picked color when the drag ends, instead of on every move. */
  applyOnDragEnd?: boolean;
  /** Extra classes of the swatch button. */
  className?: string;
  /** Receives an opaque hex color. */
  onChange: (value: string) => void;
  /** Reports whether the popover is open. */
  onOpenChange?: (opened: boolean) => void;
}

/** The color normalized to hex, or an empty string if it cannot be read. */
function getPickerValue(color: ShareColor): string {
  const resolved = color.kind === 'custom' ? color.value : resolveShareColor(color)
  const rgb = parseOpaqueColor(resolved)
  return rgb ? toHex(rgb) : ''
}

/** A round swatch for a color of one's own, with a picker and a hex field in a popover. */
export function CustomColorSwatch({ color, selected, label, size, disabled = false, applyOnDragEnd = false, className, onChange, onOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [pickerOpened, setPickerOpened] = useState(false)
  // The color under the pointer while it is dragged and not applied yet.
  const [dragValue, setDragValue] = useState<string | null>(null)
  // `draft` is the text being typed; null means "not editing", so the field mirrors the current color.
  const [draft, setDraft] = useState<string | null>(null)
  const pickerValue = dragValue ?? getPickerValue(color)
  const currentHex = pickerValue.toUpperCase()
  const invalid = draft !== null && normalizeHexInput(draft) === null
  const fill = selected && color.kind === 'custom' ? color.value : null

  // A popover that was disabled stays closed when the swatch is enabled again.
  if (disabled && pickerOpened) {
    setPickerOpened(false)
  }

  function updateOpened(next: boolean) {
    setPickerOpened(next)
    setDragValue(null)
    setDraft(null)
    onOpenChange?.(next)
  }

  // Escape closes only the popover. A surrounding Modal is told to ignore Escape while this is open
  // (`closeOnEscape` on the Modal), so the first Escape lands here and the second closes the Modal.
  useEffect(() => {
    if (!pickerOpened) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPickerOpened(false)
        onOpenChange?.(false)
        // The focused field goes away with the popover. Not done on an outside click, which moves the focus itself.
        buttonRef.current?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pickerOpened, onOpenChange])

  // The parent must not keep believing the popover is open after this component unmounts.
  useEffect(() => () => onOpenChange?.(false), [onOpenChange])

  function applyColor(next: string) {
    // System boundary: only opaque values that parse are applied.
    if (parseOpaqueColor(next)) {
      onChange(next)
    }
  }

  function handleDragEnd(next: string) {
    setDragValue(null)
    applyColor(next)
  }

  function handleHexChange(event: ChangeEvent<HTMLInputElement>) {
    const text = event.currentTarget.value
    setDraft(text)
    const normalized = normalizeHexInput(text)
    if (normalized) {
      applyColor(normalized)
    }
  }

  function commitHex() {
    // Valid input is already applied while typing; invalid input is dropped, restoring the current color.
    setDraft(null)
  }

  function handleHexKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault()
      commitHex()
    }
  }

  return (
    <Popover
      withArrow
      withinPortal
      // The popover is in a portal, so without this Tab would go through the rest of the page first.
      trapFocus
      opened={pickerOpened && !disabled}
      closeOnEscape={false}
      position="top"
      shadow="md"
      onChange={updateOpened}
    >
      <Popover.Target>
        <SwatchRing
          dashed
          selected={selected}
        >
          <ColorSwatch
            ref={buttonRef}
            withShadow={fill !== null}
            component="button"
            className={clsx('cursor-pointer disabled:cursor-default', SWATCH_FOCUS, className)}
            // Without a fill the checkerboard behind a transparent color is left out.
            classNames={fill === null ? { alphaOverlay: 'hidden!' } : undefined}
            type="button"
            size={size}
            color={fill ?? 'transparent'}
            disabled={disabled}
            aria-label={label}
            aria-pressed={selected}
            title={label}
            onClick={() => updateOpened(!pickerOpened)}
          >
            <IconColorPicker
              aria-hidden
              size={16}
              className={fill === null ? undefined : isLightColor(fill, WHITE_ICON_MAX_LUMINANCE) ? 'text-black' : 'text-white'}
            />
          </ColorSwatch>
        </SwatchRing>
      </Popover.Target>
      <Popover.Dropdown>
        <ColorPicker
          format="hex"
          value={pickerValue}
          aria-label={t('customColor')}
          onChange={applyOnDragEnd ? setDragValue : applyColor}
          onChangeEnd={applyOnDragEnd ? handleDragEnd : undefined}
        />
        <TextInput
          className="mt-2"
          size="xs"
          classNames={{ input: 'font-mono uppercase' }}
          aria-label={t('hexInput')}
          value={draft ?? currentHex}
          error={invalid ? t('hexInputError') : undefined}
          maxLength={9}
          spellCheck={false}
          autoComplete="off"
          leftSection={(
            <ColorSwatch
              size={14}
              color={currentHex || 'transparent'}
            />
          )}
          onChange={handleHexChange}
          onBlur={commitHex}
          onKeyDown={handleHexKeyDown}
        />
      </Popover.Dropdown>
    </Popover>
  )
}
