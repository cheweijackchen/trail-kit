import { describe, expect, it } from 'vitest'
import { isHeicFile, splitDroppedFiles } from './photoFiles'
import { getPositionPoint, projectRoutes, snapToRoutes } from './photoPick'
import { makePhotoSegment } from './photoTestData'

const segments = [makePhotoSegment(0)]
const points = segments[0].route.data.trackPoints
const project = (lng: number, lat: number) => ({
  x: (lng - points[0].lng) * 100_000,
  y: (points[0].lat - lat) * 100_000,
})

describe('snapToRoutes', () => {
  const routes = projectRoutes(segments, project)
  const second = project(points[1].lng, points[1].lat)

  it('snaps to the route within reach only, and says where along it', () => {
    const snap = snapToRoutes(routes, {
      x: second.x + 3,
      y: second.y,
    }, 32)!

    expect(snap.position.segmentId).toBe('s0')
    expect(snap.position.share).toBeGreaterThan(0)
    expect(snapToRoutes(routes, {
      x: second.x + 100_000,
      y: second.y,
    }, 32)).toBeNull()
  })

  it('takes nothing that is not in the picture', () => {
    expect(snapToRoutes(projectRoutes(segments, () => null), {
      x: 0,
      y: 0,
    }, 32)).toBeNull()
  })

  it('thins a long route out, keeping its ends', () => {
    const [{ points: thinned }] = projectRoutes(segments, project, 5)

    expect(thinned.length).toBeLessThanOrEqual(6)
    expect(thinned[0].share).toBe(0)
    expect(thinned.at(-1)!.share).toBeCloseTo(1, 8)
  })
})

describe('getPositionPoint', () => {
  it('gives the ends of the segment at the shares 0 and 1', () => {
    for (const [share, point] of [[0, points[0]], [1, points.at(-1)!]] as const) {
      const found = getPositionPoint(segments, {
        segmentId: 's0',
        share,
      })!
      expect(found.lat).toBeCloseTo(point.lat, 8)
      expect(found.lng).toBeCloseTo(point.lng, 8)
    }
  })
})

describe('splitDroppedFiles', () => {
  it('tells photos from route files by type or name', () => {
    const files = [
      new File([''], 'a.jpg', { type: 'image/jpeg' }),
      new File([''], 'b.HEIC'),
      new File([''], 'c.gpx'),
      new File([''], 'd.zip', { type: 'application/zip' }),
    ]
    const { photos, others } = splitDroppedFiles(files)

    expect(photos.map(file => file.name)).toEqual(['a.jpg', 'b.HEIC'])
    expect(others.map(file => file.name)).toEqual(['c.gpx', 'd.zip'])
    expect(isHeicFile(files[1])).toBe(true)
  })
})
