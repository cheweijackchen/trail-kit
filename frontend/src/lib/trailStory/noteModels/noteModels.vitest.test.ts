import { ALL_NOTE_MODELS, NOTE_MODEL_SETS } from '.'
import { describe, expect, it } from 'vitest'
import { NOTE_ICONS } from '../noteIcons'
import { NOTE_MODELS } from '../noteMarkerModels'
import { getModelPaint } from './paint'

const iconIds = NOTE_ICONS.map(icon => icon.id)

describe('note models', () => {
  it('has a model for every note icon and none besides', () => {
    expect(Object.keys(ALL_NOTE_MODELS).sort()).toEqual([...iconIds].sort())
  })

  it('draws every icon in one set only', () => {
    const drawn = NOTE_MODEL_SETS.flatMap(models => Object.keys(models))
    expect(drawn).toHaveLength(new Set(drawn).size)
  })

  it('keeps the ten models drawn first', () => {
    Object.entries(NOTE_MODELS).forEach(([id, model]) => expect(ALL_NOTE_MODELS[id]).toBe(model))
  })

  it('has a paintable path in every shape', () => {
    Object.values(ALL_NOTE_MODELS).flat().forEach((shape) => {
      expect(shape.d).toMatch(/^M/)
      expect(shape.d).not.toMatch(/NaN|undefined|Infinity/)
      expect(shape.fill ?? shape.stroke).toBeTruthy()
    })
  })
})

describe('getModelPaint', () => {
  it('shades the note color and leaves other paints alone', () => {
    const paint = getModelPaint('#808080')
    expect(paint('main')).toBe('#808080')
    expect(paint('dark')).not.toBe('#808080')
    expect(paint('light')).not.toBe('#808080')
    expect(paint('#123456')).toBe('#123456')
  })
})
