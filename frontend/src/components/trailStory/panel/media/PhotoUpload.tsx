'use client'

import { Alert, FileButton, Loader, UnstyledButton } from '@mantine/core'
import { IconPhotoPlus } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useRef } from 'react'
import type { PhotoFileError } from '@/hooks/trailStory/usePhotoFiles'
import { PHOTO_MAX_COUNT } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

interface Props {
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  loading: boolean;
  errors: readonly PhotoFileError[];
  /** Picked files left out because there were enough photos. */
  skipped: number;
  onFiles: (files: File[]) => void;
}

/** Files can also be dropped here: the page-level drop zone covers the panel. */
export function PhotoUpload({ buttonRef, loading, errors, skipped, onFiles }: Props) {
  const t = useTranslations('trail-story.media')
  const resetRef = useRef<() => void>(null)
  const full = useTrailStoryStore(state => state.photos.length >= PHOTO_MAX_COUNT)

  function handleFiles(files: File[]) {
    if (files.length > 0) {
      onFiles(files)
      // So picking the same file again (after an error) is noticed.
      resetRef.current?.()
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <FileButton
        multiple
        disabled={full}
        resetRef={resetRef}
        accept="image/*"
        onChange={handleFiles}
      >
        {props => (
          <UnstyledButton
            {...props}
            ref={buttonRef}
            disabled={full}
            className="flex! flex-col items-center gap-1.5 rounded-md! border-[1.5px]! border-dashed! border-(--mantine-color-stone-5)! bg-(--ts-inset)! px-3! py-5! text-center transition-colors group-data-accept/drop:border-(--mantine-color-yellow-5)! group-data-accept/drop:bg-(--ts-soft)! disabled:cursor-not-allowed! disabled:opacity-60"
          >
            {loading
              ? <Loader size={24} />
              : (
                <IconPhotoPlus
                  aria-hidden
                  size={24}
                  stroke={1.8}
                />
              )}
            <span className="text-sm font-bold">{t('upload')}</span>
            <span className="text-center text-xs text-balance text-(--ts-muted)">{t(full ? 'uploadFull' : 'uploadHint', { max: PHOTO_MAX_COUNT })}</span>
          </UnstyledButton>
        )}
      </FileButton>
      {(errors.length > 0 || skipped > 0) && (
        <Alert
          color="orange"
          role="alert"
          className="shrink-0 wrap-anywhere"
        >
          {skipped > 0 && (
            <div>
              {t('skipped', {
                count: skipped,
                max: PHOTO_MAX_COUNT,
              })}
            </div>
          )}
          {errors.map(({ name, heic }, i) => (
            <div key={`${name}-${i}`}>{t(heic ? 'heicError' : 'fileError', { name })}</div>
          ))}
        </Alert>
      )}
    </div>
  )
}
