import {
  FLYOVER_BLACKOUT_COLOR, FLYOVER_LINE_REFERENCE_HEIGHT, FLYOVER_MARKER_SCREEN_Y, FLYOVER_PITCH, FLYOVER_PRELOAD_POINT_TIMEOUT_MS, FLYOVER_PRELOAD_STEP_MS,
  FLYOVER_PRELOAD_TRANSITION_STEP_MS, FLYOVER_SKY, MAP_VERTICAL_FOV_RAD,
} from './constants'
import { combineSamplers, type ElevationSampler, type LoadedElevation, loadElevationSampler } from './demSampler'
import { computeFlatView, lngLatToViewPixel, loadSatelliteBackdrop } from './flatView'
import { getStandardStyle, loadStandardStyle, type VectorBaseStyle } from './flyoverBaseMap'
import { createFlyoverCamera, type FlyoverFrame, segmentOfFrame } from './flyoverCamera'
import { CONTOUR_LABEL_INTERVAL_M } from './flyoverContours'
import {
  createFlyoverMap, type FlyoverMapColors, type FlyoverMapHandle, type FlyoverMapParams, type FlyoverRouteColors,
} from './flyoverMap'
import { createMapPool, type MapLease } from './flyoverMapPool'
import type { FlyoverOverlayFactory } from './flyoverOverlay'
import { withFrameWidth } from './flyoverOverlayKit'
import type { FlyoverFramingRule } from './framing'
import { createLocalFrame, toLocal } from './geo'
import { publishMapNames } from './loadedMapNames'
import { drawMapAttribution } from './mapAttribution'
import { toCameraPose } from './mapCamera'
import { buildMapLabels, contourMarks, loadOsmFeatures, mergeMapLabels, type OsmFeature } from './mapLabelData'
import { createMapLabelLayer, type MapLabelLayer } from './mapLabelLayer'
import { drawMarkerShape, screenHeading } from './markerDraw'
import type { FlyoverTrackPoint } from './route'
import { drawRouteThumbnail } from './routeThumbnail'
import { createSegmentCamera, preloadStops, type SegmentCameraCache } from './segmentCamera'
import { withSegmentNames } from './segmentNameOverlay'
import { computeSegmentTimeline, timedExtent } from './segmentTimeline'
import { freeViewCamera, isAheadOfCamera, projectFromPose, stageVerticalFovRad } from './stageView'
import { createTravelPacing } from './travelPacing'
import { TERRAIN_EXAGGERATION } from '../../mapTiles'
import type { ShareRenderData } from '../../shareImage/types'
import type { ShareVideoOptions, StageView, VideoContext2D, VideoFrameRenderer, VideoLocator, VideoPin, VideoStage } from '../types'

/** Longest wait for tiles / terrain of one exported frame; after that the frame is drawn as it is. */
export const FLYOVER_FRAME_SETTLE_TIMEOUT_MS = 5000

const THUMBNAIL_LINE_WIDTH = 10
/** Distance on each side of the marker used to aim the arrow, as a share of the follow distance. */
const ARROW_HEADING_STEP_RATIO = 0.05

/** One map per activity, shared by the renderers that option changes keep rebuilding. */
const flyoverMapPool = createMapPool<FlyoverMapHandle, ShareRenderData, FlyoverMapParams>(createFlyoverMap)

/** The satellite thumbnail backdrop is this much smaller than the video (plenty for a carousel card). */
const THUMBNAIL_VIEW_SCALE = 0.5

/**
 * Terrain by route, so rebuilt renderers (option changes) do not fetch it again. Cached unstretched: every renderer
 * applies its own exaggeration, the same one it gives its map and camera.
 */
const elevationCache = new WeakMap<ShareRenderData, Promise<LoadedElevation>>()

/**
 * Camera paths whose tiles were already walked, per activity. The walk fills the browser's HTTP cache, which outlives
 * any map, so rebuilt renderers (e.g. a new track color) skip it.
 */
const preloadedPaths = new WeakMap<ShareRenderData, Set<string>>()

/** Named points around a route, so rebuilt renderers do not fetch them again. */
const namesCache = new WeakMap<ShareRenderData, Promise<OsmFeature[]>>()

/** Backdrops by activity, so rebuilt renderers (option changes) do not fetch the tiles again. */
const backdropCache = new WeakMap<ShareRenderData, Promise<HTMLCanvasElement>>()

interface PlacedPin {
  pin: VideoPin;
  x: number;
  y: number;
}

interface Params {
  data: ShareRenderData;
  options: ShareVideoOptions;
  size: { width: number; height: number; };
  /** Draws over the map (e.g. title and live stats); absent = the bare flyover. */
  createOverlay?: FlyoverOverlayFactory;
  /** How the camera makes room for the overlay in frames other than 9:16; absent = no room. */
  framing?: FlyoverFramingRule;
}

function toTrackPoints(data: ShareRenderData): FlyoverTrackPoint[] {
  return data.trackPoints.map((point, i) => ({
    lat: point.lat,
    lng: point.lng,
    altitudeM: data.timeline?.[i]?.altitudeM ?? 0,
  }))
}

/**
 * Flyover renderer. The camera is a pure function of time (see flyoverCamera); the WebGL map that
 * shows it is created lazily by the first `drawFrame` / `prepareFrame` and freed by `dispose`
 * (the renderer can be drawn again afterwards, which re-creates the map).
 *
 * With several `options.segments`, everything that follows a route reads those; `data` (their total) then only
 * identifies the map and feeds the overlay.
 */
export function createFlyoverRenderer({ data, options, size, createOverlay, framing }: Params): VideoFrameRenderer {
  /** The routes in playing order; a single segment is the same as none. */
  const routes: readonly ShareRenderData[] = options.segments && options.segments.length > 1
    ? options.segments.map(segment => segment.data)
    : [data]
  const tracks = routes.map(toTrackPoints)
  const pacings = routes.map(route => createTravelPacing(route, options.travelPacing))
  const timeline = routes.length > 1
    ? computeSegmentTimeline({
      durationMs: options.durationMs,
      parts: options.flyoverParts,
      segments: (options.segments ?? []).map(timedExtent),
    })
    : null
  const exaggeration = options.terrainExaggeration ?? TERRAIN_EXAGGERATION
  const baseMap = options.baseMap ?? 'satellite'
  const { markerScreenY, safeArea } = framing?.(size, options) ?? {}
  /** Line widths and the standard map are sized per video unit, so every frame shape and canvas size looks alike. */
  const toLineHeight = (frameHeightPx: number) => frameHeightPx * (FLYOVER_LINE_REFERENCE_HEIGHT / size.height)
  const thumbnailSize = {
    width: size.width * THUMBNAIL_VIEW_SCALE,
    height: size.height * THUMBNAIL_VIEW_SCALE,
  }
  /** Replaced in place by `setCameraViews`, so editing a view never rebuilds the renderer. */
  let cameraViews = options.cameraViews ?? []
  const segmentCameras: SegmentCameraCache = new Map()
  /** `terrains` = one sampler per route. */
  const buildCamera = (terrains: readonly ElevationSampler[] | null) => {
    const shared = {
      cameraDistance: options.cameraDistance,
      cameraMode: options.cameraMode,
      followPitchDeg: options.cameraPitchDeg,
      aspect: size.width / size.height,
      markerScreenY,
      safeArea,
      terrainExaggeration: exaggeration,
      views: cameraViews,
    }
    return timeline
      ? createSegmentCamera({
        ...shared,
        timeline,
        cache: segmentCameras,
        segments: tracks.map((points, i) => ({
          id: options.segments?.[i].id,
          points,
          travelProgressAt: pacings[i].progressAt,
          terrain: terrains?.[i],
        })),
      })
      : createFlyoverCamera(tracks[0], {
        ...shared,
        durationMs: options.durationMs,
        parts: options.flyoverParts,
        travelProgressAt: pacings[0].progressAt,
        terrain: terrains?.[0] ?? null,
      })
  }
  // Starts without terrain data (no occlusion avoidance); swapped for the full camera once the terrain is loaded.
  let camera = buildCamera(null)
  const cameraListeners = new Set<() => void>()
  const overlay = withSegmentNames(createOverlay?.({
    data,
    options,
    size,
    durationMs: camera.durationMs
  }), {
    options,
    size,
    timeline,
    markerScreenY: options.cameraMode === 'overhead' ? 0.5 : markerScreenY ?? FLYOVER_MARKER_SCREEN_Y,
  })
  /** Heights as the map draws them, one sampler per route; `terrain` answers for all of them. */
  let terrains: readonly ElevationSampler[] | null = null
  let terrain: ElevationSampler | null = null
  /** The samplers `elevation` was made of. */
  let loadedSamplers: readonly ElevationSampler[] = []
  /** Real heights, for the contour figures; also loaded for a flat map that has contour lines. */
  let elevation: ElevationSampler | null = null
  let terrainRequested = false
  let terrainFailure: unknown = null
  const routeLines = routes.map(route => route.trackPoints.map(p => [p.lng, p.lat] as [number, number]))
  const mapRoutes = {
    route: routeLines[0],
    ...(timeline && { routes: routeLines }),
  }

  /** One per route. */
  const trackColors = routes.map((_, i) => (timeline && options.segments?.[i].trackColor) || options.trackColor)
  const colors = {
    track: options.trackColor,
    // The standard map is light, where the white line used over imagery would disappear.
    base: baseMap === 'standard' ? options.backgroundColors.dark : options.baseRouteColors.image,
  }
  const routeStyle = {
    widthScale: options.trackWidthScale ?? 1,
    showRemaining: options.showRemainingRoute ?? true,
  }
  /** One entry per route when there are several. */
  const perRoute = (color: FlyoverMapColors): FlyoverRouteColors => (timeline
    ? trackColors.map(track => ({
      ...color,
      track,
    }))
    : color)
  const followPitchDeg = options.cameraPitchDeg ?? FLYOVER_PITCH.follow
  // A template that lets the user pick the pitch always gets the sky: far away the horizon shows at the default pitch
  // too, as a black band. Without that setting the picture is left as it was. A flat map has no mountains to hide its
  // far edge, so it gets the sky as well.
  const autoSky = options.cameraMode !== 'overhead' && (options.cameraPitchDeg !== undefined || exaggeration <= 0)
  // A custom view tilts the camera towards the horizon too.
  const showSky = () => autoSky || camera.views.placed.length > 0
  // Seen through the map where it leaves pixels partly transparent: the row on the horizon, between sky and ground,
  // which would otherwise show as a dark line.
  const backdropColor = () => (showSky() ? FLYOVER_SKY['horizon-color'] : options.backgroundColors.dark)
  const markerStyle = options.markerStyle ?? 'dot'
  const markerScale = options.markerScale ?? 1

  const contours = options.contourLines ?? false
  const peakLabels = options.peakLabels ?? false
  // The standard map names places itself; with peak labels on it is drawn here too, so that nothing overlaps.
  const placeLabels = baseMap === 'satellite' ? (options.placeNames ?? false) : peakLabels
  const wantsNames = peakLabels || placeLabels
  /** One list per route. Null until loaded (or failed, which leaves the built-in peaks). */
  let features: OsmFeature[][] | null = null
  let namesFailed = false
  let namesRequested: Promise<void> | null = null
  let labelLayer: { camera: typeof camera; elevation: ElevationSampler | null; layer: MapLabelLayer; } | null = null

  /** Loads the names once per route. Never rejects: a video without some names is better than none. */
  function ensureNames(): Promise<void> {
    if (!wantsNames) {
      return Promise.resolve()
    }
    namesRequested ??= (() => {
      const loading = routes.map((route) => {
        const names = namesCache.get(route) ?? loadOsmFeatures(route.trackPoints)
        if (!namesCache.has(route)) {
          namesCache.set(route, names)
          names.catch(() => namesCache.delete(route))
        }
        return names
      })
      return Promise.all(loading).then((loaded) => {
        features = loaded
        routes.forEach((route, i) => publishMapNames(route.trackPoints, loaded[i]))
      }, (error: unknown) => {
        console.error('Map names could not be loaded', error)
        features = routes.map(() => [])
        namesFailed = true
        options.onOverlayError?.()
      })
    })()
    return namesRequested
  }

  /** The labels for the current camera; null until the names and heights they need are there. */
  function labels(): MapLabelLayer | null {
    if ((!wantsNames && !contours) || (wantsNames && !features) || (exaggeration > 0 && !terrain)) {
      return null
    }
    if (labelLayer?.camera !== camera || labelLayer.elevation !== elevation) {
      const names = features?.map((found, i) => buildMapLabels({
        route: routes[i].trackPoints,
        features: found,
        language: options.labelLanguage ?? 'en',
        peaks: peakLabels,
        places: placeLabels,
      })) ?? []
      const figures = contours && elevation
        ? routes.map((route, i) => contourMarks(route.trackPoints, loadedSamplers[i], CONTOUR_LABEL_INTERVAL_M))
        : []
      labelLayer = {
        camera,
        elevation,
        layer: createMapLabelLayer({
          labels: timeline ? mergeMapLabels([...names, ...figures]) : [...names, ...figures].flat(),
          camera,
          terrain,
          exaggeration,
          options,
          size,
          occupied: overlay?.occupied,
        }),
      }
    }
    return labelLayer.layer
  }

  /** Screen direction of travel at `frame`'s moving point, for a `project` of the view being drawn. */
  function arrowHeading(project: (lng: number, lat: number) => { x: number; y: number; }, frame: Pick<FlyoverFrame, 'progress' | 'segment'>, cameraBearingDeg: number): number {
    const { route, totalM, followDistanceM } = segmentOfFrame(camera, frame)
    return screenHeading({
      route,
      project,
      distanceM: frame.progress * totalM,
      stepM: followDistanceM * ARROW_HEADING_STEP_RATIO,
      cameraBearingDeg,
    })
  }

  /** Where the moving point of `frame` is. */
  function markerPoint(frame: FlyoverFrame) {
    const { route, totalM } = segmentOfFrame(camera, frame)
    return route.pointAt(frame.progress * totalM)
  }

  /** The terrain around one route, loaded once and shared by every renderer. */
  function loadTerrain(route: ShareRenderData, points: FlyoverTrackPoint[]): Promise<LoadedElevation> {
    const cached = elevationCache.get(route)
    if (cached) {
      return cached
    }
    const loading = loadElevationSampler(points, 1)
    elevationCache.set(route, loading)
    // A failed load must not be cached.
    loading.catch(() => elevationCache.delete(route))
    return loading
  }

  /** Loads the terrain once per route, then rebuilds the camera with it, once. The map is not touched. */
  function ensureTerrain(): Promise<void> {
    // Flat: the camera stays at height 0 and nothing can hide the route; only contour figures need heights.
    if (exaggeration <= 0 && !(options.contourLines ?? false)) {
      return Promise.resolve()
    }
    terrainRequested = true
    // Each route has its own area and tile budget: one area around all of them would be too coarse.
    return Promise.all(routes.map((route, i) => loadTerrain(route, tracks[i]))).then((loaded) => {
      const samplers = loaded.map(({ sampler }) => sampler)
      // Every exported frame asks again: the camera that already has this terrain is not rebuilt.
      if (elevation && samplers.every((sampler, i) => sampler === loadedSamplers[i])) {
        return
      }
      const real = timeline ? combineSamplers(samplers) : samplers[0]
      if (exaggeration <= 0) {
        loadedSamplers = samplers
        elevation = real
        return
      }
      const stretch = (sampler: ElevationSampler): ElevationSampler => (lng, lat) => {
        const meters = sampler(lng, lat)
        return meters === null ? null : meters * exaggeration
      }
      const stretched = samplers.map(stretch)
      // Recorded only once the camera is built: a build that threw is tried again, not skipped as done.
      camera = buildCamera(stretched)
      loadedSamplers = samplers
      elevation = real
      terrains = stretched
      terrain = timeline ? combineSamplers(stretched) : stretched[0]
      cameraListeners.forEach(listener => listener())
    }, (error: unknown) => {
      terrainFailure = error
      // A flat map is complete without it, apart from the contour figures.
      if (exaggeration > 0) {
        throw error
      }
      console.error('Contour figures are left out: the elevation data could not be loaded', error)
      options.onOverlayError?.()
    })
  }

  let lease: MapLease<FlyoverMapHandle> | null = null
  /** The camera of the last stage draw, for `projectStage`. */
  let stageFrame: FlyoverFrame | null = null
  /** The pins of the last stage draw, bottom to top, with their tips in stage pixels, for `stagePinAt`. */
  let stagePins: { width: number; height: number; unit: number; placed: PlacedPin[]; } | null = null
  let failed = false
  let styleRequested = false

  /** The standard style when this renderer wants it and it is there; null = satellite. */
  const baseStyle = (): VectorBaseStyle | null => (baseMap === 'standard' ? getStandardStyle() : null)

  /** Fetches the standard style once per renderer; until it arrives the map keeps what it shows. */
  function requestStyle() {
    if (baseMap === 'standard' && !styleRequested && !getStandardStyle()) {
      styleRequested = true
      loadStandardStyle().catch((error: unknown) => {
        console.error('The standard map could not be loaded', error)
        options.onBaseMapError?.()
      })
    }
  }

  /** Joins (or starts) the map shared by every renderer of this activity. */
  function ensureMap(width: number, height: number): Promise<FlyoverMapHandle> {
    if (!lease) {
      lease = flyoverMapPool.acquire(data, {
        ...mapRoutes,
        colors: perRoute(colors),
        routeStyle,
        sky: showSky(),
        baseStyle: baseStyle(),
        terrainExaggeration: exaggeration,
        contours,
        initial: camera.frameAt(0),
        width,
        height,
        lineHeight: toLineHeight(height),
      })
      const mine = lease
      mine.promise.catch((error: unknown) => {
        if (lease === mine) {
          lease = null
          failed = true
        }
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          console.error('Flyover map could not be created', error)
        }
      })
    }
    return lease.promise
  }

  function drawPlaceholder(ctx: VideoContext2D) {
    // Every route has local meters of its own: move them all into those of the first.
    const origin = camera.segments[0].route.center
    const lines = camera.segments.map(({ route }) => {
      const by = toLocal(route.center.lat, route.center.lng, createLocalFrame(origin.lat, origin.lng))
      return route.samples.map(p => ({
        x: p.x + by.x,
        y: p.y + by.y,
      }))
    })
    drawRouteThumbnail(ctx, {
      width: size.width,
      height: size.height,
      routes: lines,
      background: options.backgroundColors.dark,
      routeColors: trackColors,
      lineWidth: Math.min(size.width, size.height) * 0.012 * routeStyle.widthScale,
    })
  }

  /** `toUnits` maps map canvas pixels to video units: `(pixel - x|y) * scale`. */
  function drawMarker(ctx: VideoContext2D, map: FlyoverMapHandle, frame: FlyoverFrame, toUnits: { x: number; y: number; scale: number; }) {
    const alpha = frame.markerAlpha
    // A held picture is from another camera or terrain: the marker would not sit on its route.
    if (alpha <= 0.01 || map.isHolding()) {
      return
    }
    const at = markerPoint(frame)
    const point = map.project(at.lng, at.lat)
    ctx.save()
    ctx.globalAlpha = alpha
    drawMarkerShape(ctx, {
      x: (point.x - toUnits.x) * toUnits.scale,
      y: (point.y - toUnits.y) * toUnits.scale,
      style: markerStyle,
      scale: markerScale,
      headingRad: markerStyle === 'arrow' ? arrowHeading(map.project, frame, frame.camera.bearingDeg) : 0,
      fill: options.markerColor,
      ring: trackColors[frame.segment?.index ?? 0],
    })
    ctx.restore()
  }

  /** How far from the camera a place on the ground is; null when it is behind it. */
  function distanceAhead(map: FlyoverMapHandle, frame: FlyoverFrame, lng: number, lat: number): number | null {
    const pose = toCameraPose(frame.camera, frame.camera.target.altM)
    const altM = terrain?.(lng, lat) ?? map.groundAt(lng, lat) ?? frame.camera.target.altM
    if (!isAheadOfCamera(pose, {
      lng,
      lat,
      altM,
    })) {
      return null
    }
    const { x, y } = toLocal(lat, lng, createLocalFrame(pose.lat, pose.lng))
    return Math.hypot(x, y, altM - pose.altitudeM)
  }

  /**
   * The pins in front of the camera, bottom to top: those under the moving point, then those over it, each far to near.
   * Their tips are in the pixels of the map canvas.
   */
  function placePins(map: FlyoverMapHandle, frame: FlyoverFrame, pins: readonly VideoPin[]): PlacedPin[] {
    // A held picture is from another camera or terrain: the pins would not sit on their places.
    if (!pins.length || map.isHolding()) {
      return []
    }
    return pins
      .flatMap((pin) => {
        const away = distanceAhead(map, frame, pin.lng, pin.lat)
        return away === null
          ? []
          : [{
            pin,
            away,
            ...map.project(pin.lng, pin.lat),
          }]
      })
      .sort((a, b) => Number(!!a.pin.overPoint) - Number(!!b.pin.overPoint) || b.away - a.away)
  }

  /** For the foreground: coordinates in video units. `toUnits` as in `drawMarker`. */
  function locator(map: FlyoverMapHandle, frame: FlyoverFrame, toUnits: { x: number; y: number; scale: number; }): VideoLocator {
    return (lng, lat) => {
      if (map.isHolding() || distanceAhead(map, frame, lng, lat) === null) {
        return null
      }
      const { x, y } = map.project(lng, lat)
      return {
        x: (x - toUnits.x) * toUnits.scale,
        y: (y - toUnits.y) * toUnits.scale,
      }
    }
  }

  /** The pins of one side of the moving point. `toUnits` as in `drawMarker`. */
  function drawPins(ctx: VideoContext2D, placed: readonly PlacedPin[], overPoint: boolean, toUnits: { x: number; y: number; scale: number; }) {
    placed.filter(({ pin }) => !!pin.overPoint === overPoint)
      .forEach(({ pin, x, y }) => pin.draw(ctx, (x - toUnits.x) * toUnits.scale, (y - toUnits.y) * toUnits.scale))
  }

  function drawOverlay(ctx: VideoContext2D, tMs: number, { progress, markerAlpha, segment, camera: { bearingDeg } }: FlyoverFrame) {
    overlay?.draw(ctx, tMs, {
      progress,
      bearingDeg,
      markerAlpha,
      ...(segment && { segment }),
    })
  }

  /** For the foreground: what the overlay covers at `tMs`, measured only when asked. */
  function occupiedAt(ctx: VideoContext2D, tMs: number) {
    const measure = overlay?.occupied
    return measure && (() => {
      ctx.save()
      const areas = measure(ctx, tMs)
      ctx.restore()
      return areas
    })
  }

  /** Darkens the map picture (`width` x `height` in the units of `ctx`) while the video fades to another segment. */
  function drawBlackout(ctx: VideoContext2D, { segment }: FlyoverFrame, width: number, height: number) {
    if (!segment?.blackout) {
      return
    }
    ctx.save()
    ctx.globalAlpha = segment.blackout
    ctx.fillStyle = FLYOVER_BLACKOUT_COLOR
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }

  /** The ready map, or null after making sure the terrain and the map (`width` x `height`) are on their way. */
  function requestMap(width: number, height: number): FlyoverMapHandle | null {
    requestStyle()
    void ensureNames()
    if (!terrainRequested && !terrainFailure) {
      ensureTerrain().catch((error: unknown) => {
        console.error('Flyover terrain could not be loaded; the camera will not avoid hills', error)
      })
    }
    if (!lease?.handle && !failed) {
      ensureMap(width, height).catch(() => undefined)
    }
    // The shared map may be there already.
    return lease?.handle ?? null
  }

  /**
   * Renders `frame` on the shared map. Every caller states the whole viewport: another renderer (or a stage draw) may
   * have left the map with a different one.
   */
  function renderMap(map: FlyoverMapHandle, frame: FlyoverFrame, { width, height, lineHeight = height, fovRad = MAP_VERTICAL_FOV_RAD }: { width: number; height: number; lineHeight?: number; fovRad?: number; }) {
    // Without the standard style the imagery stays, and so does its line color.
    const imageryStays = baseMap === 'standard' && !getStandardStyle()
    map.setColors(perRoute(imageryStays ? {
      ...colors,
      base: options.baseRouteColors.image,
    } : colors))
    map.setRouteStyle(routeStyle)
    map.setSky(showSky())
    map.setTerrain(exaggeration)
    map.setContours(contours)
    // Only once there are names to draw instead.
    map.setBaseLabelsHidden(placeLabels && features !== null && !namesFailed)
    // Not before the standard style is there: the map keeps its basemap meanwhile.
    if (baseMap === 'satellite' || getStandardStyle()) {
      map.setBaseMap(baseStyle())
    }
    map.setBaseMapErrorListener(options.onBaseMapError ?? null)
    map.setOverlayErrorListener(options.onOverlayError ?? null)
    map.setSize(width, height, toLineHeight(lineHeight))
    map.setVerticalFov(fovRad)
    map.render(frame)
  }

  /** Draws in video units inside the stage's frame, clipped to it. */
  function inFrame(ctx: VideoContext2D, { frame }: VideoStage, draw: () => void) {
    ctx.save()
    ctx.translate(frame.x, frame.y)
    ctx.scale(frame.width / size.width, frame.height / size.height)
    ctx.beginPath()
    ctx.rect(0, 0, size.width, size.height)
    ctx.clip()
    withFrameWidth(ctx, frame.width, draw)
    ctx.restore()
  }

  function drawAttribution(ctx: VideoContext2D, map: FlyoverMapHandle) {
    drawMapAttribution(ctx, map.shownBaseMap(), exaggeration > 0 || contours, options, size, wantsNames)
  }

  /** The video's frame at `tMs`, seen from `view` instead of the video's camera. */
  function freeViewFrame(map: FlyoverMapHandle, view: StageView, tMs: number): FlyoverFrame {
    const video = camera.frameAt(tMs)
    const groundAt = (lng: number, lat: number) => terrain?.(lng, lat) ?? map.groundAt(lng, lat)
    return {
      ...freeViewCamera(view, groundAt, video.camera.target.altM),
      progress: video.progress,
      // The video's terrain fade belongs to its own camera.
      markerAlpha: 1,
      ...(video.segment && { segment: video.segment }),
    }
  }

  /** The video's frame at `tMs`, with `adjust` in place of its orbit. */
  function adjustedFrame(tMs: number, adjust: VideoStage['adjust']): FlyoverFrame {
    const video = camera.frameAt(tMs)
    if (!adjust) {
      return video
    }
    const { bearingDeg, pitchDeg, distanceM } = adjust
    return {
      ...video,
      camera: {
        ...video.camera,
        bearingDeg,
        pitchDeg,
        distanceM,
      },
    }
  }

  /** false when the marker is behind a free view's camera (its projection would be meaningless). */
  function isMarkerAhead(map: FlyoverMapHandle, frame: FlyoverFrame): boolean {
    const at = markerPoint(frame)
    const altM = terrain?.(at.lng, at.lat) ?? map.groundAt(at.lng, at.lat) ?? (at.altM * exaggeration)
    return isAheadOfCamera(toCameraPose(frame.camera, frame.camera.target.altM), {
      ...at,
      altM,
    })
  }

  let backdrop: HTMLCanvasElement | null = null
  const thumbnailView = computeFlatView(camera.flatCenter.lat, camera.flatCenter.lng, camera.flatDistanceM, thumbnailSize.width, thumbnailSize.height)

  /** The final top-down shot without WebGL: satellite tiles, the whole routes and the last end point. */
  function drawThumbnail(ctx: VideoContext2D) {
    if (!backdrop) {
      drawPlaceholder(ctx)
      return
    }
    const toCanvas = size.width / thumbnailSize.width
    ctx.drawImage(backdrop, 0, 0, size.width, size.height)
    ctx.save()
    ctx.lineWidth = THUMBNAIL_LINE_WIDTH * routeStyle.widthScale
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    routeLines.forEach((line, index) => {
      ctx.strokeStyle = trackColors[index]
      ctx.beginPath()
      line.forEach(([lng, lat], i) => {
        const p = lngLatToViewPixel(thumbnailView, lng, lat)
        if (i === 0) {
          ctx.moveTo(p.x * toCanvas, p.y * toCanvas)
        } else {
          ctx.lineTo(p.x * toCanvas, p.y * toCanvas)
        }
      })
      ctx.stroke()
    })
    ctx.restore()
    const project = (lng: number, lat: number) => {
      const p = lngLatToViewPixel(thumbnailView, lng, lat)
      return {
        x: p.x * toCanvas,
        y: p.y * toCanvas,
      }
    }
    const lastLine = routeLines[routeLines.length - 1]
    const end = lastLine[lastLine.length - 1]
    const p = project(end[0], end[1])
    ctx.save()
    drawMarkerShape(ctx, {
      x: p.x,
      y: p.y,
      style: markerStyle,
      scale: markerScale,
      headingRad: markerStyle === 'arrow' ? arrowHeading(project, camera.frameAt(camera.durationMs), 0) : 0,
      fill: options.markerColor,
      // The dot keeps the context's stroke style, as this thumbnail always has.
      ring: markerStyle === 'arrow' ? trackColors[trackColors.length - 1] : undefined,
    })
    ctx.restore()
  }

  return {
    durationMs: camera.durationMs,
    drawThumbnail(ctx) {
      drawThumbnail(ctx)
      drawOverlay(ctx, camera.durationMs, camera.frameAt(camera.durationMs))
    },
    async loadThumbnail() {
      let pendingBackdrop = backdropCache.get(data)
      if (!pendingBackdrop) {
        pendingBackdrop = loadSatelliteBackdrop(thumbnailView)
        backdropCache.set(data, pendingBackdrop)
        // A failed load must not be cached, or the card would never recover.
        pendingBackdrop.catch(() => backdropCache.delete(data))
      }
      backdrop = await pendingBackdrop
    },
    isReady: () => failed || !!lease?.handle,
    drawFrame(ctx, tMs, foreground, pins = []) {
      // Map pixels = the canvas being drawn on (preview is smaller than the export).
      const width = ctx.canvas.width
      const height = ctx.canvas.height
      const handle = requestMap(width, height)
      if (!handle) {
        drawPlaceholder(ctx)
        drawOverlay(ctx, tMs, camera.frameAt(tMs))
        foreground?.(ctx, () => null, occupiedAt(ctx, tMs))
        return
      }
      const frame = camera.frameAt(tMs)
      renderMap(handle, frame, {
        width,
        height,
      })
      // The map canvas can have transparent gaps (tiles not loaded yet); never show the previous frame through them.
      ctx.fillStyle = backdropColor()
      ctx.fillRect(0, 0, size.width, size.height)
      ctx.drawImage(handle.canvas, 0, 0, handle.canvas.width, handle.canvas.height, 0, 0, size.width, size.height)
      // A held picture is from another camera or terrain: the names would not sit on their places.
      if (!handle.isHolding()) {
        labels()?.draw(ctx, tMs)
      }
      const placed = placePins(handle, frame, pins)
      const toVideo = {
        x: 0,
        y: 0,
        scale: size.width / width,
      }
      drawPins(ctx, placed, false, toVideo)
      drawMarker(ctx, handle, frame, toVideo)
      drawPins(ctx, placed, true, toVideo)
      drawBlackout(ctx, frame, size.width, size.height)
      drawOverlay(ctx, tMs, frame)
      foreground?.(ctx, locator(handle, frame, {
        x: 0,
        y: 0,
        scale: size.width / width,
      }), occupiedAt(ctx, tMs))
      drawAttribution(ctx, handle)
    },
    drawStage(ctx, tMs, stage) {
      const { width, height, view } = stage
      const handle = requestMap(width, height)
      ctx.fillStyle = backdropColor()
      ctx.fillRect(0, 0, width, height)
      stagePins = null
      if (!handle) {
        inFrame(ctx, stage, () => {
          drawPlaceholder(ctx)
          if (!view) {
            drawOverlay(ctx, tMs, camera.frameAt(tMs))
            stage.foreground?.(ctx, () => null, occupiedAt(ctx, tMs))
          }
        })
        return false
      }
      const frame = view ? freeViewFrame(handle, view, tMs) : adjustedFrame(tMs, stage.adjust)
      renderMap(handle, frame, {
        width,
        height,
        lineHeight: stage.frame.height,
        fovRad: stageVerticalFovRad(stage),
      })
      stageFrame = frame
      // The whole map canvas: MapLibre caps very large canvases below the requested size.
      ctx.drawImage(handle.canvas, 0, 0, handle.canvas.width, handle.canvas.height, 0, 0, width, height)
      const names = handle.isHolding() ? null : labels()
      if (names && !view) {
        inFrame(ctx, stage, () => names.draw(ctx, tMs))
      } else if (names) {
        const unit = stage.frame.width / size.width
        ctx.save()
        ctx.translate(stage.frame.x, stage.frame.y)
        ctx.scale(unit, unit)
        names.drawView(ctx, frame, {
          left: -stage.frame.x / unit,
          top: -stage.frame.y / unit,
          right: (width - stage.frame.x) / unit,
          bottom: (height - stage.frame.y) / unit,
        })
        ctx.restore()
      }
      const unit = stage.frame.width / size.width
      const placed = placePins(handle, frame, stage.pins ?? [])
      if (placed.length) {
        stagePins = {
          width,
          height,
          unit,
          placed,
        }
      }
      // Like the marker, not clipped to the frame.
      const drawStagePins = (overPoint: boolean) => {
        if (!placed.length) {
          return
        }
        ctx.save()
        ctx.translate(stage.frame.x, stage.frame.y)
        ctx.scale(unit, unit)
        withFrameWidth(ctx, stage.frame.width, () => drawPins(ctx, placed, overPoint, {
          x: stage.frame.x,
          y: stage.frame.y,
          scale: 1 / unit,
        }))
        ctx.restore()
      }
      drawStagePins(false)
      if (!view || isMarkerAhead(handle, frame)) {
        // The marker is not part of the overlay: it may sit outside the frame, so it is not clipped.
        ctx.save()
        ctx.translate(stage.frame.x, stage.frame.y)
        ctx.scale(unit, unit)
        drawMarker(ctx, handle, frame, {
          x: stage.frame.x,
          y: stage.frame.y,
          scale: 1 / unit,
        })
        ctx.restore()
      }
      drawStagePins(true)
      if (!view) {
        drawBlackout(ctx, frame, width, height)
        inFrame(ctx, stage, () => {
          drawOverlay(ctx, tMs, frame)
          if (!stage.adjust) {
            stage.foreground?.(ctx, locator(handle, frame, {
              x: stage.frame.x,
              y: stage.frame.y,
              scale: size.width / stage.frame.width,
            }), occupiedAt(ctx, tMs))
          }
          drawAttribution(ctx, handle)
        })
      }
      return true
    },
    isStageComplete: () => lease?.handle?.isComplete?.() ?? true,
    screenPointAt(tMs, lng, lat) {
      const frame = camera.frameAt(tMs)
      const at = projectFromPose(toCameraPose(frame.camera, frame.camera.target.altM), {
        lng,
        lat,
        altM: terrain?.(lng, lat) ?? frame.camera.target.altM,
      }, size.width / size.height)
      return at && {
        x: at.x * size.width,
        y: at.y * size.height,
      }
    },
    projectStage(lng, lat) {
      const handle = lease?.handle
      if (!handle || !stageFrame) {
        return null
      }
      const altM = terrain?.(lng, lat) ?? handle.groundAt(lng, lat) ?? stageFrame.camera.target.altM
      if (!isAheadOfCamera(toCameraPose(stageFrame.camera, stageFrame.camera.target.altM), {
        lat,
        lng,
        altM,
      })) {
        return null
      }
      const { x, y } = handle.project(lng, lat)
      return {
        x: x / handle.canvas.width,
        y: y / handle.canvas.height,
      }
    },
    stagePinAt(x, y, slack) {
      if (!stagePins) {
        return null
      }
      const { width, height, unit, placed } = stagePins
      const hit = placed.findLast(at => at.pin.contains(((x * width) - at.x) / unit, ((y * height) - at.y) / unit, (slack * width) / unit))
      return hit?.pin.id ?? null
    },
    subscribeCamera(listener) {
      cameraListeners.add(listener)
      return () => {
        cameraListeners.delete(listener)
      }
    },
    setCameraViews(views) {
      cameraViews = views
      camera = buildCamera(terrains)
    },
    cameraViewLayout: () => camera.views,
    viewValuesAt: (tMs, orbit, current) => camera.viewValuesAt(tMs, orbit, current),
    viewCameraAt: (tMs, views) => camera.viewCameraAt(tMs, views),
    viewAt(tMs) {
      const { target, distanceM, bearingDeg, pitchDeg, aimOffsetDeg } = camera.frameAt(tMs).camera
      return {
        target: {
          lng: target.lng,
          lat: target.lat,
        },
        distanceM,
        bearingDeg,
        pitchDeg,
        aimOffsetDeg,
      }
    },
    async preload({ size: previewSize, signal, onProgress }) {
      const throwIfAborted = () => {
        if (signal.aborted) {
          throw new DOMException('Preload aborted', 'AbortError')
        }
      }
      // Terrain failures only mean no occlusion avoidance; the walk (and the preview) still work.
      await ensureTerrain().catch(() => undefined)
      await ensureNames()
      throwIfAborted()
      const path = `${options.durationMs}|${options.cameraDistance}|${options.cameraMode ?? 'auto'}|${followPitchDeg}|${JSON.stringify(options.flyoverParts ?? {})}|${pacings.map(({ mode }) => mode).join()}|${baseMap}|${exaggeration}|${contours}|${previewSize.width}x${previewSize.height}|${JSON.stringify(camera.views.placed)}`
      // Views may be replaced during the walk, which has to stay on the path its key names.
      const walkedCamera = camera
      const walked = preloadedPaths.get(data) ?? new Set<string>()
      preloadedPaths.set(data, walked)
      if (walked.has(path)) {
        onProgress(1)
        return
      }
      // A map of its own: the preview map jumps back to the playback position every frame, and MapLibre aborts the
      // requests of tiles that leave the view, so sharing it would cancel most of the walk. This one only exists to
      // pull the tiles into the browser's HTTP cache, from which the preview map then gets them quickly.
      // Without the style the preview shows satellite imagery, so walk that.
      if (baseMap === 'standard') {
        await loadStandardStyle().catch(() => undefined)
        throwIfAborted()
      }
      const walker = await createFlyoverMap({
        ...mapRoutes,
        colors: perRoute(colors),
        baseStyle: baseStyle(),
        terrainExaggeration: exaggeration,
        contours,
        initial: walkedCamera.frameAt(0),
        width: previewSize.width,
        height: previewSize.height,
        lineHeight: toLineHeight(previewSize.height),
        withoutRoute: true,
      }, signal)
      const release = () => walker.dispose()
      signal.addEventListener('abort', release)
      try {
        const stops = preloadStops(walkedCamera.durationMs, FLYOVER_PRELOAD_STEP_MS, timeline?.transitions, FLYOVER_PRELOAD_TRANSITION_STEP_MS)
        for (const [i, tMs] of stops.entries()) {
          throwIfAborted()
          walker.render(walkedCamera.frameAt(tMs))
          await walker.settle(FLYOVER_PRELOAD_POINT_TIMEOUT_MS)
          throwIfAborted()
          onProgress((i + 1) / stops.length)
        }
        walked.add(path)
      } finally {
        signal.removeEventListener('abort', release)
        walker.dispose()
      }
    },
    async prepareFrame(tMs) {
      // The exported camera must not depend on how far the terrain happened to load.
      await ensureTerrain()
      await ensureNames()
      // Rejects when the standard map cannot be had, so the export fails instead of using another basemap.
      if (baseMap === 'standard') {
        await loadStandardStyle().catch((error: unknown) => {
          options.onBaseMapError?.()
          throw error
        })
      }
      const map = await ensureMap(size.width, size.height)
      renderMap(map, camera.frameAt(tMs), size)
      await map.settle(FLYOVER_FRAME_SETTLE_TIMEOUT_MS)
    },
    dispose() {
      lease?.release()
      lease = null
      failed = false
    },
  }
}
