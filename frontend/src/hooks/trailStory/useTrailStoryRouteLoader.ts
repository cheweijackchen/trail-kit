'use client'

import { useTranslations } from 'next-intl'
import { useCallback, useRef, useState } from 'react'
import { MAX_FILE_SIZE_IN_MB } from '@/constants/fitData'
import { loadFormosaDemoRoute } from '@/lib/routeFile/formosaDemoRoute'
import { loadTrailSegments, type LoadedSegment } from '@/lib/routeFile/loadSegments'
import { MAX_GPX_POINTS } from '@/lib/routeFile/parseGpx'
import { TrailRouteError, type TrailRouteErrorCode } from '@/lib/routeFile/routeError'
import { sanitizeRouteName } from '@/lib/routeFile/sanitizeRoute'
import { MAX_SEGMENTS } from '@/lib/trailStory/segments'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

type Issue =
  /** `fileName` is absent when the pick was a single file. */
  | { kind: 'failed'; code: TrailRouteErrorCode; fileName?: string; }
  | { kind: 'skipped'; count: number; }

interface Read {
  segments: LoadedSegment[];
  issues: Issue[];
}

function toFailure(error: unknown, fileName?: string): Issue {
  console.warn(error)
  return {
    kind: 'failed',
    code: error instanceof TrailRouteError ? error.code : 'parse-failed',
    ...(fileName !== undefined && { fileName }),
  }
}

/** One after another, so the segments keep the order of the files and large ones are not parsed at once. */
async function readFiles(files: readonly File[]): Promise<Read> {
  const read: Read = {
    segments: [],
    issues: [],
  }
  for (const file of files) {
    try {
      read.segments.push(...await loadTrailSegments(file))
    } catch (error) {
      read.issues.push(toFailure(error, files.length > 1 ? sanitizeRouteName(file.name) : undefined))
    }
  }
  return read
}

/**
 * Reads picked files (or the demo route) into segments. Unlike the shared `useTrailRouteLoader`, no pick replaces an
 * earlier one: they are added one batch after another, unless the segments were replaced in the meantime.
 */
export function useTrailStoryRouteLoader() {
  const t = useTranslations('trail-story.route')
  const [pending, setPending] = useState(0)
  const [issues, setIssues] = useState<Issue[]>([])
  const pendingRef = useRef(0)
  const queueRef = useRef(Promise.resolve())

  const enqueue = useCallback((read: () => Promise<Read>, { onlyWhenEmpty = false } = {}) => {
    const { generation } = useTrailStoryStore.getState()
    if (pendingRef.current === 0) {
      setIssues([])
    }
    pendingRef.current += 1
    setPending(pendingRef.current)

    const run = async () => {
      try {
        const { segments, issues: found } = await read()
        const state = useTrailStoryStore.getState()
        if (state.generation !== generation || (onlyWhenEmpty && state.segments.length > 0)) {
          return
        }
        const { skippedCount } = state.actions.addRoutes(segments)
        const added: Issue[] = skippedCount > 0
          ? [...found, {
            kind: 'skipped',
            count: skippedCount,
          }]
          : found
        setIssues(current => [...current, ...added])
      } catch (error) {
        const failure = toFailure(error)
        setIssues(current => [...current, failure])
      } finally {
        pendingRef.current -= 1
        setPending(pendingRef.current)
      }
    }
    queueRef.current = queueRef.current.then(run)
    return queueRef.current
  }, [])

  const loadFiles = useCallback((files: readonly File[]) => enqueue(() => readFiles(files)), [enqueue])

  const loadDemo = useCallback(() => enqueue(async () => ({
    segments: [{ route: await loadFormosaDemoRoute(t('demoName')) }],
    issues: [],
  }), { onlyWhenEmpty: true }), [enqueue, t])

  const messages = issues.map((issue) => {
    if (issue.kind === 'skipped') {
      return t('skipped', {
        count: issue.count,
        max: MAX_SEGMENTS,
      })
    }
    const reason = t(`errors.${issue.code}`, {
      maxSize: MAX_FILE_SIZE_IN_MB,
      maxPoints: MAX_GPX_POINTS,
    })
    return issue.fileName === undefined
      ? reason
      : t('fileError', {
        name: issue.fileName,
        reason,
      })
  })

  return {
    loading: pending > 0,
    /** One line per problem of the latest picks. */
    errorMessage: messages.length > 0 ? messages.join('\n') : null,
    loadFiles,
    loadDemo,
  }
}

export type TrailStoryRouteLoader = ReturnType<typeof useTrailStoryRouteLoader>
