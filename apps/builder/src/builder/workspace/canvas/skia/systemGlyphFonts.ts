/**
 * The characters no loaded font has (Han, an emoji, Thai …), drawn with the browser's own glyphs.
 *
 * The Preview falls back to a font of the visitor's system for them; CanvasKit reads font files
 * only and drew its missing-glyph box, at a width of its own (2026-12-30: 「整備」 · ✅ as striped
 * boxes, a line longer). The browser does draw them on a 2D canvas, so each is read from there —
 * its advance, its outline (`glyphOutline.ts`) or, for a color glyph, its picture — and handed to
 * CanvasKit as a small font of its own (`systemGlyphFontFile.ts`). A text then names those fonts
 * after its own families: its lines, decorations, shadows and hits stay the paragraph's.
 *
 * `withSystemGlyphs` is asked wherever a paragraph is built, by the layout measure and the paint
 * alike — one that does not ask measures the missing-glyph box.
 */
import type { CanvasKit } from "canvaskit-wasm";
import { isCanvasKitInitialized, getCanvasKit } from "./initCanvasKit";
import { skiaFontManager } from "./fontManager";
import { segmentGraphemes } from "../utils/canvas2dSegmentCache";
import { applyCanvasTextLocale } from "../utils/canvasTextLocale";
import { cssFontFamilyList } from "../utils/textMeasure";
import { traceOutline } from "./glyphOutline";
import {
  glyphFontFile,
  type FileGlyph,
  type FontFileFace,
} from "./systemGlyphFontFile";

/** The size an outline is read at (px): a stroke's edge is within 1/1000 em of the browser's. */
const OUTLINE_SIZE = 160;
/** The size a color glyph's picture is read at (px) — a strike's height · width are one byte. */
const PICTURE_SIZE = 96;
/** Files of one face before they are made one: a text names each file its characters are in. */
const MAX_FILES = 8;

/** The font a text's missing characters are read in. */
export interface SystemGlyphFont {
  /** The text's own families, as CSS names them. */
  readonly families: readonly string[];
  readonly fontSize: number;
  readonly fontWeight?: number;
  readonly italic?: boolean;
  readonly locale?: string;
}

interface GlyphFile {
  readonly name: string;
  readonly glyphs: readonly FileGlyph[];
}
interface Face {
  readonly files: GlyphFile[];
  /** A cluster → its file's name; `""`: the browser draws nothing for it either. */
  readonly fileOf: Map<string, string>;
}
const faces = new Map<string, Face>();
let fileCount = 0;

/** Of a family list: which characters its loaded fonts have. Read again when a font arrives. */
let coverage = new Map<string, Map<number, boolean>>();
let coverageRevision = -1;

/** Characters that never draw: controls, joiners, selectors, the object replacement. */
const NEVER_DRAWN =
  /^[\p{Cc}\p{Zs}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\uFFFC]$/u;
/** A cluster the browser draws with its emoji font whatever the text's own fonts have. */
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;
// (Every text of a page is asked: the common one answers without a lookup a character.)
const PLAIN = /^[\x00-\x7F]*$/;

function missingClusters(text: string, families: readonly string[]): string[] {
  if (coverageRevision !== skiaFontManager.revision) {
    coverage = new Map();
    coverageRevision = skiaFontManager.revision;
  }
  const key = families.join("\u0000");
  let known = coverage.get(key);
  if (!known) coverage.set(key, (known = new Map()));
  let missing = false;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    let has = known.get(code);
    if (has === undefined) {
      has = NEVER_DRAWN.test(char)
        ? true
        : !EMOJI.test(char) &&
          families.some((family) => skiaFontManager.hasGlyph(family, char));
      known.set(code, has);
    }
    if (!has || code === 0xfe0f) missing = true;
  }
  if (!missing) return [];
  return [
    ...new Set(
      segmentGraphemes(text).filter(
        (cluster) =>
          EMOJI.test(cluster) ||
          Array.from(cluster).some(
            (char) => known.get(char.codePointAt(0)!) === false,
          ),
      ),
    ),
  ];
}

let surface: CanvasRenderingContext2D | null | undefined;
function readingContext(): CanvasRenderingContext2D | null {
  if (surface === undefined)
    surface =
      typeof document === "undefined"
        ? null
        : document
            .createElement("canvas")
            .getContext("2d", { willReadFrequently: true });
  return surface;
}

/** The size the browser rasters `font` at (device px): what it sizes a color glyph by. */
const deviceSizeOf = (font: SystemGlyphFont): number =>
  font.fontSize *
  (typeof globalThis.devicePixelRatio === "number" &&
  globalThis.devicePixelRatio > 0
    ? globalThis.devicePixelRatio
    : 1);

const cssFontOf = (font: SystemGlyphFont, size: number): string =>
  `${font.italic ? "italic " : ""}${font.fontWeight ?? 400} ${size}px ${cssFontFamilyList([...font.families])}`;

/** The picture the browser draws of `cluster` at `size`, in red: ink of another color is its own. */
function pictureOf(
  context: CanvasRenderingContext2D,
  cluster: string,
  font: SystemGlyphFont,
  size: number,
) {
  const measure = () => {
    applyCanvasTextLocale(context, font.locale);
    context.font = cssFontOf(font, size);
    context.textBaseline = "alphabetic";
    return context.measureText(cluster);
  };
  const box = measure();
  // (Two clear px around it: `traceOutline` reads a closed outline.)
  const left = Math.ceil(box.actualBoundingBoxLeft) + 2;
  const top = Math.ceil(box.actualBoundingBoxAscent) + 2;
  const width = left + Math.ceil(box.actualBoundingBoxRight) + 2;
  const height = top + Math.ceil(box.actualBoundingBoxDescent) + 2;
  if (!(width > 4) || !(height > 4)) return undefined;
  context.canvas.width = width;
  context.canvas.height = height;
  measure();
  context.fillStyle = "#f00";
  context.fillText(cluster, left, top);
  const { data } = context.getImageData(0, 0, width, height);
  return {
    data,
    left,
    top,
    width,
    height,
    advance: box.width / size,
    box,
  };
}

function readGlyph(
  context: CanvasRenderingContext2D,
  cluster: string,
  font: SystemGlyphFont,
): FileGlyph | undefined {
  const drawn = pictureOf(context, cluster, font, OUTLINE_SIZE);
  if (!drawn) return undefined;
  const { data, left, top, width, height, advance } = drawn;
  const alpha = new Uint8Array(width * height);
  let color = false;
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = data[4 * i + 3]!;
    if (alpha[i]! > 200 && (data[4 * i]! < 200 || data[4 * i + 1]! > 50))
      color = true;
  }
  if (!color) {
    const contours = traceOutline(alpha, width, height).map((contour) =>
      contour.map(([x, y]) => ({
        x: (x + 0.5 - left) / OUTLINE_SIZE,
        y: (top - y - 0.5) / OUTLINE_SIZE,
      })),
    );
    return contours.length ? { text: cluster, advance, contours } : undefined;
  }
  const picture = pictureOf(context, cluster, font, PICTURE_SIZE);
  if (!picture) return undefined;
  const base64 = context.canvas.toDataURL("image/png").split(",")[1]!;
  // (A small color glyph is larger than its size says — 1.29 em at 14 device px, 1 from 24 on — and
  //  stands lower: the picture is a larger size's, its strike and its place the drawn size's.)
  const deviceSize = deviceSizeOf(font);
  applyCanvasTextLocale(context, font.locale);
  context.font = cssFontOf(font, deviceSize);
  const shown = context.measureText(cluster);
  const drawnAdvance = shown.width / deviceSize;
  const ppem = Math.round(
    drawnAdvance > 0
      ? (PICTURE_SIZE * picture.advance) / drawnAdvance
      : PICTURE_SIZE,
  );
  // (The browser reports a color glyph's box one px out on every side.)
  const ascentOf = (box: TextMetrics) => box.actualBoundingBoxAscent - 1;
  return {
    text: cluster,
    advance: drawnAdvance,
    bitmap: {
      ppem,
      png: Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
      width: picture.width,
      height: picture.height,
      left: -picture.left,
      top: Math.round(
        (ascentOf(shown) / deviceSize) * ppem +
          picture.top -
          ascentOf(picture.box),
      ),
    },
  };
}

function register(
  ck: CanvasKit,
  face: Face,
  glyphs: readonly FileGlyph[],
  font: SystemGlyphFont,
): void {
  const pictured = glyphs[0]!.bitmap;
  const name = `system-glyphs-${++fileCount}`;
  // (The text's own font's box: a line of runs grows with its fonts' ascents.)
  const typeface = font.families
    .map((family) => skiaFontManager.getTypeface(family))
    .find((each) => each !== undefined);
  const own = new ck.Font(typeface ?? null, 1);
  const { ascent, descent } = own.getMetrics();
  own.delete();
  const file: FontFileFace = {
    family: name,
    weight: font.fontWeight ?? 400,
    italic: font.italic === true,
    ascent: Math.abs(ascent),
    descent: Math.abs(descent),
    ...(pictured ? { ppem: pictured.ppem } : {}),
  };
  skiaFontManager.addGlyphFont(name, glyphFontFile(glyphs, file));
  face.files.push({ name, glyphs });
  for (const glyph of glyphs) face.fileOf.set(glyph.text, name);
}

/** The names of the fonts that hold what `families` misses of `text` — read now when new. */
function systemGlyphFamilies(text: string, font: SystemGlyphFont): string[] {
  if (PLAIN.test(text) || !isCanvasKitInitialized()) return [];
  const clusters = missingClusters(text, font.families);
  if (!clusters.length) return [];
  const context = readingContext();
  if (!context) return [];
  const ck = getCanvasKit();
  const base = [
    font.families.join(","),
    font.fontWeight ?? 400,
    font.italic === true,
    font.locale ?? "",
  ].join("|");
  const names = new Set<string>();
  const faceOf = (key: string): Face => {
    let face = faces.get(key);
    if (!face) faces.set(key, (face = { files: [], fileOf: new Map() }));
    return face;
  };
  const outlines = faceOf(base);
  const pictures = faceOf(`${base}|${deviceSizeOf(font)}`);
  const read: { face: Face; glyph: FileGlyph }[] = [];
  for (const cluster of clusters) {
    if (outlines.fileOf.has(cluster) || pictures.fileOf.has(cluster)) continue;
    const glyph = readGlyph(context, cluster, font);
    if (glyph) read.push({ face: glyph.bitmap ? pictures : outlines, glyph });
    else outlines.fileOf.set(cluster, "");
  }
  for (const face of [pictures, outlines]) {
    const glyphs = read
      .filter((each) => each.face === face)
      .map((each) => each.glyph);
    if (glyphs.length) {
      const whole = face.files.length >= MAX_FILES;
      const all = whole
        ? [...face.files.flatMap((file) => file.glyphs), ...glyphs]
        : glyphs;
      if (whole) face.files.length = 0;
      register(ck, face, all, font);
    }
    for (const cluster of clusters) {
      const name = face.fileOf.get(cluster);
      if (name) names.add(name);
    }
  }
  return [...names];
}

/**
 * `resolved` (the families CanvasKit is given for `font.families`) with the fonts of the characters
 * of `text` they miss. The same list when nothing is missing.
 */
export function withSystemGlyphs(
  resolved: string[],
  text: string,
  font: SystemGlyphFont,
): string[] {
  const own = systemGlyphFamilies(text, font);
  return own.length ? [...resolved, ...own] : resolved;
}
