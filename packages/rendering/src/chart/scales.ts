/**
 * ADR-194 — 스케일·tick. 외부 의존 0 (d3-scale/d3-array 미사용).
 *
 * `niceTicks` 는 d3-array `ticks` 의 tickIncrement 알고리즘을 재구현한 것이다 —
 * 같은 알고리즘이라야 사람이 예상하는 "1/2/5×10ⁿ" 눈금이 나오고, 두 consumer 가
 * 아니라 **기하 함수 하나**가 눈금을 정한다는 계약이 성립한다.
 */

/** 좌표를 소수 2자리로 고정 — DOM `d` 문자열과 Skia `PathShape.d` 의 byte 동일성 축. */
export function r2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** 임의 값 → 유한 숫자 (숫자 문자열 허용). 불가면 null. */
export function toFiniteNumber(value: unknown): number | null {
  if (isFiniteNumber(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export interface LinearScale {
  (value: number): number;
  readonly domain: readonly [number, number];
  readonly range: readonly [number, number];
}

/**
 * 선형 스케일. domain 폭이 0 이면 range 중앙으로 접는다 (0 나눗셈 금지 —
 * 단일값 데이터에서 NaN 좌표가 path 문자열로 새는 경로를 여기서 끊는다).
 */
export function linearScale(
  domain: readonly [number, number],
  range: readonly [number, number],
): LinearScale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0;
  const mid = (r0 + r1) / 2;
  const fn = ((value: number) => {
    if (!Number.isFinite(value)) return mid;
    if (span === 0) return mid;
    return r0 + ((value - d0) / span) * (r1 - r0);
  }) as { (v: number): number; domain?: unknown; range?: unknown };
  Object.defineProperty(fn, "domain", { value: domain, enumerable: true });
  Object.defineProperty(fn, "range", { value: range, enumerable: true });
  return fn as LinearScale;
}

export interface BandScale {
  /** i 번째 범주 밴드의 시작 좌표 */
  at(index: number): number;
  /** 밴드 1개의 폭 */
  readonly bandwidth: number;
  /** 밴드 시작 간 간격 */
  readonly step: number;
  readonly count: number;
}

/**
 * 값 라벨이 넘치는지 판정할 때의 글자 폭 — 넘치지 않을 상한. 넓은 글자 (한글 · 한자 · 가나 · 전각) 는 1em
 * (Pretendard 한글 0.87em), 그 밖은 0.65em (Pretendard 숫자 0.61em). 평균 근사 (`approxTextWidth` 0.55em) 로는
 * 숫자 라벨이 상자 끝에서 1px, 한글 범주명 라벨 (집계 접미 「합계」 포함) 은 6px 넘쳤다 (live 2026-11-29 · 30).
 */
export function labelWidthUpper(text: string, fontSize: number): number {
  return graphemeWidth(text, fontSize, 0.65);
}

/** 글자 묶음마다 폭 — 이모지 1.4em, 넓은 글자 1em, 그 밖은 `narrowEm`. */
function graphemeWidth(text: string, fontSize: number, narrowEm: number) {
  let em = 0;
  // 보이는 글자 묶음 (grapheme) 마다 센다 — 조합 이모지 (ZWJ · 피부색 · 국기) 는 코드 포인트 여럿이 한 글자다.
  for (const { segment } of graphemes(text))
    em += EMOJI.test(segment) ? 1.4 : WIDE_CHAR.test(segment) ? 1 : narrowEm;
  return r2(em * fontSize);
}

/** 넓은 글자 — 한글 자모 · 음절, CJK 기호 · 가나 · 한자, 전각 형태. */
const WIDE_CHAR =
  /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/u;
/**
 * 이모지 — 그림 문자 · 기본 이모지 표시 글자 · 국기 (지역 표시 문자) · 이모지 표시 선택자 (U+FE0F) 나 키캡 (U+20E3)
 * 이 붙은 글자 묶음. 색 이모지 글리프는 1em 보다 넓다 (Chromium · Apple Color Emoji 11px 실측 1.31em). 숫자 · `#`
 * 자체는 `\p{Emoji}` 지만 글자로 보여 넣지 않는다 — 키캡 (`1️⃣`) 은 선택자 · 키캡 문자로 잡는다 (판독 2026-11-30).
 */
const EMOJI =
  /[\p{Extended_Pictographic}\p{Emoji_Presentation}\u{1F1E6}-\u{1F1FF}\uFE0F\u20E3]/u;

let graphemeSegmenter: Intl.Segmenter | null | undefined;
function graphemes(text: string): Iterable<{ segment: string }> {
  if (graphemeSegmenter === undefined)
    graphemeSegmenter =
      typeof Intl !== "undefined" && "Segmenter" in Intl
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
        : null;
  return graphemeSegmenter
    ? graphemeSegmenter.segment(text)
    : Array.from(text, (segment) => ({ segment }));
}

/**
 * 가운데 정렬 라벨의 중심을 [lo, hi] 안으로 민다 (라벨이 범위보다 넓으면 그대로). 선 · 면은 첫 · 마지막 점이
 * 축 끝에 놓여 (`edgeBand`) 끝 눈금 글자 · 값 라벨이 축 밖으로 반쯤 나간다 — 안쪽으로 붙여 축 글자 · 차트
 * 상자와 부딪히지 않게 한다 (눈금 `axes.ts` · 값 라벨 `pointValueLabel` · DOM 값 라벨이 같이 쓴다).
 */
export function clampLabelCenter(
  center: number,
  text: string,
  fontSize: number,
  lo: number,
  hi: number,
  /** 라벨 폭 — 미지정이면 평균 근사 (`approxTextWidth`). 값 라벨은 넘치지 않을 상한 (`labelWidthUpper`). */
  width = approxTextWidth(text, fontSize),
): number {
  const half = width / 2;
  // 범위보다 넓으면 그대로 (호출자가 그리지 않는다). 꼭 같으면 아래에서 범위 가운데로 — `<=` 로 비교하면 가운데를
  //   그대로 둬 양끝이 잘렸다 (판독 2026-11-30).
  if (hi - lo < half * 2) return center;
  return Math.min(Math.max(center, lo + half), hi - half);
}

/**
 * 밴드 스케일 (범주 축). `paddingInner` 는 step 대비 간격 비율 (0~1).
 * 범주가 0개면 bandwidth 0 — 호출부가 empty scene 으로 갈린다.
 */
export function bandScale(
  count: number,
  range: readonly [number, number],
  // 범주 사이 간격 = 칸의 10 % (reaviz `BarSeries.padding` 0.1 — 사용자 결정 2026-11-29). DOM 막대는
  //   Recharts `barCategoryGap` (한쪽 몫) 5 % 가 같은 폭을 낸다.
  paddingInner = 0.1,
): BandScale {
  const [r0, r1] = range;
  const width = r1 - r0;
  const n = Math.max(0, Math.floor(count));
  if (n === 0) {
    return { at: () => r0, bandwidth: 0, step: 0, count: 0 };
  }
  const step = width / n;
  const pad = Math.min(Math.max(paddingInner, 0), 0.95);
  const bandwidth = step * (1 - pad);
  const offset = (step - bandwidth) / 2;
  return {
    at: (index: number) => r0 + step * index + offset,
    bandwidth,
    step,
    count: n,
  };
}

/**
 * 선 · 면의 범주 축 — 첫 점이 축 시작, 마지막 점이 축 끝에 놓인다 (막대처럼 칸 가운데가 아니다:
 * 칸 가운데에 두면 선 · 면 양옆에 반 칸씩 빈 띠가 남는다 — 사용자 결정 2026-11-29). `at(i)` 가 점의
 * 좌표다 (bandwidth 0 — 시간축 `positionBand` 와 같은 모양이라 마크 코드는 그대로), `step` 은 점 사이
 * 간격. 점이 하나면 축 가운데.
 */
export function edgeBand(
  count: number,
  range: readonly [number, number],
): BandScale {
  const [r0, r1] = range;
  const width = r1 - r0;
  const n = Math.max(0, Math.floor(count));
  if (n === 0) return { at: () => r0, bandwidth: 0, step: 0, count: 0 };
  if (n === 1)
    return { at: () => r0 + width / 2, bandwidth: 0, step: width, count: 1 };
  const step = width / (n - 1);
  return {
    at: (index: number) => r0 + step * index,
    bandwidth: 0,
    step,
    count: n,
  };
}

const E10 = Math.sqrt(50);
const E5 = Math.sqrt(10);
const E2 = Math.sqrt(2);

/** d3-array `tickIncrement` — 음수면 1/|v| 이 step 이다. */
function tickIncrement(start: number, stop: number, count: number): number {
  const step = (stop - start) / Math.max(1, count);
  const power = Math.floor(Math.log10(step));
  const error = step / 10 ** power;
  const factor = error >= E10 ? 10 : error >= E5 ? 5 : error >= E2 ? 2 : 1;
  return power >= 0 ? factor * 10 ** power : -(10 ** -power) / factor;
}

export interface TickResult {
  /** 눈금에 맞춰 확장한 domain — 마크는 이 domain 위에 그린다 */
  domain: [number, number];
  ticks: number[];
}

/**
 * 값 축 눈금. 경계 4종을 전부 유한 결과로 접는다 (ADR-194 G2):
 * - 비수치/NaN → `[0, 1]`
 * - 단일값 v → v 를 포함하는 폭 있는 domain (v=0 이면 `[0,1]`)
 * - 음수 포함 → 0 을 지나는 domain
 * - count ≤ 0 → 양 끝 2개
 */
export function niceTicks(min: number, max: number, count = 5): TickResult {
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { domain: [0, 1], ticks: [0, 0.5, 1] };
  }
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);

  if (lo === hi) {
    if (lo === 0) return { domain: [0, 1], ticks: [0, 0.5, 1] };
    const magnitude = Math.abs(lo);
    lo = lo > 0 ? 0 : lo - magnitude;
    hi = lo === 0 ? magnitude : 0;
  }

  const n = Math.max(1, Math.floor(count));
  const step = tickIncrement(lo, hi, n);
  const inc = step > 0 ? step : -1 / step;
  const niceLo = Math.floor(lo / inc) * inc;
  const niceHi = Math.ceil(hi / inc) * inc;

  const ticks: number[] = [];
  // 부동소수 누적 오차로 마지막 눈금이 빠지는 것을 막으려 인덱스로 곱한다.
  const steps = Math.round((niceHi - niceLo) / inc);
  for (let i = 0; i <= steps; i++) {
    ticks.push(r2(niceLo + i * inc));
  }
  return { domain: [r2(niceLo), r2(niceHi)], ticks };
}

const TICK_FORMAT = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/** 눈금 레이블 — locale 흔들림 없이 두 consumer 가 같은 문자열을 쓰도록 en-US 고정. */
export function formatTick(value: number): string {
  if (!Number.isFinite(value)) return "";
  return TICK_FORMAT.format(value);
}

/**
 * 폰트 측정기 없이 쓰는 글자폭 근사 (fontSize 의 0.55배 × 글자 수).
 *
 * 실제 폰트 메트릭이 아니어도 **두 consumer 가 같은 근사를 쓰므로** 대칭은
 * 유지된다 — 이 값은 레이아웃 여백과 every-nth 솎아내기 판정에만 쓰이고,
 * 글자 자체는 각 렌더러가 자기 폰트로 그린다.
 */
export function approxTextWidth(text: string, fontSize: number): number {
  return r2(text.length * fontSize * 0.55);
}

/**
 * `approxTextWidth` 의 넓은 글자 판 — 한글 · CJK · 전각은 1em, 이모지 1.4em, 그 밖은 0.55em (글자 묶음마다). 글자
 * 크기가 커서 근사 오차가 겹침 · 잘림으로 보이는 자리 (Word Cloud 충돌 상자) 에 쓴다.
 */
export function approxTextWidthWide(text: string, fontSize: number): number {
  return graphemeWidth(text, fontSize, 0.55);
}
