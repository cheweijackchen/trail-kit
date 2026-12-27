import { afterEach, describe, expect, it, vi } from 'vitest'
import { COLOR_PICKER_TAB_STORAGE_KEY, readColorPickerTab, storeColorPickerTab } from './colorPickerTab'

describe('color picker tab', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('keeps the page used last', () => {
    expect(readColorPickerTab()).toBe('swatches')
    storeColorPickerTab('free')
    expect(readColorPickerTab()).toBe('free')
  })

  it('ignores a stored value it does not know', () => {
    localStorage.setItem(COLOR_PICKER_TAB_STORAGE_KEY, 'wheel')
    expect(readColorPickerTab()).toBe('swatches')
  })

  it('carries on when the storage throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fail = () => {
      throw new Error('blocked')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail)
    expect(readColorPickerTab()).toBe('swatches')
    expect(() => storeColorPickerTab('free')).not.toThrow()
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
