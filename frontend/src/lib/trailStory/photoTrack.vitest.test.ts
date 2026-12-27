import { describe, expect, it } from 'vitest'
import type { PhotoPosition, TrailPhoto } from './photos'
import { makePhoto, makePhotoSegment } from './photoTestData'
import { buildPhotoSchedule, createRouteClock, getPhotoStartMs, toVideoMs } from './photoTimeline'
import {
  clampToTravels,
  getPhotoBlocks,
  getPhotoDropPosition,
  getPhotoResize,
  getPhotoStepPosition,
  layoutPhotoHits,
  type PhotoDragContext,
  withPhotoAt,
} from './photoTrack'
import { getTrailTimeline, type TrailSegment } from './segments'
import { DEFAULT_TIMELINE_PARTS } from './settings'

const DURATION_MS = 60_000
const ONE = [makePhotoSegment(0)]
const TWO = [makePhotoSegment(0), makePhotoSegment(1)]
const at = (segment: number, share: number): PhotoPosition => ({
  segmentId: TWO[segment].id,
  share,
})

function makeContext(segments: readonly TrailSegment[], photos: readonly TrailPhoto[]): PhotoDragContext {
  const params = {
    segments,
    durationMs: DURATION_MS,
    timelineParts: DEFAULT_TIMELINE_PARTS,
    travelPacing: 'distance' as const,
  }
  return {
    photos,
    segments,
    schedule: buildPhotoSchedule({
      ...params,
      photos,
    }),
    clock: createRouteClock(params),
    travels: getTrailTimeline(segments, DURATION_MS, DEFAULT_TIMELINE_PARTS).travels,
  }
}

/** Video time at which the point is at `position`, photos included. */
const videoAt = (context: PhotoDragContext, position: PhotoPosition) => toVideoMs(context.schedule, context.clock.positionToContentMs(position)!)

describe('getPhotoBlocks', () => {
  it('gives every placed photo its own stretch of the stop, in playing order', () => {
    const { schedule } = makeContext(ONE, [makePhoto('b', at(0, 0.8)), makePhoto('a', at(0, 0.2), 2), makePhoto('c', at(0, 0.2)), makePhoto('x')])
    const blocks = getPhotoBlocks(schedule)

    expect(blocks.map(block => block.photo.id)).toEqual(['a', 'c', 'b'])
    expect(blocks[1].startMs).toBe(blocks[0].startMs + 2000)
    expect(blocks.map(block => block.durationMs)).toEqual([2000, 3000, 3000])
    expect(blocks[1].startMs).toBe(getPhotoStartMs(schedule, 'c'))
  })
})

describe('getPhotoDropPosition', () => {
  it('turns the time under the pointer into a place on a single route', () => {
    const context = makeContext(ONE, [makePhoto('a', at(0, 0.2))])
    // Past its own stop, so its three seconds are on the way.
    const position = getPhotoDropPosition(context, 'a', videoAt(context, at(0, 0.6)))

    expect(position?.segmentId).toBe(ONE[0].id)
    expect(position?.share).toBeCloseTo(0.6, 2)
  })

  it('stays put over its own stop', () => {
    const context = makeContext(ONE, [makePhoto('a', at(0, 0.2))])

    expect(getPhotoDropPosition(context, 'a', videoAt(context, at(0, 0.2)) + 2900)).toBeNull()
  })

  it('moves to another segment', () => {
    const context = makeContext(TWO, [makePhoto('a', at(0, 0.2))])
    const position = getPhotoDropPosition(context, 'a', videoAt(context, at(1, 0.5)))

    expect(position?.segmentId).toBe(TWO[1].id)
    expect(position?.share).toBeCloseTo(0.5, 2)
  })

  it('takes the intro, a transition and the outro to the nearest end of a route', () => {
    const context = makeContext(TWO, [makePhoto('a', at(0, 0.5))])
    const [first, second] = context.travels
    const drop = (contentMs: number) => getPhotoDropPosition(context, 'a', toVideoMs(context.schedule, contentMs))

    expect(drop(0)).toEqual(at(0, 0))
    expect(drop(first.endMs + 100)).toEqual(at(0, 1))
    expect(drop(second.startMs - 100)).toEqual(at(1, 0))
    expect(drop(DURATION_MS)).toEqual(at(1, 1))
  })

  it('joins a photo it is dropped on or close to', () => {
    const context = makeContext(ONE, [makePhoto('a', at(0, 0.2)), makePhoto('b', at(0, 0.7))])
    const onIt = getPhotoStartMs(context.schedule, 'b')! + 1000

    expect(getPhotoDropPosition(context, 'a', onIt)).toEqual(at(0, 0.7))
    expect(getPhotoDropPosition(context, 'a', videoAt(context, at(0, 0.695)))).toEqual(at(0, 0.7))
  })
})

describe('getPhotoStepPosition', () => {
  it('moves along the route and stops at its end', () => {
    const context = makeContext(ONE, [makePhoto('a', at(0, 0.5))])

    expect(getPhotoStepPosition(context, 'a', 1000)!.share).toBeGreaterThan(0.5)
    expect(getPhotoStepPosition(context, 'a', -1000)!.share).toBeLessThan(0.5)
    expect(getPhotoStepPosition(makeContext(ONE, [makePhoto('a', at(0, 1))]), 'a', 1000)).toBeNull()
  })

  it('gets away from a neighbor it shares a place with instead of joining it again', () => {
    const context = makeContext(ONE, [makePhoto('a', at(0, 0.5)), makePhoto('b', at(0, 0.5))])
    const position = getPhotoStepPosition(context, 'a', 100)

    expect(position!.share).toBeGreaterThan(0.5)
  })

  it('crosses over to the next route', () => {
    const context = makeContext(TWO, [makePhoto('a', at(0, 1))])

    expect(getPhotoStepPosition(context, 'a', 1000)!.segmentId).toBe(TWO[1].id)
  })
})

describe('withPhotoAt', () => {
  it('puts the photo last among those of its new place', () => {
    const photos = [makePhoto('a', at(0, 0.2)), makePhoto('b', at(0, 0.7))]

    expect(withPhotoAt(photos, 'a', at(0, 0.7)).map(photo => [photo.id, photo.position?.share])).toEqual([['b', 0.7], ['a', 0.7]])
    expect(photos[0].position?.share).toBe(0.2)
  })
})

describe('getPhotoResize', () => {
  const photos = [makePhoto('a', at(0, 0.2))]

  it.each([[4.3, 4.5], [0, 1], [30, 10]])('takes %s s to %s s', (asked, seconds) => {
    expect(getPhotoResize(photos, 'a', asked)).toEqual({
      seconds,
      overLimit: false,
    })
  })

  it('says when the stops would be too long, but lets a photo get shorter', () => {
    const many = Array.from({ length: 13 }, (_, i) => makePhoto(`p${i}`, at(0, 0.2), i < 12 ? 10 : 1))

    expect(getPhotoResize(many, 'p12', 1.5).overLimit).toBe(true)
    expect(getPhotoResize(many, 'p0', 9).overLimit).toBe(false)
  })
})

describe('clampToTravels', () => {
  it('keeps a time within a travel', () => {
    const travels = [{
      startMs: 10,
      endMs: 20,
    }, {
      startMs: 40,
      endMs: 50,
    }]

    expect([0, 15, 24, 36, 60].map(ms => clampToTravels(travels, ms))).toEqual([10, 15, 20, 40, 50])
  })
})

describe('layoutPhotoHits', () => {
  it('leaves wide blocks as they are', () => {
    const boxes = [{
      left: 10,
      width: 50,
    }, {
      left: 100,
      width: 40,
    }]

    expect(layoutPhotoHits(boxes, 300, 28)).toEqual(boxes)
  })

  it('spreads short neighbors so that each can be pressed', () => {
    const hits = layoutPhotoHits([0, 1, 2].map(i => ({
      left: 296 + (i * 1),
      width: 1,
    })), 300, 28)

    expect(hits).toEqual([0, 1, 2].map(i => ({
      left: 216 + (i * 28),
      width: 28,
    })))
  })

  it('shares the width when there is not enough of it', () => {
    const hits = layoutPhotoHits(Array.from({ length: 20 }, () => ({
      left: 50,
      width: 2,
    })), 200, 28)

    expect(hits.map(hit => hit.width)).toEqual(Array.from({ length: 20 }, () => 10))
    expect(hits[0].left).toBe(0)
  })
})
