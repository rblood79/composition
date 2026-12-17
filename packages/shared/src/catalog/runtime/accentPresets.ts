/**
 * ADR-344 — `adaptive-v1` 색 모델의 Accent 원색 조회 (사용자 결정 1, 2026-12-12).
 *
 * 원색 정본은 rendering/primitives/accentPresets.ts. 기존 원색을 바꾸려면 새 버전의 표를 따로 둔다.
 * 기존 모델의 `TINT_PRESETS` (L = 0.55 견본) 는 그쪽에만 남는다.
 *
 * 첫 화면 모듈이다 (resolver 가 읽는다). 후보 탐색 (`adaptiveAccent.ts`) 은 lazy chunk 에 둔다.
 */
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";

type AdaptiveAccentTint = keyof typeof ADAPTIVE_ACCENT_V1;

/** 새 모델에서 tint 가 기본 (`blue`) 이거나 알 수 없을 때의 원색 — 알 수 없는 tint 는 Blue. */
export function adaptiveAccentHex(tint: string | undefined): string {
  return tint && Object.hasOwn(ADAPTIVE_ACCENT_V1, tint)
    ? ADAPTIVE_ACCENT_V1[tint as AdaptiveAccentTint]
    : ADAPTIVE_ACCENT_V1.blue;
}
