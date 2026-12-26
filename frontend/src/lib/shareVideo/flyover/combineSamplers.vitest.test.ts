import { describe, expect, it } from 'vitest'
import { combineSamplers } from './demSampler'
import { type MapLabel, mergeMapLabels } from './mapLabelData'

describe('combineSamplers', () => {
  it('asks the next area where one has no data, and keeps sea level', () => {
    const sampler = combineSamplers([lng => (lng < 1 ? 0 : null), lng => (lng < 2 ? 20 : null)])
    expect([0, 1, 2].map(lng => sampler(lng, 0))).toEqual([0, 20, null])
  })
})

describe('mergeMapLabels', () => {
  it('keeps the most important of the labels two routes share', () => {
    const label = (name: string, priority: number): MapLabel => ({
      kind: 'peak',
      name,
      elevationM: 3000,
      lat: 24,
      lng: 121,
      priority,
    })
    expect(mergeMapLabels([[label('A', 5), label('B', 9)], [label('A', 2)]])).toEqual([label('A', 2), label('B', 9)])
  })
})
