import { describe, expect, it } from 'vitest'
import { getNoteName } from './noteName'
import { getExtraSeconds, hasNoteText } from './notes'
import { makeNote } from './photoTestData'

const blank = {
  subtitle: ' ',
  title: '',
  icon: null,
}

describe('getNoteName', () => {
  it('takes the title, then the subtitle, the icon and the fallback', () => {
    const named = (fields: Partial<Parameters<typeof getNoteName>[0]>) => getNoteName({
      ...blank,
      ...fields,
    }, 'en', 'Note')

    expect(named({
      title: ' Lake ',
      subtitle: 'Day 2',
      icon: 'tent',
    })).toBe('Lake')
    expect(named({
      subtitle: 'Day 2',
      icon: 'tent',
    })).toBe('Day 2')
    expect(named({ icon: 'mountain' })).toBe('Summit')
    expect(named({ icon: 'no-such-icon' })).toBe('Note')
    expect(getNoteName({
      ...blank,
      icon: 'mountain',
    }, 'zh', '標註')).toBe('山頂')
  })
})

describe('hasNoteText', () => {
  it('is true with any of the three texts, and not with blanks alone', () => {
    const none = {
      subtitle: ' ',
      title: '',
      description: '\n ',
    }
    expect(hasNoteText(none)).toBe(false)
    for (const key of ['subtitle', 'title', 'description'] as const) {
      expect(hasNoteText({
        ...none,
        [key]: 'a',
      })).toBe(true)
    }
  })

  it('counts no time for a note without text', () => {
    const at = {
      segmentId: 's0',
      share: 0.5,
    }
    expect(getExtraSeconds([], [makeNote('a', at, {
      title: '',
      icon: 'tent',
    })])).toBe(0)
    expect(getExtraSeconds([], [makeNote('a', at, {
      title: '',
      description: 'Water',
    })])).toBeGreaterThan(0)
  })
})
