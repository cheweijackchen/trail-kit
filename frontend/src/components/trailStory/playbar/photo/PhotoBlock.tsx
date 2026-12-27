'use client'

import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import type { PhotoTrackModel } from '@/hooks/trailStory/usePhotoTrack'
import { PHOTO_SECONDS } from '@/lib/trailStory/photos'
import type { Box, PhotoTrackBlock } from '@/lib/trailStory/photoTrack'
import { PhotoThumbnail } from './PhotoThumbnail'
import classes from './PhotoTrack.module.scss'

/** A narrower block has no handle until it is selected: it would cover what picks it. */
const HANDLE_MIN_PX = 28

interface Props {
  block: PhotoTrackBlock;
  /** Where it is drawn, and what can be pressed for it. */
  box: Box;
  hit: Box;
  track: PhotoTrackModel;
}

/** One photo on the track: as wide as it shows, pressed to pick or move it, stretched at its right end. */
export function PhotoBlock({ block: { photo }, box, hit, track }: Props) {
  const t = useTranslations('trail-story.photoTrack')
  const { selectedId, preview, disabled } = track
  const selected = selectedId === photo.id
  const resizing = preview?.id === photo.id && preview.mode === 'resize' ? preview : null
  const seconds = (resizing?.seconds ?? photo.seconds).toFixed(1)
  const width = resizing ? resizing.seconds * 1000 * resizing.pxPerMs : box.width
  const place = photo.position ? track.placeLabel(photo.position) : ''

  return (
    <>
      <div
        aria-hidden
        className={clsx(
          'pointer-events-none absolute inset-y-1 overflow-hidden rounded-md',
          selected || resizing ? 'z-10' : 'z-2',
          classes.block,
        )}
        style={{
          left: box.left,
          width: Math.max(2, width - 1),
        }}
      >
        <PhotoThumbnail photo={photo} />
        <span className={clsx(classes.frame, resizing?.overLimit ? classes.refused : selected ? classes.selected : classes.block, 'bg-transparent!')} />
      </div>
      <div
        role="button"
        data-photo-id={photo.id}
        tabIndex={0}
        aria-pressed={selected}
        aria-disabled={disabled}
        aria-label={t('block', {
          name: photo.name,
          place,
          seconds,
        })}
        title={photo.name}
        className={clsx('absolute inset-y-1 rounded-md', selected ? 'z-11' : 'z-3', classes.hit)}
        style={{
          left: hit.left,
          width: hit.width,
        }}
        onPointerDown={event => track.startDrag(event, 'move', photo.id)}
        onClick={(event) => {
          event.stopPropagation()
          track.pickByClick(photo.id)
        }}
        onKeyDown={event => track.handleKey(event, 'move', photo.id)}
      />
      <div
        role="slider"
        data-photo-handle={photo.id}
        tabIndex={0}
        aria-label={t('handle', { name: photo.name })}
        aria-disabled={disabled}
        aria-valuemin={PHOTO_SECONDS.min}
        aria-valuemax={PHOTO_SECONDS.max}
        aria-valuenow={Number(seconds)}
        aria-valuetext={t('seconds', { value: seconds })}
        className={clsx(
          'absolute inset-y-0 flex items-center',
          selected
            ? 'z-20 w-3.5 -translate-x-1 justify-start pointer-coarse:w-11'
            : ['z-4 w-2 -translate-x-full justify-end pointer-coarse:hidden', classes.quiet, hit.width < HANDLE_MIN_PX && 'pointer-events-none'],
          classes.handle,
        )}
        style={{ left: selected || resizing ? box.left + Math.max(width, hit.width) : hit.left + hit.width }}
        onPointerDown={event => track.startDrag(event, 'resize', photo.id)}
        onClick={event => event.stopPropagation()}
        onKeyDown={event => track.handleKey(event, 'resize', photo.id)}
      >
        <span className={clsx('h-7 w-1.5 rounded-full', classes.grip)} />
      </div>
    </>
  )
}
