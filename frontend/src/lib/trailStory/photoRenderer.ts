import type { ShareVideoOptions, VideoContext2D, VideoFrameRenderer } from '@/lib/shareVideo/types'
import type { VideoSize } from '@/lib/shareVideo/videoSize'
import { drawPhoto } from './photoDraw'
import { type PhotoSchedule, toVideoMoment } from './photoTimeline'

/** Caption glyphs may not be loaded yet (CJK fonts come in slices); a failure only means a fallback font. */
export async function loadCaptionFonts({ stops }: PhotoSchedule, family: string): Promise<void> {
  const text = stops.flatMap(stop => stop.photos.map(photo => photo.caption)).join('')
  if (text && typeof document !== 'undefined' && document.fonts) {
    await document.fonts.load(`500 32px ${family}`, text).catch((error: unknown) => console.error(error))
  }
}

/**
 * The renderer in video time: the given one runs on content time, and the photos are drawn over its overlay (under the
 * source line). Without a placed photo it is the given renderer itself.
 */
export function withPhotos(
  renderer: VideoFrameRenderer,
  schedule: PhotoSchedule,
  { options, size }: { options: ShareVideoOptions; size: VideoSize; },
): VideoFrameRenderer {
  if (!schedule.stops.length) {
    return renderer
  }
  const at = (videoMs: number) => {
    const { contentMs, photo } = toVideoMoment(schedule, Math.min(schedule.durationMs, Math.max(0, videoMs)))
    return {
      contentMs,
      foreground: photo ? (ctx: VideoContext2D) => drawPhoto(ctx, photo, options, size) : undefined,
    }
  }
  const { drawStage, prepareFrame, viewAt, viewValuesAt, viewCameraAt } = renderer
  return {
    ...renderer,
    durationMs: schedule.durationMs,
    drawFrame(ctx, tMs) {
      const { contentMs, foreground } = at(tMs)
      renderer.drawFrame(ctx, contentMs, foreground)
    },
    ...(drawStage && {
      drawStage: (ctx, tMs, stage) => {
        const { contentMs, foreground } = at(tMs)
        return drawStage(ctx, contentMs, {
          ...stage,
          foreground,
        })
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
