/**
 * ADR-311 G1 — a Canvas drawing and an SVG of the same thing, compared pixel by pixel. The two are
 * drawn by different code (CanvasKit on a CPU surface · Chrome's SVG), so an edge may differ by its
 * antialiasing: a pixel agrees when the other picture has its color within one device px.
 * Premultiplied RGBA: a white fill over nothing counts, an invisible color does not.
 */
export const CHANNEL_TOLERANCE = 16;
/** Disagreeing pixels in a row this long (device px) are a line that is missing or added. */
export const STROKE_RUN = 8;

export interface Raster {
  readonly width: number;
  readonly height: number;
  /** Premultiplied RGBA. */
  readonly data: Uint8Array | Uint8ClampedArray;
}

export interface PixelReport {
  /** Pixels either picture draws on. */
  readonly ink: number;
  readonly off: number;
  readonly share: number;
  /** The longest side of a connected patch of disagreeing pixels. */
  readonly longest: number;
  /** That patch, css px. */
  readonly at?: readonly [x: number, y: number, width: number, height: number];
  readonly mask: Uint8Array;
}

export async function rasterizeSvg(
  svg: string,
  width: number,
  height: number,
): Promise<Raster> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image(width, height);
    image.src = url;
    await image.decode();
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3]!;
      if (alpha === 255 || alpha === 0) continue;
      data[i] = Math.round((data[i]! * alpha) / 255);
      data[i + 1] = Math.round((data[i + 1]! * alpha) / 255);
      data[i + 2] = Math.round((data[i + 2]! * alpha) / 255);
    }
    return { width, height, data };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A pixel of `from` with no like it in `to` within one px. */
function unmatched(from: Raster, to: Raster, x: number, y: number): boolean {
  const { width, height } = from;
  const at = (y * width + x) * 4;
  for (let dy = -1; dy <= 1; dy += 1) {
    const ny = y + dy;
    if (ny < 0 || ny >= height) continue;
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      if (nx < 0 || nx >= width) continue;
      const near = (ny * width + nx) * 4;
      if (
        Math.abs(from.data[at]! - to.data[near]!) <= CHANNEL_TOLERANCE &&
        Math.abs(from.data[at + 1]! - to.data[near + 1]!) <=
          CHANNEL_TOLERANCE &&
        Math.abs(from.data[at + 2]! - to.data[near + 2]!) <=
          CHANNEL_TOLERANCE &&
        Math.abs(from.data[at + 3]! - to.data[near + 3]!) <= CHANNEL_TOLERANCE
      )
        return false;
    }
  }
  return true;
}

export function comparePixels(
  left: Raster,
  right: Raster,
  scale: number,
  /** Pixels not to judge (the words, where only one picture has them). */
  ignore?: Uint8Array,
): PixelReport {
  const { width, height } = left;
  if (width !== right.width || height !== right.height)
    throw new Error("PIXEL_SIZE_MISMATCH");
  const mask = new Uint8Array(width * height);
  const offs: number[] = [];
  let ink = 0;
  for (let pixel = 0, at = 0; pixel < mask.length; pixel += 1, at += 4) {
    if (ignore?.[pixel]) continue;
    if (!left.data[at + 3] && !right.data[at + 3]) continue;
    ink += 1;
    if (
      left.data[at] === right.data[at] &&
      left.data[at + 1] === right.data[at + 1] &&
      left.data[at + 2] === right.data[at + 2] &&
      left.data[at + 3] === right.data[at + 3]
    )
      continue;
    const x = pixel % width;
    const y = (pixel - x) / width;
    if (unmatched(left, right, x, y) || unmatched(right, left, x, y)) {
      mask[pixel] = 1;
      offs.push(pixel);
    }
  }
  let longest = 0;
  let where: PixelReport["at"];
  const seen = new Uint8Array(mask.length);
  for (const first of offs) {
    if (seen[first]) continue;
    seen[first] = 1;
    const queue = [first];
    let [x0, y0, x1, y1] = [width, height, 0, 0];
    while (queue.length) {
      const pixel = queue.pop()!;
      const x = pixel % width;
      const y = (pixel - x) / width;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy += 1)
        for (let dx = -1; dx <= 1; dx += 1) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (!mask[next] || seen[next]) continue;
          seen[next] = 1;
          queue.push(next);
        }
    }
    const run = Math.max(x1 - x0, y1 - y0) + 1;
    if (run > longest) {
      longest = run;
      where = [
        x0 / scale,
        y0 / scale,
        (x1 - x0 + 1) / scale,
        (y1 - y0 + 1) / scale,
      ];
    }
  }
  return {
    ink,
    off: offs.length,
    share: ink ? offs.length / ink : 0,
    longest,
    ...(where ? { at: where } : {}),
    mask,
  };
}

/** The two pictures and their differences side by side over white, cropped to the ink — a PNG in base64. */
export async function contactPng(
  left: Raster,
  right: Raster,
  mask: Uint8Array,
): Promise<string> {
  const { width, height } = left;
  let [x0, y0, x1, y1] = [width, height, 0, 0];
  for (let pixel = 0; pixel < mask.length; pixel += 1)
    if (left.data[pixel * 4 + 3] || right.data[pixel * 4 + 3]) {
      const x = pixel % width;
      const y = (pixel - x) / width;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (x1 < x0) return "";
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const canvas = new OffscreenCanvas(w * 3 + 40, h);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, h);
  const paint = (
    at: (pixel: number) => readonly [number, number, number],
    offset: number,
  ) => {
    const out = context.createImageData(w, h);
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1) {
        const [r, g, b] = at((y + y0) * width + x + x0);
        out.data.set([r, g, b, 255], (y * w + x) * 4);
      }
    context.putImageData(out, offset, 0);
  };
  const over = (raster: Raster) => (pixel: number) => {
    const ground = 255 - raster.data[pixel * 4 + 3]!;
    return [
      raster.data[pixel * 4]! + ground,
      raster.data[pixel * 4 + 1]! + ground,
      raster.data[pixel * 4 + 2]! + ground,
    ] as const;
  };
  paint(over(left), 0);
  paint(over(right), w + 20);
  paint(
    (pixel) => (mask[pixel] ? [230, 0, 60] : [245, 245, 245]),
    (w + 20) * 2,
  );
  const bytes = new Uint8Array(
    await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer(),
  );
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
