import { describe, expect, it } from 'vitest'
import { COLOR_PALETTES, NOTE_PALETTE_IDS, PALETTE_HUES, ROUTE_PALETTE_IDS } from './colorPalettes'
import en from '../../messages/en-US.json'
import zh from '../../messages/zh-TW.json'

const IDS = Object.keys(COLOR_PALETTES) as (keyof typeof COLOR_PALETTES)[]

describe('color palettes', () => {
  it.each(IDS)('lists distinct opaque hex colors in %s', (id) => {
    const colors: readonly string[] = COLOR_PALETTES[id]
    expect(colors).toHaveLength(id === 'vivid' ? 15 : 10)
    expect(new Set(colors).size).toBe(colors.length)
    colors.forEach(color => expect(color).toMatch(/^#[0-9A-F]{6}$/))
  })

  it.each([ROUTE_PALETTE_IDS, NOTE_PALETTE_IDS])('offers every palette once', (...ids) => {
    expect([...ids].sort()).toEqual([...IDS].sort())
  })

  it.each([en, zh])('names every palette and hue', (messages) => {
    expect(Object.keys(messages['color-picker'].palettes).sort()).toEqual([...IDS].sort())
    expect(Object.keys(messages['color-picker'].hues)).toEqual([...PALETTE_HUES])
  })
})
