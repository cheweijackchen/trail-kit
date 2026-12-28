import { describe, expect, it } from 'vitest'
import { isHomePath } from './homePath'

describe('isHomePath', () => {
  it.each(['/en-US', '/zh-TW', '/en-US/', '/zh-TW/'])('treats %s as the home page', pathname => {
    expect(isHomePath(pathname)).toBe(true)
  })

  it.each(['/', '/zh-TW/peaks', '/en-US/about', '/fr-FR', '/en-US//'])('does not treat %s as the home page', pathname => {
    expect(isHomePath(pathname)).toBe(false)
  })
})
