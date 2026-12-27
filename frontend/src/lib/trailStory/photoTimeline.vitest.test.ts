import { describe, expect, it } from 'vitest'
import { makePhoto, makePhotoSegment } from './photoTestData'
import {
  buildPhotoSchedule,
  createRouteClock,
  getPhotoPositionAt,
  getPhotoStartMs,
  toContentMs,
  toVideoMoment,
  toVideoMs,
  toVideoSections,
} from './photoTimeline'
import { computePlaybarSections } from './playbar'
import { getTrailTimeline } from './segments'
import { DEFAULT_TRAIL_STORY_SETTINGS } from './settings'

const DURATION_MS = 60_000
const parts = DEFAULT_TRAIL_STORY_SETTINGS.timelineParts
const one = [makePhotoSegment(0)]
const two = [makePhotoSegment(0), makePhotoSegment(1)]
const params = (segments = one, travelPacing: 'distance' | 'time' = 'distance') => ({
  segments,
  durationMs: DURATION_MS,
  timelineParts: parts,
  travelPacing,
})
const at = (segmentId: string, share: number) => ({
  segmentId,
  share,
})

describe('photo schedule', () => {
  it('is the identity without a placed photo', () => {
    const schedule = buildPhotoSchedule({
      ...params(),
      photos: [makePhoto('a')],
    })

    expect(schedule.durationMs).toBe(DURATION_MS)
    for (const ms of [0, 1234, DURATION_MS]) {
      expect(toContentMs(schedule, ms)).toBe(ms)
      expect(toVideoMs(schedule, ms)).toBe(ms)
      expect(toVideoMoment(schedule, ms).photo).toBeNull()
    }
  })

  it('holds the content still while the photos of one place play in order', () => {
    const schedule = buildPhotoSchedule({
      ...params(),
      photos: [makePhoto('a', at('s0', 0.5), 2), makePhoto('b', at('s0', 0.5), 4)],
    })
    const [stop] = schedule.stops

    expect(schedule.durationMs).toBe(DURATION_MS + 6000)
    for (const [offset, id, elapsedMs] of [[0, 'a', 0], [1999, 'a', 1999], [2000, 'b', 0], [5999, 'b', 3999]] as const) {
      const moment = toVideoMoment(schedule, stop.startMs + offset)
      expect(moment.contentMs).toBe(stop.contentMs)
      expect(moment.photo).toMatchObject({
        photo: { id },
        elapsedMs,
        stopElapsedMs: offset,
      })
    }
    expect(toVideoMoment(schedule, stop.startMs + 6000)).toEqual({
      contentMs: stop.contentMs,
      photo: null,
    })
    expect(toVideoMs(schedule, stop.contentMs)).toBe(stop.startMs)
    expect(toVideoMs(schedule, stop.contentMs, { after: true })).toBe(stop.startMs + 6000)
    expect(toContentMs(schedule, toVideoMs(schedule, stop.contentMs + 500))).toBeCloseTo(stop.contentMs + 500)
    expect(getPhotoStartMs(schedule, 'b')).toBe(stop.startMs + 2000)
  })

  it('orders the stops of several segments and adds up the earlier ones', () => {
    const { travels } = getTrailTimeline(two, DURATION_MS, parts)
    const schedule = buildPhotoSchedule({
      ...params(two),
      photos: [makePhoto('late', at('s1', 1)), makePhoto('early', at('s0', 0))],
    })

    expect(schedule.stops.map(stop => stop.photos[0].id)).toEqual(['early', 'late'])
    expect(schedule.stops[0].startMs).toBeCloseTo(travels[0].startMs)
    expect(schedule.stops[1].contentMs).toBeCloseTo(travels[1].endMs, 0)
    expect(schedule.stops[1].startMs).toBeCloseTo(travels[1].endMs + 3000, 0)
    expect(toContentMs(schedule, schedule.durationMs)).toBeCloseTo(DURATION_MS)
  })
})

describe('route clock', () => {
  it.each(['distance', 'time'] as const)('maps places to moments and back, pacing by %s', (pacing) => {
    const clock = createRouteClock(params(two, pacing))
    for (const position of [at('s0', 0.25), at('s0', 0.8), at('s1', 0.5)]) {
      const back = clock.contentMsToPosition(clock.positionToContentMs(position)!)!
      expect(back.segmentId).toBe(position.segmentId)
      expect(back.share).toBeCloseTo(position.share, 3)
    }
    expect(clock.positionToContentMs(at('gone', 0.5))).toBeNull()
  })

  it('gives the start in the intro, the end before in a transition and the last end after the travel', () => {
    const { travels, transitions } = getTrailTimeline(two, DURATION_MS, parts)
    const clock = createRouteClock(params(two))

    expect(clock.contentMsToPosition(0)).toEqual(at('s0', 0))
    expect(clock.contentMsToPosition((transitions[0].startMs + transitions[0].endMs) / 2)).toEqual(at('s0', 1))
    expect(clock.contentMsToPosition(travels[1].startMs)).toEqual(at('s1', 0))
    expect(clock.contentMsToPosition(DURATION_MS)).toEqual(at('s1', 1))
  })

  it('joins the photos on screen when one is put at the playhead', () => {
    const schedule = buildPhotoSchedule({
      ...params(),
      photos: [makePhoto('a', at('s0', 0.5))],
    })
    const clock = createRouteClock(params())

    expect(getPhotoPositionAt(schedule, clock, schedule.stops[0].startMs + 1000)).toEqual(at('s0', 0.5))
    expect(getPhotoPositionAt(schedule, clock, 0)).toEqual(at('s0', 0))
  })
})

describe('video sections', () => {
  it('stretches the travel by the photos at its ends and keeps the bar whole', () => {
    const sections = computePlaybarSections(DURATION_MS)
    const schedule = buildPhotoSchedule({
      ...params(),
      photos: [makePhoto('a', at('s0', 0)), makePhoto('b', at('s0', 1))],
    })
    const shown = toVideoSections(sections, schedule)
    const travel = (list: typeof sections) => list.find(section => section.id === 'travel')!

    expect(shown[0].endMs).toBeCloseTo(sections[0].endMs)
    expect(travel(shown).endMs - travel(shown).startMs).toBeCloseTo(travel(sections).endMs - travel(sections).startMs + 6000, 0)
    expect(shown[shown.length - 1].endMs).toBe(DURATION_MS + 6000)
    expect(shown.reduce((sum, section) => sum + section.ratio, 0)).toBeCloseTo(1)
  })
})
