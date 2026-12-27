import { describe, expect, it } from 'vitest'
import { FRAME_SIZES } from '@/lib/shareVideo/videoSize'
import { chooseBesideSide, type MeasureNoteText, type NoteCardBox, placeBesideCard } from './noteCardLayout'

const measure: MeasureNoteText = (text, fontSize) => text.length * fontSize * 0.9
const content = {
  subtitle: '第 2 天',
  title: '嘉明湖',
  description: '天使的眼淚，海拔 3,310 公尺。沿著稜線走到這裡可以看到三叉山與向陽大崩壁。',
}
const FRAMES = 150
const CLEARANCE = 38

/** Where the marker is on the screen, as a share of the frame, through the time a card is up. */
const PATHS = {
  straight: (t: number) => ({
    x: 0.5,
    y: 0.45 + (0.45 * t),
  }),
  curved: (t: number) => ({
    x: 0.3 + (0.6 * t),
    y: 0.5 + (0.3 * t),
  }),
  winding: (t: number) => ({
    x: 0.5 + (0.38 * Math.sin(t * Math.PI * 3)),
    y: 0.45 + (0.4 * t),
  }),
}

describe.each(Object.entries(FRAME_SIZES))('a card beside its marker through a video, %s', (_, size) => {
  describe.each(Object.entries(PATHS))('%s route', (__, path) => {
    it.each([1, 3, 5])('keeps its side, lines and size and never jumps (text size %i)', (level) => {
      const anchors = Array.from({ length: FRAMES + 1 }, (___, i) => {
        const at = path(i / FRAMES)
        return {
          x: at.x * size.width,
          y: at.y * size.height,
          clearance: CLEARANCE,
        }
      })
      const placement = chooseBesideSide(anchors, size)
      const boxes = anchors.map(anchor => placeBesideCard({
        size,
        content,
        level,
        measure,
        anchor,
        ...placement,
      }) as NoteCardBox)
      const lines = (box: NoteCardBox) => box.lines.map(line => line.text)
      boxes.forEach((box, i) => {
        expect(lines(box)).toEqual(lines(boxes[0]))
        expect([box.width, box.height]).toEqual([boxes[0].width, boxes[0].height])
        // The head of the marker stays uncovered.
        const { x, y } = anchors[i]
        const nearX = Math.max(box.x, Math.min(x, box.x + box.width))
        const nearY = Math.max(box.y, Math.min(y, box.y + box.height))
        expect(Math.hypot(nearX - x, nearY - y)).toBeGreaterThanOrEqual(CLEARANCE - 0.5)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(size.width)
        if (i) {
          // No more than a few times what the marker itself moved.
          const moved = Math.hypot(x - anchors[i - 1].x, y - anchors[i - 1].y)
          expect(Math.hypot(box.x - boxes[i - 1].x, box.y - boxes[i - 1].y)).toBeLessThanOrEqual((moved * 8) + 1)
        }
      })
    })
  })
})

describe('chooseBesideSide', () => {
  const size = FRAME_SIZES['9:16']
  const at = (x: number, y: number) => [{
    x: x * size.width,
    y: y * size.height,
  }]

  it('takes the right of a marker in the middle and the left of one right of it', () => {
    expect(chooseBesideSide(at(0.5, 0.7), size)).toEqual({
      side: 'right',
      lift: 'above',
    })
    expect(chooseBesideSide(at(0.8, 0.2), size)).toEqual({
      side: 'left',
      lift: 'below',
    })
  })

  it('has an answer with nothing to go by', () => {
    expect(chooseBesideSide([], size).side).toBe('right')
  })
})
