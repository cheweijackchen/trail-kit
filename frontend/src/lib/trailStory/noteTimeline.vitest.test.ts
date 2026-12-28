import { describe, expect, it } from 'vitest'
import { getSlowdownRate, NOTE_MAX_LEAD_SECONDS, type NoteSlowdown, type TrailNote } from './notes'
import { getNoteCardAt, getSlowLostMs, NOTE_RAMP_MS } from './noteTimeline'
import type { PhotoPosition, TrailPhoto } from './photos'
import { makeNote, makePhoto, makePhotoSegment } from './photoTestData'
import {
  buildPhotoSchedule,
  createRouteClock,
  getPhotoStartMs,
  type PhotoSchedule,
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
const params = (segments = one) => ({
  segments,
  durationMs: DURATION_MS,
  timelineParts: parts,
  travelPacing: 'distance' as const,
})
const at = (share: number, segmentId = 's0'): PhotoPosition => ({
  segmentId,
  share,
})

interface Options {
  photos?: TrailPhoto[];
  slowdown?: NoteSlowdown;
  leadSeconds?: number;
  segments?: typeof one;
}

function build(notes: TrailNote[], { photos = [], slowdown = 'medium', leadSeconds = 2.5, segments = one }: Options = {}) {
  return buildPhotoSchedule({
    ...params(segments),
    photos,
    notes,
    slowdown,
    leadSeconds,
  })
}

const extraMs = (schedule: PhotoSchedule) => (
  schedule.durationMs - schedule.contentDurationMs - schedule.stops.reduce((sum, stop) => sum + stop.durationMs, 0)
)
const contentAt = (position: PhotoPosition, segments = one) => createRouteClock(params(segments)).positionToContentMs(position)!
const travel = getTrailTimeline(one, DURATION_MS, parts).travels[0]
/** A share whose place is reached `ms` (content) after the start of the travel. */
const shareAfter = (ms: number) => createRouteClock(params()).contentMsToPosition(travel.startMs + ms)!.share
const cardsOf = (schedule: PhotoSchedule) => schedule.cards ?? []
const endOf = (card: { startMs: number; durationMs: number; }) => card.startMs + card.durationMs

/** Every card is at least 2 s, inside a travel, and over no other card and no photo. */
function expectSound(schedule: PhotoSchedule, segments = one) {
  const cards = cardsOf(schedule)
  const travels = toVideoTravels(schedule, segments)
  cards.forEach((card, i) => {
    expect(card.durationMs).toBeGreaterThanOrEqual(2000 - 1e-6)
    if (i) {
      expect(card.startMs).toBeGreaterThanOrEqual(endOf(cards[i - 1]) - 1e-3)
    }
    for (const stop of schedule.stops) {
      const apart = endOf(card) <= stop.startMs + 1e-3 || card.startMs >= stop.startMs + stop.durationMs - 1e-3
      expect(apart).toBe(true)
    }
    expect(travels.some(({ startMs, endMs }) => card.startMs >= startMs - 1e-3 && endOf(card) <= endMs + 1e-3)).toBe(true)
  })
}

/** Two cards of one travel either touch or are 1 s apart, but for those that run into the photo of their own place. */
function expectJoined(schedule: PhotoSchedule, segments = one) {
  const cards = cardsOf(schedule)
  const travels = toVideoTravels(schedule, segments)
  const samePlace = (a: PhotoPosition, b: PhotoPosition) => a.segmentId === b.segmentId && a.share === b.share
  cards.slice(1).forEach((card, i) => {
    const gapMs = card.startMs - endOf(cards[i])
    const sameTravel = travels.some(({ startMs, endMs }) => cards[i].startMs >= startMs - 1e-3 && endOf(card) <= endMs + 1e-3)
    const apart = schedule.stops.some(stop => stop.startMs >= endOf(cards[i]) - 1e-3 && stop.startMs <= card.startMs + 1e-3)
    // The cards of its place that follow without a break.
    let last = i + 1
    while (
      last + 1 < cards.length && samePlace(cards[last + 1].note.position!, card.note.position!)
      && cards[last + 1].startMs - endOf(cards[last]) < 1e-3
    ) {
      last++
    }
    const intoPhoto = !samePlace(cards[i].note.position!, card.note.position!) && schedule.stops.some(stop => (
      samePlace(stop.position, card.note.position!) && Math.abs(endOf(cards[last]) - stop.startMs) < 1e-3
    ))
    if (sameTravel && !apart && !intoPhoto) {
      expect(gapMs < 1e-3 || gapMs >= 1000 - 1e-3).toBe(true)
    }
  })
}

/** The cards come in route order, those of one place in the order of the list. */
function expectRouteOrder(schedule: PhotoSchedule, notes: readonly TrailNote[]) {
  const shown = cardsOf(schedule).map(card => card.note.id)
  expect(shown).toEqual(inRouteOrder(notes).map(note => note.id).filter(id => shown.includes(id)))
}

function inRouteOrder(notes: readonly TrailNote[]) {
  return [...notes].sort((a, b) => (
    a.position!.segmentId.localeCompare(b.position!.segmentId) || a.position!.share - b.position!.share
  ))
}

/** No card comes up more than 15 s before the point gets to its place, or to the photo there. */
function expectWithinLead(schedule: PhotoSchedule, segments = one) {
  for (const card of cardsOf(schedule)) {
    const position = card.note.position!
    const stop = schedule.stops.find(item => item.position.segmentId === position.segmentId && item.position.share === position.share)
    const arrivalMs = stop?.startMs ?? toVideoMs(schedule, contentAt(position, segments))
    expect(arrivalMs - card.startMs).toBeLessThanOrEqual((NOTE_MAX_LEAD_SECONDS * 1000) + 1e-3)
  }
}

/** A start this close to the longest lead is at it: near a standstill the video runs 50 ms for 1 ms of content. */
const AT_LEAD_MS = 0.1

/**
 * With a card at its longest lead, a longer one before it would slow the point further: time may then stay unused.
 * A shortened card has no time left beside it that it could use: it is cut by a card of another place that comes up on
 * time or later, or it is in a run of touching cards from the longest lead (or the start) to the end of its stretch.
 */
function expectNoTimeWasted(schedule: PhotoSchedule, { segments = one, leadSeconds = 2.5 }: Options = {}) {
  const cards = cardsOf(schedule)
  const placeMs = (position: PhotoPosition) => toVideoMs(schedule, contentAt(position, segments))
  const isSamePlace = (a: PhotoPosition, b: PhotoPosition) => a.segmentId === b.segmentId && a.share === b.share
  const stopOf = (note: TrailNote) => schedule.stops.find(({ position }) => isSamePlace(position, note.position!))
  const edges = [
    ...toVideoTravels(schedule, segments).flatMap(({ startMs, endMs }) => [startMs, endMs]),
    ...schedule.stops.flatMap(({ startMs, durationMs }) => [startMs, startMs + durationMs]),
  ]
  const isEdge = (ms: number) => edges.some(edge => Math.abs(edge - ms) < 1e-2)
  const touches = (i: number) => i >= 0 && i + 1 < cards.length && Math.abs(cards[i + 1].startMs - endOf(cards[i])) < 1e-2 && !isEdge(endOf(cards[i]))
  // Cards come up on time as seen from those before: the slowdown of a later one can still delay the point.
  const isOnTime = ({ note, startMs }: typeof cards[number]) => {
    const ownEndMs = endOf(cards.findLast(card => isSamePlace(card.note.position!, note.position!))!)
    const slows = (schedule.slows ?? []).filter(zone => zone.startMs < ownEndMs - 1e-2).map((zone) => {
      const durationMs = Math.min(zone.durationMs, ownEndMs - zone.startMs)
      const cut = {
        ...zone,
        durationMs,
        releaseMs: durationMs < zone.durationMs ? NOTE_RAMP_MS : zone.releaseMs,
      }
      return {
        ...cut,
        extraMs: getSlowLostMs(cut, durationMs),
      }
    })
    const arrivalMs = toVideoMs({
      ...schedule,
      slows,
    }, contentAt(note.position!, segments))
    return !!stopOf(note) || arrivalMs - startMs <= (Math.min(leadSeconds, note.seconds - 0.5) * 1000) + 1e-2
  }
  const isAtLead = ({ note, startMs }: typeof cards[number]) => (
    Math.abs((stopOf(note)?.startMs ?? placeMs(note.position!)) - startMs - (NOTE_MAX_LEAD_SECONDS * 1000)) < AT_LEAD_MS
  )
  const leadBound = cards.some(card => card.note.pacing === 'slow') && cards.some(isAtLead)
  cards.forEach((card, i) => {
    if (card.durationMs >= (card.note.seconds * 1000) - 1e-2) {
      return
    }
    const isShared = cards.filter(({ note }) => isSamePlace(note.position!, card.note.position!)).length > 1
    if (!isShared && touches(i) && isOnTime(cards[i + 1])) {
      return
    }
    let last = i
    while (touches(last)) {
      last++
    }
    expect(isEdge(endOf(cards[last])) || leadBound, `${card.note.id}: time left behind it`).toBe(true)
    let first = i
    const isHeld = (held: typeof cards[number]) => isEdge(held.startMs) || isAtLead(held)
    while (!isHeld(cards[first]) && touches(first - 1)) {
      first--
    }
    expect(isHeld(cards[first]) || leadBound, `${card.note.id}: time left before it`).toBe(true)
  })
}

/** Jumping to the start of a card never lands on a photo. */
function expectCardsClearOfPhotos(schedule: PhotoSchedule) {
  for (const card of cardsOf(schedule)) {
    expect(toVideoMoment(schedule, card.startMs).photo).toBeNull()
  }
}

/** The content goes on from where it stood, also at the very moment a stop ends. */
function expectStopEndsToConvertBack(schedule: PhotoSchedule) {
  for (const stop of schedule.stops) {
    const videoMs = stop.startMs + stop.durationMs
    expect(Math.abs(toVideoMs(schedule, toContentMs(schedule, videoMs), { after: true }) - videoMs)).toBeLessThan(1)
  }
}

function toVideoTravels(schedule: PhotoSchedule, segments: typeof one) {
  return getTrailTimeline(segments, DURATION_MS, parts).travels.map(({ startMs, endMs }) => ({
    startMs: toVideoMs(schedule, startMs),
    endMs: toVideoMs(schedule, endMs, { after: true }),
  }))
}

describe('slowing down', () => {
  it.each([['gentle', 0.3], ['mild', 0.2], ['light', 0.1], ['medium', 0.05], ['strong', 0.02]] as const)('%s slows to %d', (slowdown, rate) => {
    expect(getSlowdownRate(slowdown)).toBe(rate)
  })

  it('adds 3.8 s for one note shown 5 s at the medium slowdown, with the place passed 2.5 s in', () => {
    const schedule = build([makeNote('a', at(0.5))])
    const [card] = cardsOf(schedule)

    expect(card.durationMs).toBeCloseTo(5000)
    expect(extraMs(schedule)).toBeCloseTo(3800)
    expect(toVideoMs(schedule, contentAt(at(0.5))) - card.startMs).toBeCloseTo(2500, 3)
    expect(schedule.slows).toHaveLength(1)
    expect(schedule.slows![0]).toMatchObject({
      startMs: card.startMs,
      durationMs: card.durationMs,
    })
    // One second down, three at the slow speed, one up.
    const speed = (ms: number) => (toContentMs(schedule, card.startMs + ms + 1) - toContentMs(schedule, card.startMs + ms)) / 1
    expect(speed(-100)).toBeCloseTo(1)
    expect(speed(500)).toBeCloseTo(0.525, 2)
    expect(speed(2500)).toBeCloseTo(0.05)
    expect(speed(5100)).toBeCloseTo(1)
    expect(getNoteCardAt(schedule, card.startMs + 100)?.note.id).toBe('a')
    expect(getNoteCardAt(schedule, endOf(card) + 1)).toBeNull()
  })

  it('does not change the length for a note passed at full speed', () => {
    const schedule = build([makeNote('a', at(0.5), { pacing: 'pass' })])

    expect(schedule.durationMs).toBe(DURATION_MS)
    expect(cardsOf(schedule)[0].startMs).toBeCloseTo(contentAt(at(0.5)) - 2500, 3)
    expect(schedule.slows).toEqual([])
  })

  it('takes a lead of at most the display time less half a second', () => {
    const schedule = build([makeNote('a', at(0.5), {
      seconds: 3,
      pacing: 'pass',
    })], { leadSeconds: 5 })

    expect(cardsOf(schedule)[0].startMs).toBeCloseTo(contentAt(at(0.5)) - 2500, 3)
  })

  it('stays slow across two cards that touch', () => {
    const schedule = build([makeNote('a', at(0.5)), makeNote('b', at(0.5))])
    const [a, b] = cardsOf(schedule)

    expect(b.startMs).toBeCloseTo(endOf(a), 3)
    expect(schedule.slows).toHaveLength(1)
    expect(schedule.slows![0].durationMs).toBeCloseTo(10_000)
    expect(extraMs(schedule)).toBeCloseTo(0.95 * 9000)
  })

  it('brings a card less than a second behind right after the one before', () => {
    // 3.5 s of content apart passing at full speed: 5 s cards would leave no gap, 3 s ones half a second.
    const notes = [0, 3500].map((ms, i) => makeNote(`n${i}`, at(shareAfter(20_000 + ms)), {
      seconds: 3,
      pacing: 'pass',
    }))
    const [a, b] = cardsOf(build(notes))

    expect(b.startMs).toBeCloseTo(endOf(a), 3)
  })

  it('takes the earlier card away when the next one comes, but not before 2 s', () => {
    const notes = (gapMs: number) => [0, gapMs].map((ms, i) => makeNote(`n${i}`, at(shareAfter(20_000 + ms)), { pacing: 'pass' }))
    const [a, b] = cardsOf(build(notes(3000)))

    expect(a.durationMs).toBeCloseTo(3000, 0)
    expect(b.startMs).toBeCloseTo(endOf(a), 3)
    expect(b.durationMs).toBeCloseTo(5000)

    const [c, d] = cardsOf(build(notes(1000)))
    expect(c.durationMs).toBeCloseTo(2000)
    expect(d.startMs).toBeCloseTo(c.startMs + 2000, 3)
  })

  it('plays the notes of one place one after another, each in full and in order', () => {
    const notes = ['a', 'b', 'c'].map(id => makeNote(id, at(0.5), { seconds: 4 }))
    const schedule = build(notes)

    expect(cardsOf(schedule).map(card => card.note.id)).toEqual(['a', 'b', 'c'])
    expect(cardsOf(schedule).map(card => card.durationMs)).toEqual([4000, 4000, 4000])
    expectSound(schedule)
  })

  it('moves the notes of one place at the end earlier so that each plays in full', () => {
    const schedule = build([makeNote('a', at(1)), makeNote('b', at(1))])

    expect(cardsOf(schedule).map(card => card.durationMs)).toEqual([5000, 5000])
    expect(endOf(cardsOf(schedule)[1])).toBeCloseTo(toVideoMs(schedule, travel.endMs), 3)
    expectSound(schedule)
  })
})

describe('crowded places', () => {
  /** A note passed at full speed, its place reached `ms` (content) into the travel. */
  const passing = (id: string, ms: number) => makeNote(id, at(shareAfter(ms)), { pacing: 'pass' })
  const travelMs = travel.endMs - travel.startMs

  it('lets the notes of one place play in full and delays the one after', () => {
    const shared = at(shareAfter(20_000))
    const schedule = build([
      makeNote('a', shared, { pacing: 'pass' }),
      makeNote('b', shared, { pacing: 'pass' }),
      passing('c', 23_000),
    ])
    const [a, b, c] = cardsOf(schedule)

    expect([a.durationMs, b.durationMs, c.durationMs]).toEqual([5000, 5000, 5000])
    expect(c.startMs).toBeCloseTo(endOf(b), 3)
    expectSound(schedule)
  })

  it('pushes the earlier cards back when the last one has no room behind them', () => {
    const schedule = build([
      passing('a', travelMs - 1200),
      passing('b', travelMs - 600),
      makeNote('c', at(1), { pacing: 'pass' }),
    ])

    expect(cardsOf(schedule).map(card => card.note.id)).toEqual(['a', 'b', 'c'])
    expect(schedule.hiddenNoteIds).toEqual([])
    expectSound(schedule)
    expectJoined(schedule)
  })
})

describe('a place with a photo', () => {
  const passing = (id: string, ms: number) => makeNote(id, at(shareAfter(ms)), { pacing: 'pass' })
  const photoAt = (ms: number) => [makePhoto('p', at(shareAfter(ms)))]

  it('still keeps a note of the place whole after the photo split the group', () => {
    const notes = [passing('a', 3000), passing('b', 3000), passing('c', 4000)]
    const schedule = build(notes, { photos: photoAt(3000) })
    const [, b, c] = cardsOf(schedule)

    expect(b.durationMs).toBeCloseTo(5000)
    expect(c.startMs).toBeCloseTo(endOf(b), 3)
    expectSound(schedule)
  })

  it('sends a note after the photo rather than shortening the one before it', () => {
    const schedule = build([passing('a', 5000), passing('b', 5000)], { photos: photoAt(5000) })
    const [a, b] = cardsOf(schedule)
    const [stop] = schedule.stops

    // The share of a place is only so exact.
    expect(a.durationMs).toBeCloseTo(5000, 0)
    expect(b.durationMs).toBe(5000)
    expect(endOf(a)).toBeCloseTo(stop.startMs, 3)
    expect(b.startMs).toBeCloseTo(stop.startMs + stop.durationMs, 3)
    expectSound(schedule)
  })

  it('keeps a note before the photo, shortened, when there is no room after it', () => {
    const travelMs = travel.endMs - travel.startMs
    const notes = ['a', 'b'].map(id => makeNote(id, at(1), { pacing: 'pass' }))
    const schedule = build(notes, { photos: [makePhoto('p', at(1))] })

    expect(cardsOf(schedule)).toHaveLength(2)
    expect(travelMs).toBeGreaterThan(10_000)
    expectSound(schedule)
  })
})

describe('all the time there is', () => {
  const travelMs = travel.endMs - travel.startMs
  const atEnd = (count: number, fields: Partial<TrailNote>) => Array.from({ length: count }, (_, i) => makeNote(`n${i}`, at(1), fields))
  const shownMs = (schedule: PhotoSchedule) => cardsOf(schedule).map(card => card.durationMs)
  const expectShown = (schedule: PhotoSchedule, expected: readonly number[]) => {
    expect(schedule.hiddenNoteIds).toEqual([])
    expect(shownMs(schedule)).toHaveLength(expected.length)
    // The share of a place is only so exact.
    expected.forEach((ms, i) => expect(Math.abs(shownMs(schedule)[i] - ms)).toBeLessThan(1))
    expectSound(schedule)
    expectWithinLead(schedule)
    expectNoTimeWasted(schedule)
  }

  it.each(['pass', 'slow'] as const)('shares out the 15 s before the end between 2 notes of 10 s (%s)', (pacing) => {
    const schedule = build(atEnd(2, {
      seconds: 10,
      pacing,
    }))

    expectShown(schedule, [10_000, 5000])
    expect(toVideoMs(schedule, travel.endMs) - cardsOf(schedule)[0].startMs - 15_000).toBeCloseTo(0, 0)
  })

  it.each([
    ['slowing down', 'slow', false],
    ['at full speed', 'pass', false],
    ['at a photo, slowing down', 'slow', true],
    ['at a photo, at full speed', 'pass', true],
  ] as const)('plays the first of 4 notes of 5 s at the end in full, 2 s for the last: %s', (_, pacing, hasPhoto) => {
    expectShown(build(atEnd(4, { pacing }), { photos: hasPhoto ? [makePhoto('p', at(1))] : [] }), [5000, 5000, 3000, 2000])
  })

  it('plays three places close to the end in full', () => {
    const schedule = build([1200, 600, 0].map((ms, i) => makeNote(`n${i}`, at(shareAfter(travelMs - ms)), { pacing: 'pass' })))

    expectShown(schedule, [5000, 5000, 5000])
  })

  it('starts the first of 30 notes of 10 s at the end 15 s ahead', () => {
    const schedule = build(atEnd(30, { seconds: 10 }))

    expect(shownMs(schedule)).toHaveLength(7)
    expect(Math.abs(shownMs(schedule)[0] - 3000)).toBeLessThan(1)
    expect(schedule.hiddenNoteIds).toHaveLength(23)
    expect(toVideoMs(schedule, travel.endMs) - cardsOf(schedule)[0].startMs - 15_000).toBeCloseTo(0, 0)
    expectNoTimeWasted(schedule)
  })

  it('keeps a first note of 2 s or more before the photo, shortened, and the others after it', () => {
    const place = at(shareAfter(3000))
    const schedule = build(['a', 'b'].map(id => makeNote(id, place, { pacing: 'pass' })), { photos: [makePhoto('p', place)] })

    expectShown(schedule, [3000, 5000])
    expect(endOf(cardsOf(schedule)[0])).toBeCloseTo(schedule.stops[0].startMs, 3)
    expect(cardsOf(schedule)[1].startMs).toBeCloseTo(schedule.stops[0].startMs + 3000, 3)
  })

  it('takes less than 10 ms for 30 notes and 30 photos', () => {
    const spread = Array.from({ length: 30 }, (_, i) => at((i + 0.5) / 30))
    const layouts = [
      [spread, spread],
      [spread, Array.from({ length: 30 }, () => at(1))],
      [spread.map(({ share }) => at(share * 0.3)), Array.from({ length: 30 }, () => at(0.9))],
      [Array.from({ length: 30 }, () => at(1)), Array.from({ length: 30 }, () => at(1))],
      [Array.from({ length: 30 }, () => at(0)), spread.map(({ share }) => at(0.7 + (share * 0.3)))],
      [Array.from({ length: 30 }, () => at(0)), spread.map(({ share }) => at(0.95 + (share * 0.05)))],
    ]
    for (const [photoPlaces, notePlaces] of layouts) {
      const photos = photoPlaces.map((place, i) => makePhoto(`p${i}`, place))
      const notes = notePlaces.map((place, i) => makeNote(`n${i}`, place, { seconds: 3 + (i % 8) }))
      const times = Array.from({ length: 12 }, () => {
        const startMs = performance.now()
        build(notes, { photos })
        return performance.now() - startMs
      })
      // The fastest: how busy the machine is does not count.
      expect(Math.min(...times)).toBeLessThan(10)
    }
  })
})

describe('the longest lead', () => {
  it('brings no card more than 15 s ahead of its place, and hides what does not fit', () => {
    const notes = Array.from({ length: 12 }, (_, i) => makeNote(`n${i}`, at(1), { pacing: 'pass' }))
    const schedule = build(notes)

    expect(cardsOf(schedule).length).toBeGreaterThanOrEqual(7)
    expect(schedule.hiddenNoteIds!.length).toBeGreaterThan(0)
    expectWithinLead(schedule)
    expectSound(schedule)
  })

  it('counts to the photo of the place', () => {
    const notes = Array.from({ length: 6 }, (_, i) => makeNote(`n${i}`, at(0.5), { pacing: 'pass' }))
    const schedule = build(notes, { photos: [makePhoto('p', at(0.5))] })

    expect(cardsOf(schedule)).toHaveLength(6)
    expectWithinLead(schedule)
    expectSound(schedule)
  })
})

describe('the end of a photo', () => {
  it('leaves no card starting inside the photo before it', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed)
      const places = Array.from({ length: 3 }, () => at(next()))
      const notes = places.map((place, i) => makeNote(`n${i}`, place))
      const photos = places.map((place, i) => makePhoto(`p${i}`, place, 1 + (Math.floor(next() * 19) / 2)))
      expectCardsClearOfPhotos(build(notes, { photos }))
    }
  })

  it('converts back at the very moment the photo ends, without any note', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed)
      const photos = Array.from({ length: 6 }, (_, i) => makePhoto(`p${i}`, at(next()), 1 + (Math.floor(next() * 19) / 2)))
      expectStopEndsToConvertBack(build([], { photos }))
    }
  })
})

describe('notes and photos', () => {
  const photos = [makePhoto('p', at(0.5))]

  it('plays the card up to the arrival at a photo of the same place, adding 4.275 s', () => {
    const schedule = build([makeNote('a', at(0.5))], { photos })
    const [card] = cardsOf(schedule)

    expect(card.durationMs).toBeCloseTo(5000)
    expect(endOf(card)).toBeCloseTo(getPhotoStartMs(schedule, 'p')!, 3)
    expect(extraMs(schedule)).toBeCloseTo(4275)
    // Full speed again once the photo has gone.
    const after = schedule.stops[0].startMs + 3000
    expect(toContentMs(schedule, after + 100) - toContentMs(schedule, after)).toBeCloseTo(100)
    expectSound(schedule)
  })

  it('shows the card after the photo when there are less than 2 s before it', () => {
    const schedule = build([makeNote('a', at(0))], { photos: [makePhoto('p', at(0))] })
    const [card] = cardsOf(schedule)

    expect(card.startMs).toBeCloseTo(schedule.stops[0].startMs + 3000, 3)
    expect(card.durationMs).toBeCloseTo(5000)
    expect(extraMs(schedule)).toBeCloseTo(3800)
    expectSound(schedule)
  })

  it.each([
    ['before', -1000],
    ['after', 1000],
  ] as const)('moves a card of another place %s the photo it would overlap', (side, offsetMs) => {
    const photoMs = contentAt(at(0.5)) - travel.startMs
    const schedule = build([makeNote('a', at(shareAfter(photoMs + offsetMs)), { pacing: 'pass' })], { photos })
    const [card] = cardsOf(schedule)

    expect(card.durationMs).toBeCloseTo(5000)
    if (side === 'before') {
      expect(endOf(card)).toBeCloseTo(schedule.stops[0].startMs, 3)
    } else {
      expect(card.startMs).toBeCloseTo(schedule.stops[0].startMs + 3000, 3)
    }
    expectSound(schedule)
  })
})

describe('the ends of a segment', () => {
  it('moves the card later at the start and earlier at the end', () => {
    const first = build([makeNote('a', at(0))])
    expect(cardsOf(first)[0].startMs).toBeCloseTo(travel.startMs, 3)
    expect(cardsOf(first)[0].durationMs).toBeCloseTo(5000)

    const last = build([makeNote('a', at(1))])
    expect(cardsOf(last)[0].durationMs).toBeCloseTo(5000)
    expect(endOf(cardsOf(last)[0])).toBeCloseTo(toVideoMs(last, travel.endMs), 3)
    expectSound(last)
  })

  it('keeps every card in the travel of its own segment', () => {
    const { travels } = getTrailTimeline(two, DURATION_MS, parts)
    const schedule = build([makeNote('late', at(0, 's1')), makeNote('early', at(1, 's0'))], { segments: two })
    const [early, late] = cardsOf(schedule)

    expect([early.note.id, late.note.id]).toEqual(['early', 'late'])
    expect(endOf(early)).toBeCloseTo(toVideoMs(schedule, travels[0].endMs), 3)
    expect(late.startMs).toBeCloseTo(toVideoMs(schedule, travels[1].startMs), 3)
    expect(extraMs(schedule)).toBeCloseTo(7600)
    expectSound(schedule, two)
  })
})

describe('too many notes', () => {
  it('leaves out, in order, those that cannot have 2 s, and does not slow for them', () => {
    const notes = Array.from({ length: 30 }, (_, i) => makeNote(`n${i}`, at(0.5), {
      seconds: 3,
      pacing: 'pass',
    }))
    const schedule = build(notes)
    const shown = cardsOf(schedule).map(card => card.note.id)

    expect(shown.length).toBeGreaterThan(0)
    expect(schedule.hiddenNoteIds!.length).toBeGreaterThan(0)
    expect([...shown, ...schedule.hiddenNoteIds!]).toEqual(notes.map(note => note.id))
    expect(extraMs(schedule)).toBeLessThanOrEqual(0.7 * cardsOf(schedule).reduce((sum, card) => sum + card.durationMs, 0))
    expectSound(schedule)
  })

  it('ignores notes without a place or on a segment that is gone', () => {
    const schedule = build([makeNote('a'), makeNote('b', at(0.5, 'gone'))])

    expect(schedule.durationMs).toBe(DURATION_MS)
    expect(cardsOf(schedule)).toEqual([])
    expect(schedule.hiddenNoteIds ?? []).toEqual([])
  })
})

describe('video time', () => {
  const layouts: number[][] = [
    [0.5],
    [0, 1],
    [0.2, 0.21, 0.22],
    [0.5, 0.5, 0.5],
    [0.1, 0.4, 0.45, 0.9, 1],
  ]

  it.each(layouts.map(shares => ({ shares })))('rises with content time and converts back within 1 ms for notes at $shares', ({ shares }) => {
    for (const slowdown of ['gentle', 'mild', 'light', 'medium', 'strong'] as const) {
      const schedule = build(shares.map((share, i) => makeNote(`n${i}`, at(share))), {
        slowdown,
        photos: [makePhoto('p', at(0.45))],
      })
      let previous = -1
      for (let videoMs = 0; videoMs <= schedule.durationMs; videoMs += 37) {
        const { contentMs, photo } = toVideoMoment(schedule, videoMs)
        expect(contentMs).toBeGreaterThanOrEqual(previous)
        previous = contentMs
        if (!photo) {
          expect(Math.abs(toVideoMs(schedule, contentMs, { after: true }) - videoMs)).toBeLessThan(1)
        }
      }
      for (let contentMs = 0; contentMs <= DURATION_MS; contentMs += 41) {
        expect(Math.abs(toContentMs(schedule, toVideoMs(schedule, contentMs, { after: true })) - contentMs)).toBeLessThan(1)
      }
      expect(toContentMs(schedule, schedule.durationMs)).toBeCloseTo(DURATION_MS)
    }
  })

  it('stretches the travel in the playbar by the slowdowns alone', () => {
    const sections = computePlaybarSections(DURATION_MS)
    const schedule = build([makeNote('a', at(0.5))])
    const shown = toVideoSections(sections, schedule)

    expect(shown[shown.length - 1].endMs).toBeCloseTo(DURATION_MS + 3800)
    expect(shown.reduce((sum, section) => sum + section.ratio, 0)).toBeCloseTo(1)
  })
})

/** mulberry32: the same numbers every run. */
function random(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

describe('random notes and photos', () => {
  it.each(Array.from({ length: 200 }, (_, i) => i + 1))('stays within the rules for seed %d', (seed) => {
    const next = random(seed)
    const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]
    const segments = next() < 0.5 ? one : two
    const places = Array.from({ length: 1 + Math.floor(next() * 8) }, () => at(
      pick([0, 1, next(), next(), next() * 0.05]),
      pick(segments).id,
    ))
    const notes = Array.from({ length: 1 + Math.floor(next() * 30) }, (_, i) => makeNote(`n${i}`, pick(places), {
      seconds: 3 + (Math.floor(next() * 15) / 2),
      pacing: next() < 0.7 ? 'slow' : 'pass',
    }))
    const photos = Array.from({ length: Math.floor(next() * 6) }, (_, i) => makePhoto(`p${i}`, pick(places), 1 + Math.floor(next() * 5)))
    const slowdown = pick(['gentle', 'mild', 'light', 'medium', 'strong'] as const)
    const leadSeconds = Math.floor(next() * 11) / 2
    const schedule = build(notes, {
      photos,
      slowdown,
      segments,
      leadSeconds,
    })
    const reserved = notes.reduce((sum, note) => sum + (note.pacing === 'slow' ? (1 - getSlowdownRate(slowdown)) * note.seconds * 1000 : 0), 0)

    expect(extraMs(schedule)).toBeLessThanOrEqual(reserved + 1e-3)
    expect(cardsOf(schedule).length + (schedule.hiddenNoteIds?.length ?? 0)).toBe(notes.length)
    for (const card of cardsOf(schedule)) {
      expect(card.durationMs).toBeLessThanOrEqual((card.note.seconds * 1000) + 1e-6)
    }
    expectSound(schedule, segments)
    expectJoined(schedule, segments)
    expectRouteOrder(schedule, notes)
    expectWithinLead(schedule, segments)
    expectNoTimeWasted(schedule, {
      segments,
      leadSeconds,
    })
    expectCardsClearOfPhotos(schedule)
    expectStopEndsToConvertBack(schedule)
    for (let contentMs = 0; contentMs <= DURATION_MS; contentMs += 997) {
      expect(Math.abs(toContentMs(schedule, toVideoMs(schedule, contentMs, { after: true })) - contentMs)).toBeLessThan(1)
    }
  })
})

describe('random notes with room', () => {
  it.each(Array.from({ length: 300 }, (_, i) => i + 1))('plays places in full and hides nothing for seed %d', (seed) => {
    const next = random(seed)
    const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]
    const places = Array.from({ length: 1 + Math.floor(next() * 6) }, () => at(pick([0, 1, next(), 0.95 + (next() * 0.05), next() * 0.05])))
    // Short enough for all of them in full, or only long enough for 2 s each.
    const inFull = next() < 0.6
    const notes = Array.from({ length: 1 + Math.floor(next() * (inFull ? 10 : 25)) }, (_, i) => makeNote(`n${i}`, pick(places), {
      seconds: inFull ? 3 + (Math.floor(next() * 5) / 2) : 3 + (Math.floor(next() * 15) / 2),
      pacing: next() < 0.5 ? 'slow' : 'pass',
    }))
    const schedule = build(notes, { leadSeconds: Math.floor(next() * 11) / 2 })
    const totalMs = notes.reduce((sum, note) => sum + (note.seconds * 1000), 0)

    // All of them fit behind one another within the longest lead of any.
    if (notes.length * 2000 <= NOTE_MAX_LEAD_SECONDS * 1000) {
      expect(schedule.hiddenNoteIds).toEqual([])
    }
    expectRouteOrder(schedule, notes)
    expectWithinLead(schedule)
    if (totalMs <= NOTE_MAX_LEAD_SECONDS * 1000) {
      for (const card of cardsOf(schedule)) {
        if (notes.filter(note => note.position!.share === card.note.position!.share).length > 1) {
          expect(card.durationMs).toBeCloseTo(card.note.seconds * 1000, 3)
        }
      }
    }
    expectSound(schedule)
    expectJoined(schedule)
  })
})

describe('random notes added one at a time', () => {
  it.each(Array.from({ length: 100 }, (_, i) => i + 1))('never hides one already shown for seed %d', (seed) => {
    const next = random(seed)
    const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]
    const places = Array.from({ length: 1 + Math.floor(next() * 6) }, () => at(pick([0, 1, next(), next(), 0.9 + (next() * 0.1)])))
    const notes = inRouteOrder(Array.from({ length: 2 + Math.floor(next() * 18) }, (_, i) => makeNote(`n${i}`, pick(places), {
      seconds: 3 + (Math.floor(next() * 15) / 2),
      pacing: next() < 0.7 ? 'slow' : 'pass',
    })))
    const photos = Array.from({ length: Math.floor(next() * 4) }, (_, i) => makePhoto(`p${i}`, pick(places)))
    let shown: string[] = []
    for (let count = 1; count <= notes.length; count++) {
      const ids = cardsOf(build(notes.slice(0, count), { photos })).map(card => card.note.id)
      expect(ids).toEqual(expect.arrayContaining(shown))
      shown = ids
    }
  })
})

describe('random notes around a photo with room', () => {
  it.each(Array.from({ length: 200 }, (_, i) => i + 1))('plays its place in full and hides nothing for seed %d', (seed) => {
    const next = random(seed)
    const place = at(0.4 + (next() * 0.2))
    const make = (id: string, position: PhotoPosition) => makeNote(id, position, {
      seconds: 3 + (Math.floor(next() * 5) / 2),
      pacing: next() < 0.5 ? 'slow' : 'pass',
    })
    const shared = Array.from({ length: 1 + Math.floor(next() * 3) }, (_, i) => make(`s${i}`, place))
    const others = Array.from({ length: Math.floor(next() * 3) }, (_, i) => make(`o${i}`, at(next())))
    const schedule = build([...shared, ...others], {
      photos: [makePhoto('p', place)],
      leadSeconds: Math.floor(next() * 11) / 2,
    })

    expect(schedule.hiddenNoteIds).toEqual([])
    for (const card of cardsOf(schedule).filter(item => shared.length > 1 && item.note.position!.share === place.share)) {
      expect(card.durationMs).toBeCloseTo(card.note.seconds * 1000, 3)
    }
    expectSound(schedule)
    expectJoined(schedule)
    expectWithinLead(schedule)
  })
})

describe('random crowds', () => {
  it.each(Array.from({ length: 600 }, (_, i) => i + 1))('wastes no time for seed %d', (seed) => {
    const next = random(seed)
    const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]
    const segments = next() < 0.5 ? one : two
    // Close to each other: at an end, or around one place.
    const middle = pick([0, 1, next()])
    const places = Array.from({ length: 1 + Math.floor(next() * 7) }, () => at(
      Math.min(1, Math.max(0, middle + ((next() - 0.5) * pick([0, 0.05, 0.3])))),
      pick(segments).id,
    ))
    const notes = Array.from({ length: 1 + Math.floor(next() * 14) }, (_, i) => makeNote(`n${i}`, pick(places), {
      seconds: 3 + (Math.floor(next() * 15) / 2),
      pacing: next() < 0.5 ? 'slow' : 'pass',
    }))
    const options = {
      photos: Array.from({ length: Math.floor(next() * 3) }, (_, i) => makePhoto(`p${i}`, pick(places))),
      slowdown: pick(['gentle', 'mild', 'light', 'medium', 'strong'] as const),
      leadSeconds: Math.floor(next() * 11) / 2,
      segments,
    }
    const schedule = build(notes, options)

    expect(cardsOf(schedule).length + schedule.hiddenNoteIds!.length).toBe(notes.length)
    expectSound(schedule, segments)
    expectJoined(schedule, segments)
    expectRouteOrder(schedule, notes)
    expectWithinLead(schedule, segments)
    expectNoTimeWasted(schedule, options)
    expectCardsClearOfPhotos(schedule)
  })
})

describe('notes without all their texts', () => {
  const blank = makeNote('blank', at(0.5), {
    title: '',
    icon: 'tent',
  })

  it('gives a note without text no card, no slowdown and no time', () => {
    const schedule = build([blank])
    expect(schedule.cards ?? []).toEqual([])
    expect(schedule.slows ?? []).toEqual([])
    expect(schedule.hiddenNoteIds ?? []).toEqual([])
    expect(schedule.durationMs).toBe(DURATION_MS)
    expect(toContentMs(schedule, 12_345)).toBe(12_345)
  })

  it('leaves the others as they are without it', () => {
    const other = makeNote('other', at(0.5))
    const [alone, both] = [build([other]), build([blank, other])]
    expect(both).toEqual(alone)
  })

  it.each(['subtitle', 'description'] as const)('gives a note with only a %s its card', (field) => {
    const schedule = build([makeNote('a', at(0.5), {
      title: '',
      [field]: 'Water',
    })])
    expect(schedule.cards!.map(card => card.note.id)).toEqual(['a'])
    expect(schedule.durationMs).toBeGreaterThan(DURATION_MS)
  })
})
