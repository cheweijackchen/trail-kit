/** Which of the picked or dropped files are photos. */
const PHOTO_EXTENSION = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i
const HEIC = /\.(heic|heif)$/i

export function isPhotoFile({ name, type }: Pick<File, 'name' | 'type'>): boolean {
  return type.startsWith('image/') || PHOTO_EXTENSION.test(name)
}

export function isHeicFile({ name, type }: Pick<File, 'name' | 'type'>): boolean {
  return /^image\/hei[cf]/.test(type) || HEIC.test(name)
}

/** Photos, and everything else (read as routes, which says what it cannot open). */
export function splitDroppedFiles(files: readonly File[]): { photos: File[]; others: File[]; } {
  return {
    photos: files.filter(isPhotoFile),
    others: files.filter(file => !isPhotoFile(file)),
  }
}
