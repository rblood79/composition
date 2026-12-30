/**
 * The document's default sans. Canvas text can only use registered fonts, so the default must
 * carry Korean itself. It is every language's default: a glyph it lacks (Han) is the viewing
 * machine's font (ADR-356 사용자 결정 3 — no language has a face of its own).
 */
export const DEFAULT_SANS_FAMILY = "Pretendard";
export const DEFAULT_SANS_STACK =
  "Pretendard, ui-sans-serif, system-ui, sans-serif";

const PRETENDARD_FILE = "fonts/PretendardVariable.woff2";
const INTER_FILE = "fonts/InterVariable.woff2";

/**
 * The text fonts the product ships — variable files of this repository (`apps/builder/public/fonts/`,
 * each license beside it), paths under the app's base. One woff2 per font is the source: the DOM (Preview ·
 * Publish · the Builder's chrome) reads it, the Canvas the same font uncompressed
 * (`scripts/prepare-skia-fonts.py`, `canvasAssetUrls.ts`). The code font is `codeFont.ts`.
 *
 * Why (ADR-356 결정 6): a published page asks no other host for a font — 1차 고객 대부분이 폐쇄망이다. A
 * font of a server (Google Fonts · Adobe Fonts) is not added here.
 */
export const BUILTIN_FONT_FACES = [
  {
    family: DEFAULT_SANS_FAMILY,
    weight: "100 900",
    browserFile: PRETENDARD_FILE,
  },
  { family: "Inter", weight: "100 900", browserFile: INTER_FILE },
  // (The name the file itself carries — a document may write it.)
  { family: "Inter Variable", weight: "100 900", browserFile: INTER_FILE },
] as const;

/** Where an app has a font file: the address of a `fonts/…` path of this module (`browserFile`). */
export type FontFileUrl = (file: string) => string;

/** Their `@font-face`, one per family. */
export function builtinFontFaceCss(urlOf: FontFileUrl): string {
  return BUILTIN_FONT_FACES.map(
    (face) => `@font-face {
  font-family: "${face.family}";
  src: url("${urlOf(face.browserFile)}") format("woff2");
  font-style: normal;
  font-weight: ${face.weight};
  font-display: swap;
}`,
  ).join("\n");
}

/**
 * CSS 가 가변 서체 축을 고르는 규칙 — 서체와 무관하다. 서체에 축이 있으면 `wght` = font-weight,
 * `wdth` = font-stretch (normal 100), `opsz` = font-size (`font-optical-sizing: auto`). 서체에 없는 축은
 * CanvasKit 이 무시한다. Canvas 측정 · 그리기가 이 값을 넘겨야 DOM 과 같은 글리프 폭이 된다.
 *
 * Why (2026-11-09): `wdth` 를 Adobe Clean 에만 넘기고 `opsz` 는 넘기지 않아, opsz 축이 있는 Inter 16px
 * 문장이 Canvas 531.26 / DOM 525.86 이었다 (Adobe Clean fvar 기본 wdth 62.5 → Canvas 만 좁던 것도 같은 규칙).
 */
export function cssFontVariations(
  weight: number,
  width = 100,
  fontSize?: number,
): { axis: string; value: number }[] {
  return [
    { axis: "wght", value: weight },
    { axis: "wdth", value: width },
    ...(fontSize !== undefined && fontSize > 0
      ? [{ axis: "opsz", value: fontSize }]
      : []),
  ];
}
