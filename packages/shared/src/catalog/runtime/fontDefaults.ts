/** 기본 폰트 패밀리 — body 상속, 스타일 패널 폴백 등에서 참조 */
import {
  builtinFontFaceCss,
  codeFontFaceCss,
  DEFAULT_SANS_FAMILY,
  DEFAULT_SANS_STACK,
  withCodeFontFamily,
} from "@composition/rendering";
import type { FontFileUrl } from "@composition/rendering/primitives/builtinFonts";

export const DEFAULT_FONT_FAMILY = DEFAULT_SANS_FAMILY;

/** Families a Canvas paragraph cannot name: the browser resolves them, CanvasKit does not. */
export const GENERIC_FONT_FAMILIES: ReadonlySet<string> = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
]);

const fontFamilyName = (family: string) =>
  family.trim().replace(/^["']|["']$/g, "");

/**
 * A chosen CSS font-family list with the default family ahead of its generics. A glyph the chosen
 * font lacks then takes the same face in the DOM as in the Canvas (`catalogFontFamilies`), rather
 * than an OS font the Canvas cannot read. (`monospace` is the code font — `withCodeFontFamily`.)
 */
export function catalogCssFontFamily(written: string): string {
  const family = withCodeFontFamily(written);
  const parts = family.split(",").map((part) => part.trim());
  if (parts.some((part) => fontFamilyName(part) === DEFAULT_FONT_FAMILY))
    return family;
  const generic = parts.findIndex((part) =>
    GENERIC_FONT_FAMILIES.has(fontFamilyName(part).toLowerCase()),
  );
  parts.splice(generic < 0 ? parts.length : generic, 0, DEFAULT_FONT_FAMILY);
  return parts.join(", ");
}

/**
 * Every font a document of the DOM can draw without an uploaded one: the default family's variable and
 * the `@font-face` of the files beside the app. The Builder · the Preview · Publish inject this one sheet, so a
 * family has one declaration and one file in each (ADR-356 결정 6). `urlOf` — where the app has the file: the
 * Builder · the Preview under their base, Publish beside its own chunks (`apps/publish/src/fontFiles.ts`).
 */
export function catalogFontCss(urlOf: FontFileUrl): string {
  return `:root { --catalog-default-font-family: ${DEFAULT_SANS_STACK}; }
${builtinFontFaceCss(urlOf)}
${codeFontFaceCss(urlOf)}`;
}

/**
 * CanvasKit fontFamilies 말미 공통 fallback 체인.
 *
 * Paragraph 를 만드는 소비처 (nodeRendererText · specShapeConverter) 가 같은 기본
 * 폰트로 수렴해야 한다 (canvas-rendering.md §3 — 불일치 시 줄바꿈 위치
 * 어긋남). 선두는 DEFAULT_BASE_TYPOGRAPHY 의 첫 family 와 동일한
 * DEFAULT_FONT_FAMILY — 구 렌더러 tail 은 "Inter" 로 어긋나 기본 폰트
 * 텍스트가 측정(Pretendard)↔렌더(Inter)로 발산했다.
 */
export const CANVAS_FONT_FALLBACK_FAMILIES: readonly string[] = [
  DEFAULT_FONT_FAMILY,
  "system-ui",
  "sans-serif",
];

/**
 * 문서가 글자를 만드는 OpenType 기능 — 서체와 무관한 한 목록 (Pretendard 의 cv02 · cv03 · cv04 ·
 * cv11 = 한 층 a 등). Canvas paragraph (`DEFAULT_FONT_FEATURES`) 와 Preview · Publish 문서 root
 * (`applyCatalogPreviewTheme`) · Builder Preview reset 이 이 값 하나를 읽는다.
 *
 * Why (2026-11-09): Canvas 와 `preview.html` reset 만 손으로 같은 값을 들고 Publish 에는 없어,
 * 같은 글자의 폭이 Canvas 343.35 / Publish 341.80 으로 갈려 Label 줄 나눔이 달랐다.
 */
export const CATALOG_FONT_FEATURES: readonly {
  readonly name: string;
  readonly value: number;
}[] = [
  { name: "cv02", value: 1 },
  { name: "cv03", value: 1 },
  { name: "cv04", value: 1 },
  { name: "cv11", value: 1 },
];

/** `CATALOG_FONT_FEATURES` 의 CSS `font-feature-settings` 값. */
export const CATALOG_FONT_FEATURE_SETTINGS = CATALOG_FONT_FEATURES.map(
  ({ name, value }) => `"${name}" ${value}`,
).join(", ");

/** Base Typography 타입 */
export type BaseTypography = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
};

/**
 * 프로젝트 기본 타이포그래피 단일 정본 (ADR-056)
 *
 * Canvas(ROOT_COMPUTED_STYLE) / Preview(postMessage) / Publish(index.css)
 * 3경로의 font-family, font-size, line-height 기준값.
 *
 * 정본 위치: packages/shared/src/catalog/runtime/fontDefaults.ts
 */
export const DEFAULT_BASE_TYPOGRAPHY: BaseTypography = {
  fontFamily: DEFAULT_SANS_STACK,
  fontSize: 16,
  lineHeight: 1.5,
};
