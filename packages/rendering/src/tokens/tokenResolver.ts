/**
 * Token Resolver
 *
 * 토큰 참조를 실제 값으로 변환하는 유틸리티
 *
 * @packageDocumentation
 */

import type { TokenRef } from "../types/token.types";
import type { ColorValue } from "../types/shape.types";
import type { ShadowTokenRef } from "../types/token.types";
import { lightColors, darkColors } from "../primitives/colors";
import {
  SEMANTIC_CSS_VARS,
  STATIC_OVERLAY_TOKEN_KEYS,
} from "../primitives/colorAliases";
import { spacing } from "../primitives/spacing";
import { typography } from "../primitives/typography";
import { radius } from "../primitives/radius";
import { size } from "../primitives/device";
import { ruleLengthPx } from "./ruleLengthPx";
import { lightShadows, darkShadows } from "../primitives/shadows";
import { borderWidth, DEFAULT_BORDER_WIDTH_TOKEN } from "../primitives/border";

/** `{size.height.M}` 의 DOM 변수 접두 (`--catalog-token-size-height-M`). */
const CATALOG_SIZE_VAR_PREFIX = "--catalog-token-size-";

/**
 * 토큰 참조를 실제 값으로 변환
 */
export function resolveToken(
  ref: TokenRef,
  theme: "light" | "dark" = "light",
): string | number {
  // '{color.accent}' → 'accent'
  const match = ref.match(/^\{(\w+)\.(.+)\}$/);
  if (!match) {
    console.warn(`Invalid token reference: ${ref}`);
    return ref;
  }

  const [, category, name] = match;

  switch (category) {
    case "color": {
      // ADR-303: `{color.container}` is a derived reference — the record's resolver swaps in its
      //   container's layer (`resolveCatalogPaint`); a reader with no container reads the page background.
      const key = name === "container" ? "page-background" : name;
      return theme === "dark"
        ? darkColors[key as keyof typeof darkColors]
        : lightColors[key as keyof typeof lightColors];
    }
    case "spacing":
      return spacing[name as keyof typeof spacing];
    case "typography":
      return typography[name as keyof typeof typography];
    case "radius":
      return radius[name as keyof typeof radius];
    // ADR-295 Phase 3: `{size.height.<S>}` — S2 control 높이. 맵은 테마 설치가 기기 벌로 바꾼다.
    case "size": {
      const px = size[name];
      if (typeof px === "number") return px;
      console.warn(`Unknown size token: ${ref}`);
      return ref;
    }
    // ADR-295 Phase 3c-3: `{length.<base>*<a>/<b>[~<c>/<d>]…}` — a rule's relative padding · gap (its
    //   size's height · font × the ratio; the touch ratio when the installed size map is the touch set;
    //   several terms summed — 3c-3b).
    case "length": {
      const px = ruleLengthPx(ref, (base) => resolveToken(base, theme));
      if (px === undefined) {
        console.warn(`Unknown length token: ${ref}`);
        return ref;
      }
      return px;
    }
    // ADR-166 Phase 1: shadow 도 color 와 동일하게 theme 분기.
    //   구 flat map 은 CSS 변수(--shadow-* 는 light/dark 값이 다름)와 어긋나
    //   같은 토큰이 CSS 축과 Skia 축에서 서로 다른 값을 의미했다.
    case "shadow":
      return theme === "dark"
        ? darkShadows[name as keyof typeof darkShadows]
        : lightShadows[name as keyof typeof lightShadows];
    // ADR-227 Phase 3: `{border.width.<k>}` — name 은 `width.<k>` (3-segment). 맵은 활성 테마가 덮어쓴다.
    case "border": {
      const key = name.startsWith("width.") ? name.slice(6) : "";
      const px = borderWidth[key as keyof typeof borderWidth];
      if (typeof px === "number") return px;
      console.warn(`Unknown border token: ${ref}`);
      return ref;
    }
    default:
      console.warn(`Unknown token category: ${category}`);
      return ref;
  }
}

/**
 * ADR-227 Phase 3 — rule/size 의 `borderWidth` (숫자 · `{border.width.<k>}` · "Npx") 를 활성 테마 px 로.
 * 미지정 (`undefined`) 은 두 leg 공통 기본 `{border.width.thin}` — 종전 소비자마다 흩어져 있던 `?? 1`
 * 리터럴을 여기로 모은다 (fallback 을 주면 그 값). 해석 불가도 같은 fallback — 비숫자를 1 로 숨기지 않는다.
 */
export function resolveBorderWidthPx(
  value: unknown,
  fallback?: number,
  /** ADR-345 — the token reader (a candidate set's for the validator); the installed maps by default. */
  resolve: (ref: TokenRef) => unknown = resolveToken,
): number {
  const dflt = fallback ?? (resolve(DEFAULT_BORDER_WIDTH_TOKEN) as number);
  if (value === undefined || value === null) return dflt;
  if (typeof value === "number") return Number.isFinite(value) ? value : dflt;
  if (typeof value !== "string") return dflt;
  const trimmed = value.trim();
  if (trimmed.startsWith("{")) {
    const resolved = resolve(trimmed as TokenRef);
    return typeof resolved === "number" ? resolved : dflt;
  }
  const px = /^(-?\d*\.?\d+)(px)?$/.exec(trimmed);
  return px ? Number.parseFloat(px[1]) : dflt;
}

/**
 * ADR-227 Phase 3 — CSS 채널: 숫자 → `Npx`, `{border.width.<k>}` → `var(--border-width-<k>)`,
 * 미지정 → 기본 thin 변수. `{border.width.thin}px` 같은 출력은 내지 않는다.
 */
export function borderWidthToCSS(value: unknown): string {
  if (value === undefined || value === null) {
    return tokenToCSSVar(DEFAULT_BORDER_WIDTH_TOKEN);
  }
  if (typeof value === "number") return `${value}px`;
  if (typeof value === "string" && value.startsWith("{")) {
    return tokenToCSSVar(value as TokenRef);
  }
  return String(value);
}

/**
 * ColorValue를 실제 색상으로 변환
 */
export function resolveColor(
  value: ColorValue,
  theme: "light" | "dark" = "light",
): string | number {
  if (typeof value === "string" && value.startsWith("{")) {
    return resolveToken(value as TokenRef, theme);
  }
  // `var(--accent-subtle)` 류 시맨틱 CSS 변수 문자열 (2026-07-20) — origin props.style
  //   의 backgroundColor 가 var() 리터럴로 Skia fill 에 도달하는 경로 (Selected variant
  //   배선). 역변환 가능한 단순 var() 는 토큰으로 해석해 theme(light/dark) 정합 색을
  //   반환한다. 역변환 불가(복합 표현/미등록 변수)면 기존 동작(문자열 passthrough —
  //   hexStringToNumber 에서 0x000000) 유지.
  if (typeof value === "string" && value.startsWith("var(")) {
    const tokenRef = cssVarToTokenRef(value);
    if (tokenRef) return resolveToken(tokenRef, theme);
  }
  return value;
}

const PAGE_BACKGROUND_CSS = "var(--page-background, var(--bg))";

/**
 * S2 색상 토큰 → 시맨틱 CSS 변수 매핑 (ADR-022)
 *
 * Spec 파일의 S2 토큰 이름({color.accent} 등)을
 * 시맨틱 CSS 변수명(--highlight-background 등)으로 변환.
 */
const COLOR_TOKEN_TO_CSS: Record<string, string> = {
  "field-placeholder": "var(--field-placeholder)",
  // --- Accent ---
  accent: "var(--accent)",
  "accent-fill": "var(--accent-fill)",
  "accent-fill-hover": "var(--accent-fill-hover)",
  "negative-fill": "var(--negative-fill)",
  "negative-fill-hover": "var(--negative-fill-hover)",

  "accent-hover": "var(--accent-hover)",
  "accent-pressed": "var(--accent-pressed)",
  "on-accent": "var(--fg-on-accent)",
  "on-accent-fill": "var(--fg-on-accent-fill)",
  "accent-subtle": "var(--accent-subtle)",
  "accent-content": "var(--accent-content)",
  "accent-content-hover": "var(--accent-content-hover)",

  // --- Neutral ---
  neutral: "var(--fg)",
  "neutral-content": "var(--neutral-content)",
  "neutral-content-hover": "var(--neutral-content-hover)",
  "neutral-fill": "var(--neutral-fill)",
  "neutral-surface": "var(--neutral-surface)",
  "neutral-surface-hover": "var(--neutral-surface-hover)",
  "neutral-outline": "var(--neutral-outline)",
  "neutral-outline-hover": "var(--neutral-outline-hover)",
  "on-neutral": "var(--on-neutral)",
  "gray-1000": "var(--gray-1000)",
  // ADR-314 — S2 Skeleton 로딩 모양 (`colorAliases.ts`)
  skeleton: "var(--skeleton)",
  "skeleton-highlight": "var(--skeleton-highlight)",
  "skeleton-status-light": "var(--skeleton-status-light)",

  "neutral-subdued": "var(--fg-muted)",
  "neutral-subtle": "var(--bg-muted)",
  "neutral-hover": "var(--neutral-hover)",
  "neutral-pressed": "var(--neutral-pressed)",
  // 진한 바탕 `{color.neutral-fill}` (Button primary) 의 hover · pressed — `neutral-hover` 는 밝은 바탕
  // (`neutral-subtle`) 의 다음 단이다. S2 `baseColor('neutral')` 의 한 단 이동 (ADR-293 결정 4).
  "neutral-fill-hover": "var(--neutral-fill-hover)",
  "neutral-fill-pressed": "var(--neutral-fill-pressed)",

  // --- Negative ---
  negative: "var(--negative)",
  "negative-hover": "var(--negative-hover)",
  "negative-pressed": "var(--negative-pressed)",
  "on-negative": "var(--fg-on-negative)",
  "negative-subtle": "var(--negative-subtle)",

  // --- Informative / Positive / Notice — generated/semantic-palette.css 가 light/dark 단계 정의 (ADR-193) ---
  informative: "var(--informative)",
  "informative-subtle": "var(--informative-subtle)",
  positive: "var(--positive)",
  "positive-subtle": "var(--positive-subtle)",
  notice: "var(--notice)",
  "notice-subtle": "var(--notice-subtle)",
  // 정적 면 (Badge · InlineAlert · Toast) · 점 · 막대 (StatusLight · Meter) — ADR-302 (S2 소비 지점 그대로)
  "negative-background": "var(--negative-background)",
  "informative-background": "var(--informative-background)",
  "positive-background": "var(--positive-background)",
  "notice-background": "var(--notice-background)",
  "negative-visual": "var(--negative-visual)",
  "informative-visual": "var(--informative-visual)",
  "positive-visual": "var(--positive-visual)",
  "notice-visual": "var(--notice-visual)",
  // subtle 배경 위 텍스트 — semantic-palette.css light 900 / dark 200 (ADR-193 후속)
  "negative-strong": "var(--negative-strong)",
  "positive-strong": "var(--positive-strong)",
  "informative-strong": "var(--informative-strong)",
  "notice-strong": "var(--notice-strong)",

  // --- Surface / Layer ---
  base: "var(--bg)",
  "page-background": PAGE_BACKGROUND_CSS,
  pasteboard: "var(--bg-pasteboard)",
  "layer-1": "var(--bg-overlay)",
  "overlay-backdrop": "var(--overlay-backdrop)",
  "popover-outline": "var(--popover-outline)",
  "popover-background": "var(--popover-background)",
  "collection-item-focus": "var(--collection-item-focus)",
  "table-footer": "var(--table-footer)",
  "table-stripe": "var(--table-stripe)",
  "picker-background": "var(--bg-picker)",
  "picker-background-hover": "var(--bg-picker-hover)",
  "picker-content": "var(--fg-picker)",
  "picker-content-hover": "var(--fg-picker-hover)",
  "picker-content-disabled": "var(--fg-picker-disabled)",
  "picker-checkbox-base": "var(--bg-picker-checkbox)",
  "layer-2": "var(--bg-inset)",
  // ADR-303 — the nearest container's layer: a container node writes `--container-bg` inline (its
  //   layer's variable from this table — `domBinding.runtime.ts`), the root uses the page background.
  container: `var(--container-bg, ${PAGE_BACKGROUND_CSS})`,
  // 토큰 ↔ 변수 1:1 (ADR-293) — 팔레트 변수 (`--color-*`) 를 가리키는 토큰은 고정 상수 white · black 뿐.
  //   여러 토큰이 한 변수를 쓰면 한 토큰의 테마 델타가 다른 토큰 (· Tone 단계) 을 덮는다.
  elevated: "var(--bg-elevated)",
  disabled: "var(--bg-disabled)",
  "disabled-content": "var(--fg-disabled)",

  // --- Border ---
  border: "var(--border)",
  "border-hover": "var(--border-hover)",
  "border-disabled": "var(--border-disabled)",

  // --- Special ---
  transparent: "transparent",
  white: "var(--color-white)",
  black: "var(--color-black)",
};

/**
 * Named color → CSS 변수 매핑 (ADR-022)
 * S2에 글로벌 시맨틱이 없는 named color 처리 (기존 tertiary 등)
 */
const NAMED_COLOR_TO_CSS: Record<string, string> = {
  // `--hue-{token}` / `--hue-{token}-subtle` 은 generated/semantic-palette.css 가 테마별 팔레트 단계로 정의 (ADR-193).
  // 값은 테마 resolver (ADR-302 alias 표 × 사다리) · 테마 없는 문서는 semantic-palette.css (seed).
  purple: "var(--hue-purple)",
  "purple-subtle": "var(--hue-purple-subtle)",
  gray: "var(--hue-gray)",
  "gray-subtle": "var(--hue-gray-subtle)",
  red: "var(--hue-red)",
  "red-subtle": "var(--hue-red-subtle)",
  orange: "var(--hue-orange)",
  "orange-subtle": "var(--hue-orange-subtle)",
  yellow: "var(--hue-yellow)",
  "yellow-subtle": "var(--hue-yellow-subtle)",
  "green-named": "var(--hue-green)",
  "green-named-subtle": "var(--hue-green-subtle)",
  // Chart 시리즈 팔레트 — categorical 은 생성 semantic-palette.css, accent 는 preview-system.css
  "chart-categorical-1": "var(--chart-categorical-1)",
  "chart-categorical-2": "var(--chart-categorical-2)",
  "chart-categorical-3": "var(--chart-categorical-3)",
  "chart-categorical-4": "var(--chart-categorical-4)",
  "chart-categorical-5": "var(--chart-categorical-5)",
  "chart-categorical-6": "var(--chart-categorical-6)",
  "chart-categorical-7": "var(--chart-categorical-7)",
  "chart-categorical-8": "var(--chart-categorical-8)",
  "chart-categorical-9": "var(--chart-categorical-9)",
  "chart-categorical-10": "var(--chart-categorical-10)",
  "chart-categorical-11": "var(--chart-categorical-11)",
  "chart-categorical-12": "var(--chart-categorical-12)",
  "chart-accent-1": "var(--chart-accent-1)",
  "chart-accent-2": "var(--chart-accent-2)",
  "chart-accent-3": "var(--chart-accent-3)",
  "chart-accent-4": "var(--chart-accent-4)",
  "chart-accent-5": "var(--chart-accent-5)",
  "chart-accent-6": "var(--chart-accent-6)",
  "chart-accent-7": "var(--chart-accent-7)",
  "chart-neutral": "var(--chart-neutral)",
  blue: "var(--hue-blue)",
  "blue-subtle": "var(--hue-blue-subtle)",
  indigo: "var(--hue-indigo)",
  "indigo-subtle": "var(--hue-indigo-subtle)",
  cyan: "var(--hue-cyan)",
  "cyan-subtle": "var(--hue-cyan-subtle)",
  pink: "var(--hue-pink)",
  "pink-subtle": "var(--hue-pink-subtle)",
  turquoise: "var(--hue-turquoise)",
  "turquoise-subtle": "var(--hue-turquoise-subtle)",
  fuchsia: "var(--hue-fuchsia)",
  "fuchsia-subtle": "var(--hue-fuchsia-subtle)",
  magenta: "var(--hue-magenta)",
  "magenta-subtle": "var(--hue-magenta-subtle)",
  celery: "var(--hue-celery)",
  "celery-subtle": "var(--hue-celery-subtle)",
  chartreuse: "var(--hue-chartreuse)",
  "chartreuse-subtle": "var(--hue-chartreuse-subtle)",
  seafoam: "var(--hue-seafoam)",
  "seafoam-subtle": "var(--hue-seafoam-subtle)",
  cinnamon: "var(--hue-cinnamon)",
  "cinnamon-subtle": "var(--hue-cinnamon-subtle)",
  brown: "var(--hue-brown)",
  "brown-subtle": "var(--hue-brown-subtle)",
  silver: "var(--hue-silver)",
  "silver-subtle": "var(--hue-silver-subtle)",
};

/**
 * status · named hue 의 `{color.X-hover}` / `{color.X-pressed}` 변수 — 값은 resolver 가 alias 표의 다음 단으로
 * 싣는다 (ADR-302 — Canvas 와 같은 값). 폴백 식 (옛 `color-mix(… 85% · 75%, black)`) 은 없다: 값이 빠지면
 * 끊긴 채널이 보여야 한다 (ADR-293). accent/neutral/negative 의 손 항목이 우선.
 */
for (const token of Object.keys(SEMANTIC_CSS_VARS)) {
  if (token.endsWith("-subtle")) continue;
  const target =
    token in COLOR_TOKEN_TO_CSS ? COLOR_TOKEN_TO_CSS : NAMED_COLOR_TO_CSS;
  target[`${token}-hover`] ??= `var(--${token}-hover)`;
  target[`${token}-pressed`] ??= `var(--${token}-pressed)`;
}

/** static 색 overlay 상수 (`S2_STATIC_OVERLAY_ALPHA`) — 변수는 테마 resolver 가 싣는다 (`overlay-backdrop` 과 같다). */
for (const key of STATIC_OVERLAY_TOKEN_KEYS)
  COLOR_TOKEN_TO_CSS[key] = `var(--${key})`;

/**
 * `{color.<name>}` 의 CSS 값 — 생성 CSS (`tokenToCSSVar`) · DOM 인라인 (shared `colorTokenToCss`) ·
 * 테마 resolver 의 변수 이름 (shared `colorTokenCssVarName`) 이 읽는 **단 하나의 표** (ADR-293).
 * 표에 없으면 undefined.
 */
export function colorTokenCssValue(name: string): string | undefined {
  return COLOR_TOKEN_TO_CSS[name] ?? NAMED_COLOR_TO_CSS[name];
}

/** 표의 모든 `{color.X}` 이름 (역방향 조회 · 게이트용). */
export function colorTokenCssNames(): string[] {
  return [
    ...Object.keys(COLOR_TOKEN_TO_CSS),
    ...Object.keys(NAMED_COLOR_TO_CSS),
  ];
}

/**
 * ADR-295 Phase 3c — 길이 자리 (`--icon-size` · width · height) 의 CSS 값. 행간 토큰
 * (`{typography.text-sm--line-height}`) 은 CSS 에서 unitless 비율이라 길이로 쓰려면 글자 크기를 곱한다
 * (S2 control 안 아이콘 `size: '1lh'` — 그 글자의 행간 상자). 나머지는 `tokenToCSSVar` 그대로.
 */
export function tokenToCSSLength(ref: TokenRef): string {
  const line =
    typeof ref === "string"
      ? /^\{typography\.(text-[a-z0-9-]+)--line-height\}$/.exec(ref)
      : null;
  if (!line) return tokenToCSSVar(ref);
  const font = `{typography.${line[1]}}` as TokenRef;
  return `calc(${tokenToCSSVar(font)} * ${tokenToCSSVar(ref)})`;
}

/**
 * ADR-295 Phase 3b · 3c — rule `iconSize` 가 받는 토큰: S2 아이콘 단 (`{size.icon.<S>}`), 그 크기 글자의
 * 행간 (`{typography.<text>--line-height}` — S2 `1lh`), 글자 크기 (`{typography.<text>}` — S2 `1em`).
 */
export const ICON_SIZE_TOKEN_REF =
  /^\{(?:size\.icon\.[A-Z]+|typography\.text-[a-z0-9-]+)\}$/;

/**
 * CSS 변수명으로 변환
 */
export function tokenToCSSVar(ref: TokenRef): string {
  // ADR-036: number(0 as unknown as TokenRef 패턴) 방어
  if (typeof ref !== "string") return String(ref);
  // '{color.accent}' → 'var(--accent)'
  // '{spacing.md}' → 'var(--spacing-md)'
  const match = ref.match(/^\{(\w+)\.(.+)\}$/);
  if (!match) return ref;

  const [, category, name] = match;

  switch (category) {
    case "color": {
      return colorTokenCssValue(name) ?? `var(--${name})`;
    }
    case "spacing":
      return `var(--spacing-${name})`;
    case "typography":
      // text-md → text-base (CSS 변수에 --text-md 없음, --text-base만 정의됨)
      return `var(--${name === "text-md" ? "text-base" : name})`;
    case "radius":
      return `var(--radius-${name})`;
    // ADR-295 Phase 3: 사용자 컴포넌트 전용 — chrome 이름이 없어 처음부터 `--catalog-token-*` (Decision 9).
    case "size":
      return `var(${CATALOG_SIZE_VAR_PREFIX}${name.replace(/\./g, "-")})`;
    case "shadow":
      return `var(--shadow-${name})`;
    // ADR-227 Phase 3: `{border.width.thin}` → `var(--border-width-thin)`
    case "border":
      return `var(--border-${name.replace(/\./g, "-")})`;
    default:
      return `var(--${name})`;
  }
}

/**
 * ADR-082 P1: CSS var 문자열 → TokenRef 역변환.
 *
 * `tokenToCSSVar()` 의 역함수. Composite Spec 의 `composition.gap = "var(--spacing-xs)"`
 * 같은 CSS string 값을 TokenRef 로 변환하여 `resolveToken()` 소비 가능하게 함.
 * Style Panel consumer (specPresetResolver) 가 Composite Spec 의 composition.* 를
 * fallback chain 으로 참조할 때 진입점.
 *
 * 규칙:
 * - spacing/radius/shadow: `var(--{category}-{name})` → `{${category}.${name}}`
 * - typography: `var(--text-base)` → `{typography.text-base}` (text-md 는 tokenToCSSVar 에서
 *   text-base 로 매핑되므로 text-md 역변환 불필요, text-base 우선 반환)
 * - color: `COLOR_TOKEN_TO_CSS` / `NAMED_COLOR_TO_CSS` 역방향 lookup. `color-mix(...)` 등
 *   복합 표현은 역변환 대상 아님 (단순 `var(--xxx)` 만 지원)
 * - 미등록 var: `null` 반환 (silent fail, dev warn 은 consumer 측 책임)
 *
 * @see tokenToCSSVar (생성 방향)
 * @see cssVarToTokenRef.test.ts (왕복 검증)
 */
export function cssVarToTokenRef(cssVar: string): TokenRef | null {
  if (typeof cssVar !== "string") return null;
  if (cssVar === PAGE_BACKGROUND_CSS || cssVar === "var(--page-background)")
    return "{color.page-background}";
  const sizeVar =
    /^var\(--catalog-token-size-(height|icon|height-sm|field-button)-([A-Z]+)\)$/.exec(
      cssVar,
    );
  if (sizeVar) return `{size.${sizeVar[1]}.${sizeVar[2]}}` as TokenRef;
  if (cssVar === "var(--catalog-token-size-bar-min-width)")
    return "{size.bar.min-width}" as TokenRef;
  const match = cssVar.match(/^var\(--([a-z][a-z0-9-]*)\)$/);
  if (!match) return null;
  const name = match[1];

  // Non-color category: prefix 기반 단순 역변환
  if (name.startsWith("spacing-"))
    return `{spacing.${name.slice(8)}}` as TokenRef;
  if (name.startsWith("radius-"))
    return `{radius.${name.slice(7)}}` as TokenRef;
  if (name.startsWith("border-width-"))
    return `{border.width.${name.slice(13)}}` as TokenRef;
  if (name.startsWith("shadow-"))
    return `{shadow.${name.slice(7)}}` as TokenRef;
  // typography: text-2xs / text-xs / text-sm / text-base / text-lg / ... / text-Nxl--line-height
  if (name.startsWith("text-")) return `{typography.${name}}` as TokenRef;

  // Color: 역방향 Map lookup (단순 `var(--xxx)` 형식만. color-mix 등 복합 표현 미지원)
  const colorName = reverseLookupColorVar(cssVar);
  if (colorName) return `{color.${colorName}}` as TokenRef;

  return null;
}

/**
 * Lazy-built reverse map for `COLOR_TOKEN_TO_CSS` + `NAMED_COLOR_TO_CSS`.
 * color-mix(...) / oklch(...) 등 복합 표현은 역변환 불가 → 단순 var(--xxx) 값만 인덱싱.
 */
let _colorReverseMap: Map<string, string> | null = null;

function reverseLookupColorVar(cssVar: string): string | null {
  if (!_colorReverseMap) {
    _colorReverseMap = new Map();
    const ingest = (src: Record<string, string>) => {
      for (const [name, val] of Object.entries(src)) {
        // 단순 var(--xxx) 형식만 역인덱스 대상
        if (
          /^var\(--[a-z][a-z0-9-]*\)$/.test(val) &&
          !_colorReverseMap!.has(val)
        ) {
          _colorReverseMap!.set(val, name);
        }
      }
    };
    ingest(COLOR_TOKEN_TO_CSS);
    ingest(NAMED_COLOR_TO_CSS);
  }
  return _colorReverseMap.get(cssVar) ?? null;
}

/**
 * 그림자 토큰 참조를 실제 값으로 변환
 */
export function resolveBoxShadow(
  value: string | ShadowTokenRef,
  theme: "light" | "dark" = "light",
): string {
  // 토큰 참조인 경우 (예: '{shadow.md}')
  if (typeof value === "string" && value.startsWith("{shadow.")) {
    return resolveToken(value as TokenRef, theme) as string;
  }
  // 직접 값인 경우
  return value;
}

/**
 * Focus Ring Token (ADR-061)
 *
 * Spec의 `states.focusVisible.focusRing` TokenRef를 CSS outline/offset 쌍으로 변환.
 *
 * - `{focus.ring.default}` → 기본 외부 focus ring (2px solid accent, offset 2px)
 * - `{focus.ring.inset}` → 컨테이너 내부 focus ring (offset 음수)
 *
 * 색상은 기존 `--focus-ring` CSS 변수를 재사용 (preview/builder system의 semantic token).
 * width/offset은 `--focus-ring-width`, `--focus-ring-offset` 변수에서 파생.
 */
const FOCUS_RING_TOKENS: Record<string, { outline: string; offset: string }> = {
  "focus.ring.default": {
    outline: "var(--focus-ring-width) solid var(--focus-ring)",
    offset: "var(--focus-ring-offset)",
  },
  "focus.ring.inset": {
    outline: "var(--focus-ring-width) solid var(--focus-ring)",
    offset: "var(--focus-ring-inset-offset)",
  },
};

export type FocusRingTokenRef = "{focus.ring.default}" | "{focus.ring.inset}";

export function isFocusRingTokenRef(ref: string): ref is FocusRingTokenRef {
  return ref === "{focus.ring.default}" || ref === "{focus.ring.inset}";
}

export function resolveFocusRingToken(ref: TokenRef): {
  outline: string;
  outlineOffset: string;
} {
  const key = ref.replace(/^\{|\}$/g, "");
  const token = FOCUS_RING_TOKENS[key];
  if (!token) {
    throw new Error(`Unknown focus ring token: ${ref}`);
  }
  return { outline: token.outline, outlineOffset: token.offset };
}

/**
 * hex 문자열을 숫자로 변환
 */
export function hexStringToNumber(hex: string): number {
  if (hex.startsWith("#")) {
    const body = hex.slice(1);

    // 반환값 소비처는 **전부** 이 숫자를 `0xRRGGBB` 로 읽는다
    // (`hexToColor4fChannels` 가 16/8/0 비트를 마스크). 그래서 `#RRGGBBAA` 를
    // 그대로 `parseInt` 하면 채널이 한 바이트씩 밀려 **빨강이 사라지고 알파가
    // 파랑 자리에 앉는다** — `#2F6FEDFF` 가 `(111,237,255)` 로 그려졌다
    // (ADR-198, 2026-08-31 실측). DOM/CSS 는 `#RRGGBBAA` 를 그대로 이해하므로
    // 이 시프트는 두 consumer 가 같은 값에서 다른 색을 내는 D3 발산이었다.
    // 알파는 여기서 표현할 수 없으니 잘라내고, 필요한 쪽이 따로 읽는다
    // (Skia 는 `colorValueToFloat32` 가 hex 알파를 합성 alpha 로 곱한다).
    if (body.length === 3 || body.length === 4) {
      const [r, g, b] = [body[0], body[1], body[2]];
      return parseInt(`${r}${r}${g}${g}${b}${b}`, 16);
    }
    if (body.length === 8) {
      return parseInt(body.slice(0, 6), 16);
    }
    return parseInt(body, 16);
  }
  if (hex.startsWith("0x")) {
    return parseInt(hex, 16);
  }
  // rgb() 등 다른 형식은 colord로 처리 필요
  return 0x000000;
}
