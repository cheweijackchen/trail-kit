'use client'

import { useCallback, useRef, useState } from 'react'
import { isHeicFile } from '@/lib/trailStory/photoFiles'
import { loadPhotoImage } from '@/lib/trailStory/photoImage'
import { PHOTO_MAX_COUNT } from '@/lib/trailStory/photos'
import { useTrailStoryStore } from '@/store/trailStory/useTrailStoryStore'

export interface PhotoFileError {
  name: string;
  heic: boolean;
}

/**
 * Decodes picked photos one after another (large ones are not held twice at once) and adds those that open, in the order
 * picked, until there are `PHOTO_MAX_COUNT`; the rest are not decoded at all.
 */
export function usePhotoFiles() {
  const [pending, setPending] = useState(0)
  const [errors, setErrors] = useState<PhotoFileError[]>([])
  /** Picked files left out because there were enough photos. */
  const [skipped, setSkipped] = useState(0)
  const pendingRef = useRef(0)
  const queueRef = useRef(Promise.resolve())

  const addFiles = useCallback((files: readonly File[]) => {
    if (pendingRef.current === 0) {
      setErrors([])
      setSkipped(0)
    }
    pendingRef.current += 1
    setPending(pendingRef.current)

    queueRef.current = queueRef.current.then(async () => {
      for (const file of files) {
        // Asked for each file: one that does not open takes no place, and photos may be deleted meanwhile.
        if (useTrailStoryStore.getState().photos.length >= PHOTO_MAX_COUNT) {
          setSkipped(count => count + 1)
          continue
        }
        try {
          const image = await loadPhotoImage(file)
          useTrailStoryStore.getState().actions.addPhotos([{
            name: file.name,
            image,
          }])
        } catch (error) {
          console.warn(error)
          setErrors(current => [...current, {
            name: file.name,
            heic: isHeicFile(file),
          }])
        }
      }
      pendingRef.current -= 1
      setPending(pendingRef.current)
    })
    return queueRef.current
  }, [])

  return {
    loading: pending > 0,
    errors,
    skipped,
    addFiles,
  }
}
