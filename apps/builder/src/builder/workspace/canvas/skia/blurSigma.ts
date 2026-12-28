/**
 * CSS blur 반지름 ↔ Skia sigma (표준편차). box-shadow · text-shadow 의 명세는 "standard deviation equal to
 * half the blur radius" 이고 Blink 도 같다 (`shadow_data.h` `BlurRadiusToStdDev`).
 *
 * `filter: blur()` · `drop-shadow()` · `backdrop-filter: blur()` 의 값은 이미 표준편차다 — 이 변환을 쓰지 않는다.
 */
export const cssBlurToSigma = (blurRadius: number): number => blurRadius / 2;
export const sigmaToCssBlur = (sigma: number): number => sigma * 2;
