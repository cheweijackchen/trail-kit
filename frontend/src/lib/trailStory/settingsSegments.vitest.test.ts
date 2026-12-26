import { describe, expect, it } from 'vitest'
import { DEFAULT_TRAIL_STORY_SETTINGS, isTrailTemplateAvailable, resolveTrailStatKeys } from './settings'
import { makeTestVideo } from '../shareVideo/flyover/segmentTestData'

describe('settings of several segments', () => {
  it('offers the heart rate and elevation templates when one segment has the data', () => {
    const { data } = makeTestVideo([{
      heartRate: false,
      elevation: false,
    }, {}])
    expect(isTrailTemplateAvailable('flyoverPulse', data)).toBe(true)
    expect(isTrailTemplateAvailable('flyoverElevation', data)).toBe(true)
  })

  it('offers only the stats the total has', () => {
    const { data } = makeTestVideo([{}, {
      time: false,
      elevation: false,
    }])
    expect(resolveTrailStatKeys(['distance', 'duration', 'pace', 'ascent', 'avgHeartRate'], data)).toEqual(['distance', 'avgHeartRate'])
  })

  it('hides segment names unless switched on', () => {
    expect(DEFAULT_TRAIL_STORY_SETTINGS.showSegmentNames).toBe(false)
  })
})
