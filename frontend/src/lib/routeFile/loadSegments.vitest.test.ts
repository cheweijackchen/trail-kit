import { zipSync } from 'fflate'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MAX_FILE_SIZE_IN_BYTES } from '@/constants/fitData'
import { loadTrailRoute } from './loadRoute'
import { loadTrailSegments } from './loadSegments'
import { MAX_GPX_POINTS, MAX_GPX_TRACKS } from './parseGpx'

vi.mock('./parseFitBuffer', () => ({
  parseFitBuffer: vi.fn(async () => ({
    records: [
      {
        position_lat: 24,
        position_long: 121,
        timestamp: new Date('2026-03-01T00:00:00Z') 
      },
      {
        position_lat: 24.01,
        position_long: 121,
        timestamp: new Date('2026-03-01T00:10:00Z') 
      },
    ],
  })),
}))

const doc = (body: string) => `<?xml version="1.0"?><gpx version="1.1" creator="t">${body}</gpx>`
const point = (lat: number, time?: string, tag = 'trkpt') =>
  `<${tag} lat="${lat}" lon="121"><ele>100</ele>${time ? `<time>${time}</time>` : ''}</${tag}>`
const trk = (body: string, name?: string) => `<trk>${name === undefined ? '' : `<name>${name}</name>`}${body}</trk>`
const seg = (...points: string[]) => `<trkseg>${points.join('')}</trkseg>`
const line = (lat: number, name?: string) => trk(seg(point(lat), point(lat + 0.01)), name)
const file = (content: string | Uint8Array, name: string) => {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content
  // jsdom's File lacks text() / arrayBuffer().
  return Object.assign(new File([bytes as BlobPart], name), {
    text: async () => new TextDecoder().decode(bytes),
    arrayBuffer: async () => bytes.slice().buffer,
  })
}
const load = (body: string, name = 'trip.gpx') => loadTrailSegments(file(doc(body), name))
const code = (input: File) =>
  loadTrailSegments(input).then(() => 'loaded', (error: { code: string; }) => error.code)

afterEach(() => vi.restoreAllMocks())

describe('loadTrailSegments', () => {
  it('returns one segment per trk, in file order', async () => {
    const segments = await load(line(24, 'North') + line(25, 'South'))
    expect(segments.map(s => s.trackName)).toEqual(['North', 'South'])
    expect(segments.map(s => s.route.name)).toEqual(['trip', 'trip'])
    expect(segments[0].route.data.trackPoints).toEqual([{
      lat: 24,
      lng: 121 
    }, {
      lat: 24.01,
      lng: 121 
    }])
    // the gap between the two tracks is not counted
    expect(segments[1].route.data.stats.distanceKm).toBeCloseTo(1.11, 1)
  })

  it('keeps the trkseg of one trk together', async () => {
    const segments = await load(trk(seg(point(24), point(24.01)) + seg(point(24.02), point(24.03))))
    expect(segments).toHaveLength(1)
    expect(segments[0].route.data.trackPoints).toHaveLength(4)
  })

  it('reads the start time of each trk', async () => {
    const segments = await load(
      trk(seg(point(24), point(24.01, '2026-01-02T00:00:00Z'))) + line(25),
    )
    expect(segments[0].route.startTimeMs).toBe(Date.parse('2026-01-02T00:00:00Z'))
    expect(segments[1].route).not.toHaveProperty('startTimeMs')
  })

  it('skips empty and motionless trk', async () => {
    const segments = await load(
      trk('', 'empty') + trk(seg(point(24)), 'single') + trk(seg(point(24), point(24)), 'still') + line(25, 'ok'),
    )
    expect(segments.map(s => s.trackName)).toEqual(['ok'])
  })

  it('refuses a file whose trk are all unusable, even with a rte', async () => {
    const rte = `<rte>${point(24, undefined, 'rtept')}${point(24.01, undefined, 'rtept')}</rte>`
    expect(await code(file(doc(trk(seg(point(24))) + rte), 'a.gpx'))).toBe('no-track')
    expect(await code(file(doc(trk('')), 'a.gpx'))).toBe('no-track')
    expect(await code(file(doc(''), 'a.gpx'))).toBe('no-track')
  })

  it('falls back to the rte when no trk has any point', async () => {
    const rte = `<rte>${point(24, undefined, 'rtept')}${point(24.01, undefined, 'rtept')}</rte>`
    for (const body of [rte, trk('') + rte]) {
      const segments = await load(body)
      expect(segments).toHaveLength(1)
      expect(segments[0]).not.toHaveProperty('trackName')
      expect(segments[0].route.data.trackPoints).toHaveLength(2)
    }
  })

  it('falls back to waypoints', async () => {
    const segments = await load(point(24, undefined, 'wpt') + point(24.01, undefined, 'wpt'))
    expect(segments).toHaveLength(1)
  })

  it('returns every trk, also past the segment limit', async () => {
    const body = Array.from({ length: 12 }, (_, i) => line(20 + i, `t${i}`)).join('')
    expect(await load(body)).toHaveLength(12)
  })

  it('sanitizes the trk name and drops an empty one', async () => {
    const segments = await load(line(24, ` \u202Eab${'x'.repeat(200)}`) + line(25, ' \u202E '))
    expect(segments[0].trackName).toBe(`ab${'x'.repeat(98)}`)
    expect(segments[1]).not.toHaveProperty('trackName')
  })

  it('does not take the name of a point as the trk name', async () => {
    const named = '<trkpt lat="24" lon="121"><name>point</name></trkpt>'
    const segments = await load(trk(seg(named, point(24.01))))
    expect(segments[0]).not.toHaveProperty('trackName')
  })

  it('gives the same route as loadTrailRoute for a single trk', async () => {
    const input = file(doc(line(24, 'North')), 'ridge.gpx')
    const [segment] = await loadTrailSegments(input)
    expect(segment.route).toEqual(await loadTrailRoute(input))
  })

  it('parses the XML once', async () => {
    const spy = vi.spyOn(DOMParser.prototype, 'parseFromString')
    await load(line(24) + line(25) + line(26))
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('returns one segment for FIT and zipped FIT', async () => {
    const fit = await loadTrailSegments(file('x', 'hike.fit'))
    expect(fit).toHaveLength(1)
    expect(fit[0].route.name).toBe('hike')
    expect(fit[0].route.startTimeMs).toBe(Date.parse('2026-03-01T00:00:00Z'))

    const zip = zipSync({
      'first.fit': new Uint8Array([1]),
      'second.fit': new Uint8Array([2]) 
    })
    const zipped = await loadTrailSegments(file(zip, 'both.zip'))
    expect(zipped.map(s => s.route.name)).toEqual(['first'])
  })

  it('applies the same file limits and errors as loadTrailRoute', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await code(file('x', 'a.kml'))).toBe('unsupported-format')
    expect(await code(file(new Uint8Array(MAX_FILE_SIZE_IN_BYTES + 1), 'a.gpx'))).toBe('too-large')
    expect(await code(file('<gpx><trk>', 'a.gpx'))).toBe('parse-failed')
    expect(await code(file('not a zip', 'a.zip'))).toBe('parse-failed')
    const many = trk(seg('<trkpt/>'.repeat(MAX_GPX_POINTS + 1)))
    expect(await code(file(doc(many), 'a.gpx'))).toBe('too-many-points')
  }, 30_000)
})

describe('damaged or hostile files', () => {
  it('starts a segment at its earliest time, even when the points run backwards', async () => {
    const [segment] = await load(trk(seg(point(24, '2026-01-02T04:00:00Z'), point(24.01, '2026-01-01T01:00:00Z'))))
    expect(segment.route.startTimeMs).toBe(Date.parse('2026-01-01T01:00:00Z'))
  })

  it('refuses a file with an absurd number of tracks', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const empty = '<trk/>'.repeat(MAX_GPX_TRACKS)
    expect(await code(file(doc(line(24) + empty), 'trip.gpx'))).toBe('parse-failed')
  })
})
