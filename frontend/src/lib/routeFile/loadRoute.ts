import { MAX_FILE_SIZE_IN_BYTES } from '@/constants/fitData'
import { extractFitFromZip, ZipEntryTooLargeError, ZipNoFitFileError } from '@/lib/extractFitFromZip'
import { GpxNoPointsError, gpxToParsedFit } from '@/lib/gpxToParsedFit'
import type { ParsedFit } from '@/model/fitParser'
import { buildTrailRoute, type TrailRoute } from './buildRoute'
import { parseFitBuffer } from './parseFitBuffer'
import { parseTrailGpx } from './parseGpx'
import { TrailRouteError } from './routeError'

const EXTENSION_PATTERN = /\.(fit|gpx|zip)$/i

function toRouteError(error: unknown): TrailRouteError {
  if (error instanceof TrailRouteError) {
    return error
  }
  const options = { cause: error }
  if (error instanceof ZipEntryTooLargeError) {
    return new TrailRouteError('too-large', options)
  }
  if (error instanceof ZipNoFitFileError) {
    return new TrailRouteError('unsupported-format', options)
  }
  if (error instanceof GpxNoPointsError) {
    return new TrailRouteError('no-track', options)
  }
  console.error(error)
  return new TrailRouteError('parse-failed', options)
}

/** Reads one file into the `ParsedFit` shape, picking the parser by extension. */
export async function parseRouteFile(file: File, extension: string): Promise<{ fitData: ParsedFit; fileName: string; }> {
  if (extension === 'gpx') {
    return {
      fitData: gpxToParsedFit(parseTrailGpx(await file.text())),
      fileName: file.name,
    }
  }
  if (extension === 'zip') {
    const extracted = extractFitFromZip(new Uint8Array(await file.arrayBuffer()))
    return {
      fitData: await parseFitBuffer(extracted.data),
      fileName: extracted.fileName,
    }
  }
  return {
    fitData: await parseFitBuffer(await file.arrayBuffer()),
    fileName: file.name,
  }
}

/**
 * The checks every uploaded route file goes through: extension and size before `read`,
 * and whatever `read` throws is turned into a `TrailRouteError`.
 */
export async function readRouteFile<T>(file: File, read: (extension: string) => Promise<T>): Promise<T> {
  const extension = EXTENSION_PATTERN.exec(file.name)?.[1].toLowerCase()
  if (!extension) {
    throw new TrailRouteError('unsupported-format')
  }
  if (file.size > MAX_FILE_SIZE_IN_BYTES) {
    throw new TrailRouteError('too-large')
  }
  try {
    return await read(extension)
  } catch (error) {
    throw toRouteError(error)
  }
}

/** Reads an uploaded FIT / GPX (or zipped FIT) file. Always rejects with a `TrailRouteError`. */
export async function loadTrailRoute(file: File): Promise<TrailRoute> {
  return readRouteFile(file, async (extension) => {
    const { fitData, fileName } = await parseRouteFile(file, extension)
    return buildTrailRoute(fitData, fileName)
  })
}
