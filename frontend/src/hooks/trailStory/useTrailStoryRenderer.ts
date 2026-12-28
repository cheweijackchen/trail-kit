'use client'

import { useDebouncedValue } from '@mantine/hooks'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { resolveShareColor, resolvePresetColor } from '@/lib/shareImage/resolveStyle'
import type { ShareLabels } from '@/lib/shareImage/types'
import { getStandardStyle } from '@/lib/shareVideo/flyover/flyoverBaseMap'
import { resolveVideoStyle } from '@/lib/shareVideo/resolveVideoStyle'
import { limitStatKeys } from '@/lib/shareVideo/statSelection'
import { resolveStatsPlacement, STATS_LAYOUTS } from '@/lib/shareVideo/statsPosition'
import { VIDEO_TEMPLATES } from '@/lib/shareVideo/templates'
import type { MapLabelLanguage, ShareVideoOptions, VideoTemplate } from '@/lib/shareVideo/types'
import { FRAME_SIZES, getOutputSize } from '@/lib/shareVideo/videoSize'
import { createIdleStageRenderer } from '@/lib/trailStory/idleStageRenderer'
import { DEFAULT_NOTE_FIELDS, DEFAULT_NOTE_SETTINGS, NOTE_DRAFT_ID, type NoteDraft, sanitizeNotePatch, type TrailNote } from '@/lib/trailStory/notes'
import { loadCaptionFonts, loadNoteFonts, withPhotos } from '@/lib/trailStory/photoRenderer'
import { buildPhotoSchedule, createRouteClock } from '@/lib/trailStory/photoTimeline'
import { getTrailTimeline, resolveSegmentsTravelPacing, type TrailSegment } from '@/lib/trailStory/segments'
import {
  MARKER_SCALES,
  resolvePartSeconds,
  resolveTerrainExaggeration,
  resolveTrailFonts,
  resolveTrailStatKeys,
  resolveTrailTemplateId,
  TRACK_WIDTH_SCALES,
} from '@/lib/trailStory/settings'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { useTrailStoryFontsReady } from './useTrailStoryFontsReady'

/** What a segment has of its own, as the video takes it. */
function segmentStyle({ color, travelSeconds }: TrailSegment) {
  return {
    ...(color && { trackColor: resolveShareColor(color) }),
    ...(travelSeconds !== null && { travelSeconds }),
  }
}

/** Typing and slider drags rebuild the renderer only once they settle. */
export const RENDERER_DEBOUNCE_MS = 200

/**
 * The template and renderer for the current routes and settings. Both are null without one (the renderer also
 * until the fonts are loaded), where `idleRenderer` draws the preview instead. Call it once, at page level, and hand
 * the result to the player and export hooks. `noteDraft`: a note being written, which only the preview shows.
 */
export function useTrailStoryRenderer(
  labels: ShareLabels,
  labelLanguage: MapLabelLanguage = 'en',
  segmentNames: readonly string[] = [],
  noteDraft: NoteDraft | null = null,
) {
  const input = useTrailStoryStore(useShallow(s => ({
    data: s.data,
    segments: s.segments,
    durationMs: s.durationMs,
    timelineParts: s.timelineParts,
    travelPacing: s.travelPacing,
    templateId: s.templateId,
    trackColor: s.trackColor,
    trackWidthLevel: s.trackWidthLevel,
    showRemainingRoute: s.showRemainingRoute,
    markerStyle: s.markerStyle,
    markerSizeLevel: s.markerSizeLevel,
    fontFamily: s.fontFamily,
    showTitle: s.showTitle,
    title: s.title,
    statKeys: s.statKeys,
    statsArrangement: s.statsArrangement,
    statsPosition: s.statsPosition,
    cameraMode: s.cameraMode,
    cameraDistance: s.cameraDistance,
    cameraPitchDeg: s.cameraPitchDeg,
    aspect: s.aspect,
    quality: s.quality,
    fps: s.fps,
    baseMap: s.baseMap,
    terrainEnabled: s.terrainEnabled,
    terrainExaggeration: s.terrainExaggeration,
    peakLabels: s.peakLabels,
    placeNames: s.placeNames,
    contourLines: s.contourLines,
  })))
  const [settled] = useDebouncedValue(input, RENDERER_DEBOUNCE_MS)
  // Picking a route or a frame shape applies at once (the preview frame follows it); only later tweaks wait.
  const current = settled.data === input.data && settled.aspect === input.aspect ? settled : input
  const { data } = current
  const terrainExaggeration = resolveTerrainExaggeration(current)

  // Belongs to the basemap and route it happened on: changing either drops it.
  const [failure, setFailure] = useState(false)
  const [failureBaseMap, setFailureBaseMap] = useState(current.baseMap)
  const [failureData, setFailureData] = useState(data)
  if (failureBaseMap !== current.baseMap || failureData !== data) {
    setFailureBaseMap(current.baseMap)
    setFailureData(data)
    setFailure(false)
  }
  const handleBaseMapError = useCallback(() => setFailure(true), [])
  // Likewise belongs to the route and the names / contour switches it happened with.
  const overlays = `${current.peakLabels}|${current.placeNames}|${current.contourLines}`
  const [overlayFailure, setOverlayFailure] = useState(false)
  const [failureOverlays, setFailureOverlays] = useState(overlays)
  const [overlayFailureData, setOverlayFailureData] = useState(data)
  if (failureOverlays !== overlays || overlayFailureData !== data) {
    setFailureOverlays(overlays)
    setOverlayFailureData(data)
    setOverlayFailure(false)
  }
  const handleOverlayError = useCallback(() => setOverlayFailure(true), [])

  // By value, so a caller that builds the labels on every render does not rebuild the renderer.
  const labelsKey = JSON.stringify(labels)
  const stableLabels = useMemo(() => JSON.parse(labelsKey) as ShareLabels, [labelsKey])

  const fonts = useMemo(() => {
    if (!data) {
      return null
    }
    const base = resolveVideoStyle().fonts
    const mono = getComputedStyle(document.body).getPropertyValue('--font-jetbrains-mono').trim()
    return resolveTrailFonts(current.fontFamily, base, mono)
  }, [data, current.fontFamily])

  // Only several segments are handed over. By value, as the labels: the names follow the live list.
  const nameById = new Map(input.segments.map((segment, i) => [segment.id, segmentNames[i] ?? segment.route.name]))
  const videoSegmentsKey = JSON.stringify(current.segments.length > 1
    ? current.segments.map(segment => [segment.id, nameById.get(segment.id) ?? segment.route.name])
    : [])
  const videoSegments = useMemo(() => {
    const listed = JSON.parse(videoSegmentsKey) as [string, string][]
    const byId = new Map(current.segments.map(segment => [segment.id, segment]))
    return listed.length > 0
      ? listed.map(([id, name]) => ({
        id,
        name,
        data: byId.get(id)!.route.data,
        ...segmentStyle(byId.get(id)!),
      }))
      : undefined
  }, [videoSegmentsKey, current.segments])

  const travelPacing = useMemo(() => resolveSegmentsTravelPacing(current.travelPacing, current.segments), [current.travelPacing, current.segments])

  const title = current.showTitle ? current.title.trim() || null : null
  const sampleText = `${title ?? ''}${Object.values(stableLabels).join('')}`
  const { key: fontsKey, pending: fontsPending } = useTrailStoryFontsReady(fonts, sampleText)

  const templateId = data ? resolveTrailTemplateId(current.templateId, data) : null
  const template = useMemo<VideoTemplate | null>(() => (
    templateId
      ? {
        ...VIDEO_TEMPLATES[templateId],
        size: FRAME_SIZES[current.aspect],
        outputSize: getOutputSize(current.aspect, current.quality),
        fps: current.fps,
      }
      : null
  ), [templateId, current.aspect, current.quality, current.fps])

  /** The renderer of the route, in content time, and what it was built with. */
  const content = useMemo(() => {
    if (!data || !template || !fonts || fontsKey === null) {
      return null
    }
    const placement = resolveStatsPlacement(STATS_LAYOUTS, current.statsArrangement, current.statsPosition)
    const options: ShareVideoOptions = {
      ...resolveVideoStyle(),
      ...(videoSegments && { segments: videoSegments }),
      frameSize: template.size,
      fonts,
      trackColor: resolveShareColor(current.trackColor),
      textColor: resolvePresetColor('white'),
      labels: stableLabels,
      title,
      background: { kind: 'dark' },
      statKeys: limitStatKeys(resolveTrailStatKeys(current.statKeys, data), template.maxStats),
      durationMs: current.durationMs,
      flyoverParts: resolvePartSeconds(current.timelineParts),
      travelPacing,
      statsArrangement: placement.arrangement,
      statsPosition: placement.position,
      cameraMode: current.cameraMode,
      baseMap: current.baseMap,
      terrainExaggeration,
      onBaseMapError: handleBaseMapError,
      peakLabels: current.peakLabels,
      placeNames: current.placeNames,
      contourLines: current.contourLines,
      labelLanguage,
      onOverlayError: handleOverlayError,
      cameraDistance: current.cameraDistance,
      cameraPitchDeg: current.cameraPitchDeg,
      trackWidthScale: TRACK_WIDTH_SCALES[current.trackWidthLevel],
      showRemainingRoute: current.showRemainingRoute,
      markerStyle: current.markerStyle,
      markerScale: MARKER_SCALES[current.markerSizeLevel],
      // Read once: later changes are applied in place (`setCameraViews`), never by rebuilding the renderer.
      cameraViews: useTrailStoryStore.getState().cameraViews,
    }
    return {
      options,
      size: template.size,
      renderer: template.createRenderer(data, options),
    }
    // `fontsKey` is a dependency on purpose: newly loaded fonts need new text measurements.
  }, [
    data, videoSegments, template, fonts, fontsKey, stableLabels, title,
    current.trackColor, current.statKeys, current.durationMs, current.timelineParts, travelPacing, current.statsArrangement, current.statsPosition,
    current.cameraMode, current.cameraDistance, current.cameraPitchDeg, current.trackWidthLevel, current.showRemainingRoute,
    current.markerStyle, current.markerSizeLevel, current.baseMap, terrainExaggeration, handleBaseMapError,
    current.peakLabels, current.placeNames, current.contourLines, labelLanguage, handleOverlayError,
  ])

  const renderer = content?.renderer ?? null

  // Photos and notes never rebuild the renderer of the route: they only wrap it. Only placed ones are played, and only
  // they may change the video renderer: a new one aborts the video being made and drops a finished one.
  const photos = useTrailStoryStore(useShallow(s => s.photos.filter(photo => photo.position)))
  const notes = useTrailStoryStore(useShallow(s => s.notes.filter(note => note.position)))
  // A setting that changes nothing in the video stays at its default, so that it does not rebuild the video renderer.
  const slowdown = useTrailStoryStore(s => (s.notes.some(note => note.position && note.pacing === 'slow')
    ? s.noteSettings.slowdown
    : DEFAULT_NOTE_SETTINGS.slowdown))
  const leadSeconds = useTrailStoryStore(s => (s.notes.some(note => note.position)
    ? s.noteSettings.leadSeconds
    : DEFAULT_NOTE_SETTINGS.leadSeconds))
  const schedule = useMemo(() => buildPhotoSchedule({
    photos,
    notes,
    slowdown,
    leadSeconds,
    segments: current.segments,
    durationMs: renderer?.durationMs ?? current.durationMs,
    timelineParts: current.timelineParts,
    travelPacing: current.travelPacing,
  }), [photos, notes, slowdown, leadSeconds, renderer, current.segments, current.durationMs, current.timelineParts, current.travelPacing])
  const keepPins = useTrailStoryStore.use.keepPhotoPins()
  const captionPlacement = useTrailStoryStore.use.captionPlacement()
  // As with the slowdown: a size nothing is drawn in stays at its default.
  const markerSizeLevel = useTrailStoryStore(s => (s.notes.some(note => note.position)
    ? s.noteSettings.markerSizeLevel
    : DEFAULT_NOTE_SETTINGS.markerSizeLevel))
  const markerStyle = useTrailStoryStore(s => (s.notes.some(note => note.position)
    ? s.noteSettings.markerStyle
    : DEFAULT_NOTE_SETTINGS.markerStyle))
  const textSizeLevel = useTrailStoryStore(s => (s.notes.some(note => note.position)
    ? s.noteSettings.textSizeLevel
    : DEFAULT_NOTE_SETTINGS.textSizeLevel))
  const travels = useMemo(() => (content
    ? getTrailTimeline(current.segments, content.renderer.durationMs, current.timelineParts).travels
    : []), [content, current.segments, current.timelineParts])
  const video = useMemo(() => content && {
    ...content,
    segments: current.segments,
    keepPins,
    captionPlacement,
    notes,
    noteSettings: {
      markerSizeLevel,
      markerStyle,
      textSizeLevel,
    },
    travelStartMs: travels[0]?.startMs,
    travelEndMs: travels.at(-1)?.endMs,
    getPlaceMs: createRouteClock({
      segments: current.segments,
      durationMs: content.renderer.durationMs,
      timelineParts: current.timelineParts,
      travelPacing: current.travelPacing,
    }).positionToContentMs,
  }, [content, travels, current.segments, current.timelineParts, current.travelPacing, keepPins, captionPlacement, notes, markerSizeLevel, markerStyle, textSizeLevel])
  const videoRenderer = useMemo(() => content && video && withPhotos(content.renderer, schedule, video), [content, video, schedule])

  // The draft is not in the store's notes: it changes the preview without touching the video being made.
  const draft = useMemo<TrailNote | null>(() => {
    if (!noteDraft) {
      return null
    }
    const { position, ...fields } = noteDraft
    return {
      ...DEFAULT_NOTE_FIELDS,
      ...sanitizeNotePatch(fields),
      id: NOTE_DRAFT_ID,
      position,
    }
  }, [noteDraft])
  // The draft takes the sizes and marker style picked, also before any note is placed, when the video still has the defaults.
  const draftSettings = useTrailStoryStore(useShallow(s => ({
    markerSizeLevel: s.noteSettings.markerSizeLevel,
    markerStyle: s.noteSettings.markerStyle,
    textSizeLevel: s.noteSettings.textSizeLevel,
  })))
  const previewRenderer = useMemo(() => (
    draft && content && video
      ? withPhotos(content.renderer, schedule, {
        ...video,
        noteSettings: draftSettings,
        draft,
      })
      : videoRenderer
  ), [draft, draftSettings, content, video, schedule, videoRenderer])

  useEffect(() => {
    if (content) {
      void loadCaptionFonts(schedule, content.options.fonts.text)
      void loadNoteFonts(draft ? [...notes, draft] : notes, content.options.fonts.text)
    }
  }, [content, schedule, notes, draft])

  // A renderer may hold a WebGL map (pooled per route, so a quick rebuild reuses it).
  useEffect(() => () => {
    renderer?.dispose?.()
  }, [renderer])

  const idleRenderer = useMemo(() => (
    data
      ? null
      : createIdleStageRenderer({
        baseMap: current.baseMap,
        terrainExaggeration,
        contourLines: current.contourLines,
        onBaseMapError: handleBaseMapError,
        onOverlayError: handleOverlayError,
      })
  ), [data, current.baseMap, terrainExaggeration, current.contourLines, handleBaseMapError, handleOverlayError])

  useEffect(() => () => {
    idleRenderer?.dispose()
  }, [idleRenderer])

  return {
    data,
    template,
    /** In content time (no photos): what camera views are edited with. */
    renderer,
    /** In video time, photos included: what is played and exported. */
    videoRenderer,
    /** What the preview plays: `videoRenderer`, with the draft over it while a note is written. */
    previewRenderer,
    schedule,
    idleRenderer,
    /** Part of the chosen basemap could not be loaded. */
    baseMapFailed: failure,
    /** Names or contour lines could not be loaded. */
    overlayFailed: overlayFailure,
    /** The basemap on screen: imagery stays when the standard map's style cannot be had. */
    shownBaseMap: failure && !getStandardStyle() ? 'satellite' as const : current.baseMap,
    /**
     * True while a change or its fonts have not reached the renderer yet; keep "make video" disabled meanwhile,
     * because the rebuild would abort the encode.
     */
    isPending: fontsPending || (current !== input && Object.entries(input).some(([key, value]) => current[key as keyof typeof input] !== value)),
  }
}
