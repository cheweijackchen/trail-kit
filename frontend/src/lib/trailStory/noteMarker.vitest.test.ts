import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { VideoContext2D, VideoPin } from '@/lib/shareVideo/types'
import { NOTE_ICON_AREA_IDS, NOTE_ICON_AREAS } from './noteIconAreas'
import { COMMON_NOTE_ICON_IDS, getNoteIcon, NOTE_ICONS, OPEN_NOTE_ICON_IDS } from './noteIcons'
import { NOTE_MODELS } from './noteMarkerModels'
import { getNoteMarkerShape } from './noteMarkerShape'
import { arrangeNotePins } from './notePins'
import { DEFAULT_NOTE_FIELDS, DEFAULT_NOTE_SETTINGS, NOTE_MARKER_STYLES, type NoteMarkerStyle, sanitizeNoteSettings, type TrailNote } from './notes'
import { makePhotoSegment } from './photoTestData'

const segment = makePhotoSegment(0)
const size = {
  width: 1080,
  height: 1920,
}
const ICON_STYLES = ['model', 'sticker', 'patch'] as const

interface Painted {
  op: 'fill' | 'stroke';
  color: string;
  /** The `d` of the path; none for what is traced on the context. */
  d?: string;
}

beforeAll(() => {
  vi.stubGlobal('Path2D', class {
    constructor(readonly d: string) {}
  })
})
afterAll(() => vi.unstubAllGlobals())

/** A context that records what is painted, and in which color; every other method does nothing. */
function recorder() {
  const painted: Painted[] = []
  const calls: string[] = []
  const state: Record<string, unknown> = { canvas: { width: 1080 } }
  const ctx = new Proxy(state, {
    get: (target, key: string) => {
      if (key in target) {
        return target[key]
      }
      return (path?: { d: string; }) => {
        calls.push(key)
        if (key === 'fill' || key === 'stroke') {
          painted.push({
            op: key,
            color: String(target[`${key}Style`]),
            d: path?.d,
          })
        }
      }
    },
  }) as unknown as VideoContext2D
  return {
    ctx,
    painted,
    calls,
  }
}

function pinOf(fields: Partial<TrailNote>, markerStyle?: NoteMarkerStyle, level = 3): VideoPin {
  return arrangeNotePins({
    notes: [{
      ...DEFAULT_NOTE_FIELDS,
      id: 'n',
      position: {
        segmentId: segment.id,
        share: 0.5,
      },
      ...fields,
    }],
    photoPins: [],
    segments: [segment],
    size,
    level,
    alpha: 1,
    markerStyle,
  }).pins[0]
}

function draw(fields: Partial<TrailNote>, markerStyle?: NoteMarkerStyle) {
  const record = recorder()
  pinOf(fields, markerStyle).draw(record.ctx, 500, 900)
  return record
}

describe('note marker styles', () => {
  it('is the pin unless another is asked for', () => {
    expect(draw({ icon: 'mountain' }).calls).toEqual(draw({ icon: 'mountain' }, 'pin').calls)
    expect(draw({ icon: 'mountain' }).calls).toEqual(draw({ icon: null }).calls)
    expect(DEFAULT_NOTE_SETTINGS.markerStyle).toBe('pin')
  })

  it.each(ICON_STYLES)('%s falls back to the pin without an icon', (style) => {
    for (const icon of [null, 'no-such-icon']) {
      expect(draw({ icon }, style).painted).toEqual(draw({ icon: null }).painted)
      const [asked, pin] = [pinOf({ icon }, style), pinOf({ icon })]
      expect(asked.contains(0, -100, 0)).toBe(pin.contains(0, -100, 0))
    }
  })

  it.each(ICON_STYLES)('%s draws every icon in the color of the note', (style) => {
    for (const { id } of NOTE_ICONS) {
      const colors = draw({
        icon: id,
        color: '#123456',
      }, style).painted.map(item => item.color)
      expect(colors, id).toContain('#123456')
    }
  })

  it.each(ICON_STYLES)('%s never fills an open icon with the color', (style) => {
    for (const id of OPEN_NOTE_ICON_IDS) {
      const paths = new Set<string>(getNoteIcon(id)!.paths)
      const fills = draw({
        icon: id,
        color: '#123456',
      }, style).painted.filter(item => item.op === 'fill' && item.d && paths.has(item.d))
      expect(fills.filter(item => item.color === '#123456'), id).toEqual([])
    }
  })

  it('puts only the models over the moving point', () => {
    for (const style of NOTE_MARKER_STYLES) {
      expect(pinOf({ icon: 'mountain' }, style).overPoint, style).toBe(style === 'model' ? true : undefined)
      expect(pinOf({ icon: null }, style).overPoint, style).toBeUndefined()
    }
  })

  it('fills a closed icon with the color', () => {
    const d = getNoteIcon('mountain')!.paths[0]
    expect(draw({ icon: 'mountain' }, 'sticker').painted).toContainEqual({
      op: 'fill',
      color: DEFAULT_NOTE_FIELDS.color,
      d,
    })
  })

  it('colors the areas of an icon that has them, over a white backing of the same', () => {
    const [area] = NOTE_ICON_AREAS.get('toilet-paper')!.paths
    const painted = draw({
      icon: 'toilet-paper',
      color: '#123456',
    }, 'sticker').painted.filter(item => item.op === 'fill' && item.d === area)
    expect(painted.map(item => item.color)).toEqual(['#FFFFFF', '#123456'])
  })

  it('has areas only of icons there are', () => {
    expect(NOTE_ICON_AREA_IDS.filter(id => !getNoteIcon(id))).toEqual([])
    const areas = [...NOTE_ICON_AREAS.values()].flatMap(icon => icon.backing.paths)
    expect(areas.filter(d => !d.endsWith('z'))).toEqual([])
  })

  it('has open icons only of icons there are, and the common models', () => {
    for (const id of OPEN_NOTE_ICON_IDS) {
      expect(getNoteIcon(id), id).toBeDefined()
    }
    expect(Object.keys(NOTE_MODELS).sort()).toEqual([...COMMON_NOTE_ICON_IDS].sort())
  })

  it('keeps a style it knows and drops another', () => {
    expect(sanitizeNoteSettings({
      ...DEFAULT_NOTE_SETTINGS,
      markerStyle: 'patch',
    }).markerStyle).toBe('patch')
    expect(sanitizeNoteSettings({
      ...DEFAULT_NOTE_SETTINGS,
      markerStyle: 'flag' as NoteMarkerStyle,
    }).markerStyle).toBe('pin')
  })
})

describe('getNoteMarkerShape', () => {
  it.each(NOTE_MARKER_STYLES)('%s grows with every size level', (style) => {
    const shapes = [1, 2, 3, 4, 5, 6, 7].map(level => getNoteMarkerShape(style, size, level))
    shapes.slice(1).forEach((shape, i) => {
      for (const key of ['lift', 'top', 'halfWidth', 'clearance'] as const) {
        expect(shape[key]).toBeGreaterThan(shapes[i][key])
      }
    })
  })

  it.each(NOTE_MARKER_STYLES)('%s takes clicks on its middle and not beside it', (style) => {
    const { lift, halfWidth, contains } = getNoteMarkerShape(style, size, 3)
    expect(contains(0, -lift, 0)).toBe(true)
    expect(contains(halfWidth + 5, -lift, 0)).toBe(false)
  })

  it.each(['pin', 'sticker', 'patch'] as const)('%s is raised clear of a moving point that reaches farther', (style) => {
    const { lift, clearance } = getNoteMarkerShape(style, size, 1, 60)
    expect(lift - clearance).toBeGreaterThan(60)
  })

  it('leaves the model on its place under the moving point', () => {
    expect(getNoteMarkerShape('model', size, 1, 60).lift).toBe(getNoteMarkerShape('model', size, 1).lift)
  })

  it('is where the card beside the note is set', () => {
    for (const style of ICON_STYLES) {
      const { markers } = arrangeNotePins({
        notes: [{
          ...DEFAULT_NOTE_FIELDS,
          icon: 'tent',
          id: 'n',
          position: {
            segmentId: segment.id,
            share: 0.5,
          },
        }],
        photoPins: [],
        segments: [segment],
        size,
        level: 5,
        alpha: 1,
        markerStyle: style,
      })
      const shape = getNoteMarkerShape(style, size, 5)
      expect(markers.get('n')).toMatchObject({
        dy: -shape.lift,
        clearance: shape.clearance,
      })
    }
  })
})
