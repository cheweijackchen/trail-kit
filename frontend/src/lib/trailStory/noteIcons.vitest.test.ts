import { describe, expect, it } from 'vitest'
import { COMMON_NOTE_ICON_IDS, getNoteIcon, NOTE_ICON_CATEGORIES, NOTE_ICONS } from './noteIcons'

describe('note icons', () => {
  it('has 140 icons with ids that do not repeat', () => {
    expect(NOTE_ICONS).toHaveLength(140)
    expect(new Set(NOTE_ICONS.map(icon => icon.id)).size).toBe(140)
  })

  it('finds the icons of sports and gear in their own category', () => {
    expect(NOTE_ICONS.filter(icon => icon.category === 'sports')).toHaveLength(17)
    expect(getNoteIcon('wood')?.keywords).toContain('神木')
  })

  it('has every one of the 10 common icons', () => {
    expect(new Set(COMMON_NOTE_ICON_IDS).size).toBe(10)
    COMMON_NOTE_ICON_IDS.forEach(id => expect(getNoteIcon(id)).toBeDefined())
  })

  it('has names, keywords, paths and a known category for each', () => {
    const categories = NOTE_ICON_CATEGORIES.map(category => category.id)
    for (const icon of NOTE_ICONS) {
      expect(icon.zh && icon.en && icon.keywords.length && icon.paths.length).toBeTruthy()
      expect(categories).toContain(icon.category)
    }
  })
})
