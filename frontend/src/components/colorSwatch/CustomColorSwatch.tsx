'use client'

import { ColorPicker, ColorSwatch, isLightColor, Popover, SegmentedControl, TextInput } from '@mantine/core'
import { IconColorPicker } from '@tabler/icons-react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent, useEffect, useRef, useState } from 'react'
import type { PaletteId } from '@/lib/colorPalettes'
import { COLOR_PICKER_TABS, type ColorPickerTab, isColorPickerTab, readColorPickerTab, storeColorPickerTab } from '@/lib/colorPickerTab'
import { normalizeHexInput, parseOpaqueColor, toHex } from '@/lib/shareImage/color'
import { resolveShareColor } from '@/lib/shareImage/resolveStyle'
import type { ShareColor } from '@/lib/shareImage/types'
import { PaletteList } from './PaletteList'
import { SWATCH_FOCUS } from './swatchClassNames'
import { SwatchRing } from './SwatchRing'

/** Up to this luminance (0 to 1) a white icon keeps a contrast of 3:1; lighter colors get a black one. */
const WHITE_ICON_MAX_LUMINANCE = 0.3
// The track of the page switch, warm like the inset surfaces of the Trail Story panel. Darker than the dropdown in the dark scheme.
const PALETTE_TABS_ROOT = 'bg-[light-dark(var(--mantine-color-stone-1),var(--mantine-color-dark-8))]!'
// A stronger edge than Mantine's, so the panel stands out on a surface of the same color. The arrow reads the same variable.
const PALETTE_DROPDOWN = 'w-60 [--popover-border-color:light-dark(var(--mantine-color-stone-4),var(--mantine-color-dark-3))]!'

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
  /** Offers these ready-made swatches on a page of their own, next to the free picker. */
  palettes?: readonly PaletteId[];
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
export function CustomColorSwatch({ color, selected, label, size, disabled = false, applyOnDragEnd = false, palettes, className, onChange, onOpenChange }: Props) {
  const t = useTranslations('fit-file-viewer.share')
  const tPicker = useTranslations('color-picker')
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [pickerOpened, setPickerOpened] = useState(false)
  // The color under the pointer while it is dragged and not applied yet.
  const [dragValue, setDragValue] = useState<string | null>(null)
  // `draft` is the text being typed; null means "not editing", so the field mirrors the current color.
  const [draft, setDraft] = useState<string | null>(null)
  const [tab, setTab] = useState<ColorPickerTab>('swatches')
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
    // Read on every opening: another picker may have changed it.
    if (next && palettes) {
      setTab(readColorPickerTab())
    }
    onOpenChange?.(next)
  }

  function handleTabChange(next: string) {
    if (isColorPickerTab(next)) {
      setTab(next)
      storeColorPickerTab(next)
    }
  }

  function handleSwatchSelect(next: string) {
    // What was being typed no longer says what the color is.
    setDraft(null)
    applyColor(next)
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

  const picker = (
    <ColorPicker
      format="hex"
      // With palettes the dropdown has a width of its own for the picker to fill.
      fullWidth={palettes !== undefined}
      value={pickerValue}
      aria-label={t('customColor')}
      onChange={applyOnDragEnd ? setDragValue : applyColor}
      onChangeEnd={applyOnDragEnd ? handleDragEnd : undefined}
    />
  )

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
      <Popover.Dropdown className={palettes && PALETTE_DROPDOWN}>
        {palettes
          ? (
            <>
              <SegmentedControl
                fullWidth
                size="xs"
                // A dark fill makes the chosen page stand out; lighter in the dark scheme, where the panel is dark already.
                color="light-dark(var(--mantine-color-stone-8), var(--mantine-color-dark-3))"
                classNames={{ root: PALETTE_TABS_ROOT }}
                aria-label={tPicker('tabLabel')}
                value={tab}
                data={COLOR_PICKER_TABS.map(value => ({
                  value,
                  label: tPicker(`tabs.${value}`),
                }))}
                onChange={handleTabChange}
              />
              {/* Only the swatches scroll, cut off inside the next group to show there is more; the picker is as tall as it is. */}
              {tab === 'swatches'
                ? (
                  <div className="my-2 h-[min(16.5rem,45dvh)] overflow-y-auto py-1">
                    <PaletteList
                      palettes={palettes}
                      value={currentHex}
                      onSelect={handleSwatchSelect}
                    />
                  </div>
                )
                : <div className="my-2">{picker}</div>}
            </>
          )
          : picker}
        <TextInput
          className={palettes ? undefined : 'mt-2'}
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
