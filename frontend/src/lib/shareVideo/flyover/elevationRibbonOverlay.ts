import { ascentTransitionProgress, hasAscentTransition } from './elevationAscentTransition'
import { drawRibbonCard, drawRibbonHeader, prepareRibbonProfile, type RibbonProfile, ribbonHeaderArea } from './elevationRibbonDraw'
import { planRibbonLayout, type RibbonLayout } from './elevationRibbonMath'
import { createRibbonReader, ribbonTotalKm } from './elevationRibbonState'
import type { FlyoverOverlay, FlyoverOverlayFactory } from './flyoverOverlay'
import { formatShareDuration } from '../../shareImage/format'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions } from '../types'

interface SegmentProfile {
  data: ShareRenderData;
  totalKm: number;
  /** Null = the segment has no elevation profile. */
  profile: RibbonProfile | null;
}

function segmentProfile(layout: RibbonLayout, data: ShareRenderData): SegmentProfile {
  const totalKm = ribbonTotalKm(data)
  return {
    data,
    totalKm,
    profile: data.elevationSamples.length > 1 && totalKm > 0 ? prepareRibbonProfile(layout, data, totalKm) : null,
  }
}

function segmentProfiles(layout: RibbonLayout, { segments }: ShareVideoOptions): SegmentProfile[] {
  return (segments ?? []).map(({ data }) => segmentProfile(layout, data))
}

/**
 * Title and the elapsed time at the top; an elevation profile card at the bottom whose filled part and cursor
 * follow the flight; when the walk ends the big altitude number swaps to the total ascent. Without an elevation profile only the title block is drawn.
 */
export function createElevationRibbonOverlay(): FlyoverOverlayFactory {
  return ({ data, options, size, durationMs }): FlyoverOverlay => {
    const reader = createRibbonReader(data, durationMs, options)
    const layout = planRibbonLayout(size, options.title !== null && options.title !== '')
    const { activity } = reader
    const segments = activity ? segmentProfiles(layout, options) : []
    const hasProfile = activity
      ? segments.some(segment => segment.profile !== null)
      : data.elevationSamples.length > 0 && reader.totalKm > 0
    const profile = hasProfile && !activity ? prepareRibbonProfile(layout, data, reader.totalKm) : null
    const official = data.stats.ascentM ?? undefined
    const ascentM = hasAscentTransition(official) ? official : null
    return {
      occupied(ctx) {
        const { card } = layout
        const header = ribbonHeaderArea(ctx, layout, data.stats.durationSec > 0 ? formatShareDuration(data.stats.durationSec) : '', options)
        return hasProfile
          ? [header, {
            left: card.x,
            top: card.y,
            right: card.x + card.width,
            bottom: card.y + card.height,
          }]
          : [header]
      },
      draw(ctx, tMs, { progress }) {
        const reading = reader.readAt(progress, tMs)
        drawRibbonHeader(ctx, layout, reading.elapsedSec, options, size.width)
        if (hasProfile) {
          const ascent = ascentM === null
            ? null
            : {
              totalM: ascentM,
              t: ascentTransitionProgress(tMs, reader.closing.startMs, reader.closing.settledMs) 
            }
          if (!activity) {
            drawRibbonCard(ctx, layout, data, profile, reading, reader.totalKm, ascent, options)
            return
          }
          const { index, alpha } = activity.shown(tMs)
          const segment = segments[index]
          drawRibbonCard(ctx, layout, segment.data, segment.profile, {
            ...reading,
            walkedKm: activity.localProgress(index, tMs) * segment.totalKm,
          }, segment.totalKm, ascent, options, {
            walkedKm: reading.walkedKm,
            totalKm: reader.totalKm,
            chartAlpha: alpha,
          })
        }
      },
    }
  }
}
