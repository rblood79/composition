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

// 유한 숫자 판정은 `finite.ts` 로 옮겼다 (첫 화면의 역할 · 선택 모듈이 읽는다) — 기존 import 경로 유지.
export { isFiniteNumber, toFiniteNumber } from "./finite";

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
function graphemeWidth(
  text: string,
  fontSize: number,
  narrowEm: number,
  hangulEm = 1,
) {
  let em = 0;
  // 보이는 글자 묶음 (grapheme) 마다 센다 — 조합 이모지 (ZWJ · 피부색 · 국기) 는 코드 포인트 여럿이 한 글자다.
  for (const { segment } of graphemes(text))
    em += EMOJI.test(segment)
      ? 1.4
      : HANGUL.test(segment)
        ? hangulEm
        : WIDE_CHAR.test(segment)
          ? 1
          : narrowEm;
  return r2(em * fontSize);
}

/** 한글 음절. */
const HANGUL = /[\uac00-\ud7a3]/u;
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

/** 사용자에게 한 글자로 보이는 단위 (grapheme) 목록 — 이모지 · 결합 문자를 쪼개지 않는다. */
export function graphemeList(text: string): string[] {
  return Array.from(graphemes(text), (g) => g.segment);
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
  //   Recharts `barCategoryGap` (한쪽 몫) 5 % 가 같은 폭을 낸다. `{ px }` 는 칸 사이 px (reaviz 다중 시리즈 막대의
  //   `groupPadding` — 앞뒤 끝은 반씩, d3 `paddingOuter(spacing / 2)` 와 같다).
  paddingInner: number | { px: number } = 0.1,
): BandScale {
  const [r0, r1] = range;
  const width = r1 - r0;
  const n = Math.max(0, Math.floor(count));
  if (n === 0) {
    return { at: () => r0, bandwidth: 0, step: 0, count: 0 };
  }
  const step = width / n;
  const ratio =
    typeof paddingInner === "number"
      ? paddingInner
      : step > 0
        ? paddingInner.px / Math.abs(step)
        : 0;
  const pad = Math.min(Math.max(ratio, 0), 0.95);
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
  // 눈금 = 정수 × 단계 (단계가 1 보다 작으면 정수 ÷ 분모 — `tickIncrement` 의 음수 표기) — d3 `ticks` 와 같은 식이다.
  //   더하기를 쌓지 않으므로 반올림이 필요 없고, 값은 그 크기와 무관하게 double 이 담는 가장 가까운 수다. 그전에는
  //   늘 소수 둘째 자리 (`r2`) 로 반올림해 단계가 0.01 보다 잘면 끝 값이 깎였다 — 0.053 · 눈금 23 개 → 상한 0.054 →
  //   0.05 (막대가 그림 위로), 값이 0.005 아래 · 1e-7 · 1e-16 은 domain [0, 0] (막대 높이 0 — 눈금 수 5 고정이던
  //   때부터). 자리 수 · 유효 숫자로 다듬는 방식은 그 한계 밖 (1e-16 · 1e15 + 2) 에서 같은 일이 또 났다 (Codex 판독
  //   2026-12-01 다섯 번). 단계가 0.01 이상이면 결과는 `r2` 와 같다.
  const inc = step > 0 ? step : -1 / step;
  const at = (k: number) => (step > 0 ? k * step : k / -step) + 0;
  const first = Math.floor(lo / inc);
  const last = Math.ceil(hi / inc);
  const steps = last - first;
  // 정수 배수로 셀 수 없는 범위 — 배수 번호가 2⁵³ 을 넘거나 (1e15 과 1e15 + 0.5: 번호 1e16 에서는 +1 이 같은 수라
  //   번호로 도는 반복이 끝나지 않았다, Codex 판독 2026-12-01) 단계가 0 · 무한 (double 이 담지 못하는 간격) 이면
  //   양 끝 둘만 낸다. 반복은 늘 눈금 개수 (작은 정수) 로 돈다.
  if (
    !(inc > 0) ||
    !Number.isFinite(inc) ||
    !Number.isSafeInteger(first) ||
    !Number.isSafeInteger(last) ||
    steps < 1 ||
    steps > MAX_TICKS
  )
    return { domain: [lo, hi], ticks: [lo, hi] };

  const ticks: number[] = [];
  for (let i = 0; i <= steps; i++) ticks.push(at(first + i));
  // 양 끝은 값을 덮는다 — 정수 ÷ 분모가 값보다 1 ulp 작게 나오는 크기 (1e-300) 에서도 (끝 눈금 = domain 끝).
  ticks[0] = Math.min(ticks[0], lo);
  ticks[steps] = Math.max(ticks[steps], hi);
  return { domain: [ticks[0], ticks[steps]], ticks };
}

/** 눈금 개수의 상한 — 목표 수 (축 길이 ÷ 간격) 의 두세 배를 넘지 않는 값이라 닿지 않는다. 반복의 안전판. */
const MAX_TICKS = 2000;

/** 눈금 글자의 소수 자리 상한 — 그전 고정값 (단계가 0.01 이상인 모든 축). */
const TICK_FRACTION_DIGITS = 2;
/** `Intl.NumberFormat` 이 받는 소수 자리 상한 — 글자에만 쓴다 (축 범위는 자르지 않는다). */
const MAX_FRACTION_DIGITS = 100;

/** 단계 `inc` 의 배수를 적는 데 필요한 소수 자리 (2 이상 — 단계는 1 · 2 · 5 × 10ᵏ 이다). */
function stepFractionDigits(inc: number): number {
  if (!(inc > 0) || !Number.isFinite(inc)) return TICK_FRACTION_DIGITS;
  return Math.min(
    MAX_FRACTION_DIGITS,
    Math.max(TICK_FRACTION_DIGITS, Math.ceil(-Math.log10(inc) - 1e-9)),
  );
}

/**
 * 눈금 목록을 서로 다른 글자로 적는 데 필요한 소수 자리 — 가장 좁은 눈금 사이 간격의 자리 (2 이상). 축 글자와
 * 그 축의 값 글자 (`formatTick` 둘째 인자) 가 같이 쓴다.
 */
export function tickFractionDigits(ticks: readonly number[]): number {
  let gap = Infinity;
  for (let i = 1; i < ticks.length; i++) {
    const d = Math.abs(ticks[i] - ticks[i - 1]);
    if (d > 0 && d < gap) gap = d;
  }
  return stepFractionDigits(gap);
}

const TICK_FORMATS = new Map<number, Intl.NumberFormat>();
function tickFormat(digits: number): Intl.NumberFormat {
  let format = TICK_FORMATS.get(digits);
  if (!format) {
    try {
      format = new Intl.NumberFormat("en-US", {
        maximumFractionDigits: digits,
      });
    } catch {
      // 옛 엔진은 20 자리까지만 받는다 (RangeError) — 그 안에서 적는다.
      format = new Intl.NumberFormat("en-US", {
        maximumFractionDigits: Math.min(20, digits),
      });
    }
    TICK_FORMATS.set(digits, format);
  }
  return format;
}

/**
 * 눈금 레이블 — locale 흔들림 없이 두 consumer 가 같은 문자열을 쓰도록 en-US 고정. 소수 자리 상한은 2, 눈금 단계가
 * 그보다 잔 축은 `fractionDigits` (`tickFractionDigits`) 로 넓힌다 — 0.052 와 0.054 가 둘 다 「0.05」 가 되지 않게.
 */
export function formatTick(
  value: number,
  fractionDigits = TICK_FRACTION_DIGITS,
): string {
  if (!Number.isFinite(value)) return "";
  return tickFormat(
    Math.min(
      MAX_FRACTION_DIGITS,
      Math.max(TICK_FRACTION_DIGITS, Math.floor(fractionDigits)),
    ),
  ).format(value);
}

/**
 * 폰트 측정기 없이 쓰는 글자폭 근사 — 한글 0.9em (Pretendard 0.87em) · CJK · 전각 1em, 이모지 1.4em, 그 밖은 0.55em (글자 묶음마다). 모두
 * 0.55em 으로 세던 때는 한글 이름이 상자를 넘고 Canvas 에서만 두 줄로 꺾였다 (ADR-352 G-Visual).
 *
 * 실제 폰트 메트릭이 아니어도 **두 consumer 가 같은 근사를 쓰므로** 대칭은
 * 유지된다 — 이 값은 레이아웃 여백과 every-nth 솎아내기 판정에만 쓰이고,
 * 글자 자체는 각 렌더러가 자기 폰트로 그린다.
 */
export function approxTextWidth(text: string, fontSize: number): number {
  return ASCII.test(text)
    ? r2(text.length * fontSize * 0.55)
    : graphemeWidth(text, fontSize, 0.55, 0.9);
}
const ASCII = /^[\x20-\x7e]*$/;

/** 폭 안에 들도록 글자를 줄인다 (끝에 「…」, 한 글자도 안 남으면 빈 글자). 근사 폭이라 두 consumer 가 같은 글자를 쓴다. */
export function cutToWidth(
  text: string,
  maxWidth: number,
  fontSize: number,
): string {
  if (approxTextWidth(text, fontSize) <= maxWidth) return text;
  const room = maxWidth - fontSize * 0.55 + 1e-6;
  let kept = "";
  let used = 0;
  for (const g of graphemeList(text)) {
    used += approxTextWidth(g, fontSize);
    if (used > room) break;
    kept += g;
  }
  return kept ? `${kept.trimEnd()}…` : "";
}
