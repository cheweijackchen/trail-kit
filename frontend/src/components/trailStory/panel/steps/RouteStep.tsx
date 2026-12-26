'use client'

import { Alert, FileButton, Loader, UnstyledButton, Button } from '@mantine/core'
import { IconUpload } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useId, useRef } from 'react'
import { MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import type { TrailStoryRouteLoader } from '@/hooks/trailStory/useTrailStoryRouteLoader'
import { MAX_SEGMENTS } from '@/lib/trailStory/segments'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'
import { RouteSummary } from './RouteSummary'
import { SegmentList } from './SegmentList'

interface Props {
  loader: TrailStoryRouteLoader;
  /** While a video is being made nothing about the segments can change. */
  locked: boolean;
  onRemove: (id: string) => void;
}

export function RouteStep({ loader, locked, onRemove }: Props) {
  const t = useTranslations('trail-story.route')
  const segments = useTrailStoryStore.use.segments()
  const single = segments.length === 1 ? segments[0] : null
  const resetRef = useRef<() => void>(null)
  const uploadRef = useRef<HTMLButtonElement>(null)
  const listTitleId = useId()

  function handleFiles(files: File[]) {
    if (files.length > 0) {
      void loader.loadFiles(files)
      // So picking the same file again (after an error) is noticed.
      resetRef.current?.()
    }
  }

  function handleRemove(id: string) {
    onRemove(id)
    // The removed card held the focus.
    uploadRef.current?.focus()
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Files can also be dropped here: the page-level drop zone covers the panel. */}
      <div className="flex flex-col gap-2">
        <FileButton
          multiple
          resetRef={resetRef}
          accept=".fit,.gpx,.zip"
          disabled={locked}
          onChange={handleFiles}
        >
          {props => (
            <UnstyledButton
              {...props}
              ref={uploadRef}
              className="flex! flex-col items-center gap-1.5 rounded-md! border-[1.5px]! border-dashed! border-(--mantine-color-stone-5)! bg-(--ts-inset)! px-3! py-5! transition-colors group-data-accept/drop:border-(--mantine-color-yellow-5)! group-data-accept/drop:bg-(--ts-soft)!"
            >
              {loader.loading
                ? <Loader size={24} />
                : (
                  <IconUpload
                    aria-hidden
                    size={24}
                    stroke={1.8}
                  />
                )}
              <span className="text-sm font-bold">{t('upload')}</span>
              <span className="text-xs text-(--ts-muted)">{t('uploadHint', { maxSize: MAX_FILE_SIZE_IN_MB })}</span>
            </UnstyledButton>
          )}
        </FileButton>
        {segments.length === 0 && (
          <div className="text-center text-xs leading-relaxed text-(--ts-muted)">{t('privacy')}</div>
        )}
      </div>

      {loader.errorMessage && (
        <Alert
          color="orange"
          role="alert"
          className="shrink-0 whitespace-pre-line wrap-anywhere"
        >
          {loader.errorMessage}
        </Alert>
      )}

      {/* Only for an empty list: it would otherwise cover the files already added. */}
      {segments.length === 0 && (
        <Button
          variant="transparent"
          size="compact-sm"
          className="shrink-0 self-center text-(--ts-muted)! transition-colors not-disabled:hover:text-(--mantine-color-yellow-7)! dark:not-disabled:hover:text-(--mantine-color-yellow-5)!"
          disabled={locked}
          onClick={loader.loadDemo}
        >
          {t('useDemo')}
        </Button>
      )}

      {segments.length > 0 && (
        <div className="flex flex-col gap-2">
          <div
            id={listTitleId}
            className="text-[13px] font-semibold"
          >
            {single ? t('loaded') : t('segments', {
              count: segments.length,
              max: MAX_SEGMENTS,
            })}
          </div>
          {single
            ? (
              <ul
                aria-labelledby={listTitleId}
                className="m-0 flex list-none flex-col gap-3 p-0"
              >
                <li>
                  <RouteSummary
                    route={single.route}
                    // A lone segment shows the file's own name, unless it was renamed.
                    name={single.customName ?? single.route.name}
                    removeDisabled={locked}
                    onRemove={() => handleRemove(single.id)}
                  />
                </li>
              </ul>
            )
            : (
              <SegmentList
                labelledBy={listTitleId}
                disabled={locked}
                onRemove={handleRemove}
              />
            )}
        </div>
      )}
    </div>
  )
}
