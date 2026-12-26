import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoTrailRoute } from '@/lib/routeFile/demoRoute'
import type { ShareRenderData } from '@/lib/shareImage/types'
import { createTravelPacing } from '@/lib/shareVideo/flyover/travelPacing'
import { useTrailStoryStore } from './useTrailStoryStore'

const get = () => useTrailStoryStore.getState()
const actions = () => get().actions
const ids = () => get().segments.map(s => s.id)

/** A route walked unevenly, so that "by time" differs from "by distance". `slowHalf` = which half takes longer. */
function uneven(slowHalf: 0 | 1): ShareRenderData {
  const { data } = createDemoTrailRoute('x')
  const half = data.trackPoints.length / 2
  let elapsedSec = 0
  return {
    ...data,
    timeline: data.timeline!.map((point, i) => {
      elapsedSec += (i < half ? 0 : 1) === slowHalf ? 100 : 20
      return {
        ...point,
        elapsedSec,
      }
    }),
  }
}

const loaded = (name: string, data?: ShareRenderData) => {
  const route = createDemoTrailRoute(name)
  return {
    route: {
      ...route,
      data: data ?? route.data,
    },
  }
}

const view = (id: string, segmentId?: string) => ({
  id,
  ...(segmentId && { segmentId }),
  arrivalShare: 0.5,
  holdMs: 2000,
  bearingOffsetDeg: 0,
  pitchDeg: 45,
  distanceRatio: 1,
})

describe('camera views of several segments', () => {
  beforeEach(() => {
    actions().reset()
  })

  it('leaves a view made on one segment there when a second one comes', () => {
    actions().addRoutes([loaded('a')])
    actions().updateSettings({ cameraViews: [view('v')] })
    const first = ids()[0]
    actions().addRoutes([loaded('b')])

    expect(get().cameraViews).toEqual([view('v', first)])
  })

  it('keeps each view in its segment at the same share when the order changes', () => {
    actions().addRoutes([loaded('a'), loaded('b')])
    const [a, b] = ids()
    const views = [view('va', a), view('vb', b)]
    actions().updateSettings({ cameraViews: views })
    actions().moveSegment(b, 0)

    expect(get().cameraViews).toEqual(views)
  })

  it('removes the views of a removed segment only, and its selection', () => {
    actions().addRoutes([loaded('a'), loaded('b'), loaded('c')])
    const [a, b, c] = ids()
    actions().updateSettings({ cameraViews: [view('va', a), view('vb', b), view('vc', c)] })
    actions().selectCameraView('vb')
    actions().removeSegment(b)

    expect(get().cameraViews.map(v => v.id)).toEqual(['va', 'vc'])
    expect(get().selectedCameraViewId).toBeNull()
  })

  it('keeps the views of the segment left alone, and after another one is added again', () => {
    actions().addRoutes([loaded('a'), loaded('b')])
    const [, b] = ids()
    actions().updateSettings({ cameraViews: [view('vb', b)] })
    actions().removeSegment(ids()[0])
    actions().addRoutes([loaded('c')])

    expect(get().cameraViews).toEqual([view('vb', b)])
  })

  it('keeps the shares when a segment or the video changes length', () => {
    actions().addRoutes([loaded('a'), loaded('b')])
    const views = [view('va', ids()[0]), view('vb', ids()[1])]
    actions().updateSettings({ cameraViews: views })
    actions().updateSegment(ids()[0], { travelSeconds: 20 })
    actions().updateSettings({ durationMs: 90_000 })

    expect(get().cameraViews).toEqual(views)
  })

  it('keeps each view at its place of its own route when the pacing changes', () => {
    const slowFirst = uneven(0)
    const slowSecond = uneven(1)
    actions().addRoutes([loaded('a', slowFirst), loaded('b', slowSecond)])
    const [a, b] = ids()
    actions().updateSettings({ cameraViews: [view('va', a), view('vb', b)] })
    actions().updateSettings({ travelPacing: 'time' })

    const expected = (data: ShareRenderData) => createTravelPacing(data, 'time').tauAt(createTravelPacing(data, 'distance').progressAt(0.5))
    const [va, vb] = get().cameraViews
    expect(va.arrivalShare).toBeCloseTo(expected(slowFirst), 6)
    expect(vb.arrivalShare).toBeCloseTo(expected(slowSecond), 6)
    expect(va.arrivalShare).not.toBeCloseTo(vb.arrivalShare, 3)
  })
})
