/**
 * ADR-194 — area 마크 = 위 경계선과 아래 경계선을 닫은 띠.
 *
 * 아래 경계는 누적 여부로 갈린다: 비누적이면 값 축의 0(baseline), 누적이면 앞
 * 시리즈까지의 누적합이다. 비누적 area 를 여러 시리즈에 쓰면 뒤 시리즈가 앞을
 * 가리므로 shadcn 의 `stacked` / `stacked-expand` 는 사실상 누적 전용이다.
 *
 * 위·아래 경계는 **같은 보간**을 쓴다 (위는 정방향, 아래는 역방향) — 한쪽만
 * 곡선이면 띠 두께가 데이터와 다른 자리에서 벌어진다.
 *
 * 값이 끊긴 구간은 line 과 같이 subpath 를 나눈다 — 이어 채우면 없는 데이터 위에
 * 면이 생긴다. 각 subpath 가 자기 위/아래 경계로 닫히므로 `fillRule` 은 기본
 * nonzero 로 충분하다.
 */
import { boundsOfPoints } from "../geometry";
import { curveCommands, toScreen } from "../curves";
import type { AxialPoint, ScreenPoint } from "../curves";
import { r2 } from "../scales";
import type { LinearScale, BandScale } from "../scales";
import {
  stackedAreaCategoryRanges,
  stackedAreaDense,
  stackedAreaRuns,
  stackedRunsDiffer,
  stackRangeEdges,
  stackRangesBySeries,
} from "../series";
import type { SeriesGrid, StackMode, StackNode, StackRange } from "../series";
import type {
  ChartAreaFill,
  ChartLabelFormatter,
  ChartCurve,
  ChartOrientation,
  PathFillGradient,
  PathMark,
  Rect,
  TextMark,
} from "../types";
import {
  AREA_FILL_BASE_OPACITY,
  AREA_FILL_SOLID_AT,
  lineStrokeGradient,
  uniformFillGradient,
} from "./gradientStops";
import { bandCenter, pointValueLabel, splitRuns, zeroStrokeRuns } from "./line";

export interface AreaMarkInput {
  grid: SeriesGrid;
  band: BandScale;
  value: LinearScale;
  plot: Rect;
  orientation: ChartOrientation;
  strokeWidth: number;
  stackMode: StackMode;
  curve: ChartCurve;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 (값/범주명 판정은 `computeChartScene`) */
  labelText: ChartLabelFormatter;
  /** ADR-306 Phase 5 — 값 없는 범주 너머로 잇는다 (누적은 늘 잇지 않는다 — 구간이 없다). */
  connectNulls?: boolean;
  /** 5단계 D5c — false 면 값 0 이 이어지는 구간의 위 경계선을 끊는다 (누적은 읽지 않는다 — 점마다 제 값이 없다). */
  showZeroStroke?: boolean;
  /** 5단계 D5c — 위 경계선을 세로 gradient 로 (`lineStrokeGradient`). */
  lineGradient?: boolean;
  /**
   * 균일 채움 (ADR-352 Phase 1-B — `shapeGradient: false`) — 세로 명암 대신 면 전체를 바닥선 쪽 불투명도로 채운다.
   * 위 경계선은 그대로다.
   */
  uniformFill?: boolean;
  /**
   * 채움 명암의 두 끝 (rule `chart.areaFill` — `ChartMetrics.areaFill`). 필수다 — 빠뜨린 호출처의 면만 다른 명암으로
   * 남는다 (Canvas scene · DOM 의 gradient 입력 · 직접 그리는 계열 path · 레이어가 같은 값을 읽는다).
   */
  fill: ChartAreaFill;
  /** 끝 흐림 (`chartEdgeFade` — ADR-352 Phase 1-C). 있으면 모든 계열의 채움 · 위 경계선에 같은 stop 을 싣는다. */
  fade?: PathFillGradient;
  /** 값 라벨 글자 크기 · 놓일 수 있는 영역 (`chartValueLabelBox`) — 둘 다 있으면 `pointValueLabel` 이 자리를 잡는다. */
  fontSize?: number;
  labelBox?: Rect;
}

/**
 * 누적 면의 윤곽이 범주 점만으로 그려지지 않을 때 (0 을 지나는 자리에 점을 끼웠거나, 값 0 인 범주에서
 * 끊었을 때) 의 위 · 아래 경계 화면 좌표. run 사이는 null 이다 — DOM 은 이것을 Recharts 면 shape 의
 * `points` · `baseLine` 으로 넘긴다 (같은 index 끼리 짝, null 이면 끊긴다).
 */
export interface AreaOutline {
  upper: (ScreenPoint | null)[];
  lower: (ScreenPoint | null)[];
  /** 촘촘한 표본 (monotone) 이라 꺾은선으로 잇는다 — DOM 도 곡선 factory 대신 직선으로. */
  linear: boolean;
}

export interface AreaMarks {
  marks: PathMark[];
  /** `marks[i]` 의 격자 시리즈 자리 (`LineMarks.seriesOf` 와 같다). */
  seriesOf: number[];
  /** `marks[i]` 의 윤곽 — 범주 점만으로 그려지면 null. */
  outlines: (AreaOutline | null)[];
  /** 시리즈별 위 경계 화면 좌표 — 점 표시(dots)가 여기 찍힌다. */
  upper: ScreenPoint[][];
  labels: TextMark[];
  /** ADR-327 Phase 2 — 범주 점마다 (범주 · 격자 시리즈 자리 · 위 경계 점) — 선택 부분의 히트 모양. */
  cells: { ci: number; si: number; x: number; y: number }[];
}

interface AreaBand {
  categoryIndex: number;
  upper: AxialPoint;
  lower: AxialPoint;
  /** 원래 데이터 값 (누적 좌표가 아니라) — 값 레이블이 읽는다 */
  raw: number;
}

/**
 * 면 · 막대 하나의 채우기 gradient (사용자 결정 2026-11-29 — 단색 0.85 는 큰 색 덩어리로 보이고 겹친 면을
 * 가린다. 값은 reaviz `Gradient` 기본값: 바닥 0.3 → 80 % 지점 1. 막대 (`bar.ts`) 도 같은 함수).
 *
 * 두 점은 면 상자 (`bbox`) 의 값 축 방향 양 끝 — 늘 값이 작은 쪽 → 큰 쪽이다. 불투명도는 **바닥선** 기준:
 * 바닥선 0.3 에서, 바닥선 → 끝 거리의 80 % 지점까지 1 로 짙어진다. 바닥선이 상자 안에 있으면 (양 · 음이
 * 섞인 면) 양쪽으로 짙어지고, 상자 밖 · 끝이면 한쪽이다 (누적 띠 — 양수 띠는 바닥선이 아래 밖이라 아래 끝이
 * 옅고, 음수 띠는 위 끝이 옅다).
 */
/**
 * 가운데 축에서 양쪽으로 자라는 막대 (funnel 단계) 의 gradient — 바닥선 = 가운데 세로선이라 `areaFillGradient` 와
 * 같은 규칙을 양쪽으로: 가운데 0.3 → 반폭의 80 % 지점 1 → 끝까지 1 (사용자 결정 2026-11-30 family gradient).
 */
export function centerFillGradient(bbox: Rect): PathFillGradient {
  return {
    x1: bbox.x,
    y1: bbox.y,
    x2: r2(bbox.x + bbox.w),
    y2: bbox.y,
    stops: [
      { offset: 0, opacity: 1 },
      { offset: 0.1, opacity: 1 },
      { offset: 0.5, opacity: AREA_FILL_BASE_OPACITY },
      { offset: 0.9, opacity: 1 },
      { offset: 1, opacity: 1 },
    ],
  };
}

/**
 * 채움 명암의 모양 — 바닥선의 불투명도 `base` 에서 값 쪽 끝의 `peak` 로, 바닥선 → 끝 거리의 `solidAt` 지점에서
 * `peak` 에 닿는다. 기본 = reaviz `Gradient` (0.3 → 80 % 지점 1 — 막대 · family). 면 차트는 rule
 * `chart.areaFill` 의 두 끝을 끝까지 잇는다 (`areaChartShade` — 참조 area: 위 0.3 → 아래 0).
 */
export interface FillShade {
  base: number;
  peak: number;
  solidAt: number;
}
const REAVIZ_SHADE: FillShade = {
  base: AREA_FILL_BASE_OPACITY,
  peak: 1,
  solidAt: AREA_FILL_SOLID_AT,
};

/** 면 차트의 채움 명암 — rule 의 두 끝 (`ChartMetrics.areaFill`) 을 바닥선에서 값 쪽 끝까지 곧게. */
export function areaChartShade(fill: ChartAreaFill): FillShade {
  return { base: fill.base, peak: fill.peak, solidAt: 1 };
}

export function areaFillGradient(
  bbox: Rect,
  orientation: ChartOrientation,
  /** 바닥선의 값 축 화면 좌표 (세로 차트 y · 가로 차트 x) */
  baseline: number,
  shade: FillShade = REAVIZ_SHADE,
): PathFillGradient {
  const { base, peak, solidAt } = shade;
  const horizontal = orientation === "horizontal";
  // 값 축 위 좌표 — 값이 작은 쪽 끝 `lo` · 큰 쪽 끝 `hi` (세로 차트는 아래가 작은 값).
  const lo = horizontal ? bbox.x : r2(bbox.y + bbox.h);
  const hi = horizontal ? r2(bbox.x + bbox.w) : bbox.y;
  const total = Math.abs(hi - lo);
  // 바닥선에서 작은 쪽 · 큰 쪽 끝까지의 거리 (상자 밖 바닥선은 가까운 끝으로). 화면 좌표는 0.01px 로
  //   반올림되므로 그 안쪽의 차이는 끝에 붙인다 — 막대 끝 (반올림) 과 바닥선 (반올림 전) 이 0.003px 갈려
  //   폭 0 인 stop 구간 (불투명 1 → 1 → 0.3) 이 생겼다.
  const raw =
    total === 0
      ? 0
      : Math.min(
          total,
          Math.max(0, Math.abs(baseline - lo) * side(lo, hi, baseline)),
        );
  const below = raw < 0.01 ? 0 : total - raw < 0.01 ? total : raw;
  const above = total - below;
  const at = (distance: number) =>
    total === 0 ? 0 : Math.round((distance / total) * 10000) / 10000;
  const drawn: PathFillGradient["stops"] =
    below === 0
      ? [
          { offset: 0, opacity: base },
          { offset: solidAt, opacity: peak },
        ]
      : above === 0
        ? [
            { offset: 0, opacity: peak },
            { offset: at(total * (1 - solidAt)), opacity: peak },
            { offset: 1, opacity: base },
          ]
        : [
            { offset: 0, opacity: peak },
            { offset: at(below * (1 - solidAt)), opacity: peak },
            { offset: at(below), opacity: base },
            { offset: at(below + above * solidAt), opacity: peak },
          ];
  // 끝까지 곧게 잇는 모양 (`solidAt` 1) 은 같은 자리 · 같은 값의 stop 이 겹친다 — 하나만 둔다.
  const stops = drawn.filter(
    (stop, i) =>
      i === 0 ||
      stop.offset !== drawn[i - 1]!.offset ||
      stop.opacity !== drawn[i - 1]!.opacity,
  );
  return horizontal
    ? { x1: lo, y1: bbox.y, x2: hi, y2: bbox.y, stops }
    : { x1: bbox.x, y1: lo, x2: bbox.x, y2: hi, stops };
}

/** `baseline` 이 `lo` → `hi` 방향 쪽에 있으면 1, 반대쪽 (작은 쪽 끝 밖) 이면 0. */
function side(lo: number, hi: number, baseline: number): number {
  return Math.sign(hi - lo) === Math.sign(baseline - lo) ? 1 : 0;
}

/**
 * 누적 면의 쌓기 — 면 mark · 끝 이름표 · DOM 범주 행이 같이 읽는다 (null = 누적이 아니다).
 *
 * 0 을 지나는 자리에서 나눠 쌓는다 (`stackedAreaRuns`). step 은 범주 사이를 잇지 않아 (중간에서 한 번에
 * 건너뛴다) 겹칠 구간이 없고, 점을 끼우면 계단 자리가 바뀌므로 범주 점 그대로다 (`runs` null). monotone 은
 * 경계선마다 곡선을 따로 그려 범주 점에서 순서가 맞아도 점 사이에서 엇갈린다 — 부호가 바뀌어 윤곽이 범주
 * 점과 달라지는 차트는 각 시리즈 값의 곡선을 구간마다 촘촘한 표본 (`stackedAreaDense`) 으로 떠 쌓고 꺾은선으로 잇는다
 * (`drawCurve` linear). `pointRanges` = 범주 점의 누적 구간 (점 · 값 글자 · 끝 이름표 · DOM 행).
 */
export function resolveAreaStack(
  grid: SeriesGrid,
  stackMode: StackMode,
  curve: ChartCurve,
): {
  runs: StackNode[][][] | null;
  drawCurve: ChartCurve;
  pointRanges: Array<Map<number, StackRange>>;
} | null {
  if (stackMode === "none") return null;
  const plain = stackRangesBySeries(grid, stackMode);
  if (curve === "step")
    return { runs: null, drawCurve: curve, pointRanges: plain };
  let runs = stackedAreaRuns(grid, stackMode);
  let drawCurve: ChartCurve = curve;
  if (
    curve === "monotone" &&
    grid.series.some((_, si) => stackedRunsDiffer(runs[si], plain[si]))
  ) {
    // 축 범위 (`stackedAreaExtent`) 와 같은 곡선 표본 — 화면 좌표가 아니라 범주 순번 · 시간으로 구한다.
    runs = stackedAreaRuns(grid, stackMode, stackedAreaDense(grid));
    drawCurve = "linear";
  }
  return { runs, drawCurve, pointRanges: stackedAreaCategoryRanges(runs) };
}

export function buildAreaMarks(input: AreaMarkInput): AreaMarks {
  const {
    grid,
    band,
    value,
    orientation,
    strokeWidth,
    stackMode,
    curve,
    showValueLabels,
    labelText,
  } = input;
  // ADR-306 Phase 5 — `includeZero: false` 면 0 이 축 밖일 수 있다: 바닥은 축 안의 0 에 가장 가까운 끝.
  const [d0, d1] = value.domain;
  const baseline = r2(
    value(Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1))),
  );
  const ranges =
    stackMode === "none" ? null : stackRangesBySeries(grid, stackMode);
  const shade = areaChartShade(input.fill);
  const marks: PathMark[] = [];
  const seriesOf: number[] = [];
  const outlines: (AreaOutline | null)[] = [];
  const upperPoints: ScreenPoint[][] = [];
  const cells: AreaMarks["cells"] = [];
  const labels: TextMark[] = [];
  const stack = resolveAreaStack(grid, stackMode, curve);
  const [lo, hi] = [Math.min(d0, d1), Math.max(d0, d1)];
  const clampValue = (v: number) => Math.min(hi, Math.max(lo, v));
  const stackedRuns = stack?.runs ?? null;
  const drawCurve = stack?.drawCurve ?? curve;
  /** 범주 축 위 자리 (소수) → 화면 좌표 — 두 범주 사이는 두 점 사이를 같은 비율로. */
  const alongAt = (pos: number) => {
    const i = Math.floor(pos);
    const t = pos - i;
    if (t < 1e-9) return bandCenter(band, i);
    const a = bandCenter(band, i);
    return a + (bandCenter(band, i + 1) - a) * t;
  };

  for (let si = 0; si < grid.series.length; si++) {
    const series = grid.series[si];
    const bands: AreaBand[] = [];

    for (let ci = 0; ci < grid.categories.length; ci++) {
      const along = bandCenter(band, ci);
      if (ranges) {
        // 점 · 값 글자는 면의 범주 점 자리 (값 0 인 범주는 이웃 부호로 쌓인 자리 — `resolveAreaStack`).
        const range = (stack?.pointRanges ?? ranges)[si].get(ci);
        if (range === undefined) continue;
        // 위 경계 (선 · 점 · 값 글자가 놓이는 쪽) = 0 에서 먼 경계 — 값이 바뀌는 쪽이다. 음수 띠는
        //   `from` 이 먼 쪽이다 (`stackRangeEdges`).
        const { near, far } = stackRangeEdges(range);
        bands.push({
          categoryIndex: ci,
          upper: { along, across: value(far) },
          lower: { along, across: value(near) },
          raw: series.values.get(ci) ?? 0,
        });
        continue;
      }
      const v = series.values.get(ci);
      if (v === undefined) continue;
      bands.push({
        categoryIndex: ci,
        upper: { along, across: value(v) },
        lower: { along, across: baseline },
        raw: v,
      });
    }

    if (bands.length === 0) {
      upperPoints.push([]);
      continue;
    }

    const plainRuns =
      input.connectNulls && !ranges ? [bands] : splitRuns(bands);
    const runs: AreaBand[][] = stackedRuns
      ? stackedRuns[si].map((run) =>
          run.map((node) => {
            const along = alongAt(node.pos);
            const { near, far } = stackRangeEdges(node.range);
            // 축 범위 밖이면 축 끝에 맞춘다 — 축은 그리는 값을 담도록 잡지만 (`stackedAreaExtent`), 시간 축의
            //   곡선 표본은 근사라 조금 넘을 수 있다. 두 경계를 같이 맞추므로 띠 순서는 그대로다.
            return {
              categoryIndex: node.categoryIndex ?? -1,
              upper: { along, across: value(clampValue(far)) },
              lower: { along, across: value(clampValue(near)) },
              raw: 0,
            };
          }),
        )
      : plainRuns;
    // 범주 점만으로 그린 것과 같은가 — 끼운 점 · 다른 끊김 · 다른 자리 (값 0 인 범주) 가 없으면 같다.
    const custom =
      stackedRuns !== null &&
      (drawCurve !== curve || stackedRunsDiffer(stackedRuns[si], ranges![si]));
    const upperCommands = runs.map((run) =>
      curveCommands(
        run.map((b) => b.upper),
        drawCurve,
        orientation,
        true,
      ),
    );
    // 위 경계선만 0 구간에서 끊는다 (채우기는 그대로 — reaviz `Area` 는 따로, `Line` 만 `showZeroStroke`).
    const strokeRuns =
      input.showZeroStroke === false && input.stackMode === "none"
        ? runs.flatMap((run) => zeroStrokeRuns(run))
        : null;
    const strokeD = strokeRuns
      ? strokeRuns
          .map((run) =>
            curveCommands(
              run.map((b) => b.upper),
              drawCurve,
              orientation,
              true,
            ),
          )
          .join(" ")
      : upperCommands.join(" ");
    const d = runs
      .map((run, i) => {
        const lower = run.map((b) => b.lower).reverse();
        return `${upperCommands[i]}${curveCommands(
          lower,
          drawCurve,
          orientation,
          false,
        )} Z`;
      })
      .join(" ");

    const outline: ScreenPoint[] = [];
    for (const run of runs)
      for (const b of run)
        outline.push(
          toScreen(orientation, b.upper),
          toScreen(orientation, b.lower),
        );

    const bbox = boundsOfPoints(outline);
    marks.push({
      kind: "path",
      d,
      // 위/아래 경계를 모두 포함한 bbox — 컬링은 상위집합이어야 한다 (R9).
      //   monotone 은 구간 안에서 단조라 끝점 범위를 넘지 않고, step 도 마찬가지다.
      bbox,
      fillSeries: series.seriesIndex,
      // 누적 띠도 바닥선 (0) 기준이다 — 양수 띠는 바닥선이 아래 밖이라 아래 끝이, 음수 띠는 위 끝이 옅다.
      //   (ADR-352 — 명암의 두 끝은 rule 값: 참조 area 처럼 값 쪽 끝이 옅게 차고 바닥선으로 흐려진다.)
      fillGradient: input.uniformFill
        ? uniformFillGradient(
            areaFillGradient(bbox, orientation, baseline, shade),
            shade.peak,
          )
        : areaFillGradient(bbox, orientation, baseline, shade),
      strokeSeries: series.seriesIndex,
      // 선은 위 경계에만 긋는다 — 닫힌 `d` 를 그으면 옅어진 바닥 · 옆 변에 선이 남는다.
      strokeD,
      ...(input.lineGradient
        ? {
            // 선 상자 = 위 경계선의 점 (reaviz `Line` 의 gradient 는 선 path 자기 상자) — 면 상자 (바닥선 포함) 로
            //   잡으면 값이 몰린 면 ([90, 100]) 의 선 전체가 마지막 stop (1) 에 든다 (Codex 종료 판독 2026-12-02).
            strokeGradient: lineStrokeGradient(
              boundsOfPoints(
                (strokeRuns ?? runs).flatMap((run) =>
                  run.map((b) => toScreen(orientation, b.upper)),
                ),
              ),
              input.plot,
            ),
          }
        : {}),
      ...(input.fade ? { fade: input.fade } : {}),
      strokeWidth,
    });
    seriesOf.push(si);
    outlines.push(
      custom
        ? {
            upper: runs.flatMap((run, r) => [
              ...(r > 0 ? [null] : []),
              ...run.map((b) => toScreen(orientation, b.upper)),
            ]),
            lower: runs.flatMap((run, r) => [
              ...(r > 0 ? [null] : []),
              ...run.map((b) => toScreen(orientation, b.lower)),
            ]),
            linear: drawCurve !== curve,
          }
        : null,
    );
    const upper = bands.map((b) => toScreen(orientation, b.upper));
    upperPoints.push(upper);
    upper.forEach((point, i) =>
      cells.push({ ci: bands[i]!.categoryIndex, si, x: point.x, y: point.y }),
    );
    if (showValueLabels) {
      upper.forEach((point, i) => {
        const label = pointValueLabel(
          point,
          labelText(bands[i].categoryIndex, bands[i].raw),
          orientation,
          input.fontSize === undefined || !input.labelBox
            ? undefined
            : {
                plot: input.plot,
                box: input.labelBox,
                fontSize: input.fontSize,
              },
        );
        if (label) labels.push(label);
      });
    }
  }

  return { marks, seriesOf, outlines, upper: upperPoints, labels, cells };
}
