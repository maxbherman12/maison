/** The longest edge a furniture photo is resized to in the browser. */
export const PHOTO_MAX_EDGE = 1600;

/** The largest photo the server accepts, after resizing. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

/** Where a piece's photo is served from. `version` changes with each photo. */
export function furniturePhotoUrl(itemId: string, version: string): string {
  return `/api/furniture/${itemId}/photo?v=${version}`;
}
