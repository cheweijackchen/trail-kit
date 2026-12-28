import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { Rect } from '@/lib/shareVideo/flyover/labelLayout'
import type { ShareVideoOptions, VideoContext2D } from '@/lib/shareVideo/types'
import { drawNoteCard } from './noteCardDraw'
import { chooseBesideSide, type MeasureNoteText, placeBesideCard, placeBottomCard, placeTopCard } from './noteCardLayout'
import { NOTE_COLORS } from './notes'
import { getContrast, getMarkerEntryAlpha, getNoteCardAlpha, getNoteIconColor, getNoteMarkerAlpha, NOTE_INK, NOTE_WHITE } from './noteStyle'
import { makeNote } from './photoTestData'

const size = {
  width: 1080,
  height: 1920,
}
const measure: MeasureNoteText = (text, fontSize) => text.length * fontSize
const content = {
  subtitle: '第 2 天',
  title: '嘉明湖',
  description: '天使的眼淚',
}
const bottom = (occupied: Rect[] = [], level = 3) => placeBottomCard({
  size,
  content,
  level,
  occupied,
  measure,
  withIcon: true,
})
const beside = (x: number, y = 1000) => placeBesideCard({
  size,
  content,
  level: 3,
  measure,
  anchor: {
    x,
    y,
    clearance: 44,
  },
  ...chooseBesideSide([{ x }], size),
})

describe('placeBottomCard', () => {
  it('sits centered above the source line', () => {
    const box = bottom()
    expect(box.x + (box.width / 2)).toBeCloseTo(540)
    expect(box.y + box.height).toBeLessThan(1920 - 24)
  })

  it('stays above data across the bottom', () => {
    const box = bottom([{
      left: 0,
      top: 1650,
      right: 1080,
      bottom: 1850,
    }])
    expect(box.y + box.height).toBeLessThanOrEqual(1650 - 24)
  })

  it('ignores what stands in the upper part of the frame', () => {
    expect(bottom([{
      left: 0,
      top: 0,
      right: 1080,
      bottom: 300,
    }])).toEqual(bottom())
  })

  it('passes between columns at the sides', () => {
    const box = bottom([
      {
        left: 0,
        top: 800,
        right: 150,
        bottom: 1900,
      },
      {
        left: 930,
        top: 800,
        right: 1080,
        bottom: 1900,
      },
    ])
    expect(box.x).toBeGreaterThanOrEqual(150)
    expect(box.x + box.width).toBeLessThanOrEqual(930)
  })

  it('grows with the text size level', () => {
    expect(bottom([], 5).lines[0].size).toBeGreaterThan(bottom([], 1).lines[0].size)
  })
})

describe('placeTopCard', () => {
  const top = (occupied: Rect[] = [], description = content.description) => placeTopCard({
    size,
    content: {
      ...content,
      description,
    },
    level: 3,
    occupied,
    measure,
    withIcon: true,
  })
  const title = {
    left: 300,
    top: 60,
    right: 780,
    bottom: 180,
  }

  it('sits centered near the top, under what heads the frame', () => {
    expect(top().x + (top().width / 2)).toBeCloseTo(540)
    expect(top().y).toBeLessThan(100)
    expect(top([title]).y).toBeGreaterThanOrEqual(180 + 24)
  })

  it('narrows to pass between columns at the sides', () => {
    const column = {
      left: 0,
      top: 250,
      right: 200,
      bottom: 1600,
    }
    const box = top([title, column, {
      ...column,
      left: 880,
      right: 1080,
    }])
    expect(box.x).toBeGreaterThanOrEqual(200)
    expect(box.x + box.width).toBeLessThanOrEqual(880)
  })

  it('keeps the picked text size over what it cannot avoid, but never covers the source line', () => {
    const box = top([{
      left: 0,
      top: 100,
      right: 1080,
      bottom: 1900,
    }], '很長的說明'.repeat(20))
    expect(box.y + box.height).toBeLessThan(1920 - 24)
    expect(box.lines.at(-1)!.size).toBeCloseTo(33 * 1.75)
  })

  it('sets the largest text at two and a half times the first size, the description under the icon', () => {
    const of = (level: number) => placeTopCard({
      size,
      content,
      level,
      measure,
      withIcon: true,
    })
    const [small, large] = [of(1), of(5)]
    expect(large.lines.at(-1)!.size).toBeCloseTo(small.lines.at(-1)!.size * 2.5)
    expect(small.lines.at(-1)!.x).toBeUndefined()
    expect(large.lines.at(-1)!.x).toBeLessThan(large.textX)
  })

  it('cuts the description short when the smallest size is still taller than the frame', () => {
    const box = top([], '很長的說明'.repeat(400))
    const described = box.lines.filter(line => line.role === 'description')
    expect(box.y + box.height).toBeLessThan(1920 - 24)
    expect(described.length).toBeGreaterThan(0)
    expect(described.at(-1)!.text.endsWith('…')).toBe(true)
    expect(box.lines.filter(line => line.role !== 'description').map(line => line.text).join('')).toBe('第 2 天嘉明湖')
  })

  it('leaves no room for an icon it does not have', () => {
    const plain = placeTopCard({
      size,
      content,
      level: 3,
      measure,
      withIcon: false,
    })
    expect(plain.icon).toBeUndefined()
    expect(plain.textX).toBeLessThan(top().textX)
  })
})

describe('placeBesideCard', () => {
  it('goes right of the marker, and left of one right of the middle', () => {
    expect(beside(200).x).toBeGreaterThan(200 + 44)
    const box = beside(900)
    expect(box.x + box.width).toBeLessThan(900 - 44)
  })

  it('follows its marker out of the frame, the same size all the way', () => {
    const inside = beside(200, 1000)
    const out = beside(-300, 2100)
    expect(out.x - inside.x).toBeCloseTo(-500)
    expect(out.y - inside.y).toBeCloseTo(1100)
    expect([out.width, out.height]).toEqual([inside.width, inside.height])
  })

  it.each([
    ['portrait', 1080, 1920, [9, 9, 9, 9, 4]],
    ['square', 1080, 1080, [12, 12, 12, 4]],
    ['landscape', 1920, 1080, [12, 12, 12, 4]],
  ])('wraps the description for a %s frame and shrinks to short text', (_, width, height, lengths) => {
    const of = (description: string) => placeBesideCard({
      size: {
        width,
        height,
      },
      content: {
        subtitle: '',
        title: '湖',
        description,
      },
      level: 2,
      measure,
      anchor: {
        x: 200,
        y: 1000,
        clearance: 44,
      },
      side: 'right',
    })
    expect(of('字'.repeat(40)).lines.filter(line => line.role === 'description').map(line => line.text.length)).toEqual(lengths)
    expect(of('字').width).toBeLessThan(of('字'.repeat(40)).width / 3)
  })
})

describe('note colors', () => {
  it('measures contrast', () => {
    expect(getContrast('#000000', '#FFFFFF')).toBeCloseTo(21)
  })

  it('picks a dark icon on light fills and a white one on dark fills', () => {
    expect(getNoteIconColor('#A8D5BA')).toBe(NOTE_INK)
    expect(getNoteIconColor('#3A2A6B')).toBe(NOTE_WHITE)
  })
})

describe('note fades', () => {
  it('fades a card in and out within its time', () => {
    expect([0, 150, 1000, 1850, 2000].map(ms => getNoteCardAlpha(ms, 2000))).toEqual([0, 0.5, 1, 0.5, 0])
  })

  it('brings the markers up once the opening is over, or has them from the start without one', () => {
    expect([0, 1000, 1250, 1500, 9000].map(ms => getMarkerEntryAlpha(ms, 1000))).toEqual([0, 0, 0.5, 1, 1])
    expect(getMarkerEntryAlpha(0, 0)).toBe(1)
  })

  it('fades the markers from the start of the ending', () => {
    expect([0, 1000, 1250, 1500, 2000].map(ms => getNoteMarkerAlpha(ms, 1000))).toEqual([1, 1, 0.5, 0, 0])
    expect(getNoteMarkerAlpha(1e9, Infinity)).toBe(1)
  })
})

describe('icon in lines', () => {
  // jsdom has no Path2D.
  beforeAll(() => {
    vi.stubGlobal('Path2D', class {})
  })

  function draw(iconStyle: 'filled' | 'outline', color: string = NOTE_COLORS.yellow) {
    /** The colors of the rounded boxes filled, and of the lines stroked. */
    const boxes: unknown[] = []
    const strokes: unknown[] = []
    /** The color each text was filled with. */
    const texts = new Map<string, unknown>()
    const ctx = {
      save() {},
      restore() {},
      translate() {},
      scale() {},
      beginPath() {},
      fill() {},
      fillText(text: string) {
        texts.set(text, this.fillStyle)
      },
      measureText: (text: string) => ({ width: text.length * 30 }),
      roundRect() {
        boxes.push(this.fillStyle)
      },
      stroke() {
        strokes.push(this.strokeStyle)
      },
      fillStyle: '',
      strokeStyle: '',
    }
    const box = drawNoteCard(ctx as unknown as VideoContext2D, {
      note: makeNote('a', null, {
        title: 'Peak',
        subtitle: 'Day 2',
        icon: 'mountain',
        iconStyle,
        color,
      }),
      alpha: 1,
      level: 2,
      options: { fonts: { text: 'sans' } } as ShareVideoOptions,
      size,
      marker: null,
      locate: () => null,
    })!
    return {
      box,
      boxes,
      strokes,
      texts,
    }
  }

  it('has no square behind it, and takes the color of the note', () => {
    expect(draw('filled').boxes).toContain(NOTE_COLORS.yellow)
    const line = draw('outline')

    expect(line.boxes).toHaveLength(1)
    expect(line.boxes).not.toContain(NOTE_COLORS.yellow)
    expect(line.strokes).toContain(NOTE_COLORS.yellow)
  })

  it('keeps a color however dark it is, in the lines and the subtitle', () => {
    const { strokes, texts } = draw('outline', '#112233')

    expect(strokes).toContain('#112233')
    expect(texts.get('Day 2')).toBe('#112233')
  })

  it('is centered on the title and stays inside the card', () => {
    const { box } = draw('outline')
    const title = box.lines.find(line => line.role === 'title')!

    expect(box.icon!.y + (box.icon!.side / 2)).toBeCloseTo(title.y)
    expect(box.icon!.y).toBeGreaterThan(0)
    expect(box.icon!.y + box.icon!.side).toBeLessThan(box.height)
  })
})

describe('text without a card', () => {
  function outlines(color: string) {
    const found = new Map<string, unknown>()
    const ctx = {
      save() {},
      restore() {},
      beginPath() {},
      rect() {},
      clip() {},
      fillText() {},
      measureText: (text: string) => ({ width: text.length * 30 }),
      strokeText(text: string) {
        found.set(text, this.strokeStyle)
      },
      strokeStyle: '',
    }
    drawNoteCard(ctx as unknown as VideoContext2D, {
      note: makeNote('a', null, {
        title: 'Peak',
        subtitle: 'Day 2',
        display: 'place',
        color,
      }),
      alpha: 1,
      level: 2,
      options: { fonts: { text: 'sans' } } as ShareVideoOptions,
      size,
      marker: {
        lng: 0,
        lat: 0,
        dx: 0,
        dy: 0,
        clearance: 10,
      },
      locate: () => ({
        x: size.width / 2,
        y: size.height / 2,
      }),
    })
    return found
  }

  it.each(Object.values(NOTE_COLORS))('outlines a %s subtitle in white and the white title in dark', (color) => {
    expect(outlines(color).get('Day 2')).toBe(NOTE_WHITE)
    expect(outlines(color).get('Peak')).toBe(NOTE_INK)
  })

  it('keeps the dark outline on a subtitle that is itself white', () => {
    expect(outlines('#FFFFFF').get('Day 2')).toBe(NOTE_INK)
  })
})

describe('a card without a title', () => {
  const set = (fields: { subtitle: string; description: string; }, lineIcon: boolean) => placeBottomCard({
    size,
    content: {
      title: '',
      ...fields,
    },
    level: 3,
    measure,
    withIcon: true,
    lineIcon,
  })

  it.each([
    ['subtitle', {
      subtitle: '第 2 天',
      description: '',
    }],
    ['description', {
      subtitle: '',
      description: '天使的眼淚',
    }],
  ] as const)('has one line for a %s alone, level with the icon', (role, fields) => {
    for (const lineIcon of [false, true]) {
      const { lines, icon, height } = set(fields, lineIcon)
      expect(lines.map(line => line.role)).toEqual([role])
      expect(lines[0].y).toBeCloseTo(icon!.y + (icon!.side / 2))
      expect(lines[0].y).toBeCloseTo(height / 2)
    }
  })
})
