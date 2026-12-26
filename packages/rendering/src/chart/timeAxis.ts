/**
 * ADR-216 — 시간 스케일의 축 모델 (두 leg 가 같이 읽는다).
 *
 * x 는 새 스케일 종류가 아니라 **epoch 위의 `linearScale`** 이다 (원천 §2.1 — d3 time scale 도
 * continuous 위에 Date ↔ number 변환뿐). 마크 빌더 (`marks/line.ts` · `marks/area.ts`) 는
 * `BandScale` 인터페이스 (`at/bandwidth/step/count`) 만 읽으므로, epoch 위치를 같은 인터페이스로
 * 넘기면 (`positionBand`) 마크 코드 변경 0 으로 시간 간격이 된다.
 *
 * 눈금 · 2단 라벨은 모델 층에서 한 번 계산해 (`resolveTimeAxisModel`) scene 과 DOM 이 같은
 * 값을 복사한다 — 눈금 수는 축 픽셀 ÷ 라벨 폭 (`timeTickCount`) 으로 두 leg 가 같은 입력에서
 * 같은 답을 낸다.
 */
import { linearScale, r2 } from "./scales";
import type { BandScale, LinearScale } from "./scales";
import type { SeriesGrid } from "./series";
import { niceTime, timeTicks } from "./timeTicks";
import type { TimeGranularity } from "./timeTicks";
import { formatTime, resolveTimeLocale, timeLabelFormats } from "./timeFormat";
import type { TimeLocale } from "./timeFormat";
import {
  utcDay,
  utcHour,
  utcMinute,
  utcMonth,
  utcSecond,
  utcYear,
} from "./timeIntervals";
import type { TimeInterval } from "./timeIntervals";
import type { ResolvedChartPresentation } from "./presentation";

export interface TimeTickLabel {
  /** 눈금 epoch */
  t: number;
  /** 눈금 라벨 (RSC secondary — 작은 단위) */
  tick: string;
  /** 큰 단위 라벨 (RSC primary — 첫 눈금과 단위가 바뀐 눈금, 아니면 null). `dimensionLabelFormat` 이면 항상 null. */
  boundary: string | null;
}

export interface ChartTimeAxisModel {
  /** `niceTime` 으로 넓힌 epoch domain — x `linearScale` 의 domain */
  domain: [number, number];
  granularity: TimeGranularity;
  labels: TimeTickLabel[];
  /** 2단 (경계 라벨 행이 있는가) — layout 의 하단 여백이 읽는다 */
  twoTier: boolean;
}

/** 라벨 한 칸의 대략 폭 (글자 8 × 0.55em) — 눈금 수 = 축 px ÷ 이 값, 2 ~ 12 로 clamp. */
export function timeTickCount(axisPx: number, fontSize: number): number {
  const slot = Math.max(1, fontSize * 0.55 * 8);
  return Math.min(12, Math.max(2, Math.floor(axisPx / slot)));
}

/** granularity 의 한 단계 위 interval — 이 경계에 놓인 눈금이 primary (경계) 라벨을 받는다. */
export function timeBoundaryInterval(
  granularity: TimeGranularity,
): TimeInterval | null {
  switch (granularity) {
    case "millisecond":
      return utcSecond;
    case "second":
      return utcMinute;
    case "minute":
    case "hour":
      return utcDay;
    case "day":
    case "week":
      return utcMonth;
    case "month":
      return utcYear;
    case "year":
      return null;
  }
}

/**
 * 시간 스케일이 2단 라벨을 쓰는가 — `dimensionLabelFormat` 이 없을 때. layout 은 눈금을 알기 전에
 * 여백을 정해야 하므로 (plot → count → 눈금의 순환 차단) granularity 와 무관하게 이 값만 읽는다.
 */
export function timeAxisTwoTier(
  presentation: Pick<ResolvedChartPresentation, "dimension">,
): boolean {
  return (
    presentation.dimension.scale === "time" &&
    presentation.dimension.labelFormat === undefined
  );
}

/**
 * transformed 격자의 epoch 범위 → domain · 눈금 · 라벨. 집계 격자는 bucket `[t0, t1]` 의 `t1` 까지
 * domain 에 넣는다 (마지막 bucket 의 끝이 잘리지 않게).
 */
export function resolveTimeAxisModel(
  grid: Pick<SeriesGrid, "positions" | "positionRanges">,
  axisPx: number,
  fontSize: number,
  presentation: Pick<ResolvedChartPresentation, "dimension" | "numberFormat">,
): ChartTimeAxisModel | null {
  const positions = grid.positions;
  if (!positions || positions.length === 0) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const t of positions) {
    if (t < min) min = t;
    if (t > max) max = t;
  }
  if (grid.positionRanges) {
    for (const [, t1] of grid.positionRanges) if (t1 > max) max = t1;
  }
  const count = timeTickCount(axisPx, fontSize);
  const domain = niceTime(min, max, count);
  const ticks = timeTicks(domain[0], domain[1], count);
  const locale: TimeLocale = resolveTimeLocale(
    presentation.numberFormat.locale,
  );
  const labelFormat = presentation.dimension.labelFormat;
  const formats = timeLabelFormats(ticks.granularity);
  const boundary = labelFormat ? null : timeBoundaryInterval(ticks.granularity);
  // 큰 단위는 첫 눈금과 그 단위가 바뀐 눈금에 적는다 — 주 눈금은 월초에 놓이는 일이 드물어, 경계에 꼭 맞는 눈금만
  //   적으면 「17 24 31 7」 이 어느 달인지 알 수 없다 (ADR-352 같은 데이터 비교).
  const labels: TimeTickLabel[] = ticks.ticks.map((t, i) => ({
    t,
    tick: formatTime(labelFormat ?? formats.tick, t, locale),
    boundary:
      boundary &&
      formats.boundary &&
      (i === 0 || boundary.floor(t) !== boundary.floor(ticks.ticks[i - 1]))
        ? formatTime(formats.boundary, t, locale)
        : null,
  }));
  return {
    domain,
    granularity: ticks.granularity,
    labels,
    twoTier: labelFormat === undefined,
  };
}

/**
 * 관측 시각 하나의 글자 (ADR-352 — 가리킴 강조의 날짜 배지: 가린 축 눈금 글자를 대신한다, 참조 「Aug 3」). 눈금 서식
 * (`timeLabelFormats`) 은 눈금 간격의 단위라 관측을 구분하지 못한다 (주 단위 관측에 월 눈금이면 한 달의 관측이 모두
 * 「Aug」) — 관측 시각들이 서로 갈리는 가장 작은 단위까지 적는다. 일 단위 관측이 여러 해에 걸치면 해를 붙인다. 작성한
 * 눈금 서식 (`dimensionLabelFormat`) 이 있으면 그 서식 그대로 (축과 같은 글자).
 */
export function resolveTimePointLabel(
  positions: readonly number[],
  presentation: Pick<ResolvedChartPresentation, "dimension" | "numberFormat">,
): (t: number) => string {
  const locale = resolveTimeLocale(presentation.numberFormat.locale);
  const format =
    presentation.dimension.labelFormat ?? timePointFormat(positions);
  return (t) => formatTime(format, t, locale);
}

/**
 * `resolveTimePointLabel` 의 서식 — 관측 시각들이 갈리는 가장 작은 단위까지. 시각 단위 (시 · 분 · 초) 는 관측이 하루
 * 안이면 시각만, 여러 날에 걸치면 날짜를 앞에 붙인다. 날짜는 관측이 여러 해에 걸치면 해를 붙인다.
 */
export function timePointFormat(positions: readonly number[]): string {
  const within = (interval: TimeInterval) =>
    positions.every((t) => !Number.isFinite(t) || interval.floor(t) === t);
  const spans = (interval: TimeInterval) => {
    let first: number | null = null;
    for (const t of positions) {
      if (!Number.isFinite(t)) continue;
      const own = interval.floor(t);
      if (first === null) first = own;
      else if (own !== first) return true;
    }
    return false;
  };
  const date = spans(utcYear) ? "%b %-d %Y" : "%b %-d";
  const time = !within(utcSecond)
    ? "%-I:%M:%S.%L %p"
    : !within(utcMinute)
      ? "%-I:%M:%S %p"
      : !within(utcHour)
        ? "%-I:%M %p"
        : !within(utcDay)
          ? "%-I %p"
          : null;
  if (time) return spans(utcDay) ? `${date} ${time}` : time;
  if (!within(utcMonth)) return date;
  return within(utcYear) ? "%Y" : "%b %Y";
}

/**
 * epoch 위치 → `BandScale` 어댑터. `at(i)` 가 점의 좌표 (bandwidth 0 이라 `bandCenter` 도 같은
 * 값), `step` 은 축 길이 ÷ n (라벨 stride · tooltip 밴드 폭의 근사 — 시간축은 자체 눈금을 쓴다).
 */
export function positionBand(
  positions: readonly number[],
  scale: LinearScale,
): BandScale {
  const n = positions.length;
  const [r0, r1] = scale.range;
  return {
    at: (index) => r2(scale(positions[index] ?? NaN)),
    bandwidth: 0,
    step: n > 0 ? Math.abs(r1 - r0) / n : 0,
    count: n,
  };
}

/**
 * 점 분산 (ADR-352 Phase 2 — `jitter`) — 점마다 자리를 `spread` px 안에서 고르게 벌린다. 난수를 쓰지 않는다: 황금비 수열이라
 * 이웃한 행이 서로 멀리 놓이고, 두 화면 · 다시 그린 그림이 같다. 그림 영역 밖으로는 나가지 않는다.
 */
export function jitterBand(
  band: BandScale,
  range: readonly [number, number],
  spread: number | undefined,
): BandScale {
  if (!spread) return band;
  const lo = Math.min(...range);
  const hi = Math.max(...range);
  return {
    ...band,
    at: (index) => {
      const at = band.at(index);
      // 그림 끝의 점은 자르지 않고 벌리는 구간을 안으로 민다 — 자르면 끝에 한 줄로 몰린다.
      const middle = Math.min(
        Math.max(at, lo + spread / 2),
        Math.max(lo + spread / 2, hi - spread / 2),
      );
      const own = Number.isFinite(at) ? middle : at;
      return r2(own + ((((index + 1) * 0.6180339887) % 1) - 0.5) * spread);
    },
  };
}

/** 두 leg 공용 — 시간 모델이 있으면 epoch band, 없으면 호출자의 등간격 band. */
export function timeScaleFor(
  time: Pick<ChartTimeAxisModel, "domain">,
  range: readonly [number, number],
): LinearScale {
  return linearScale(time.domain, range);
}
