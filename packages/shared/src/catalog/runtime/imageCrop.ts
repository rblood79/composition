const MAX_SOURCE_BYTES = 16 * 1024 * 1024;
const MAX_HEADER_BYTES = 1024 * 1024;
const MAX_SIDE = 8192;
const MAX_PIXELS = 16 * 1024 * 1024;

export const CROP_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
type CropMime = "image/png" | "image/jpeg" | "image/webp";
type ImageHeader = { width: number; height: number; mime: CropMime };

export const CROP_RATIOS = {
  source: null,
  square: [1, 1],
  standard: [4, 3],
  wide: [16, 9],
  portrait: [9, 16],
  photo: [3, 2],
  custom: null,
} as const;
export type CropRatio = keyof typeof CROP_RATIOS;

export interface CropPosition {
  ratio: CropRatio;
  x: number;
  y: number;
  zoom: number;
}

export function cropRatioFits(
  ratio: CropRatio,
  width: number,
  height: number,
): boolean {
  const pair = CROP_RATIOS[ratio];
  return !pair || (width >= pair[0] && height >= pair[1]);
}

interface CropBounds {
  minWidth?: number;
  minHeight?: number;
  aspectRatio?: number;
}

interface CropTransform {
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  circle?: boolean;
}

export function orientedCropSize(
  width: number,
  height: number,
  rotation: number,
) {
  return rotation % 2 ? { width: height, height: width } : { width, height };
}

export function cropSourceRectangle(
  width: number,
  height: number,
  { ratio, x, y, zoom }: CropPosition,
  { minWidth = 1, minHeight = 1, aspectRatio = 1 }: CropBounds = {},
) {
  if (ratio === "custom") {
    const fullWidth = Math.min(width, height * aspectRatio);
    const fullHeight = fullWidth / aspectRatio;
    const factor = Math.max(
      1,
      Math.min(zoom / 100, fullWidth / minWidth, fullHeight / minHeight),
    );
    const cropWidth = Math.max(
      1,
      Math.min(width, Math.round(fullWidth / factor)),
    );
    const cropHeight = Math.max(
      1,
      Math.min(height, Math.round(fullHeight / factor)),
    );
    return {
      x: Math.round(((width - cropWidth) * x) / 100),
      y: Math.round(((height - cropHeight) * y) / 100),
      width: cropWidth,
      height: cropHeight,
    };
  }
  const pair = cropRatioFits(ratio, width, height) ? CROP_RATIOS[ratio] : null;
  const factor = Math.max(
    1,
    Math.min(zoom / 100, width / minWidth, height / minHeight),
  );
  const maxUnits = pair
    ? Math.floor(Math.min(width / pair[0], height / pair[1]))
    : 0;
  const units = pair
    ? Math.min(
        maxUnits,
        Math.max(
          Math.ceil(minWidth / pair[0]),
          Math.ceil(minHeight / pair[1]),
          Math.floor(Math.min(width / pair[0], height / pair[1]) / factor),
        ),
      )
    : 0;
  const cropWidth = pair
    ? pair[0] * units
    : Math.max(1, Math.round(width / factor));
  const cropHeight = pair
    ? pair[1] * units
    : Math.max(1, Math.round(height / factor));
  return {
    x: Math.round(((width - cropWidth) * x) / 100),
    y: Math.round(((height - cropHeight) * y) / 100),
    width: cropWidth,
    height: cropHeight,
  };
}

function jpegHeader(view: DataView): ImageHeader | undefined {
  let i = 2;
  while (i + 3 < view.byteLength && view.getUint8(i++) === 0xff) {
    const marker = view.getUint8(i++);
    if (marker === 0xff) {
      i -= 1;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return;
    const length = view.getUint16(i);
    if (length < 2 || i + length > view.byteLength) return;
    const frame =
      marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (frame && length >= 8) {
      return {
        height: view.getUint16(i + 3),
        width: view.getUint16(i + 5),
        mime: "image/jpeg",
      };
    }
    i += length;
  }
}

function webpHeader(view: DataView): ImageHeader | undefined {
  const chunk = view.getUint32(12);
  const mime = "image/webp";
  if (chunk === 0x56503858) {
    const read24 = (offset: number) =>
      view.getUint16(offset, true) + view.getUint8(offset + 2) * 65536;
    return { width: 1 + read24(24), height: 1 + read24(27), mime };
  }
  if (
    chunk === 0x56503820 &&
    view.getUint8(23) === 0x9d &&
    view.getUint16(24) === 0x012a
  ) {
    return {
      width: view.getUint16(26, true) & 0x3fff,
      height: view.getUint16(28, true) & 0x3fff,
      mime,
    };
  }
  if (chunk === 0x5650384c && view.getUint8(20) === 0x2f) {
    const size = view.getUint32(21, true);
    return {
      width: 1 + (size & 0x3fff),
      height: 1 + ((size >>> 14) & 0x3fff),
      mime,
    };
  }
}

function imageHeader(data: ArrayBuffer): ImageHeader | undefined {
  const view = new DataView(data);
  if (view.byteLength < 24) return;
  if (
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(12) === 0x49484452
  ) {
    return {
      width: view.getUint32(16),
      height: view.getUint32(20),
      mime: "image/png",
    };
  }
  if (view.getUint16(0) === 0xffd8) return jpegHeader(view);
  if (
    view.byteLength >= 30 &&
    view.getUint32(0) === 0x52494646 &&
    view.getUint32(8) === 0x57454250
  ) {
    return webpHeader(view);
  }
}

function withinCropBudget({
  width,
  height,
}: {
  width: number;
  height: number;
}): boolean {
  return (
    width > 0 &&
    height > 0 &&
    width <= MAX_SIDE &&
    height <= MAX_SIDE &&
    width * height <= MAX_PIXELS
  );
}

export async function decodeCropSource(
  file: File,
  decode: (blob: Blob) => Promise<ImageBitmap> = createImageBitmap,
): Promise<{ bitmap: ImageBitmap; mime: CropMime }> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("CROP_SOURCE_SIZE");
  const header = imageHeader(
    await file.slice(0, MAX_HEADER_BYTES).arrayBuffer(),
  );
  if (!header || !withinCropBudget(header))
    throw new Error("CROP_SOURCE_HEADER");
  const bitmap = await decode(file);
  if (!withinCropBudget(bitmap)) {
    bitmap.close();
    throw new Error("CROP_DECODE_SIZE");
  }
  return { bitmap, mime: header.mime };
}

export function drawCrop(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  crop: ReturnType<typeof cropSourceRectangle>,
  scale = 1,
  transform: CropTransform = {},
): void {
  canvas.width = Math.max(1, Math.round(crop.width * scale));
  canvas.height = Math.max(1, Math.round(crop.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("CROP_CANVAS_UNAVAILABLE");
  const { rotation = 0, flipX, flipY, circle } = transform;
  if (circle) {
    context.beginPath();
    context.ellipse(
      canvas.width / 2,
      canvas.height / 2,
      canvas.width / 2,
      canvas.height / 2,
      0,
      0,
      2 * Math.PI,
    );
    context.clip();
  }
  if (rotation || flipX || flipY) {
    context.save();
    const oriented = orientedCropSize(bitmap.width, bitmap.height, rotation);
    context.scale(canvas.width / crop.width, canvas.height / crop.height);
    context.translate(
      oriented.width / 2 - crop.x,
      oriented.height / 2 - crop.y,
    );
    context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    context.rotate((rotation * Math.PI) / 2);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    context.restore();
    return;
  }
  context.drawImage(
    bitmap,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
}

export async function encodeCrop(
  bitmap: ImageBitmap,
  crop: ReturnType<typeof cropSourceRectangle>,
  baseName: string,
  mime: CropMime,
  transform: CropTransform = {},
): Promise<File> {
  const outputMime = transform.circle ? "image/png" : mime;
  const canvas = document.createElement("canvas");
  let blob: Blob | null;
  try {
    drawCrop(canvas, bitmap, crop, 1, transform);
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, outputMime, 0.92),
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
  if (
    !blob ||
    blob.size === 0 ||
    (blob.type !== outputMime && blob.type !== "image/png")
  ) {
    throw new Error("CROP_ENCODE_FAILED");
  }
  const extension =
    blob.type === "image/jpeg" ? "jpg" : blob.type.slice("image/".length);
  const stem = baseName.replace(/\.[^.]+$/, "") || "image";
  return new File([blob], `${stem}-crop.${extension}`, { type: blob.type });
}
