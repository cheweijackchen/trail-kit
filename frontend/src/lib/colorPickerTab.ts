/** The pages of a color picker that has palettes. */
export const COLOR_PICKER_TABS = ['swatches', 'free'] as const

export type ColorPickerTab = typeof COLOR_PICKER_TABS[number]

export const COLOR_PICKER_TAB_STORAGE_KEY = 'color-picker-tab'

export function isColorPickerTab(value: unknown): value is ColorPickerTab {
  return (COLOR_PICKER_TABS as readonly unknown[]).includes(value)
}

/** The page used last, or the swatches. */
export function readColorPickerTab(): ColorPickerTab {
  try {
    const saved = localStorage.getItem(COLOR_PICKER_TAB_STORAGE_KEY)
    return isColorPickerTab(saved) ? saved : 'swatches'
  } catch (error) {
    console.warn('Could not read the color picker tab', error)
    return 'swatches'
  }
}

export function storeColorPickerTab(tab: ColorPickerTab) {
  try {
    localStorage.setItem(COLOR_PICKER_TAB_STORAGE_KEY, tab)
  } catch (error) {
    // Only this visit remembers it.
    console.warn('Could not store the color picker tab', error)
  }
}
