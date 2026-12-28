'use client'

import { Center, Loader } from '@mantine/core'
import { Dropzone } from '@mantine/dropzone'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import clsx from 'clsx'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { useCameraViewEditor } from '@/hooks/trailStory/useCameraViewEditor'
import { usePhotoTrackPrimary } from '@/hooks/trailStory/usePhotoTrackPrimary'
import { usePinClicks } from '@/hooks/trailStory/usePinClicks'
import { useSegmentNames } from '@/hooks/trailStory/useSegmentNames'
import { useTrailStoryCapability } from '@/hooks/trailStory/useTrailStoryCapability'
import { useTrailStoryExport } from '@/hooks/trailStory/useTrailStoryExport'
import { useTrailStoryFullscreen } from '@/hooks/trailStory/useTrailStoryFullscreen'
import { useTrailStoryLabels } from '@/hooks/trailStory/useTrailStoryLabels'
import { useTrailStoryLeaveGuard } from '@/hooks/trailStory/useTrailStoryLeaveGuard'
import { useTrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { useTrailStoryPlayer } from '@/hooks/trailStory/useTrailStoryPlayer'
import { useTrailStoryRenderer } from '@/hooks/trailStory/useTrailStoryRenderer'
import { useTrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { FRAME_SIZES } from '@/lib/shareVideo/videoSize'
import { IDLE_FRAME_SIZE } from '@/lib/trailStory/idleStageRenderer'
import { NOTE_DRAFT_ID } from '@/lib/trailStory/notes'
import { splitDroppedFiles } from '@/lib/trailStory/photoFiles'
import type { StageLayout } from '@/lib/trailStory/stageLayout'
import type { TrailStoryStep } from '@/store/trailStory/trailStorySlice'
import { useTrailStoryActions, useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { InfoPanel } from './InfoPanel'
import { LeaveConfirmModal } from './LeaveConfirmModal'
import { ExportStep } from './panel/export/ExportStep'
import { PhotoUndoToast } from './panel/media/PhotoUndoToast'
import { SettingsPanel } from './panel/SettingsPanel'
import { CameraStep } from './panel/steps/CameraStep'
import { MapStep } from './panel/steps/MapStep'
import { MediaStep } from './panel/steps/MediaStep'
import { RouteStep } from './panel/steps/RouteStep'
import { StyleStep } from './panel/steps/StyleStep'
import { TimeStep } from './panel/steps/TimeStep'
import { CameraDock } from './playbar/camera/CameraDock'
import { TIMELINE_TAB_ID } from './playbar/camera/TimelineTab'
import { PhotoPickLayer } from './preview/PhotoPickLayer'
import { PreviewStage } from './preview/PreviewStage'
import { StepNav } from './StepNav'
import classes from './trailStory.module.scss'
import { TrailStoryHeader } from './TrailStoryHeader'
import { TrailStoryNavDrawer } from './TrailStoryNavDrawer'

/** Matches Tailwind's `lg` breakpoint. */
const DESKTOP_QUERY = '(min-width: 64em)'

export function TrailStoryApp() {
  const t = useTranslations('trail-story')
  const isDesktop = useMediaQuery(DESKTOP_QUERY, true, { getInitialValueInEffect: false })
  const [menuOpened, menu] = useDisclosure(false)
  const [guideDismissed, setGuideDismissed] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const keyboardInset = useKeyboardInset(workspaceRef)

  const segments = useTrailStoryStore.use.segments()
  const hasRoute = segments.length > 0
  const activeStep = useTrailStoryStore.use.activeStep()
  const infoOpen = useTrailStoryStore.use.infoOpen()
  const durationMs = useTrailStoryStore.use.durationMs()
  const aspect = useTrailStoryStore.use.aspect()
  const quality = useTrailStoryStore.use.quality()
  const fps = useTrailStoryStore.use.fps()
  const timelineParts = useTrailStoryStore.use.timelineParts()
  const travelPacing = useTrailStoryStore.use.travelPacing()
  const cameraMode = useTrailStoryStore.use.cameraMode()
  const cameraDistance = useTrailStoryStore.use.cameraDistance()
  const cameraPitchDeg = useTrailStoryStore.use.cameraPitchDeg()
  const timelineOpen = useTrailStoryStore.use.cameraTimelineOpen()
  const {
    setActiveStep, toggleStep, setInfoOpen, updateSettings, removeSegment, setCameraTimelineOpen, flashCameraTimeline,
  } = useTrailStoryActions()
  const [dockHeight, setDockHeight] = useState(72)
  const [tabWidth, setTabWidth] = useState(0)

  const loader = useTrailStoryRouteLoader()
  const labels = useTrailStoryLabels()
  const labelLanguage = useLocale().startsWith('zh') ? 'zh' : 'en'
  const labelsInInterfaceLanguage = useTrailStoryStore.use.labelsInInterfaceLanguage()
  const segmentNames = useSegmentNames(segments, { english: !labelsInInterfaceLanguage })
  const showSegmentNames = useTrailStoryStore.use.showSegmentNames()
  // A blank name is not drawn in the video; the panel and the playbar keep the names.
  const videoNames = showSegmentNames ? segmentNames : segmentNames.map(() => '')
  const noteDraft = useTrailStoryStore.use.noteDraft()
  const mediaKind = useTrailStoryStore.use.mediaKind()
  /** Playing, making or picking on the map: the note being written stays out of sight. */
  const [draftHeld, setDraftHeld] = useState(false)
  // It shows on the notes tab, and with the panel closed to look at the map.
  const draftShown = !draftHeld && mediaKind === 'notes' && (activeStep === 'media' || activeStep === null)
  const previewDraft = draftShown ? noteDraft : null
  const { data, template, renderer, videoRenderer, previewRenderer, schedule, idleRenderer, isPending, baseMapFailed, overlayFailed, shownBaseMap } = useTrailStoryRenderer(labels, labelLanguage, videoNames, previewDraft)
  // The length of the video itself: the route plus what the photos and notes add.
  const videoDurationMs = durationMs + (schedule ? schedule.durationMs - schedule.contentDurationMs : 0)
  const capability = useTrailStoryCapability({
    aspect,
    quality,
    fps,
  })
  const video = useTrailStoryExport({
    template,
    renderer: videoRenderer,
    activityName: segments[0]?.route.name ?? '',
  })
  const making = video.state.status === 'making'
  const { ref: fullscreenRef, active: isFullscreen, toggle: toggleFullscreen } = useTrailStoryFullscreen()

  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [layout, setLayout] = useState<StageLayout | null>(null)
  const size = template?.size ?? FRAME_SIZES[aspect]
  const player = useTrailStoryPlayer({
    canvas,
    renderer: data ? previewRenderer : idleRenderer,
    size: data ? template?.size ?? null : IDLE_FRAME_SIZE,
    layout,
    resetKey: data,
    // Without a route there is no video camera, so settings must not move the map back.
    cameraKey: data ? `${aspect} ${cameraMode} ${cameraDistance} ${cameraPitchDeg} ${travelPacing} ${JSON.stringify(timelineParts)} ${segments.map(segment => segment.travelSeconds).join()}` : '',
    disabled: making,
  })

  // The names of the interface, not those drawn in the video. By value, so the playbar only recomputes on a change.
  const interfaceNames = useSegmentNames(segments)
  const playbarSegments = useMemo(() => (segments.length > 1
    ? segments.map((segment, i) => ({
      id: segment.id,
      name: interfaceNames[i],
      data: segment.route.data,
      travelSeconds: segment.travelSeconds ?? undefined,
    }))
    : undefined), [segments, interfaceNames])

  const cameraViews = useCameraViewEditor({
    renderer: data ? renderer : null,
    schedule,
    player,
    durationMs,
    timelineParts,
    travelPacing,
    data: data ?? null,
    segments: playbarSegments,
    onApplied: video.reset,
  })

  const media = useTrailStoryMedia({
    schedule,
    player,
    locked: making,
    onTakeStage: () => cameraViews.deselect(),
    onYieldMap() {
      if (!isDesktop) {
        setActiveStep(null)
        setInfoOpen(false)
      }
    },
    onReturnFromMap() {
      if (!isDesktop) {
        setActiveStep('media')
      }
    },
  })

  const holdDraft = player.isPlaying || making || media.pickingId !== null
  if (draftHeld !== holdDraft) {
    setDraftHeld(holdDraft)
  }

  const pickingPhoto = useTrailStoryStore.use.photos().find(photo => photo.id === media.pickingId)
  const notes = useTrailStoryStore.use.notes()
  const pickingNote = media.pickingId === NOTE_DRAFT_ID ? noteDraft : notes.find(note => note.id === media.pickingId)
  usePinClicks({
    canvas,
    renderer: data ? previewRenderer : null,
    enabled: !making && media.pickingId === null,
    onPick: handlePickPin,
  })

  /** A photo marker goes to its photo; a note's marker or badge also opens its card. */
  function handlePickPin(id: string) {
    if (useTrailStoryStore.getState().photos.some(photo => photo.id === id)) {
      media.open(id)
      return
    }
    media.openNote(id)
    setInfoOpen(false)
    setActiveStep('media')
  }

  // Narrow screens start with the panel closed, so it does not cover the upload guide.
  useEffect(() => {
    if (!window.matchMedia(DESKTOP_QUERY).matches && useTrailStoryStore.getState().segments.length === 0) {
      setActiveStep(null)
    }
  }, [setActiveStep])

  // On narrow screens the info sheet and the settings sheet share one place.
  const panelStep = isDesktop || !infoOpen ? activeStep : null
  const sheetOpen = !isDesktop && (infoOpen || panelStep !== null)
  // The overhead camera takes no views; they stay for when it is left.
  const overhead = cameraMode === 'overhead'
  // The media step edits the photos on the timeline, whatever the camera does.
  const photoTrack = usePhotoTrackPrimary()
  const noViews = overhead && !photoTrack
  // A sheet leaves no room for the timeline.
  const timelineShown = timelineOpen && !!data && !sheetOpen && !making && !noViews
  useEffect(() => {
    if ((panelStep === 'camera' || panelStep === 'media') && isDesktop) {
      setCameraTimelineOpen(true)
    }
  }, [panelStep, isDesktop, setCameraTimelineOpen])

  // A view cannot be adjusted without its timeline in sight.
  const dropSelection = useEffectEvent(() => cameraViews.deselect())
  useEffect(() => {
    if (!timelineShown) {
      dropSelection()
    }
  }, [timelineShown])

  const leaveGuard = useTrailStoryLeaveGuard(making)

  // The route step and the upload guide show the error themselves.
  const notifyLoadError = useEffectEvent((message: string) => {
    if ((hasRoute || guideDismissed) && panelStep !== 'route') {
      notifications.show({
        color: 'orange',
        message,
        classNames: { description: 'whitespace-pre-line wrap-anywhere' },
      })
    }
  })
  useEffect(() => {
    if (loader.errorMessage) {
      notifyLoadError(loader.errorMessage)
    }
  }, [loader.errorMessage])

  // The panel may be closed (or on another step) when the map fails.
  const notifyMapError = useEffectEvent(() => {
    if (panelStep !== 'map') {
      notifications.show({
        color: 'orange',
        message: t('map.loadFailed'),
      })
    }
  })
  useEffect(() => {
    if (baseMapFailed) {
      notifyMapError()
    }
  }, [baseMapFailed])

  const notifyOverlayError = useEffectEvent(() => {
    if (panelStep !== 'map') {
      notifications.show({
        color: 'orange',
        message: t('map.overlayFailed'),
      })
    }
  })
  useEffect(() => {
    if (overlayFailed) {
      notifyOverlayError()
    }
  }, [overlayFailed])

  // Says when making starts and ends, never each frame.
  const status = video.state.status
  const announcement = status === 'idle' ? '' : t(`export.descriptions.${status}`)
  const notifyExportEnd = useEffectEvent((ended: 'done' | 'failed') => {
    if (panelStep !== 'export') {
      notifications.show({
        color: ended === 'done' ? 'teal' : 'orange',
        message: t(`export.descriptions.${ended}`),
      })
    }
  })
  useEffect(() => {
    if (status === 'done' || status === 'failed') {
      notifyExportEnd(status)
    }
  }, [status])

  function handleSelectStep(step: TrailStoryStep) {
    if (!isDesktop && infoOpen) {
      setInfoOpen(false)
      setActiveStep(step)
      return
    }
    toggleStep(step)
  }

  function handleClosePanel() {
    // The close button is about to unmount; the focus goes back to the step that opened the sheet.
    rootRef.current?.querySelector<HTMLElement>(`[data-step="${panelStep}"]`)?.focus()
    setActiveStep(null)
  }

  function handleShowTimeline() {
    if (!isDesktop) {
      // The button goes away with the sheet; the focus goes on to the tab of the timeline.
      document.getElementById(TIMELINE_TAB_ID)?.focus()
      setActiveStep(null)
      setInfoOpen(false)
    }
    flashCameraTimeline()
  }

  function handleToggleTimeline() {
    if (!timelineShown && !isDesktop) {
      setActiveStep(null)
      setInfoOpen(false)
    }
    setCameraTimelineOpen(!timelineShown)
  }

  function handleTogglePlay() {
    if (!player.isPlaying) {
      cameraViews.deselect()
    }
    player.toggle()
  }

  function handleSeek(tMs: number) {
    if (cameraViews.selected) {
      cameraViews.deselect()
    }
    player.seek(tMs)
  }

  function handleStart() {
    cameraViews.deselect()
    // Draws the video's view one last time, before the exporter takes the map over.
    player.exitView()
    video.start()
  }

  function handleAdjust() {
    video.reset()
    setActiveStep('style')
  }

  function handleDismissGuide() {
    // The close button is about to unmount; keep the focus on the page.
    rootRef.current?.querySelector<HTMLElement>('[data-step="route"]')?.focus()
    setGuideDismissed(true)
  }

  function handleRemoveSegment(id: string) {
    video.reset()
    removeSegment(id)
    // An emptied list is a fresh start, guide included.
    if (useTrailStoryStore.getState().segments.length === 0) {
      setGuideDismissed(false)
    }
  }

  /** By type: photos go to the media step, everything else is read as a route. */
  function handleDrop(files: File[]) {
    if (making) {
      return
    }
    const { photos, others } = splitDroppedFiles(files)
    if (others.length > 0) {
      void loader.loadFiles(others)
    }
    if (photos.length > 0) {
      void media.addFiles(photos)
      setInfoOpen(false)
      setActiveStep('media')
    }
  }

  const sheetClass = 'max-lg:absolute max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:h-(--sheet-h) max-lg:overflow-hidden max-lg:rounded-t-2xl'

  function renderStep(step: TrailStoryStep) {
    switch (step) {
      case 'route':
        return (
          <RouteStep
            loader={loader}
            locked={making}
            onRemove={handleRemoveSegment}
          />
        )
      case 'time':
        return <TimeStep />
      case 'style':
        return <StyleStep />
      case 'map':
        return (
          <MapStep
            loadFailed={baseMapFailed}
            overlayFailed={overlayFailed}
          />
        )
      case 'camera':
        return (
          <CameraStep
            addViewDisabled={!data || making}
            onAddView={handleShowTimeline}
          />
        )
      case 'media':
        return (
          <MediaStep
            media={media}
            locked={making}
            mapReady={!!data && !!videoRenderer?.projectStage}
          />
        )
      case 'export':
        return (
          <ExportStep
            state={video.state}
            support={capability.support}
            unsupportedReason={capability.reason}
            supports={capability.supports}
            hasRoute={hasRoute}
            ready={!!renderer && !isPending && !loader.loading && !media.loading}
            loadingPhotos={media.loading}
            durationMs={videoDurationMs}
            aspect={aspect}
            quality={quality}
            fps={fps}
            onOutputChange={updateSettings}
            onStart={handleStart}
            onCancel={video.cancel}
            onAdjust={handleAdjust}
            onGoToRoute={() => setActiveStep('route')}
          />
        )
    }
  }

  const exportDescription = panelStep === 'export' && announcement ? announcement : undefined

  return (
    <div
      ref={rootRef}
      className={clsx('flex h-dvh flex-col overflow-hidden', classes.root)}
    >
      <TrailStoryHeader
        isDesktop={isDesktop}
        infoOpen={infoOpen}
        locked={making}
        onOpenMenu={menu.open}
        onNavigate={leaveGuard.handleNavigate}
        onToggleInfo={() => setInfoOpen(!infoOpen)}
      />
      <TrailStoryNavDrawer
        opened={menuOpened}
        isDesktop={isDesktop}
        locked={making}
        onClose={menu.close}
        onNavigate={leaveGuard.handleNavigate}
      />
      <PhotoUndoToast
        locked={making}
        focusRequest={media.undoFocus}
        noteFocusRequest={media.noteUndoFocus}
        onRestored={media.focusCard}
      />
      <LeaveConfirmModal
        opened={leaveGuard.confirming}
        onStay={leaveGuard.stay}
        onLeave={leaveGuard.leave}
      />
      <div
        aria-live="polite"
        data-testid="export-announcer"
        className="sr-only"
      >
        {announcement}
      </div>

      <Dropzone
        enablePointerEvents
        activateOnClick={false}
        activateOnKeyboard={false}
        useFsAccessApi={false}
        classNames={{
          // While files are dragged over it Mantine recolors the text of the whole page: only the upload areas react here.
          root: 'group/drop flex min-h-0 flex-1 flex-col rounded-none! border-0! bg-transparent! p-0! cursor-default! text-(--mantine-color-text)!',
          inner: 'flex min-h-0 flex-1 max-lg:flex-col',
        }}
        onDrop={handleDrop}
      >
        <StepNav
          className="max-lg:order-last lg:order-first"
          activeStep={panelStep}
          locked={making}
          onSelect={handleSelectStep}
        />

        <div
          ref={workspaceRef}
          className={clsx(
            'relative flex min-h-0 min-w-0 flex-1',
            // The sheet grows by the keyboard and runs on behind it. With the focused field still covered, Android Chrome
            // pans the whole page past its bottom edge and leaves a blank strip under the steps (see useKeyboardInset).
            // Leaves room for the floating playbar (72px and an 8px gap on both sides) and the tab on it (28px).
            sheetOpen ? '[--sheet-h:min(380px_+_var(--keyboard-h),60%_+_var(--keyboard-h),100%_-_116px)]' : '[--sheet-h:0px]',
          )}
          style={{ '--keyboard-h': `${keyboardInset}px` } as React.CSSProperties}
        >
          {panelStep && (
            <SettingsPanel
              className={clsx('lg:w-80 lg:shrink-0 lg:border-0 lg:border-r lg:border-solid lg:border-(--ts-border)', sheetClass)}
              step={panelStep}
              description={exportDescription}
              locked={making}
              compact={!isDesktop}
              keyboardInset={keyboardInset}
              onStepChange={setActiveStep}
              onClose={handleClosePanel}
            >
              {renderStep(panelStep)}
            </SettingsPanel>
          )}

          {/* Also what goes fullscreen, so it needs its own background, and no sheet is in sight there. */}
          <main
            ref={fullscreenRef}
            className={clsx('relative flex min-h-0 min-w-0 flex-1 flex-col bg-(--ts-canvas)', isFullscreen && '[--sheet-h:0px]')}
          >
            <PreviewStage
              shownBaseMap={shownBaseMap}
              className="flex-1"
              hasRoute={hasRoute}
              aspect={size.width / size.height}
              compact={!isDesktop}
              routePoints={data?.trackPoints}
              loader={loader}
              guideDismissed={guideDismissed}
              canExplore={!!player.canExplore && !making}
              isFreeView={!!player.isFreeView}
              controlsHidden={sheetOpen && !isFullscreen}
              subscribeOrientation={player.subscribeOrientation}
              isFullscreen={isFullscreen}
              dockHeight={data ? dockHeight : undefined}
              tabWidth={data && !noViews ? tabWidth : 0}
              hasTrackball={timelineShown}
              adjusting={!!cameraViews.selected}
              getView={player.getView}
              onToggleFullscreen={toggleFullscreen}
              onDismissGuide={handleDismissGuide}
              onCanvas={setCanvas}
              onLayout={setLayout}
              onMoveView={cameraViews.selected ? cameraViews.orbit : player.moveView}
              onExitView={player.exitView}
            />
            {(pickingPhoto || pickingNote) && (
              <PhotoPickLayer
                // Over the playbar, its tab and the source line, and over an open sheet. Narrow screens have the line
                // of the video frame higher up.
                className="absolute left-1/2 z-10 -translate-x-1/2 [--pick-gap:44px] max-lg:[--pick-gap:80px]"
                style={{ bottom: `calc(var(--sheet-h, 0px) + ${dockHeight}px + var(--pick-gap))` }}
                canvas={canvas}
                projectStage={videoRenderer?.projectStage}
                photo={pickingPhoto}
                note={pickingNote ?? undefined}
                onPick={media.pickAt}
                onCancel={media.cancelPick}
              />
            )}
            {data && (
              <CameraDock
                className="absolute inset-x-2 bottom-2 z-10 max-lg:bottom-[calc(var(--sheet-h)+0.5rem)]"
                editor={cameraViews}
                expanded={timelineShown}
                tabHidden={noViews}
                photoTrack={photoTrack}
                selectedNoteId={media.editingNoteId}
                data={data}
                segments={playbarSegments}
                durationMs={durationMs}
                timelineParts={timelineParts}
                travelPacing={travelPacing}
                compact={!isDesktop}
                isPlaying={player.isPlaying}
                disabled={making || !renderer}
                getTime={player.getTime}
                subscribeTime={player.subscribeTime}
                onPickNote={media.openNote}
                onToggleExpanded={handleToggleTimeline}
                onHeight={setDockHeight}
                onTabWidth={setTabWidth}
                onToggle={handleTogglePlay}
                onSeek={handleSeek}
              />
            )}
            {data && !renderer && (
              <Center className="pointer-events-none absolute inset-0">
                <Loader />
              </Center>
            )}
          </main>

          {infoOpen && (
            <InfoPanel
              shownBaseMap={shownBaseMap}
              className={clsx('lg:w-80 lg:shrink-0 lg:border-l', sheetClass)}
              step={activeStep}
              data={data}
              compact={!isDesktop}
              onClose={() => setInfoOpen(false)}
            />
          )}
        </div>
      </Dropzone>
    </div>
  )
}
