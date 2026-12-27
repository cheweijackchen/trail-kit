import type { ShareVideoOptions, VideoForeground, VideoFrameRenderer, VideoStage } from '@/lib/shareVideo/types'
import type { VideoSize } from '@/lib/shareVideo/videoSize'
import { CAPTION_WEIGHT, drawPhoto } from './photoDraw'
import type { Rect } from './photoLayout'
import { createPhotoPins, getPinCircle } from './photoPins'
import type { CaptionPlacement } from './photos'
import { type PhotoMoment, type PhotoSchedule, toVideoMoment } from './photoTimeline'
import type { TrailSegment } from './segments'

/** Caption glyphs may not be loaded yet (CJK fonts come in slices); a failure only means a fallback font. */
export async function loadCaptionFonts({ stops }: PhotoSchedule, family: string): Promise<void> {
  const text = stops.flatMap(stop => stop.photos.map(photo => photo.caption)).join('')
  if (text && typeof document !== 'undefined' && document.fonts) {
    await document.fonts.load(`${CAPTION_WEIGHT} 32px ${family}`, text).catch((error: unknown) => console.error(error))
  }
}

interface Video {
  options: ShareVideoOptions;
  size: VideoSize;
  /** The routes the places of the photos are on; absent = no markers on the route. */
  segments?: readonly TrailSegment[];
  /** A marker stays after its photos have been shown. */
  keepPins?: boolean;
  captionPlacement?: CaptionPlacement;
}

/**
 * The renderer in video time: the given one runs on content time, the markers of the photos are drawn on its map and
 * the photos over its overlay (under the source line). Without a placed photo or note it is the given renderer itself.
 */
export function withPhotos(
  renderer: VideoFrameRenderer,
  schedule: PhotoSchedule,
  { options, size, segments = [], keepPins = false, captionPlacement }: Video,
): VideoFrameRenderer {
  if (!schedule.stops.length && !schedule.slows?.length && !schedule.cards?.length) {
    return renderer
  }
  const pins = createPhotoPins(schedule.stops, segments, options, size)
  /** The framed photo in the last stage draw, which covers the pins under it. */
  let card: { rect: Rect; stage: VideoStage; } | null = null
  const at = (videoMs: number) => {
    const clamped = Math.min(schedule.durationMs, Math.max(0, videoMs))
    const { contentMs, photo } = toVideoMoment(schedule, clamped)
    // By video time: content time stands still while the photos are up.
    const standing = keepPins ? pins : pins.filter(pin => clamped < pin.endMs)
    return {
      contentMs,
      photo,
      pins: standing,
      /** Without the one its card is out of. */
      others: photo ? standing.filter(pin => pin.id !== photo.stop.photos[0].id) : standing,
    }
  }
  /** The photo, coming out of the marker of its place. */
  const foregroundOf = (photo: PhotoMoment, onDrawn?: (rect: Rect) => void): VideoForeground => (ctx, locate) => {
    const pin = pins.find(item => item.id === photo.stop.photos[0].id)
    const tip = pin && locate(pin.lng, pin.lat)
    const rect = drawPhoto(ctx, photo, options, size, tip ? getPinCircle(tip, size) : null, captionPlacement)
    onDrawn?.(rect)
  }
  const { drawStage, prepareFrame, viewAt, viewValuesAt, viewCameraAt, stagePinAt } = renderer
  return {
    ...renderer,
    durationMs: schedule.durationMs,
    drawFrame(ctx, tMs) {
      const { contentMs, photo, others } = at(tMs)
      renderer.drawFrame(ctx, contentMs, photo ? foregroundOf(photo) : undefined, others)
    },
    ...(drawStage && {
      drawStage: (ctx, tMs, stage) => {
        const { contentMs, photo, pins, others } = at(tMs)
        card = null
        // A free or adjusted view draws no card, so its marker stays.
        const withCard = !!photo && !stage.view && !stage.adjust
        return drawStage(ctx, contentMs, {
          ...stage,
          pins: withCard ? others : pins,
          foreground: photo
            ? foregroundOf(photo, (rect) => {
              card = {
                rect,
                stage,
              }
            })
            : undefined,
        })
      },
    }),
    ...(stagePinAt && {
      stagePinAt: (x, y, slack) => {
        if (card) {
          const { rect, stage } = card
          const unitX = (((x * stage.width) - stage.frame.x) / stage.frame.width) * size.width
          const unitY = (((y * stage.height) - stage.frame.y) / stage.frame.height) * size.height
          if (unitX >= rect.x && unitX <= rect.x + rect.width && unitY >= rect.y && unitY <= rect.y + rect.height) {
            return null
          }
        }
        return stagePinAt(x, y, slack)
      },
    }),
    ...(prepareFrame && {
      prepareFrame: async (tMs) => {
        await loadCaptionFonts(schedule, options.fonts.text)
        await prepareFrame(at(tMs).contentMs)
      },
    }),
    ...(viewAt && { viewAt: tMs => viewAt(at(tMs).contentMs) }),
    ...(viewValuesAt && { viewValuesAt: (tMs, orbit, current) => viewValuesAt(at(tMs).contentMs, orbit, current) }),
    ...(viewCameraAt && { viewCameraAt: (tMs, views) => viewCameraAt(at(tMs).contentMs, views) }),
  }
}
