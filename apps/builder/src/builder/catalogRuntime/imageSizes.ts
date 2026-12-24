/**
 * The Canvas's image sizes for the composition root (`CatalogRootOptions.imageSize` — an Image's
 * content size is its picture's, as the browser sizes an `<img>`).
 *
 * The root is built before the Canvas mounts and by modules that do not load the image cache, so
 * the Canvas registers its reader here and the root reads through this module. Until then no size
 * is known — the same as a picture that has not loaded.
 */
type ImageSizeReader = (
  src: string,
) => { readonly width: number; readonly height: number } | undefined;

let reader: ImageSizeReader | undefined;

/** The Canvas's reader (its decoded pictures' natural sizes); `undefined` on unmount. */
export function setCatalogImageSizeReader(next: ImageSizeReader | undefined) {
  reader = next;
}

/** A picture's natural size by its `src`, once the Canvas knows it. */
export const catalogImageSize: ImageSizeReader = (src) => reader?.(src);
