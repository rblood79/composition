var e=`/**
 * ProgressBar — 수동 static-color 오버레이 (RSP S2 "over background", 2026-08-21).
 *
 * design-data 감사 §2-F: 유색/이미지 배경 위 고정 흑백 스킴. 고정 흑백은 catalog
 * 토큰(테마 연동)으로 표현 불가라 수동 CSS — Button.css [data-static-color] 선례 동형.
 * Button 형(bg 반전)이 아니라 value-fill 스킴 — S2 1.8.0 \`bar-utils.ts\` (2026-10-10 「Static Color 일
 * 때 S2와 동일하게」): track = static 색 \`--static-<tone>-300\` (\`transparent-overlay-300\`), fill = \`-900\`,
 * label · value 글자 = static 색 (\`-1000\` = \`--color-white\` · \`--color-black\`). α 는 \`{color.static-*}\` 상수 토큰 (테마 resolver 가 변수로 싣는다). Meter 도 같은 스킴 (S2 Meter · ProgressBar 공통).
 * Skia: 같은 값을 rule \`staticAlpha\` (track · fill) 와 label · value 노드의 파생 \`staticColor\` 로 그린다.
 *
 * generated ProgressBar.css 는 @layer components 안이므로 본 unlayered 규칙이 variant
 * var 재정의를 항상 이긴다 (cascade layer 규칙 — 의도된 우선).
 */

.react-aria-ProgressBar[data-static-color="white"] {
  --fill-color: var(--static-white-900);
  --track-color: var(--static-white-300);
  color: var(--color-white);
}

.react-aria-ProgressBar[data-static-color="black"] {
  --fill-color: var(--static-black-900);
  --track-color: var(--static-black-300);
  color: var(--color-black);
}

/* Meter 의 track 은 \`--track-color\` 가 아니라 \`.bar\` 의 배경이다. */
.react-aria-Meter[data-static-color="white"] {
  --fill-color: var(--static-white-900);
  color: var(--color-white);
}

.react-aria-Meter[data-static-color="white"] .bar {
  background: var(--static-white-300);
}

.react-aria-Meter[data-static-color="black"] {
  --fill-color: var(--static-black-900);
  color: var(--color-black);
}

.react-aria-Meter[data-static-color="black"] .bar {
  background: var(--static-black-300);
}

/* label · value 글자 — 각자 rule 의 색 (\`--fg\` · \`--fg-muted\`) 대신 static 색. */
.react-aria-ProgressBar[data-static-color="white"]
  :is(.react-aria-Label, .value) {
  color: var(--color-white);
}

.react-aria-ProgressBar[data-static-color="black"]
  :is(.react-aria-Label, .value) {
  color: var(--color-black);
}

.react-aria-Meter[data-static-color="white"] :is(.react-aria-Label, .value) {
  color: var(--color-white);
}

.react-aria-Meter[data-static-color="black"] :is(.react-aria-Label, .value) {
  color: var(--color-black);
}
`;export{e as default};