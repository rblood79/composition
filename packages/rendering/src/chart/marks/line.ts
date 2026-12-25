/**
 * ADR-194 — line 마크. linear / monotone / step 보간 (curves.ts) × vertical / horizontal.
 *
 * 값이 없는 범주에서 선을 **끊는다** (M 으로 새 subpath). 이어 그으면 없는
 * 데이터를 통과하는 선분이 생겨 사용자가 준 적 없는 추세가 화면에 나온다.
 */
import { boundsOfPoints } from "../geometry";
import { lineStrokeGradient } from "./gradientStops";
import { curveCommands, toScreen } from "../curves";
import type { AxialPoint, ScreenPoint } from "../curves";
import { clampLabelCenter, labelWidthUpper, r2 } from "../scales";
import type { LinearScale, BandScale } from "../scales";
import type { SeriesGrid } from "../series";
import type {
  ChartLabelFormatter,
  ChartCurve,
  ChartOrientation,
  PathFillGradient,
  PathMark,
  Rect,
  TextMark,
} from "../types";

export interface LineMarkInput {
  grid: SeriesGrid;
  band: BandScale;
  value: LinearScale;
  plot: Rect;
  orientation: ChartOrientation;
  strokeWidth: number;
  curve: ChartCurve;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 (값/범주명 판정은 `computeChartScene`) */
  labelText: ChartLabelFormatter;
  fontSize: number;
  /** ADR-306 Phase 5 — 값 없는 범주 너머로 잇는다 (기본 끊음 — Recharts `connectNulls` 와 같다). */
  connectNulls?: boolean; /** 값 라벨이 놓일 수 있는 영역 (`chartValueLabelBox`) — 밖으로 나가는 라벨은 점 반대쪽으로. */
  labelBox?: Rect;
  /** 5단계 D5c — false 면 값 0 이 이어지는 구간에서 선을 끊는다 (`zeroStrokeRuns`). */
  showZeroStroke?: boolean;
  /** 5단계 D5c — 선을 세로 gradient 로 (`lineStrokeGradient`). */
  lineGradient?: boolean;
  /** 끝 흐림 (`chartEdgeFade` — ADR-352 Phase 1-C). 있으면 모든 계열 선에 같은 stop 을 싣는다. */
  fade?: PathFillGradient;
}

export interface LineMarks {
  marks: PathMark[];
  /** `marks[i]` 의 격자 시리즈 자리 (빈 시리즈는 마크가 없어 index 가 밀린다 — ADR-306 Phase 6 나눠 칠하기). */
  seriesOf: number[];
  labels: TextMark[];
}

/** 범주 i 의 밴드 중앙 (선/영역의 꼭짓점 위치). */
export function bandCenter(band: BandScale, index: number): number {
  return band.at(index) + band.bandwidth / 2;
}

export type SeriesPoint = ScreenPoint;

/** 범주 축 위의 한 점 — 보간은 이 좌표계에서 한다 (curves.ts §머리말). */
export interface AxialSeriesPoint extends AxialPoint {
  categoryIndex: number;
  /** 원래 데이터 값 — 값 레이블이 읽는다 (스케일 적용 전) */
  raw: number;
}

/** 한 시리즈의 (있는 값만) 점 목록. 없는 범주는 아예 빠진다. */
export function seriesAxialPoints(
  grid: SeriesGrid,
  seriesIdx: number,
  band: BandScale,
  value: LinearScale,
): AxialSeriesPoint[] {
  const series = grid.series[seriesIdx];
  const points: AxialSeriesPoint[] = [];
  for (let ci = 0; ci < grid.categories.length; ci++) {
    const v = series.values.get(ci);
    if (v === undefined) continue;
    points.push({
      categoryIndex: ci,
      along: bandCenter(band, ci),
      across: value(v),
      raw: v,
    });
  }
  return points;
}

/** 범주 인덱스가 끊긴 자리에서 subpath 를 나눈다. */
export function splitRuns<T extends { categoryIndex: number }>(
  points: readonly T[],
): T[][] {
  const runs: T[][] = [];
  let current: T[] = [];
  for (const point of points) {
    const previous = current[current.length - 1];
    if (previous && point.categoryIndex !== previous.categoryIndex + 1) {
      runs.push(current);
      current = [];
    }
    current.push(point);
  }
  if (current.length > 0) runs.push(current);
  return runs;
}

/**
 * 값 0 구간 끊기 (5단계 D5c — reaviz `calculateShowStroke` 그대로): 그 점 · 앞 점 · 뒤 점 중 하나라도 값이 0 이
 * 아니면 선을 긋는 점이다. 긋지 않는 점에서 구간을 나눈다 — `[5, 0, 0, 5]` 는 이어지고 `[5, 0, 0, 0, 5]` 는 가운데
 * 0 에서 끊긴다. 앞뒤는 한 구간 (`splitRuns` 의 run) 안에서 본다.
 */
export function zeroStrokeRuns<T extends { raw: number }>(
  run: readonly T[],
): T[][] {
  const out: T[][] = [];
  let current: T[] = [];
  run.forEach((point, i) => {
    const drawn =
      Boolean(point.raw) ||
      (i > 0 && Boolean(run[i - 1].raw)) ||
      (i < run.length - 1 && Boolean(run[i + 1].raw));
    if (drawn) current.push(point);
    else if (current.length > 0) {
      out.push(current);
      current = [];
    }
  });
  if (current.length > 0) out.push(current);
  return out;
}

/** 화면 좌표 + 끊김 표시 — 외부 소비자용 (기하 내부는 axial 을 쓴다). */
export function seriesPoints(
  grid: SeriesGrid,
  seriesIdx: number,
  band: BandScale,
  value: LinearScale,
  orientation: ChartOrientation,
): Array<SeriesPoint & { gapBefore: boolean }> {
  const axial = seriesAxialPoints(grid, seriesIdx, band, value);
  return axial.map((point, i) => ({
    ...toScreen(orientation, point),
    gapBefore: i > 0 && point.categoryIndex !== axial[i - 1].categoryIndex + 1,
  }));
}

export { boundsOfPoints as bboxOf } from "../geometry";

/**
 * 점 위 값 레이블. 세로 차트는 점 위에, 가로 차트는 점 오른쪽에 둔다 —
 * 값이 커지는 방향 반대쪽에 놓으면 선과 겹친다.
 */
export function pointValueLabel(
  point: ScreenPoint,
  text: string,
  orientation: ChartOrientation,
  /**
   * 놓을 자리 (2026-11-29 · 30) — 세로 차트는 라벨 가운데를 그림 영역 가로 안으로 민다 (`clampLabelCenter` —
   * 첫 · 마지막 점이 축 끝이라 값 축 글자 · 상자 끝과 겹쳤다). 라벨이 `box` (`chartValueLabelBox`) 밖으로
   * 나가면 점의 반대쪽 (위 → 아래 · 오른쪽 → 왼쪽) 에 둔다 (맨 위 점의 라벨이 상자 위에서 잘렸다).
   */
  place?: { plot: Rect; box: Rect; fontSize: number },
): TextMark | null {
  if (text === "") return null;
  const width = place ? labelWidthUpper(text, place.fontSize) : 0;
  // 라벨 영역 (세로 차트는 그림 영역 가로) 보다 넓은 라벨은 어디에 둬도 넘친다 — 그리지 않는다.
  if (
    place &&
    width > (orientation === "horizontal" ? place.box.w : place.plot.w)
  )
    return null;
  if (orientation === "horizontal") {
    // 점 오른쪽 → 넘치면 왼쪽 → 그래도 넘치면 상자 오른쪽 끝에 붙인다.
    let x = point.x + 6;
    let anchor: TextMark["anchor"] = "start";
    if (place) {
      const right = place.box.x + place.box.w;
      if (x + width > right) {
        if (point.x - 6 - width >= place.box.x) {
          x = point.x - 6;
          anchor = "end";
        } else x = Math.max(place.box.x, right - width);
      }
    }
    // 첫 · 마지막 점은 세로 축 끝에 놓인다 (`edgeBand`) — 라벨 세로 가운데를 영역 안으로 민다.
    const half = place ? place.fontSize / 2 : 0;
    const y = place
      ? Math.min(
          Math.max(point.y, place.box.y + half),
          place.box.y + place.box.h - half,
        )
      : point.y;
    return {
      kind: "text",
      x: r2(x),
      y: r2(y),
      text,
      anchor,
      baseline: "middle",
      role: "value",
    };
  }
  const below =
    place !== undefined && point.y - 6 - place.fontSize < place.box.y;
  // 아래로 뒤집어도 상자 아래를 넘으면 상자 위 끝에 붙인다.
  const pinned =
    below && point.y + 6 + place!.fontSize > place!.box.y + place!.box.h;
  return {
    kind: "text",
    x: place
      ? r2(
          clampLabelCenter(
            point.x,
            text,
            place.fontSize,
            place.plot.x,
            place.plot.x + place.plot.w,
            width,
          ),
        )
      : point.x,
    y: r2(pinned ? place!.box.y : below ? point.y + 6 : point.y - 6),
    text,
    anchor: "middle",
    baseline: below ? "top" : "bottom",
    role: "value",
  };
}

export function buildLineMarks(input: LineMarkInput): LineMarks {
  const {
    grid,
    band,
    value,
    orientation,
    strokeWidth,
    curve,
    showValueLabels,
    labelText,
  } = input;
  const marks: PathMark[] = [];
  const seriesOf: number[] = [];
  const labels: TextMark[] = [];
  for (let si = 0; si < grid.series.length; si++) {
    const points = seriesAxialPoints(grid, si, band, value);
    if (points.length === 0) continue;
    const screen = points.map((p) => toScreen(orientation, p));
    // 점 1개면 선이 안 보인다 — 길이 0 의 선분을 round cap 으로 찍어 점을 남긴다.
    const d =
      points.length === 1
        ? `M ${screen[0].x} ${screen[0].y} L ${screen[0].x} ${screen[0].y}`
        : (input.connectNulls ? [points] : splitRuns(points))
            .flatMap((run) =>
              input.showZeroStroke === false ? zeroStrokeRuns(run) : [run],
            )
            .map((run) => curveCommands(run, curve, orientation, true))
            .join(" ");
    const bbox = boundsOfPoints(screen);
    marks.push({
      kind: "path",
      d,
      bbox,
      strokeSeries: grid.series[si].seriesIndex,
      ...(input.lineGradient
        ? { strokeGradient: lineStrokeGradient(bbox, input.plot) }
        : {}),
      ...(input.fade ? { fade: input.fade } : {}),
      strokeWidth,
    });
    seriesOf.push(si);
    if (showValueLabels) {
      screen.forEach((point, i) => {
        const label = pointValueLabel(
          point,
          labelText(points[i].categoryIndex, points[i].raw),
          orientation,
          input.labelBox
            ? {
                plot: input.plot,
                box: input.labelBox,
                fontSize: input.fontSize,
              }
            : undefined,
        );
        if (label) labels.push(label);
      });
    }
  }
  return { marks, seriesOf, labels };
}
