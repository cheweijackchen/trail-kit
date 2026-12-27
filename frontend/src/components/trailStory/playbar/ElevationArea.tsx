import type { CameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { type PhotoSchedule, toVideoMs } from '@/lib/trailStory/photoTimeline'
import type { TrailElevationProfile } from '@/lib/trailStory/playbar'

interface Props {
  travels: CameraViewEditor['travels'];
  /** One per travel; null = no altitude. */
  profiles: readonly (TrailElevationProfile | null)[];
  /** Turns the times of the travels into video time, level while photos are shown. */
  schedule: PhotoSchedule;
}

/** The altitude behind a timeline track, over the whole video. Nothing without altitude data. */
export function ElevationArea({ travels, profiles, schedule }: Props) {
  const percent = (ms: number, after = false) => ((toVideoMs(schedule, ms, { after }) / schedule.durationMs) * 100).toFixed(2)
  const areas = travels.map((travel, i) => {
    const line = profiles[i]?.points.flatMap((p) => {
      const y = (58 - (p.level * 46)).toFixed(1)
      return [`${percent(p.timeMs)},${y}`, `${percent(p.timeMs, true)},${y}`]
    })
    return line && `${percent(travel.startMs)},60 ${line.join(' ')} ${percent(travel.endMs, true)},60`
  })

  if (!areas.some(Boolean)) {
    return null
  }
  return (
    <svg
      aria-hidden
      data-testid="elevation-area"
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
    >
      {areas.map((area, i) => area && (
        <polygon
          key={travels[i].segmentId ?? i}
          points={area}
          fill="var(--mantine-color-white)"
        />
      ))}
    </svg>
  )
}
