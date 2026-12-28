/**
 * ADR-352 Phase 7-B — 기본 종류 (bar · line · area · scatter · pie · radar · radial) 에 얹는 모양. 켠 차트만 받는 chunk 이고
 * (`chartArtNeeded`), 켜면 두 consumer 가 모두 scene 을 그대로 그린다 — 여기 한 벌이 Canvas 와 DOM 의 그림이다.
 *
 * 자리를 정하는 것 (`artRows` · `artGrid`) 은 모델 앞, 나머지는 기존 builder 가 낸 표식을 받아 바꾸거나 더한다.
 */
import { fieldKey } from "../fieldRef";
import { isChartMarkPattern as isPattern } from "../markPatterns";
import { boundsOfPoints } from "../geometry";
import { CHART_OTHERS_COLOR_INDEX, chartToneOfColor } from "../budget";
import { chartBandTargetIndex } from "../hoverGeometry";
import { chartCategoryIdentity, chartSignIdentity } from "../presentation";
import { legendColorsByCategory } from "../layout";
import { polarPoint } from "../polar";
import { approxTextWidth, r2 } from "../scales";
import type { BandScale, LinearScale } from "../scales";
import { chartTimeParser } from "../series";
import type { SeriesGrid } from "../series";
import { curveCommands, toScreen } from "../curves";
import type { AxialPoint } from "../curves";
import type {
  ChartAnnotation,
  ChartMetrics,
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartScene,
  LineMark,
  Mark,
  PathFillGradient,
  PathMark,
  Rect,
  RectMark,
  TextMark,
} from "../types";
import {
  resolveAnnotations,
  SIGN_LEGEND_KEYS,
  signBaseline,
  type AnnotationAxis,
} from "./annotations";
import { barRectPath } from "./bar";
import { bandFillLook, lineDash } from "./bandLook";
import { circlePath } from "./dots";
import { linearFit } from "./fit";
import { gradientAlphaAt } from "./gradientStops";
import {
  chartItemLooks,
  rampGradient,
  withItemLook,
  type ChartItemLook,
} from "./itemLook";
import { bandCenter, seriesAxialPoints, splitRuns } from "./line";
import { primarySeries } from "./seriesDecor";
import { withoutStroke } from "./seriesStyle";

type Looks = ReadonlyMap<string, ChartItemLook>;
type Point = readonly [number, number];
const clamp = (v: unknown, fallback: number, lo: number, hi: number): number =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(hi, Math.max(lo, v))
    : fallback;

const percent = (v: unknown): number | undefined =>
  v === undefined ? undefined : clamp(v, 0, 0, 100) / 100;

// ── 앞으로 이어 긋기 (`projection`) ──

const DAY = 86400000;
/** 마지막 두 시각의 간격으로 `k` 칸 앞 — 달 · 해 간격은 달력으로 센다. */
function timeAhead(before: number, last: number, k: number): number {
  const gap = last - before;
  const months = gap >= 27 * DAY ? Math.round(gap / (30.44 * DAY)) : 0;
  if (!months) return last + gap * k;
  // (날이 모자란 달은 그 달의 말일 — 1월 31일 다음은 2월 28일이다.)
  const date = new Date(last);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months * k + 1, 0);
  date.setUTCDate(Math.min(day, date.getUTCDate()));
  return date.getTime();
}

const projections = (props: Pick<ChartProps, "annotations">) =>
  resolveAnnotations(props.annotations).filter(
    (item) => item.type === "projection",
  );
const stepsOf = (item: ChartAnnotation) =>
  Math.round(clamp(item.steps, 7, 1, 60));

/** 앞으로 이을 만큼 값 없는 행을 붙인다 — 축이 길어지고 선은 마지막 값에서 끝난다. 이을 것이 없으면 같은 배열. */
export function artRows(
  props: ChartProps,
  rows: readonly ChartRow[],
): readonly ChartRow[] {
  const items =
    props.chartType === "line" || props.chartType === "area"
      ? projections(props)
      : [];
  const key = fieldKey(props.dimension);
  if (items.length === 0 || key === null || rows.length < 2) return rows;
  const parse = chartTimeParser(props);
  const names = [...new Set(rows.map((row) => row[key]))];
  const times = names.map(parse).filter((t): t is number => t !== null);
  times.sort((a, b) => a - b);
  const last = rows[rows.length - 1]!;
  const color = fieldKey(props.color);
  const timed = times.length === names.length && times.length > 1;
  return [
    ...rows,
    ...Array.from({ length: Math.max(...items.map(stepsOf)) }, (_, i) => {
      const at = timed
        ? new Date(
            timeAhead(
              times[times.length - 2]!,
              times[times.length - 1]!,
              i + 1,
            ),
          ).toISOString()
        : `+${i + 1}`;
      const text = String(last[key]);
      return {
        // (읽은 형식이 ISO 가 아니면 시각으로 넣는다 — 시간 축은 숫자도 읽는다.)
        [key]: !timed
          ? at
          : /^\d{4}-\d{2}/.test(text)
            ? at.slice(0, Math.min(at.length, text.length))
            : Date.parse(at),
        ...(color ? { [color]: last[color] } : {}),
      };
    }),
  ];
}

/** 이어 그은 선이 닿는 값 — 값 축에 넣는다. */
function projectionEnd(
  item: ChartAnnotation,
  grid: SeriesGrid,
): { from: number; to: number; at: number; value: number } | null {
  const series = grid.series[0];
  const drawn = series ? [...series.values.keys()].sort((a, b) => a - b) : [];
  if (drawn.length < 2) return null;
  const from = drawn[drawn.length - 1]!;
  const value = series!.values.get(from)!;
  const at = Math.min(grid.categories.length - 1, from + stepsOf(item));
  if (at <= from) return null;
  const goal = Number(item.y);
  if (item.y !== undefined && item.y !== "" && Number.isFinite(goal))
    return { from, value, at, to: goal };
  const fit = linearFit(
    drawn.map((ci) => ({ x: ci, y: series!.values.get(ci)! })),
  );
  return fit ? { from, value, at, to: value + fit.slope * (at - from) } : null;
}

export const projectionValues = (
  props: Pick<ChartProps, "annotations">,
  grid: SeriesGrid,
): number[] =>
  projections(props).flatMap((item) => projectionEnd(item, grid)?.to ?? []);

// ── 범위 띠의 계산 (`bandSource`) ──

/** 표준정규의 양쪽 꼬리를 뺀 `level` % 가 드는 배수 (Acklam 근사의 가운데 식 — 오차 < 0.001, 50 ~ 99.9 %). */
function zOf(level: number): number {
  const p = 0.5 + Math.min(99.9, Math.max(1, level)) / 200;
  const t = Math.sqrt(-2 * Math.log(1 - p));
  return (
    t -
    (2.515517 + 0.802853 * t + 0.010328 * t * t) /
      (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t)
  );
}

export function artGrid(props: ChartProps, grid: SeriesGrid): SeriesGrid {
  const { bandSource, chartType } = props;
  // (띠를 그리는 종류만 — 종류를 바꾼 뒤 남은 설정이 값 축을 늘리지 않는다.)
  if (
    (chartType !== "line" && chartType !== "area") ||
    (bandSource !== "bollinger" && bandSource !== "confidence")
  )
    return grid;
  const period = Math.round(clamp(props.bandPeriod, 20, 2, 200));
  const width = clamp(props.bandWidth, 2, 0.5, 5);
  const levels = (props.confidenceLevels ?? [])
    .map(Number)
    .filter((level) => level > 0 && level < 100)
    .sort((a, b) => a - b);
  if (levels.length === 0) levels.push(95);
  return {
    ...grid,
    series: grid.series.map((series) => {
      const { error, ...rest } = series.extras ?? {};
      if (bandSource === "confidence") {
        if (!error) return series;
        const at = (level: number) => {
          const z = zOf(level);
          const lower = new Map<number, number>();
          const upper = new Map<number, number>();
          for (const [ci, e] of error) {
            const v = series.values.get(ci);
            if (v === undefined) continue;
            lower.set(ci, v - z * Math.abs(e));
            upper.set(ci, v + z * Math.abs(e));
          }
          return { lower, upper };
        };
        return {
          ...series,
          extras: {
            ...rest,
            ...at(levels[0]!),
            ...(levels.length > 1
              ? { outer: levels.slice(1).reverse().map(at) }
              : {}),
          },
        };
      }
      const order = [...series.values.keys()].sort((a, b) => a - b);
      const lower = new Map<number, number>();
      const upper = new Map<number, number>();
      const mid = new Map<number, number>();
      for (let i = period - 1; i < order.length; i++) {
        const own = order
          .slice(i - period + 1, i + 1)
          .map((ci) => series.values.get(ci)!);
        const mean = own.reduce((sum, v) => sum + v, 0) / period;
        const sd = Math.sqrt(
          own.reduce((sum, v) => sum + (v - mean) ** 2, 0) / period,
        );
        lower.set(order[i]!, mean - width * sd);
        upper.set(order[i]!, mean + width * sd);
        mid.set(order[i]!, mean);
      }
      return { ...series, extras: { ...rest, lower, upper, mid } };
    }),
  };
}

// ── 직교 종류의 표식 ──

export interface ArtPlace {
  props: ChartProps;
  grid: SeriesGrid;
  band: BandScale;
  value: LinearScale;
  plot: Rect;
  metrics: ChartMetrics;
  /** 계열을 쌓았다 — 띠 · 손익 색 · 바탕 막대가 없다. */
  stacked: boolean;
}

/** 강조 · 선택 밖이거나 「기타」 — 항목의 색을 다시 칠하지 않는다. */
const isOff = (color: number | undefined) => color === CHART_OTHERS_COLOR_INDEX;

const looksOf = ({ props, metrics }: Pick<ArtPlace, "props" | "metrics">) =>
  chartItemLooks(props, metrics.seriesCount);
/** 팔레트에서 이어지는 세 색 (`colorRamp`). */
const rampColors = (metrics: Pick<ChartMetrics, "seriesCount">) =>
  [0, 1, 2].map((i) => i % Math.max(1, metrics.seriesCount));

/** 부호 항목의 색 번호 — 적었을 때만. */
const signColor = (looks: Looks, sign: "up" | "down") =>
  looks.get(chartSignIdentity(sign))?.paletteIndex;

/** 선 · 면의 표식 — 계열마다의 두께 · 무늬 · 이어지는 색, 면의 감쇠, 외곽선 끄기, 손익 색. */
export function artSeries(
  place: ArtPlace,
  marks: readonly Mark[],
  seriesOf: readonly number[],
): Mark[] {
  const { props, grid, plot } = place;
  const looks = looksOf(place);
  const horizontal = props.orientation === "horizontal";
  const from: Point = [plot.x, plot.y];
  const to: Point = horizontal
    ? [plot.x, plot.y + plot.h]
    : [plot.x + plot.w, plot.y];
  const start = clamp(props.areaFade, 0, 0, 99) / 100;
  // (손익 · 증감으로 칠하는 계열은 그 색이 뜻이다 — 이어지는 색으로 덮지 않는다.)
  const meant =
    !place.stacked && (props.signColors === true || props.trendColor === true)
      ? primarySeries(props, grid)
      : null;
  return marks.map((given, i) => {
    if (given.kind !== "path") return given;
    let mark = given;
    const series = grid.series[seriesOf[i]!];
    const look = series && looks.get(series.id);
    // (색은 이미 계열의 색 번호로 왔다 — 뜻 있는 색도 번호다. 여기서 역할 칠로 바꾸면 뒤에서 나눠 칠하지 못한다.)
    if (look?.lineWidth && mark.strokeWidth !== undefined)
      mark = { ...mark, strokeWidth: look.lineWidth };
    if (
      props.chartType === "area" &&
      mark.fillGradient &&
      (props.areaFade !== undefined ||
        props.areaBase !== undefined ||
        props.areaPeak !== undefined)
    )
      mark = {
        ...mark,
        fillGradient: areaShade(
          mark.fillGradient,
          start,
          percent(props.areaBase),
          percent(props.areaPeak),
        ),
      };
    if (look?.pattern && mark.fillGradient)
      mark = {
        ...mark,
        fillPattern: look.pattern,
        // (무늬는 칠이 성겨 옅은 면이 거의 보이지 않는다.)
        fillGradient: {
          ...mark.fillGradient,
          stops: mark.fillGradient.stops.map((stop) => ({
            ...stop,
            opacity: 0.25 + stop.opacity * 0.75,
          })),
        },
      };
    if (
      look?.ramp &&
      series &&
      !isOff(series.seriesIndex) &&
      !meant?.has(seriesOf[i]!)
    ) {
      const ramp = [series.seriesIndex, ...look.ramp];
      if (mark.fillGradient)
        // 면은 값 쪽 끝에서 바닥선으로 색을 잇는다 — 옅어지는 정도는 지금 명암 그대로.
        mark = { ...mark, fillGradient: shadeColors(mark.fillGradient, ramp) };
      else mark = { ...mark, strokeGradient: rampGradient(ramp, from, to) };
    }
    return props.showLine === false ? withoutStroke(mark) : mark;
  });
}

/** 손익으로 나눠 칠한 조각의 색 (부호 항목) — 기준값 아래 조각은 neutral 로 온다. */
export function artSigned(
  place: ArtPlace,
  marks: readonly Mark[],
  seriesOf: readonly number[],
): Mark[] {
  const looks = looksOf(place);
  const up = signColor(looks, "up");
  const down = signColor(looks, "down");
  if (
    place.props.signColors !== true ||
    (up === undefined && down === undefined)
  )
    return [...marks];
  const primary = primarySeries(place.props, place.grid);
  return marks.map((mark, i): Mark => {
    if (
      mark.kind !== "path" ||
      !mark.clip ||
      // (예측도 모든 계열을 상자로 자른다 — 손익은 칠하는 계열만.)
      !primary.has(seriesOf[i]!) ||
      isOff(place.grid.series[seriesOf[i]!]?.seriesIndex)
    )
      return mark;
    const own =
      mark.strokePaint === NEUTRAL || mark.fillPaint === NEUTRAL ? down : up;
    if (own === undefined) return mark;
    return {
      ...mark,
      ...(mark.legendKey === undefined
        ? { colorKey: place.grid.series[seriesOf[i]!]!.seriesIndex }
        : {}),
      ...(mark.strokeSeries !== undefined || mark.strokePaint
        ? { strokePaint: undefined, strokeSeries: own }
        : {}),
      ...(mark.fillSeries !== undefined || mark.fillPaint
        ? { fillPaint: undefined, fillSeries: own }
        : {}),
    };
  });
}
/** 면의 명암을 다시 잡는다 — 바닥선 쪽 불투명도와, 옅어지기 시작하는 자리 (값 쪽 끝에서의 비율). */
function areaShade(
  given: PathFillGradient,
  start: number,
  base: number | undefined,
  top: number | undefined,
): PathFillGradient {
  const ends = [...given.stops].sort((a, b) => a.offset - b.offset);
  const low = ends[0]!;
  const high = ends[ends.length - 1]!;
  // (값 쪽 끝이 앞에 오는 면 — 음수 — 은 뒤집어 읽는다.)
  const flip = low.opacity > high.opacity;
  const peak = top ?? Math.max(low.opacity, high.opacity);
  const floor = base ?? Math.min(low.opacity, high.opacity);
  const stops = [
    { offset: 0, opacity: floor },
    { offset: r2(1 - start), opacity: peak },
    { offset: 1, opacity: peak },
  ].map((stop) => (flip ? { ...stop, offset: 1 - stop.offset } : stop));
  return { ...given, stops: flip ? stops.reverse() : stops };
}

/** 명암 gradient 의 불투명도는 두고 색을 `colors` 로 — 첫 색이 값 쪽 (짙은) 끝이다. */
function shadeColors(
  given: PathFillGradient,
  colors: readonly number[],
): PathFillGradient {
  const n = colors.length - 1;
  const flip =
    given.stops[0]!.opacity > given.stops[given.stops.length - 1]!.opacity;
  return {
    ...given,
    stops: Array.from({ length: n + 1 }, (_, i) => {
      const offset = i / n;
      return {
        offset,
        opacity: gradientAlphaAt(
          given,
          given.x1 + (given.x2 - given.x1) * offset,
          given.y1 + (given.y2 - given.y1) * offset,
        ),
        series: colors[flip ? i : n - i]!,
      };
    }),
  };
}

/** 선 위쪽 채움 (`fillAbove`) — 선에서 멀수록 옅다. 계열의 이어지는 색이면 진행축을 따라 색이 변한다. */
export function artAbove(place: ArtPlace): Mark[] {
  const { props, grid, band, value, plot } = place;
  if (props.fillAbove !== true || props.chartType !== "line") return [];
  const looks = looksOf(place);
  const horizontal = props.orientation === "horizontal";
  const far = horizontal ? plot.x + plot.w : plot.y;
  return grid.series.flatMap((series, si) => {
    const points = seriesAxialPoints(grid, si, band, value);
    const runs = splitRuns(points).filter((run) => run.length > 1);
    if (runs.length === 0) return [];
    const nearest = points.map((p) => p.across);
    const near = horizontal ? Math.min(...nearest) : Math.max(...nearest);
    const edge = (across: number): Point =>
      horizontal ? [across, plot.y] : [plot.x, across];
    const look = looks.get(series.id);
    return [
      {
        kind: "path",
        d: runs
          .map(
            (run) =>
              `${curveCommands(run, props.curve, props.orientation, true)}${curveCommands(
                [...run]
                  .reverse()
                  .map((p) => ({ along: p.along, across: far })),
                "linear",
                props.orientation,
                false,
              )} Z`,
          )
          .join(" "),
        bbox: { ...plot },
        fillSeries: series.seriesIndex,
        fillGradient: rampGradient(
          [
            series.seriesIndex,
            ...((isOff(series.seriesIndex) ? undefined : look?.ramp) ?? [
              series.seriesIndex,
            ]),
          ],
          [plot.x, plot.y],
          horizontal ? [plot.x, plot.y + plot.h] : [plot.x + plot.w, plot.y],
          [ABOVE_OPACITY, ABOVE_OPACITY],
        ),
        fade: {
          x1: edge(near)[0],
          y1: edge(near)[1],
          x2: edge(far)[0],
          y2: edge(far)[1],
          stops: [
            { offset: 0, opacity: 1 },
            { offset: 1, opacity: 0 },
          ],
        },
      } satisfies PathMark,
    ];
  });
}
const ABOVE_OPACITY = 0.6;

// ── 막대 ──

/** 사각 단위 사이의 틈 — 단위 한 변의 비율. */
const BLOCK_GAP = 0.12;

/** 막대의 표식 — 계열 · 범주의 무늬와 이어지는 색, 부호 색, 사각 단위, 바탕 막대. 표식의 수와 순서는 그대로다 (대상이 자리로 찾는다). */
export function artBars(
  place: ArtPlace,
  marks: readonly Mark[],
  cells: readonly { ci: number; si: number; rect: Rect }[],
): { tracks: Mark[]; bars: Mark[] } {
  const { props, grid, plot, metrics } = place;
  const looks = looksOf(place);
  const horizontal = props.orientation === "horizontal";
  const base = signBaseline(props);
  const up = signColor(looks, "up");
  const down = signColor(looks, "down");
  const tracks: Mark[] = [];
  const bars = marks.map((given, i): Mark => {
    const cell = cells[i];
    if (given.kind !== "rect" || !cell) return given;
    const series = grid.series[cell.si]!;
    const raw = series.values.get(cell.ci) ?? 0;
    let mark: RectMark = given;
    // (범주 항목은 범주마다 색을 줄 때만 — 색 번호와 같은 판정.)
    const look = looks.get(
      props.colorBy === "category"
        ? chartCategoryIdentity(grid.categories[cell.ci] ?? "")
        : series.id,
    );
    const off = isOff(mark.seriesIndex);
    if (props.signColors === true && !place.stacked && !off) {
      const own = raw < base ? down : up;
      // (범례가 찾는 번호는 계열의 것 그대로 — 색만 바뀐다.)
      if (own !== undefined)
        mark = {
          ...mark,
          seriesIndex: own,
          colorKey: mark.colorKey ?? mark.seriesIndex,
        };
      else if (raw < base) mark = { ...mark, fillPaint: NEUTRAL };
    }
    const { x, y, w, h } = mark;
    // 바닥선 쪽 끝 → 값 쪽 끝.
    const away = raw < 0;
    const ends: [Point, Point] = horizontal
      ? [
          [away ? x + w : x, y],
          [away ? x : x + w, y],
        ]
      : [
          [x, away ? y : y + h],
          [x, away ? y + h : y],
        ];
    if (off) {
      // 선택 · 강조 밖 — 무늬만 남는다 (아래).
    } else if (props.colorRamp === true)
      mark = {
        ...mark,
        fillGradient: rampGradient(rampColors(metrics), ...ends),
      };
    else
      mark = withItemLook(
        mark,
        look,
        mark.fillPaint ?? mark.seriesIndex,
        ...ends,
      );
    if (look?.pattern) mark = { ...mark, fillPattern: look.pattern };
    if (props.barTrack === true && !place.stacked) {
      const box: Rect = horizontal
        ? { x: plot.x, y, w: plot.w, h }
        : { x, y: plot.y, w, h: plot.h };
      tracks.push({
        kind: "path",
        d: barRectPath(box.x, box.y, box.w, box.h, metrics.barRadius),
        bbox: box,
        fillRole: "grid",
      });
    }
    return props.barShape === "blocks" && !place.stacked
      ? barBlocks(mark, horizontal, metrics.barRadius)
      : mark;
  });
  return { tracks, bars };
}
const NEUTRAL: ChartPaintRole = "neutral";

/**
 * 막대 하나를 막대 폭에 가까운 둥근 사각 여럿으로 나눈 path. 단위의 길이를 조금 늘이고 줄여 막대 길이에 꼭 맞춘다 — 끝에
 * 자투리가 남지 않고 값의 길이도 그대로다.
 */
function barBlocks(mark: RectMark, horizontal: boolean, radius: number): Mark {
  const side = horizontal ? mark.h : mark.w;
  const length = horizontal ? mark.w : mark.h;
  if (!(side > 2) || !(length > 0)) return mark;
  const gap = side * BLOCK_GAP;
  const count = Math.max(1, Math.round((length + gap) / (side + gap)));
  const size = (length - gap * (count - 1)) / count;
  const d = Array.from({ length: count }, (_, i) => {
    const at = i * (size + gap);
    return horizontal
      ? barRectPath(r2(mark.x + at), mark.y, r2(size), side, radius)
      : barRectPath(mark.x, r2(mark.y + at), side, r2(size), radius);
  });
  const {
    x,
    y,
    w,
    h,
    seriesIndex,
    radius: _radius,
    kind: _kind,
    grow: _grow,
    ...rest
  } = mark;
  return {
    ...rest,
    kind: "path",
    d: d.join(" "),
    bbox: { x, y, w, h },
    fillSeries: mark.fillPaint === undefined ? seriesIndex : undefined,
    fillOpacity: mark.fillOpacity ?? 1,
  } as PathMark;
}

// ── 값 글자 맞춤 ──

/** 글자의 가운데가 든 막대의 칠. */
function withInk(mark: Mark, bars: readonly Mark[]): Mark {
  if (mark.kind !== "text" || mark.baseline !== "middle") return mark;
  for (const bar of bars) {
    if (bar.kind !== "rect" && bar.kind !== "path") continue;
    const box = bar.kind === "rect" ? bar : bar.bbox;
    if (
      mark.x <= box.x ||
      mark.x >= box.x + box.w ||
      mark.y <= box.y ||
      mark.y >= box.y + box.h ||
      bar.fillPattern
    )
      continue;
    const series = bar.kind === "rect" ? bar.seriesIndex : bar.fillSeries;
    const paint =
      bar.fillPaint ??
      (series === undefined ? undefined : chartToneOfColor(series));
    return paint
      ? { ...mark, inkOnPaint: paint }
      : series !== undefined && series >= 0
        ? { ...mark, inkOn: series }
        : mark;
  }
  return mark;
}

/** 이웃 값 글자 사이에 두는 빈칸 — 글자 크기의 비율. 붙은 숫자는 한 수로 읽힌다. */
const LABEL_ROOM = 1.5;

/** 겹치거나 막대보다 넓은 값 글자를 돌리거나 비키고, 그래도 안 되면 뺀다 (`valueLabelFit: auto`). */
export function artLabels(
  { props, metrics }: Pick<ArtPlace, "props" | "metrics">,
  labels: readonly Mark[],
  /** 막대 — 그린 표식. 선 · 면은 없다. */
  bars?: readonly Mark[],
): Mark[] {
  // (막대 안의 글자는 막대 색에서 읽히는 색으로.)
  const inked = bars ? labels.map((mark) => withInk(mark, bars)) : labels;
  if (props.valueLabelFit !== "auto") return [...inked];
  const boxes = bars?.flatMap((bar) =>
    bar.kind === "rect" ? [bar] : bar.kind === "path" ? [bar.bbox] : [],
  );
  const size = metrics.fontSize;
  const horizontal = props.orientation === "horizontal";
  if (boxes)
    return inked.flatMap((mark): Mark[] => {
      if (mark.kind !== "text" || horizontal) return [mark];
      const w = approxTextWidth(mark.text, size);
      const bar = boxes.find(
        (box) => Math.abs(box.x + box.w / 2 - mark.x) < box.w / 2 && box.h > 0,
      );
      if (!bar || w + 4 <= bar.w) return [mark];
      // 눕힌 글자는 막대 안 가운데 — 막대가 글자 길이를 받을 때만.
      return bar.h < w + 6 || bar.w < size
        ? []
        : [
            {
              ...mark,
              x: r2(bar.x + bar.w / 2),
              y: r2(bar.y + bar.h / 2),
              anchor: "middle",
              baseline: "middle",
              angle: -90,
            },
          ];
    });
  // 선 · 면 — 계열마다 진행축 순서로 온다. 양 끝을 먼저 놓고, 다른 계열의 글자와 부딪히면 점의 반대쪽으로 비킨다.
  const along = (m: TextMark) => (horizontal ? m.y : m.x);
  let group = 0;
  const items = labels
    .filter((m): m is TextMark => m.kind === "text")
    .map((mark, i, all) => {
      if (i > 0 && along(mark) < along(all[i - 1]!)) group++;
      return { mark, i, group };
    });
  const end = (k: (typeof items)[number]) =>
    items[k.i - 1]?.group !== k.group || items[k.i + 1]?.group !== k.group;
  const placed: { box: Rect; group: number }[] = [];
  const kept = new Map<number, TextMark>();
  for (const item of [...items].sort(
    (a, b) => +end(b) - +end(a) || a.i - b.i,
  )) {
    const { mark } = item;
    const w = approxTextWidth(mark.text, size);
    const h = size * 1.2;
    const boxAt = (m: TextMark): Rect => ({
      x:
        m.anchor === "start" ? m.x : m.anchor === "end" ? m.x - w : m.x - w / 2,
      y:
        m.baseline === "top"
          ? m.y
          : m.baseline === "bottom"
            ? m.y - h
            : m.y - h / 2,
      w,
      h,
    });
    const hits = (b: Rect, own: boolean) => {
      const room = own ? size * LABEL_ROOM : 0;
      return placed.some(
        (q) =>
          (q.group === item.group) === own &&
          b.x < q.box.x + q.box.w + room &&
          q.box.x < b.x + b.w + room &&
          b.y < q.box.y + q.box.h &&
          q.box.y < b.y + b.h,
      );
    };
    const below = mark.baseline === "bottom";
    const other: TextMark = {
      ...mark,
      y: r2(mark.y + (below ? 12 : -12)),
      baseline: below ? "top" : "bottom",
    };
    if (hits(boxAt(mark), true)) continue;
    const at = !hits(boxAt(mark), false)
      ? mark
      : horizontal || hits(boxAt(other), false) || hits(boxAt(other), true)
        ? null
        : other;
    if (!at) continue;
    placed.push({ box: boxAt(at), group: item.group });
    kept.set(item.i, at);
  }
  return items.flatMap(({ i }) => kept.get(i) ?? []);
}

// ── 범위 띠의 그림 ──

/** 오차 막대 끝 표시의 반폭 — 칸 폭의 비율과 상한 px. */
const WHISKER_CAP = { share: 0.2, max: 7 };

/** 범위 띠 · 오차 막대 · 띠의 경계선과 가운데 선. `start` = 띠를 그리기 시작하는 범주. */
export function artBands(place: ArtPlace, start: number): Mark[] {
  const { props, grid, band, value, plot } = place;
  const { orientation, curve } = props;
  const horizontal = orientation === "horizontal";
  const out: Mark[] = [];
  // (쌓은 면의 높이는 값이 아니라 합이다 — 띠를 놓을 자리가 없다.)
  if (place.stacked) return out;
  for (const series of grid.series) {
    const { lower, upper, outer, mid } = series.extras ?? {};
    const color = series.seriesIndex;
    const path = (d: string, extra: Partial<PathMark>): PathMark => ({
      kind: "path",
      d,
      bbox: { ...plot },
      ...extra,
    });
    const runsOf = (map: ReadonlyMap<number, number>) =>
      splitRuns(
        [...map]
          .filter(([ci]) => ci >= start)
          .sort(([a], [b]) => a - b)
          .map(([ci, v]) => ({
            categoryIndex: ci,
            along: bandCenter(band, ci),
            across: value(v),
          })),
      ).filter((run) => run.length > 1);
    const line = (
      map: ReadonlyMap<number, number>,
      type: ChartProps["bandUpperLine"],
    ) => {
      if (!type || type === "none") return;
      const d = runsOf(map)
        .map((run) => curveCommands(run, curve, orientation, true))
        .join(" ");
      if (d)
        out.push(
          path(d, { strokeSeries: color, strokeWidth: 1, ...lineDash(type) }),
        );
    };
    if (lower && upper)
      for (const own of [...(outer ?? []), { lower, upper }]) {
        if (props.bandShape === "whiskers") {
          const cap = Math.min(
            WHISKER_CAP.max,
            band.bandwidth * WHISKER_CAP.share,
          );
          const d = [...own.lower].flatMap(([ci, lo]) => {
            const hi = own.upper.get(ci);
            if (ci < start || hi === undefined) return [];
            const along = bandCenter(band, ci);
            const at = (dx: number, v: number) => {
              const p = toScreen(orientation, {
                along: along + dx,
                across: value(v),
              });
              return `${r2(p.x)} ${r2(p.y)}`;
            };
            return [
              `M ${at(-cap, lo)} L ${at(cap, lo)} M ${at(0, lo)} L ${at(0, hi)} M ${at(-cap, hi)} L ${at(cap, hi)}`,
            ];
          });
          if (d.length)
            out.push(
              path(d.join(" "), { strokeSeries: color, strokeWidth: 1.5 }),
            );
          continue;
        }
        const lows = runsOf(own.lower);
        const d = runsOf(own.upper).flatMap((run) => {
          const back = lows.find(
            (r) => r[0]!.categoryIndex === run[0]!.categoryIndex,
          );
          return back
            ? [
                `${curveCommands(run, curve, orientation, true)}${curveCommands([...back].reverse(), curve, orientation, false)} Z`,
              ]
            : [];
        });
        if (d.length) {
          const across = [...own.lower.values(), ...own.upper.values()].map(
            (v) => value(v),
          );
          const [a, b] = [Math.min(...across), Math.max(...across)];
          out.push(
            path(d.join(" "), {
              fillSeries: color,
              ...(horizontal
                ? bandFillLook(props.bandFill, a, b, true, plot)
                : bandFillLook(props.bandFill, b, a, false, plot)),
            }),
          );
        }
        line(own.upper, props.bandUpperLine);
        line(own.lower, props.bandLowerLine);
      }
    if (mid) line(mid, props.bandCenterLine ?? "dashed");
  }
  return out;
}

/** 산점도 점의 테두리 (`dotBorder`) — 점 아래에 바탕색 원을 한 겹 더 둔다. */
export function artDotBorder({
  props,
  grid,
  band,
  value,
  metrics,
}: ArtPlace): Mark[] {
  const width = clamp(props.dotBorder, 0, 0, 8);
  if (width === 0 || props.chartType !== "scatter") return [];
  const points = grid.series.flatMap((_, si) =>
    seriesAxialPoints(grid, si, band, value).map((p) =>
      toScreen(props.orientation, p),
    ),
  );
  if (points.length === 0) return [];
  const r = metrics.pointRadius + width;
  const box = boundsOfPoints(points);
  return [
    {
      kind: "path",
      d: points.map((p) => circlePath(p.x, p.y, r)).join(" "),
      bbox: { x: box.x - r, y: box.y - r, w: box.w + r * 2, h: box.h + r * 2 },
      fillPaint: "halo",
    },
  ];
}

// ── 색 번호로 찾는 항목 ──

/** 표식 · 툴팁 줄은 색 번호만 든다 — 그 번호를 쓰는 항목 (범주 · 계열) 의 모양. */
function looksByColor({
  props,
  grid,
  metrics,
}: Pick<ArtPlace, "props" | "grid" | "metrics">): Map<number, ChartItemLook> {
  const looks = chartItemLooks(props, metrics.seriesCount);
  const out = new Map<number, ChartItemLook>();
  // (색을 가르는 쪽의 항목만 — 종류를 바꾼 뒤 남은 다른 쪽 항목이 같은 번호의 표식에 붙지 않게.)
  if (legendColorsByCategory(props, grid.series.length))
    grid.categories.forEach((name, ci) => {
      const look = looks.get(chartCategoryIdentity(name));
      const slot =
        grid.categoryOverrides?.get(ci) ??
        (grid.categoryColors?.[ci] ?? ci) % Math.max(1, metrics.seriesCount);
      if (look) out.set(slot, look);
    });
  else
    for (const series of grid.series) {
      const look = looks.get(series.id);
      if (look) out.set(series.seriesIndex, look);
    }
  // (선택 · 강조 밖과 「기타」 가 같이 쓰는 번호다 — 한 항목의 모양을 물리지 않는다.)
  out.delete(CHART_OTHERS_COLOR_INDEX);
  return out;
}

const SIGNED_TYPES: ReadonlySet<string> = new Set(["bar", "line", "area"]);

/** 범례 · 툴팁 줄 · 가리킨 점도 그린 것과 같은 색과 무늬로. */
export function artTones(
  at: Pick<ArtPlace, "props" | "grid" | "metrics" | "stacked">,
  scene: ChartScene,
): ChartScene {
  const { props, grid } = at;
  const looks = chartItemLooks(props, at.metrics.seriesCount);
  const base = signBaseline(props);
  const signed =
    props.signColors === true &&
    !at.stacked &&
    SIGNED_TYPES.has(props.chartType);
  const down = signColor(looks, "down");
  const up = signColor(looks, "up");
  // 손익 색은 막대는 모든 계열, 선 · 면은 강조한 계열 (없으면 첫 계열) 만.
  const primary = signed ? primarySeries(props, grid) : null;
  type Tint = { series?: number; paint?: ChartPaintRole };
  /** 손익으로 칠한 칸의 색 — 나머지는 이미 그린 색 번호로 온다. */
  const tint = <T extends Tint>(item: T, si: number, ci: number): T => {
    const v = grid.series[si]?.values.get(ci);
    if (
      !primary ||
      v === undefined ||
      isOff(item.series) ||
      !(props.chartType === "bar" || primary.has(si))
    )
      return item;
    const own = v < base ? down : up;
    return own !== undefined
      ? { ...item, series: own }
      : v < base
        ? { ...item, paint: NEUTRAL }
        : item;
  };
  return {
    ...scene,
    ...(scene.legend
      ? {
          legend: {
            ...scene.legend,
            items: scene.legend.items.map((item) => {
              // (손익 범례의 두 항목은 부호 항목의 색을, 나머지는 이미 그린 색 번호를 든다.)
              const own =
                item.focusKey === SIGN_LEGEND_KEYS[0]
                  ? up
                  : item.focusKey === SIGN_LEGEND_KEYS[1]
                    ? down
                    : undefined;
              // (손익 이름을 적지 않았으면 칠하는 계열의 견본은 증가의 색 — 계열색은 그림에 없다.)
              const si = grid.series.findIndex((s) => s.id === item.id);
              const drawnUp =
                primary &&
                si >= 0 &&
                !item.hidden &&
                (props.chartType === "bar" || primary.has(si))
                  ? up
                  : undefined;
              const color = own ?? drawnUp;
              const pattern =
                item.id && !item.hidden
                  ? looks.get(item.id)?.pattern
                  : undefined;
              if (color === undefined && !pattern) return item;
              const { fillPaint, ...swatch } = item.swatch;
              return {
                ...item,
                swatch: {
                  ...swatch,
                  ...(color !== undefined
                    ? { seriesIndex: color }
                    : fillPaint
                      ? { fillPaint }
                      : {}),
                  ...(pattern ? { fillPattern: pattern } : {}),
                },
              };
            }),
          },
        }
      : {}),
    ...(scene.targets && primary
      ? {
          targets: scene.targets.map((target) => {
            const ci = chartBandTargetIndex(target.id);
            if (ci === null || ci === undefined) return target;
            const rows = grid.series.flatMap((own, si) =>
              own.values.has(ci) ? [si] : [],
            );
            return {
              ...target,
              ...(target.points
                ? { points: target.points.map((p) => tint(p, p.si, ci)) }
                : {}),
              // (레이어의 줄은 base 의 줄 뒤에 온다.)
              entries: target.entries.map((entry, i) =>
                rows.length <= target.entries.length && i < rows.length
                  ? tint(entry, rows[i]!, ci)
                  : entry,
              ),
            };
          }),
        }
      : {}),
  };
}

// ── 원형 종류 ──

/** 조각의 색이 다 변하는 거리 — 바깥 반지름의 비율. */
const SLICE_REACH = 0.7;

/** 원형 · radial 의 조각마다의 무늬와 두 색 (안에서 밖으로), radar 의 외곽선 끄기 · 계열 무늬. */
export function artPolar(
  { props, grid, metrics }: Pick<ArtPlace, "props" | "grid" | "metrics">,
  marks: readonly Mark[],
  center: { x: number; y: number; outer: number; inner: number },
  /** pie 의 조각 — 표식과 같은 순서 (이어지는 색은 조각마다의 가운데에서 퍼진다). */
  slices?: readonly { r0: number; r1: number; start: number; sweep: number }[],
): Mark[] {
  const byColor = looksByColor({ props, grid, metrics });
  return marks.map((given, i) => {
    if (given.kind !== "path" || given.fillSeries === undefined) return given;
    const look = byColor.get(given.fillSeries);
    let mark: PathMark = given;
    if (props.chartType === "radar") {
      if (look?.pattern) mark = { ...mark, fillPattern: look.pattern };
      return props.showLine === false && mark.strokeSeries !== undefined
        ? withoutStroke(mark)
        : mark;
    }
    const slice = slices?.length === marks.length ? slices[i] : undefined;
    const at = slice
      ? polarPoint(
          center.x,
          center.y,
          (slice.r0 + slice.r1) / 2,
          slice.start + slice.sweep / 2,
        )
      : center;
    const reach = slice ? slice.r1 * SLICE_REACH : center.outer;
    mark = withItemLook(
      mark,
      look,
      given.fillSeries,
      [at.x, at.y],
      [at.x + reach, at.y],
      "radial",
    );
    if (!look?.pattern && isPattern(props.fillPattern))
      mark = { ...mark, fillPattern: props.fillPattern };
    return props.chartType === "pie" && props.glow === true
      ? { ...mark, glow: true }
      : mark;
  });
}

/** radial 의 비율 눈금 (`angleTicks`) — 호 바깥에 0 · 25 · 50 · 75 · 100 %. */
export function artAngleTicks(
  props: ChartProps,
  grid: Pick<SeriesGrid, "categories">,
  rings: readonly { categoryIndex: number; inner: number; outer: number }[],
  center: { x: number; y: number; outer: number },
  fontSize: number,
): Mark[] {
  if (props.angleTicks !== true || props.chartType !== "radial") return [];
  const span = props.endAngle - props.startAngle;
  const sweep = span > 0 && span <= 360 ? span : 360;
  const full = sweep === 360;
  // 열린 부분이 있으면 고리의 시작 앞에 이름을 단다 (호가 도는 반대쪽으로).
  const back = ((props.startAngle - 90) * Math.PI) / 180;
  const names = full
    ? []
    : rings.map((ring): Mark => {
        const at = polarPoint(
          center.x,
          center.y,
          (ring.inner + ring.outer) / 2,
          props.startAngle,
        );
        const dx = Math.sin(back);
        return {
          kind: "text",
          x: r2(at.x + dx * fontSize * 0.8),
          y: r2(at.y - Math.cos(back) * fontSize * 0.8),
          text: grid.categories[ring.categoryIndex] ?? "",
          anchor: dx > 0.2 ? "start" : dx < -0.2 ? "end" : "middle",
          baseline: "middle",
          role: "legend",
          fontScale: Math.min(1, r2((ring.outer - ring.inner) / fontSize)),
        };
      });
  return [0, 25, 50, 75, 100]
    .flatMap((p): Mark[] => {
      if (full && p === 100) return [];
      const deg = props.startAngle + (sweep * p) / 100;
      const at = polarPoint(center.x, center.y, center.outer + fontSize, deg);
      const side = Math.sin((deg * Math.PI) / 180);
      return [
        {
          kind: "text",
          x: at.x,
          y: at.y,
          text: `${p}%`,
          anchor: side > 0.2 ? "start" : side < -0.2 ? "end" : "middle",
          baseline: "middle",
          role: "tick",
        },
      ];
    })
    .concat(names);
}

/** radar 의 동심선마다의 값 (`ringLabels`) — 맨 위 축을 따라. */
export function artRingLabels(
  props: ChartProps,
  center: { x: number; y: number; outer: number; inner: number },
  domain: readonly [number, number],
  rings: number,
  format: (value: number) => string,
): Mark[] {
  if (props.ringLabels !== true || props.chartType !== "radar") return [];
  return Array.from({ length: rings }, (_, i): Mark => {
    const t = (i + 1) / rings;
    return {
      kind: "text",
      x: r2(center.x + 4),
      y: r2(center.y - center.inner - (center.outer - center.inner) * t),
      text: format(domain[0] + (domain[1] - domain[0]) * t),
      anchor: "start",
      // (맨 바깥 값은 선 아래 — 축 이름과 겹치지 않게.)
      baseline: i === rings - 1 ? "top" : "middle",
      role: "tick",
      fontScale: 0.85,
    };
  });
}

// ── 주석 ──

export interface ArtNoteInput {
  axis: AnnotationAxis;
  plot: Rect;
  horizontal: boolean;
  value: LinearScale;
  fontSize: number;
  trendPoints?: readonly AxialPoint[];
  /** 범주 이름 — 막대의 주말. */
  categories?: readonly string[];
  grid?: SeriesGrid;
}
export interface ArtNote {
  under: Mark[];
  over: Mark[];
}

/** 이 파일이 그리는 주석이면 그 표식, 아니면 null (`annotations.ts` 가 그대로 그린다). */
export function artNote(
  item: ChartAnnotation,
  at: ArtNoteInput,
): ArtNote | null {
  const { axis, plot, horizontal } = at;
  const area = (a: number, b: number): Rect | null => {
    const lo = Math.max(axis.lo, Math.min(a, b));
    const hi = Math.min(axis.hi, Math.max(a, b));
    if (hi - lo < 0.5) return null;
    return horizontal
      ? { x: plot.x, y: r2(lo), w: plot.w, h: r2(hi - lo) }
      : { x: r2(lo), y: plot.y, w: r2(hi - lo), h: plot.h };
  };
  const boxPath = (box: Rect, extra: Partial<PathMark>): PathMark => ({
    kind: "path",
    d: `M ${box.x} ${box.y} h ${box.w} v ${box.h} h ${-box.w} Z`,
    bbox: box,
    ...extra,
  });
  if (item.type === "weekends" && (item.pattern || !axis.time)) {
    const spans = weekendSpans(axis, at.categories ?? [], item.minDayWidth);
    return {
      under: spans.flatMap(([a, b]) => {
        const box = area(a, b);
        return box
          ? [
              boxPath(box, {
                fillPaint: "neutral",
                ...(item.pattern === "lines"
                  ? { fillPattern: "stripes" as const, fillOpacity: 0.7 }
                  : { fillOpacity: 0.12 }),
              }),
            ]
          : [];
      }),
      over: [],
    };
  }
  if (item.type === "deadline") {
    const x = axis.at(String(item.x ?? ""));
    if (x === null || x > axis.hi) return { under: [], over: [] };
    const lo = Math.max(axis.lo, x - axis.half);
    const box = area(lo, axis.hi);
    if (!box) return { under: [], over: [] };
    const fade: PathFillGradient = {
      ...(horizontal
        ? { x1: box.x, y1: box.y, x2: box.x, y2: box.y + box.h }
        : { x1: box.x, y1: box.y, x2: box.x + box.w, y2: box.y }),
      stops: [
        { offset: 0, opacity: 1 },
        { offset: 0.4, opacity: item.pattern === "gradient" ? 0.6 : 1 },
        { offset: 1, opacity: 0 },
      ],
    };
    const line: LineMark = {
      kind: "line",
      x1: box.x,
      y1: box.y,
      x2: horizontal ? r2(box.x + box.w) : box.x,
      y2: horizontal ? box.y : r2(box.y + box.h),
      role: "reference",
      paint: "negative",
    };
    return {
      under: [
        boxPath(box, {
          fillPaint: "negative",
          fade,
          ...(item.pattern === "lines"
            ? { fillPattern: "stripes" as const, fillOpacity: 0.7 }
            : { fillOpacity: item.pattern === "gradient" ? 0.3 : 0.12 }),
        }),
        line,
      ],
      over: item.label
        ? [
            {
              kind: "text",
              x: r2(box.x + 4),
              y: r2(box.y + at.fontSize * 0.8),
              text: item.label,
              anchor: "start",
              baseline: "middle",
              role: "reference",
              paint: "negative",
            },
          ]
        : [],
    };
  }
  if (item.type === "projection") {
    const end = at.grid && projectionEnd(item, at.grid);
    if (!end || !at.grid) return { under: [], over: [] };
    const a = {
      along: at.grid ? alongOf(axis, at.grid, end.from) : 0,
      across: at.value(end.value),
    };
    const b = {
      along: alongOf(axis, at.grid, end.at),
      across: at.value(end.to),
    };
    const orientation = horizontal ? "horizontal" : "vertical";
    // 마지막 값에서 눕듯이 떠나 목표에 눕듯이 닿는다.
    const m = (a.along + b.along) / 2;
    const pts = [
      a,
      { along: m, across: a.across },
      { along: m, across: b.across },
      b,
    ].map((p) => toScreen(orientation, p));
    const [p0, c1, c2, p1] = pts as [Pt, Pt, Pt, Pt];
    const ring = circlePath(p0.x, p0.y, 7);
    const color = at.grid.series[0]!.seriesIndex;
    const curved = item.y !== undefined && item.y !== "";
    return {
      under: [],
      over: [
        {
          kind: "path",
          d: curved
            ? `M ${p0.x} ${p0.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p1.x} ${p1.y}`
            : `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`,
          bbox: boundsOfPoints([p0, p1]),
          strokeSeries: color,
          strokeWidth: 1.5,
          ...lineDash(item.lineType ?? "dotted"),
        },
        {
          kind: "path",
          d: ring,
          bbox: { x: p0.x - 7, y: p0.y - 7, w: 14, h: 14 },
          strokeSeries: color,
          strokeWidth: 1,
        },
        ...(item.label
          ? [
              {
                kind: "text" as const,
                x: r2(p1.x),
                y: r2(p1.y - at.fontSize),
                text: item.label,
                anchor: "end" as const,
                baseline: "middle" as const,
                role: "reference" as const,
              },
            ]
          : []),
      ],
    };
  }
  if (
    item.type === "trend" &&
    (item.lineType || item.colorToken || item.fade)
  ) {
    const points = (at.trendPoints ?? []).map((p) => ({
      x: p.along,
      y: p.across,
    }));
    const fit = linearFit(points);
    if (!fit) return { under: [], over: [] };
    const xs = points.map((p) => p.x);
    const orientation = horizontal ? "horizontal" : "vertical";
    const [a, b] = [Math.min(...xs), Math.max(...xs)].map((x) =>
      toScreen(orientation, { along: x, across: fit.at(x) }),
    ) as [Pt, Pt];
    const both = item.fade === "both";
    const stops = [
      { offset: 0, opacity: both || item.fade === "start" ? 0 : 1 },
      { offset: 0.25, opacity: 1 },
      { offset: 0.75, opacity: 1 },
      { offset: 1, opacity: both || item.fade === "end" ? 0 : 1 },
    ];
    const token = Number(
      /^--chart-series-(\d+)$/.exec(item.colorToken ?? "")?.[1],
    );
    return {
      under: [],
      over: [
        {
          kind: "path",
          d: `M ${a.x} ${a.y} L ${b.x} ${b.y}`,
          bbox: boundsOfPoints([a, b]),
          strokeWidth: 1.5,
          ...(token > 0
            ? { strokeSeries: token - 1 }
            : { role: "reference" as const }),
          ...lineDash(item.lineType ?? "dashed"),
          ...(item.fade && item.fade !== "none"
            ? { fade: { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stops } }
            : {}),
        },
      ],
    };
  }
  return null;
}
type Pt = { x: number; y: number };

/** 범주 `ci` 의 범주 축 자리. */
const alongOf = (axis: AnnotationAxis, grid: SeriesGrid, ci: number): number =>
  axis.at(grid.categories[ci]!) ?? axis.hi;

/** 주말의 범주 축 구간 — 시간 축은 토 0시 ~ 월 0시, 막대는 날짜로 읽히는 토 · 일의 칸. */
function weekendSpans(
  axis: AnnotationAxis,
  categories: readonly string[],
  minDayWidth: number | undefined,
): [number, number][] {
  if (axis.time) {
    const { t0, t1, n } = axis.time;
    const at = axis.time.at;
    if (
      t1 - t0 > DAY * 400 ||
      Math.abs(at(t0 + DAY) - at(t0)) < (minDayWidth ?? 0)
    )
      return [];
    const pad = Math.min(DAY / 2, (t1 - t0) / Math.max(1, n - 1) / 2);
    const first = Math.floor(t0 / DAY) * DAY;
    // (1970-01-01 은 목요일 — 토요일은 epoch 일수 + 5 가 7 의 배수인 날.)
    const sat = first - ((first / DAY + 5) % 7) * DAY;
    const out: [number, number][] = [];
    for (let t = sat; t - pad <= t1; t += 7 * DAY)
      out.push([at(t - pad), at(t + 2 * DAY - pad)]);
    return out;
  }
  if (axis.half * 2 < (minDayWidth ?? 0)) return [];
  return categories.flatMap((name): [number, number][] => {
    const t = /^\d{4}-\d{2}-\d{2}/.test(name)
      ? Date.parse(name.slice(0, 10))
      : NaN;
    const day = new Date(t).getUTCDay();
    const x = day === 0 || day === 6 ? axis.at(name) : null;
    return x === null ? [] : [[x - axis.half, x + axis.half]];
  });
}
