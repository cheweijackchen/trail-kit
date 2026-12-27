'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { TrailStoryMedia } from '@/hooks/trailStory/useTrailStoryMedia'
import { getPositionPoint } from '@/lib/trailStory/photoPick'
import type { PhotoPosition, TrailPhoto } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { PhotoCandidateList } from './PhotoCandidateList'
import { PhotoCoordinateForm } from './PhotoCoordinateForm'
import { PhotoPlaceSplitButton } from './PhotoPlaceSplitButton'
import { PhotoPositionField } from './PhotoPositionField'

interface Props {
  photo: TrailPhoto;
  media: TrailStoryMedia;
  /** False while there is no map to click on. */
  mapReady: boolean;
  /** Left out when no photo of the same place comes before it. */
  onMoveEarlier?: () => void;
}

/** Where a photo is, and what each way of putting it somewhere does. */
export function PhotoPlaceControls({ photo, media, mapReady, onMoveEarlier }: Props) {
  const t = useTranslations('trail-story.media')
  const segments = useTrailStoryStore.use.segments()
  /** 0 = the coordinate field is closed; grows with every request for it. */
  const [typing, setTyping] = useState(0)
  const point = photo.position && getPositionPoint(segments, photo.position)
  const choosing = media.choice?.photoId === photo.id ? media.choice : null
  const notice = media.notice?.photoId === photo.id ? media.notice : null
  const coordinateError = notice?.kind === 'badCoordinate' || notice?.kind === 'tooFar'
    ? t(`errors.${notice.kind}`, { km: notice.km?.toFixed(1) ?? '' })
    : null

  function mileageOf(position: PhotoPosition | null) {
    const segment = position && segments.find(item => item.id === position.segmentId)
    return segment ? t('mileage', { km: (position.share * segment.route.data.stats.distanceKm).toFixed(1) }) : null
  }

  const actions = {
    disabled: !media.canPlace,
    mapDisabled: !mapReady,
    onHere: () => media.placeHere(photo.id),
    onMap: () => media.startPick(photo.id),
    onCoordinate: () => setTyping(count => count + 1),
  }

  return (
    <div className="flex flex-col gap-1.5">
      {point && (
        <PhotoPositionField
          name={photo.name}
          point={point}
          mileage={mileageOf(photo.position)!}
          getPlayheadMileage={() => mileageOf(media.positionHere())}
          onMoveEarlier={onMoveEarlier}
          {...actions}
        />
      )}
      {!point && !typing && <PhotoPlaceSplitButton {...actions} />}
      {segments.length === 0 && <div className="text-xs leading-relaxed text-(--ts-muted)">{t('needRoute')}</div>}
      {typing > 0 && media.canPlace && (
        <PhotoCoordinateForm
          error={coordinateError}
          focusRequest={typing}
          onSubmit={text => media.placeAt(photo.id, text)}
          onDone={() => setTyping(0)}
        />
      )}
      {choosing && (
        <PhotoCandidateList
          candidates={choosing.candidates}
          onChoose={media.choose}
          onCancel={media.cancelChoice}
        />
      )}
    </div>
  )
}
