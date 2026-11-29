/**
 * ADR-194 — bar 마크. dodged(나란히) / stacked(누적) / expand(100% 누적) × vertical / horizontal.
 *
 * 막대는 `RectMark` 다 — path 로 만들 수도 있지만, Skia 가 rect 를 직접 그리는
 * 경로(`RectShape`)가 이미 있고 DOM 도 `<rect>` 가 있어 양쪽 다 path 파싱을
 * 건너뛴다. 좌표는 같은 기하가 낸 같은 숫자다.
 *
 * 값 레이블은 **원래 값**을 쓴다 (expand 로 정규화한 길이가 아니라). 비중으로
 * 그린 막대에 비중을 또 적으면 사용자가 준 숫자가 화면에서 사라진다.
 */
import {
  approxTextWidth,
  clampLabelCenter,
  labelWidthUpper,
  r2,
} from "../scales";
import { markColorIndex } from "../budget";
import type { LinearScale, BandScale } from "../scales";
import { stackBands } from "../series";
import { areaFillGradient } from "./area";
import type { SeriesGrid, StackMode } from "../series";
import type {
  ChartColorBy,
  ChartLabelFormatter,
  ChartOrientation,
  Rect,
  RectMark,
  TextMark,
} from "../types";

export interface BarMarkInput {
  grid: SeriesGrid;
  band: BandScale;
  value: LinearScale;
  plot: Rect;
  orientation: ChartOrientation;
  stackMode: StackMode;
  colorBy: ChartColorBy;
  /** 팔레트 길이 — colorBy="category" 의 modulo 기준 */
  seriesCount: number;
  showValueLabels: boolean;
  /** 레이블 텍스트 생성기 — 값/범주명 판정은 호출부(`computeChartScene`)가 한다 */
  labelText: ChartLabelFormatter;
  fontSize: number;
  /** 값 라벨이 놓일 수 있는 영역 (`chartValueLabelBox`) — 밖으로 나가는 라벨은 막대 안으로. */
  labelBox?: Rect;
}

/**
 * gradient 를 실은 막대의 상자 path — Skia (`skiaPrimitives` 는 rect shape 에 gradient 가 없어 path 로 그린다) 와
 * DOM (`GradientRect` · Recharts 막대 shape) 이 같은 문자열을 쓴다.
 */
export function barRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
): string {
  return `M ${x},${y} h ${w} v ${h} h ${-w} Z`;
}

export interface BarMarks {
  marks: RectMark[];
  labels: TextMark[];
}

function rect(
  orientation: ChartOrientation,
  bandStart: number,
  bandSize: number,
  valueFrom: number,
  valueTo: number,
  seriesIndex: number,
): RectMark {
  const lo = Math.min(valueFrom, valueTo);
  const hi = Math.max(valueFrom, valueTo);
  if (orientation === "horizontal") {
    return {
      kind: "rect",
      x: r2(lo),
      y: r2(bandStart),
      w: r2(hi - lo),
      h: r2(bandSize),
      seriesIndex,
    };
  }
  return {
    kind: "rect",
    x: r2(bandStart),
    y: r2(lo),
    w: r2(bandSize),
    h: r2(hi - lo),
    seriesIndex,
  };
}

/**
 * 막대 하나의 값 레이블. 누적 막대는 위에 얹을 자리가 없어 **안쪽 중앙**에 놓고,
 * 칸이 글자보다 작으면 아예 만들지 않는다 (겹쳐 읽을 수 없는 글자를 그리느니
 * 없는 편이 낫다).
 *
 * 막대 끝 밖 라벨이 `box` (`chartValueLabelBox`) 밖으로 나가면 막대 끝 안쪽에 둔다 (2026-11-30 — 맨 위 막대 ·
 * 가장 긴 가로 막대 · 음수 막대의 라벨이 차트 상자 · 축 글자 쪽으로 나갔다). 안에도 안 들어가면 밖 그대로.
 * scene (`buildBarMarks`) 과 DOM (Recharts 막대 라벨) 이 같이 부른다.
 */
export function barValueLabel(
  mark: { x: number; y: number; w: number; h: number },
  text: string,
  /** 값 **부호** — 레이블을 막대 어느 쪽에 둘지 정한다 (내용은 `text` 가 갖는다) */
  raw: number,
  orientation: ChartOrientation,
  inside: boolean,
  fontSize: number,
  box?: Rect,
): TextMark | null {
  if (text === "") return null;
  const centerX = r2(mark.x + mark.w / 2);
  const centerY = r2(mark.y + mark.h / 2);
  const label = (
    x: number,
    y: number,
    anchor: TextMark["anchor"],
    baseline: TextMark["baseline"],
  ): TextMark => ({
    kind: "text",
    x: r2(x),
    y: r2(y),
    text,
    anchor,
    baseline,
    role: "value",
  });

  if (inside) {
    const fits =
      orientation === "horizontal"
        ? mark.w >= approxTextWidth(text, fontSize)
        : mark.h >= fontSize;
    if (!fits) return null;
    return label(centerX, centerY, "middle", "middle");
  }

  const positive = raw >= 0;
  const width = labelWidthUpper(text, fontSize);
  // 라벨 영역보다 넓은 라벨은 어디에 둬도 넘친다 — 그리지 않는다 (겹쳐 잘린 글자보다 없는 편이 낫다).
  if (box && width > box.w) return null;
  if (orientation === "horizontal") {
    const fitsInside = mark.w >= width + 6;
    if (positive) {
      const outside = box && mark.x + mark.w + 3 + width > box.x + box.w;
      if (!outside)
        return label(mark.x + mark.w + 3, centerY, "start", "middle");
      if (fitsInside)
        return label(mark.x + mark.w - 3, centerY, "end", "middle");
      // 안 · 밖 어디에도 안 들어가면 상자 끝에 붙인다 (막대와 겹쳐도 상자 밖보다 낫다).
      return label(box!.x + box!.w, centerY, "end", "middle");
    }
    const outside = box && mark.x - 3 - width < box.x;
    if (!outside) return label(mark.x - 3, centerY, "end", "middle");
    if (fitsInside) return label(mark.x + 3, centerY, "start", "middle");
    return label(box!.x, centerY, "start", "middle");
  }

  // 세로 막대 라벨은 막대 가운데 — 막대보다 넓은 라벨은 가로로 상자 안에 민다.
  const x = box
    ? clampLabelCenter(centerX, text, fontSize, box.x, box.x + box.w, width)
    : centerX;
  const fitsInside = mark.h >= fontSize + 4;
  if (positive) {
    const outside = box && mark.y - 2 - fontSize < box.y;
    if (!outside) return label(x, mark.y - 2, "middle", "bottom");
    if (fitsInside) return label(x, mark.y + 2, "middle", "top");
    return label(x, box!.y, "middle", "top");
  }
  const outside = box && mark.y + mark.h + 2 + fontSize > box.y + box.h;
  if (!outside) return label(x, mark.y + mark.h + 2, "middle", "top");
  if (fitsInside) return label(x, mark.y + mark.h - 2, "middle", "bottom");
  return label(x, box!.y + box!.h, "middle", "bottom");
}

export function buildBarMarks(input: BarMarkInput): BarMarks {
  const {
    grid,
    band,
    value,
    orientation,
    stackMode,
    colorBy,
    seriesCount,
    showValueLabels,
    labelText,
    fontSize,
  } = input;
  const marks: RectMark[] = [];
  const labels: TextMark[] = [];
  const palette = Math.max(1, seriesCount);
  const zero = value(0);

  const push = (
    mark: RectMark,
    raw: number,
    inside: boolean,
    categoryIndex: number,
  ): void => {
    // 채우기 gradient — 면과 같은 값 (바닥선 쪽 0.3 → 80 % 지점 1, 사용자 결정 2026-11-29). 누적 칸도
    //   바닥선 (값 0) 기준이라 바닥선에 가까운 끝이 옅다.
    mark.fillGradient = areaFillGradient(
      { x: mark.x, y: mark.y, w: mark.w, h: mark.h },
      orientation,
      zero,
    );
    marks.push(mark);
    if (!showValueLabels) return;
    const label = barValueLabel(
      mark,
      labelText(categoryIndex, raw),
      raw,
      orientation,
      inside,
      fontSize,
      input.labelBox,
    );
    if (label) labels.push(label);
  };

  for (let ci = 0; ci < grid.categories.length; ci++) {
    // 범주별 색은 시리즈 인덱스 대신 범주 인덱스를 팔레트에 넣는다 (shadcn mixed).
    const colorOf = (seriesIndex: number): number =>
      markColorIndex(grid, ci, seriesIndex, colorBy === "category", palette);

    if (stackMode !== "none") {
      for (const { series, from, to } of stackBands(grid, ci, stackMode)) {
        push(
          rect(
            orientation,
            band.at(ci),
            band.bandwidth,
            value(from),
            value(to),
            colorOf(series.seriesIndex),
          ),
          series.values.get(ci) ?? 0,
          true,
          ci,
        );
      }
      continue;
    }

    // dodged — 밴드를 시리즈 수로 균등 분할. 값이 없는 시리즈도 자리는 차지한다
    //   (자리를 접으면 같은 범주가 시리즈 유무에 따라 다른 폭이 돼 축이 흔들린다).
    const n = Math.max(1, grid.series.length);
    const slot = band.bandwidth / n;
    for (let si = 0; si < grid.series.length; si++) {
      const series = grid.series[si];
      const v = series.values.get(ci);
      if (v === undefined) continue;
      push(
        rect(
          orientation,
          band.at(ci) + slot * si,
          slot,
          zero,
          value(v),
          colorOf(series.seriesIndex),
        ),
        v,
        false,
        ci,
      );
    }
  }

  return { marks, labels };
}
