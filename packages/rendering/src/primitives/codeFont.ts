import { DEFAULT_SANS_FAMILY } from "./spectrumFonts";

/**
 * The monospace font the product ships — Monoplex KR (OFL 1.1), one Regular file in the repository
 * (`apps/builder/public/fonts/` — the license is beside it). Code · Kbd · OtpInput and the font choice
 * 「Monospace」 draw it, Hangul at twice the Latin advance.
 *
 * Why (사용자 결정 2026-12-30): the code font was S2's `source-code-pro`, a face only Adobe's server has —
 * a closed network drew the default sans instead, and the product held no monospace file at all.
 */
export const CODE_FONT_FAMILY = "Monoplex KR";
/** The family as a CSS list writes it (the name has a space). */
const CODE_FONT_CSS_NAME = `"${CODE_FONT_FAMILY}"`;
export const CODE_FONT_STACK = `${CODE_FONT_CSS_NAME}, monospace`;

/**
 * Its one face. The files are paths under the app's base: the DOM reads the woff2, the Canvas the same
 * font uncompressed (`scripts/prepare-skia-fonts.py` — the Canvas parses every buffer again on each font
 * change, and a woff2 is decoded each time).
 *
 * `weight` is what `@font-face` declares — every weight, so the DOM draws this face at a bold request
 * and synthesizes nothing (declared 400 only, Chrome emboldens it: ink +17% at 16px, while SkParagraph's
 * own synthesis is +59%). `keyWeight` is the weight the face has — the Canvas asks its glyphs for it (`codeFontParts`).
 */
export const CODE_FONT_FACE = {
  family: CODE_FONT_FAMILY,
  style: "normal",
  weight: "100 900",
  keyWeight: "400",
  browserFile: "fonts/MonoplexKR-Regular.woff2",
  canvasFile: "fonts/MonoplexKR-Regular.ttf",
} as const;

const CODE_GENERICS: ReadonlySet<string> = new Set([
  "monospace",
  "ui-monospace",
]);
const familyName = (family: string) =>
  family.trim().replace(/^["']|["']$/g, "");

/**
 * A CSS font-family list with the code font ahead of its `monospace`: the browser draws that generic
 * with an OS font (Courier · Menlo), which the Canvas cannot read and drew as the default sans. Every reader
 * of a family list goes through this one — the DOM's CSS, the Canvas's families and the face to load. A list
 * that names the default sans first draws that one, and stays as written.
 */
export function withCodeFontFamily(familyList: string): string {
  const parts = familyList.split(",").map((part) => part.trim());
  const generic = parts.findIndex((part) =>
    CODE_GENERICS.has(familyName(part).toLowerCase()),
  );
  if (
    generic < 0 ||
    parts
      .slice(0, generic)
      .some((part) =>
        [CODE_FONT_FAMILY, DEFAULT_SANS_FAMILY].includes(familyName(part)),
      )
  )
    return familyList;
  parts.splice(generic, 0, CODE_FONT_CSS_NAME);
  return parts.join(", ");
}

/** Whether a CSS font-family list draws the code font (a `monospace` generic counts). */
export function usesCodeFont(familyList: string): boolean {
  return withCodeFontFamily(familyList)
    .split(",")
    .some((part) => familyName(part) === CODE_FONT_FAMILY);
}

/** The code font's `@font-face` — `baseUrl` is the app's base (it ends in `/`). */
export function codeFontFaceCss(baseUrl: string): string {
  return `@font-face {
  font-family: ${CODE_FONT_CSS_NAME};
  src: url("${baseUrl}${CODE_FONT_FACE.browserFile}") format("woff2");
  font-style: ${CODE_FONT_FACE.style};
  font-weight: ${CODE_FONT_FACE.weight};
  font-display: swap;
}`;
}

/** SkParagraph emboldens a typeface at a request of 600 or more that is 200 over the face's weight. */
const SYNTHETIC_BOLD_FROM = 600;

/**
 * The parts of a text a Canvas paragraph asks the code font's own weight for (`own`), and the parts that
 * keep the style's weight. The code font has one face: at a bold request SkParagraph emboldens it (ink +59%
 * at 16px), while the DOM draws the face as it is. Only the glyphs the code font draws are asked at its
 * weight — a glyph it lacks (Greek · kana · some symbols) is another family's, bold in both.
 *
 * `undefined` — nothing to split: a request SkParagraph does not embolden, a family the Canvas has loaded
 * ahead of the code font (that one draws), or no glyph of the code font in the text (not loaded yet too).
 */
export function codeFontParts(
  text: string,
  families: readonly string[],
  weight: number,
  canvas: {
    /** The Canvas has a face of this family. */
    loaded(family: string): boolean;
    /** The code font has this character's glyph. */
    draws(char: string): boolean;
  },
): { text: string; own: boolean }[] | undefined {
  if (weight < SYNTHETIC_BOLD_FROM) return undefined;
  for (const family of families) {
    if (family === CODE_FONT_FAMILY) break;
    if (canvas.loaded(family)) return undefined;
  }
  if (!families.includes(CODE_FONT_FAMILY)) return undefined;
  const parts: { text: string; own: boolean }[] = [];
  let any = false;
  for (const char of text) {
    const own = canvas.draws(char);
    any ||= own;
    const last = parts.at(-1);
    if (last?.own === own) last.text += char;
    else parts.push({ text: char, own });
  }
  return any ? parts : undefined;
}
/** The weight the code font's face has — what a paragraph asks it for (`codeFontParts`). */
export const CODE_FONT_WEIGHT = Number(CODE_FONT_FACE.keyWeight);
