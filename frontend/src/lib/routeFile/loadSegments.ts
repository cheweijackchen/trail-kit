import type { ParsedGPX } from '@we-gold/gpxjs'
import { GpxNoPointsError, gpxToParsedFit } from '@/lib/gpxToParsedFit'
import { buildTrailRoute, type TrailRoute } from './buildRoute'
import { parseRouteFile, readRouteFile } from './loadRoute'
import { parseTrailGpx } from './parseGpx'
import { TrailRouteError } from './routeError'
import { sanitizeRouteName } from './sanitizeRoute'

export interface LoadedSegment {
  route: TrailRoute;
  /** Sanitized `trk` name; absent for other sources and unnamed tracks. */
  trackName?: string;
}

/**
 * Names of the `trk` elements, in the order of `gpx.tracks`. Only a direct child counts:
 * gpxjs takes the first `name` anywhere inside the track, which can be the name of a point.
 */
function readTrackNames(gpx: ParsedGPX): string[] {
  return Array.from(gpx.xml.querySelectorAll('trk'), (track) => {
    const name = Array.from(track.children).find(child => child.localName === 'name')
    return sanitizeRouteName(name?.textContent ?? '')
  })
}

/** The segment of one `trk`, or null when it has nothing a camera could follow. */
function buildTrackSegment(gpx: ParsedGPX, index: number, fileName: string, trackName: string): LoadedSegment | null {
  try {
    const route = buildTrailRoute(gpxToParsedFit(gpx, index), fileName)
    return {
      route,
      ...(trackName && { trackName }),
    }
  } catch (error) {
    if (error instanceof GpxNoPointsError || (error instanceof TrailRouteError && error.code === 'no-track')) {
      return null
    }
    throw error
  }
}

function buildGpxSegments(gpx: ParsedGPX, fileName: string): LoadedSegment[] {
  // Without any track point, the routes or waypoints make up the whole file.
  if (!gpx.tracks.some(track => track.points.length > 0)) {
    return [{ route: buildTrailRoute(gpxToParsedFit(gpx), fileName) }]
  }
  const names = readTrackNames(gpx)
  const segments = gpx.tracks.flatMap((track, index) => (
    track.points.length > 0 ? buildTrackSegment(gpx, index, fileName, names[index]) ?? [] : []
  ))
  if (segments.length === 0) {
    throw new TrailRouteError('no-track')
  }
  return segments
}

/**
 * Reads an uploaded file into one or more segments: one per usable `trk` of a GPX, otherwise one per file.
 * Always rejects with a `TrailRouteError`.
 */
export async function loadTrailSegments(file: File): Promise<LoadedSegment[]> {
  return readRouteFile(file, async (extension) => {
    if (extension === 'gpx') {
      return buildGpxSegments(parseTrailGpx(await file.text()), file.name)
    }
    const { fitData, fileName } = await parseRouteFile(file, extension)
    return [{ route: buildTrailRoute(fitData, fileName) }]
  })
}
