/**
 * Radius Tokens
 *
 * 둥근 모서리 토큰 정의
 *
 * @packageDocumentation
 */

import type { ControlRadiusTokens, RadiusTokens } from "../types/token.types";

/**
 * 둥근 모서리 토큰
 */
/**
 * ADR-295 — 사용자 컴포넌트 radius 의 **한 표**. S2 1.8.1 (`spectrum-theme.ts` radius: sm 4 · default 8 ·
 * lg 10 · xl 16 · full) + 저장소 단 xs 2 · 2xl 24 (S2 없음 — 사용자 결정 5, 3xl · 4xl 삭제).
 * theme preset 배율 (`radiusScaleToSkia.ts` `RADIUS_BASE_PX`) 은 이 표에서 파생한다.
 * `shared-tokens.css` 의 `--radius-*` 는 빌더 chrome 의 정적 값이라 이 표와 다르다 (Decision 8).
 */
/**
 * S2 control 모서리 (`style-utils.ts` `controlBorderRadius(size)` — `round(radius × 1.125^단계, 1px)`,
 * 단계 XS −2 · S −1 · M 0 · L 1 · XL 2). `default` = S2 radius default 8 (field 상자 · field 버튼 ·
 * ActionButton · ToggleButton · Badge), `sm` = S2 radius sm 4 (Checkbox 상자). 기기 배율은 없고, 테마
 * Radius 배율은 다른 radius 단과 같이 받는다 (`resolveRadiusTokens`). CSS `round()` 의 기본은 반을 올린다.
 */
export const CONTROL_RADIUS_STEPS = {
  XS: -2,
  S: -1,
  M: 0,
  L: 1,
  XL: 2,
} as const;
export type ControlRadiusSize = keyof typeof CONTROL_RADIUS_STEPS;
export type ControlRadiusKind = "default" | "sm";
const CONTROL_RADIUS_BASE: Record<ControlRadiusKind, number> = {
  default: 8,
  sm: 4,
};
const controlRadiusKey = (size: ControlRadiusSize, kind: ControlRadiusKind) =>
  `control-${kind === "sm" ? "sm-" : ""}${size.toLowerCase()}` as const;
/** `{radius.control-<size>}` · `{radius.control-sm-<size>}` — rule 의 숫자 · 토큰 칸. */
export const controlRadiusToken = (
  size: ControlRadiusSize,
  kind: ControlRadiusKind = "default",
) => `{radius.${controlRadiusKey(size, kind)}}` as const;
/** `var(--radius-control-<size>)` — rule 의 CSS 문자열 칸 (생성 CSS 는 `--catalog-token-*` 로, Canvas 는
 *  `cssVarToTokenRef` 로 같은 토큰을 읽는다). */
export const controlRadiusVar = (
  size: ControlRadiusSize,
  kind: ControlRadiusKind = "default",
) => `var(--radius-${controlRadiusKey(size, kind)})` as const;
/** 설치본 S2 식의 px (테마 배율 전). */
export const controlRadiusPx = (
  size: ControlRadiusSize,
  kind: ControlRadiusKind = "default",
): number =>
  Math.round(CONTROL_RADIUS_BASE[kind] * 1.125 ** CONTROL_RADIUS_STEPS[size]);
const CONTROL_RADIUS_KINDS: Record<
  ControlRadiusKind,
  readonly ControlRadiusSize[]
> = {
  default: ["XS", "S", "M", "L", "XL"],
  sm: ["S", "M", "L", "XL"],
};
/** control 모서리 키 — 테마 편집 목록에는 내지 않는다 (S2 식의 파생 값이지 테마 단이 아니다). */
export const CONTROL_RADIUS_KEYS: readonly string[] = (
  Object.keys(CONTROL_RADIUS_KINDS) as ControlRadiusKind[]
).flatMap((kind) =>
  CONTROL_RADIUS_KINDS[kind].map((size) => controlRadiusKey(size, kind)),
);

/** ADR-345 — S2 의 원본 값 (고정). 아래 `radius` 맵은 테마 설치가 덮는 사본이고, 기본 디자인 시스템 한 벌은 이것을 읽는다. */
export const S2_RADIUS_TOKENS: Readonly<RadiusTokens> = Object.freeze({
  none: 0,
  xs: 2,
  sm: 4,
  md: 8,
  lg: 10,
  xl: 16,
  "2xl": 24,
  full: 9999,
  ...(Object.fromEntries(
    (Object.keys(CONTROL_RADIUS_KINDS) as ControlRadiusKind[]).flatMap((kind) =>
      CONTROL_RADIUS_KINDS[kind].map((size) => [
        controlRadiusKey(size, kind),
        controlRadiusPx(size, kind),
      ]),
    ),
  ) as unknown as ControlRadiusTokens),
});

export const radius: RadiusTokens = { ...S2_RADIUS_TOKENS };

/**
 * 둥근 모서리 토큰 값 반환
 */
export function getRadiusToken(name: keyof RadiusTokens): number {
  return radius[name];
}
