import type { FlyoverOverlay } from './flyoverOverlay'
import { roundedRectPath } from './flyoverOverlayKit'
import { overlayShadeColor, overlayTextColor, setFont } from './flyoverStatsText'
import type { Rect } from './labelLayout'
import { MAP_ATTRIBUTION_RESERVE } from './mapAttribution'
import type { SegmentTimeline } from './segmentTimeline'
import { fitFontSize, truncateText } from '../../shareImage/format'
import type { ShareVideoOptions, VideoContext2D } from '../types'
import { frameUnit } from '../videoSize'

/** Sizes in units of a frame whose short side is 1080. */
const FONT_SIZE = 56
const MIN_FONT_SIZE = 36
/** Widest the name may be, tried in this order until one has a free place. */
const TEXT_WIDTHS = [760, 560, 440]
const PAD_X = 36
const PAD_Y = 20
/** Clear space kept between the name and what the other overlay covers. */
const GAP = 32
/** Clear space around the moving point. */
const MARKER_CLEAR = 90
const PILL_ALPHA = 0.66
const FADE_MS = 300
/** Heights (share of the frame) the name is tried at, the first free one wins. */
const PLACES = [0.2, 0.24, 0.28, 0.32, 0.36, 0.4, 0.44, 0.48, 0.52, 0.56, 0.6, 0.72, 0.76, 0.8, 0.84, 0.88, 0.16, 0.12, 0.08]
/** How often the other overlay is asked what it covers while a name is up. */
const SAMPLE_MS = 100

interface NameWindow {
  name: string;
  startMs: number;
  endMs: number;
}

interface NamePlan {
  text: string;
  size: number;
  area: Rect;
}

interface Params {
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  /** Null = a single route, which has no name to show. */
  timeline: SegmentTimeline | null;
  /** Height (share of the frame) of the moving point. */
  markerScreenY: number;
}

function alphaAt({ startMs, endMs }: NameWindow, tMs: number): number {
  const fade = Math.min(FADE_MS, (endMs - startMs) / 3)
  return Math.max(0, Math.min(1, (tMs - startMs) / fade, (endMs - tMs) / fade))
}

/** The first name in the intro, every later one in the transition leading to it. A blank name is not shown. */
function nameWindows({ segments = [] }: ShareVideoOptions, { parts, transitions }: SegmentTimeline): NameWindow[] {
  return segments.map(({ name }, i) => ({
    name: name.trim(),
    startMs: i === 0 ? 0 : transitions[i - 1].startMs,
    endMs: i === 0 ? parts.introEnd : transitions[i - 1].endMs,
  })).filter(({ name, startMs, endMs }) => name !== '' && endMs > startMs)
}

function overlapArea(a: Rect, b: Rect): number {
  return Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
    * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
}

/**
 * Adds the segment names to `base`: placed where neither it, the moving point nor the map attribution is, and counted
 * as covered, so that map labels stay away too. Without a name to show, `base` is returned as it is.
 */
export function withSegmentNames(base: FlyoverOverlay | undefined, { options, size, timeline, markerScreenY }: Params): FlyoverOverlay | undefined {
  const windows = timeline ? nameWindows(options, timeline) : []
  if (windows.length === 0) {
    return base
  }
  const unit = frameUnit(size, 1080)
  const plans = new Map<NameWindow, NamePlan>()

  function obstacles(ctx: VideoContext2D, { startMs, endMs }: NameWindow): Rect[] {
    const radius = MARKER_CLEAR * unit
    const markerY = size.height * markerScreenY
    const covered: Rect[] = [{
      left: (size.width / 2) - radius,
      right: (size.width / 2) + radius,
      top: markerY - radius,
      bottom: markerY + radius,
    }, {
      left: 0,
      right: size.width,
      top: size.height - (MAP_ATTRIBUTION_RESERVE * unit),
      bottom: size.height,
    }]
    if (base?.occupied) {
      ctx.save()
      for (let tMs = startMs; tMs <= endMs; tMs += SAMPLE_MS) {
        covered.push(...base.occupied(ctx, tMs).map(({ left, top, right, bottom }) => ({
          left: left - (GAP * unit),
          top: top - (GAP * unit),
          right: right + (GAP * unit),
          bottom: bottom + (GAP * unit),
        })))
      }
      ctx.restore()
    }
    return covered
  }

  /** The name cut to `textWidth`, at the place that overlaps `covered` the least. */
  function place(ctx: VideoContext2D, name: string, textWidth: number, covered: readonly Rect[]): NamePlan & { overlap: number; } {
    const maxWidth = Math.min(size.width - (4 * PAD_X * unit), textWidth * unit)
    const measure = (text: string, fontSize: number) => {
      setFont(ctx, 700, fontSize, options.fonts.text)
      return ctx.measureText(text).width
    }
    const fontSize = fitFontSize(name, maxWidth, FONT_SIZE * unit, MIN_FONT_SIZE * unit, measure)
    const text = truncateText(name, maxWidth, value => measure(value, fontSize))
    const halfWidth = (measure(text, fontSize) / 2) + (PAD_X * unit)
    const halfHeight = (fontSize / 2) + (PAD_Y * unit)
    const places = PLACES.map((share) => {
      const area = {
        left: (size.width / 2) - halfWidth,
        right: (size.width / 2) + halfWidth,
        top: (size.height * share) - halfHeight,
        bottom: (size.height * share) + halfHeight,
      }
      return {
        area,
        overlap: covered.reduce((sum, other) => sum + overlapArea(area, other), 0),
      }
    })
    return {
      text,
      size: fontSize,
      ...places.reduce((found, next) => (next.overlap < found.overlap ? next : found)),
    }
  }

  function plan(ctx: VideoContext2D, window: NameWindow): NamePlan {
    const known = plans.get(window)
    if (known) {
      return known
    }
    const covered = obstacles(ctx, window)
    ctx.save()
    let best = place(ctx, window.name, TEXT_WIDTHS[0], covered)
    for (const textWidth of TEXT_WIDTHS.slice(1)) {
      if (best.overlap === 0) {
        break
      }
      const narrower = place(ctx, window.name, textWidth, covered)
      best = narrower.overlap < best.overlap ? narrower : best
    }
    ctx.restore()
    plans.set(window, best)
    return best
  }

  const windowAt = (tMs: number) => windows.find(window => alphaAt(window, tMs) > 0)

  return {
    occupied(ctx, tMs) {
      const window = windowAt(tMs)
      return [...(base?.occupied?.(ctx, tMs) ?? []), ...(window ? [plan(ctx, window).area] : [])]
    },
    draw(ctx, tMs, frame) {
      base?.draw(ctx, tMs, frame)
      const window = windowAt(tMs)
      if (!window) {
        return
      }
      const { text, size: fontSize, area } = plan(ctx, window)
      const height = area.bottom - area.top
      ctx.save()
      ctx.globalAlpha *= alphaAt(window, tMs)
      ctx.fillStyle = overlayShadeColor(options, PILL_ALPHA)
      roundedRectPath(ctx, {
        x: area.left,
        y: area.top,
        width: area.right - area.left,
        height,
      }, height / 2)
      ctx.fill()
      ctx.fillStyle = overlayTextColor(options)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      setFont(ctx, 700, fontSize, options.fonts.text)
      ctx.fillText(text, size.width / 2, area.top + (height / 2))
      ctx.restore()
    },
  }
}
