/**
 * 칠 위 글자색 (treemap · sunburst 칸 안 이름표) — 그 칠의 **해석된 색** 에서 검정 · 흰색 중 WCAG 대비가 큰 쪽.
 *
 * 칠 색은 팔레트 · 테마 (accent · tone · 모드 · 사용자 토큰) 마다 달라 scene 이 미리 고를 수 없다 (2026-11-30
 * 판독 — mono 칸 색을 테마가 바꾸면 미리 정한 역할이 1.09 : 1). 그래서 scene 은 「시리즈 N 칠 위」 만 싣고
 * (`TextMark.inkOn`), 두 consumer 가 같은 식으로 고른다: Skia 는 칠 토큰을 해석한 색으로 (`chartInkIsWhite`),
 * DOM 은 CSS 상대 색으로 (`chartInkCss` — 테마가 바뀌면 브라우저가 다시 계산한다).
 *
 * 흰색 대비 (1.05 / (Y + 0.05)) ≥ 검정 대비 ((Y + 0.05) / 0.05) ⇔ 상대 휘도 Y ≤ √(1.05 × 0.05) − 0.05 ≈ 0.1791.
 * 경계에서 두 대비가 4.58 로 같아 어떤 칠이든 고른 쪽은 4.58 이상이다.
 */

export const CHART_INK_LUMINANCE = Math.sqrt(1.05 * 0.05) - 0.05;

const linear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;

/** sRGB 채널 (0 ~ 1, 감마 인코딩) 의 칠 위에 흰 글자가 대비가 큰가 (경계와 같으면 검정 — DOM `round(up, …)` 과 같다). */
export function chartInkIsWhite(r: number, g: number, b: number): boolean {
  const y = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return y < CHART_INK_LUMINANCE;
}

/**
 * 반투명 칠 `fill` (sRGB 0 ~ 1 + 알파) 을 바탕 `base` 위에 합성한 화면 색 — 반투명 칠은 그 아래 바탕과 섞여
 * 보이므로 판정도 그 색으로 한다 (2026-11-30 판독 — `#0000001a` 는 흰 바탕 위 `#e5e5e5`). 바탕이 반투명이면
 * 흰색 위에 먼저 합성한다.
 */
export function chartInkComposite(
  fill: readonly [number, number, number, number],
  base: readonly [number, number, number, number] = [1, 1, 1, 1],
): [number, number, number] {
  const under = [0, 1, 2].map((i) => base[3] * base[i]! + (1 - base[3]));
  return [0, 1, 2].map(
    (i) => fill[3] * fill[i]! + (1 - fill[3]) * under[i]!,
  ) as [number, number, number];
}

/**
 * CSS 색 식 `color` 위 글자색 — `srgb-linear` 채널의 상대 휘도가 경계보다 작으면 흰색 (1 1 1), 아니면 검정
 * (0 0 0). `round(up, …)` 계단이라 중간 회색이 없다. 알파는 보지 않는다 — DOM 은 렌더 뒤 실제 계산값으로
 * 합성해 다시 고르고 (`useChartInks`), 이 식은 그 전의 첫 프레임 몫이다.
 */
export function chartInkCss(color: string): string {
  const t = `clamp(0, round(up, ${CHART_INK_LUMINANCE.toFixed(10)} - (0.2126 * r + 0.7152 * g + 0.0722 * b), 1), 1)`;
  return `color(from ${color} srgb-linear ${t} ${t} ${t} / 1)`;
}

/**
 * 그라데이션 바탕의 평균 색 — stop 위치로 가중한 적분 (CSS 그라데이션 선 0 ~ 1 위의 piecewise linear, 첫 stop
 * 앞 · 끝 stop 뒤는 그 색 그대로). CSS 처럼 premultiplied (RGB × 알파) 로 섞는다 — 투명 stop 의 RGB 는 섞이지
 * 않는다. 위치 보정은 CSS Images 3 §3.5.3 순서: 빈 첫 위치 = 0 · 빈 끝 위치 = 1 → 지정 위치가 앞서 지정된 최대
 * 위치보다 작으면 그 위치로 → 빈 위치는 앞뒤 지정 위치를 고르게 나눔. 그라데이션은 자리마다 색이 달라 하나의 색은
 * 근사다 (이름표의 자리는 보지 않는다). 2026-11-30 판독 — stop 단순 평균은 검정 0 ~ 95 % · 흰색 96 ~ 100 % 를
 * 반 흰색으로 봤다.
 */
export function chartInkGradientMean(
  stops: ReadonlyArray<{
    color: readonly [number, number, number, number];
    position?: number;
  }>,
): [number, number, number, number] | undefined {
  if (!stops.length) return undefined;
  const at: (number | undefined)[] = stops.map((stop) =>
    stop.position === undefined || !Number.isFinite(stop.position)
      ? undefined
      : stop.position,
  );
  at[0] ??= 0;
  at[at.length - 1] ??= 1;
  let most = -Infinity;
  for (let i = 0; i < at.length; i++)
    if (at[i] !== undefined) {
      at[i] = Math.max(at[i]!, most);
      most = at[i]!;
    }
  for (let i = 1; i < at.length - 1; i++) {
    if (at[i] !== undefined) continue;
    let j = i;
    while (at[j] === undefined) j++;
    const from = at[i - 1]!;
    for (let k = i; k < j; k++)
      at[k] = from + ((at[j]! - from) * (k - i + 1)) / (j - i + 1);
  }
  const pos = at.map((p) => Math.min(1, Math.max(0, p!)));
  // premultiplied [r·a, g·a, b·a, a]
  const pre = stops.map(({ color: c }) => [
    c[0] * c[3],
    c[1] * c[3],
    c[2] * c[3],
    c[3],
  ]);
  const sum = [0, 0, 0, 0];
  const add = (c: readonly number[], w: number) => {
    for (let i = 0; i < 4; i++) sum[i]! += c[i]! * w;
  };
  add(pre[0]!, pos[0]!);
  for (let i = 1; i < pre.length; i++) {
    const w = pos[i]! - pos[i - 1]!;
    add(pre[i - 1]!, w / 2);
    add(pre[i]!, w / 2);
  }
  add(pre[pre.length - 1]!, 1 - pos[pos.length - 1]!);
  const alpha = sum[3]!;
  return alpha > 0
    ? [sum[0]! / alpha, sum[1]! / alpha, sum[2]! / alpha, alpha]
    : [0, 0, 0, 0];
}
