import { describe, expect, it } from 'vitest'
import { findRouteCandidates, parseLatLng } from './photoLocate'
import { makePhotoSegment } from './photoTestData'
import type { TrailSegment } from './segments'

/** North along a meridian and back again. */
function thereAndBack(): TrailSegment {
  const segment = makePhotoSegment(0)
  const up = Array.from({ length: 11 }, (_, i) => ({
    lat: 24 + (i * 0.002),
    lng: 121,
  }))
  return {
    ...segment,
    route: {
      ...segment.route,
      data: {
        ...segment.route.data,
        trackPoints: [...up, ...up.slice(0, -1).reverse()],
      },
    },
  }
}

describe('parseLatLng', () => {
  it.each(['24.1, 121.2', ' 24.1,121.2 ', '24.1，121.2', '24.1 121.2'])('reads "%s"', (text) => {
    expect(parseLatLng(text)).toEqual({
      lat: 24.1,
      lng: 121.2,
    })
  })

  it.each(['', '24.1', '121.2, 24.1', '24.1121.2', 'a, b', '24, 121, 3'])('refuses "%s"', (text) => {
    expect(parseLatLng(text)).toBeNull()
  })
})

describe('findRouteCandidates', () => {
  it('gives one candidate for every pass, there and back', () => {
    const found = findRouteCandidates([thereAndBack()], {
      lat: 24.006,
      lng: 121.0002,
    })

    expect(found.map(c => c.position.share)).toEqual([expect.closeTo(0.15, 3), expect.closeTo(0.85, 3)])
    expect(found[0].offsetM).toBeCloseTo(20, 0)
    expect(found[1].distanceKm).toBeGreaterThan(found[0].distanceKm)
  })

  it('gives one at the turning point', () => {
    const found = findRouteCandidates([thereAndBack()], {
      lat: 24.02,
      lng: 121,
    })

    expect(found.map(c => c.position.share)).toEqual([expect.closeTo(0.5, 3)])
  })

  it('gives nothing more than a kilometer from every route', () => {
    expect(findRouteCandidates([thereAndBack()], {
      lat: 24.006,
      lng: 121.02,
    })).toEqual([])
  })
})
