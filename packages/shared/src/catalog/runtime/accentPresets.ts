/**
 * ADR-344 — `adaptive-v1` 색 모델의 Accent 원색표 (사용자 결정 1, 2026-12-12).
 *
 * 제품은 이 sRGB 값과 기존 tint ID 만 쓴다. 번호 (Pantone Coated) 는 대조용이며 인쇄 데이터나 런타임 의존이
 * 아니다. **승인 뒤 이 표를 덮어쓰지 않는다** — 값을 바꾸려면 새 버전 (`adaptive-v2`) 의 표를 따로 둔다.
 * 기존 모델의 `TINT_PRESETS` (L = 0.55 견본) 는 그쪽에만 남는다.
 *
 * 첫 화면 모듈이다 (resolver 가 읽는다). 후보 탐색 (`adaptiveAccent.ts`) 은 lazy chunk 에 둔다.
 */
export const ADAPTIVE_ACCENT_V1 = {
  red: "#CB333B",
  orange: "#E87722",
  yellow: "#F6BE00",
  green: "#00965E",
  turquoise: "#00968F",
  cyan: "#0092BC",
  blue: "#0072CE",
  indigo: "#685BC7",
  purple: "#963CBD",
  pink: "#DA1884",
} as const satisfies Readonly<Record<string, string>>;

export type AdaptiveAccentTint = keyof typeof ADAPTIVE_ACCENT_V1;

/** 새 모델에서 tint 가 기본 (`blue`) 이거나 알 수 없을 때의 원색 — 알 수 없는 tint 는 Blue. */
export function adaptiveAccentHex(tint: string | undefined): string {
  return tint && Object.hasOwn(ADAPTIVE_ACCENT_V1, tint)
    ? ADAPTIVE_ACCENT_V1[tint as AdaptiveAccentTint]
    : ADAPTIVE_ACCENT_V1.blue;
}
