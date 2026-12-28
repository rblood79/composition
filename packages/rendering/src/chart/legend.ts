/**
 * ADR-194 — 범례. swatch(색 띠) + 레이블 텍스트 쌍의 배치.
 *
 * top/bottom 은 가로로 흘리고 left/right 는 세로로 쌓는다. 남은 항목은
 * 그림 밖에 hit 를 두지 않고 +N 으로 모은다.
 */
import { approxTextWidth, labelWidthUpper, r2 } from "./scales";
import type {
  ChartLegendPosition,
  ChartPaintRole,
  ChartProps,
  LegendItem,
  LegendScene,
  Rect,
  RectMark,
} from "./types";

/**
 * 범례 한 줄. **grid.series 가 아니라 이 목록**을 받는다 — 색을 가르는 축이
 * 차트마다 다르기 때문이다 (pie 와 bar mixed 는 범주가, 나머지는 시리즈가
 * 색을 가른다). grid 를 직접 읽던 때는 pie 범례가 조각과 무관한 시리즈 이름을
 * 나열했다 (2026-09-08 shadcn 대조에서 발견).
 */
export interface LegendEntry {
  label: string;
  /** 팔레트 인덱스 (이미 modulo 됨) */
  colorIndex: number;
  /** 팔레트 대신 역할 색 (dumbbell 의 이전 · 이후 = neutral · accent). */
  fillPaint?: ChartPaintRole;
  /**
   * ADR-327 Phase 2-d — 숨긴 항목 (`hiddenSeries`). 항목은 자리를 지키고 흐리게 그린다 — 띠는 neutral 칠, 글자는
   * 축 보조색 (Recharts 범례의 `inactiveColor` 와 같은 뜻 — 두 consumer 가 같은 mark 를 읽는다).
   */
  hidden?: boolean;
  /** ADR-352 Phase 2 — 이름 뒤의 값 (`legendValues` — 서식을 마친 글자). */
  value?: string;
  /** ADR-352 Phase 2 — 진행 막대의 채움 비율 0 ~ 1 (`legendBar`). */
  ratio?: number;
  /** ADR-352 Phase 2 — 흐리기 연결 번호 (`LegendItem.focusKey`). */
  focusKey?: number;
  /**
   * ADR-327 Phase 4 — 항목 identity (숨김 값 `hiddenSeries` 의 모양): 시리즈 범례 = `seriesIdentity()`, 범주 범례 =
   * `chartCategoryIdentity(범주 값)`. 없으면 토글 대상이 아니다 (「기타」 묶음 · 집계 bucket · 값 필드 범례).
   */
  id?: string;
}

export interface LegendInput {
  entries: readonly LegendEntry[];
  /** 범례가 차지하도록 배정된 영역 */
  box: Rect;
  position: ChartLegendPosition;
  /** 차트 기본 글자 크기 (축 글자 — `metrics.fontSize`). 글자 mark 의 배율 기준이다. */
  fontSize: number;
  /** 범례 글자 크기 (`metrics.legendFontSize`) — 항목 폭 · 줄 높이 · 글자 배율. */
  legendFontSize: number;
}

/**
 * 색 표시 = 15×3 가로 띠 · 띠 ↔ 글자 8 · 가로 항목 사이 16 (reaviz `DiscreteLegendSymbol` · `DiscreteLegendEntry`
 * — 사용자 결정 2026-11-30, 그전 10×10 사각 · 6 · 14). 줄 사이 16 (reaviz `.entry { padding: 8px }` 위아래 합 —
 * 2026-12-01 기본값 맞추기, 그전 6).
 */
export const LEGEND_SWATCH_W = 15;
export const LEGEND_SWATCH_H = 3;
/** 값의 단계 (`step-N`) 를 적는 범례의 표식 — 작은 네모 (참조 `hexbin-default` · `vector-field-default` 의 12px). */
const LEGEND_STEP = 12;
export const LEGEND_LABEL_GAP = 8;
export const LEGEND_ROW_GAP = 16;
export const LEGEND_ITEM_GAP = 16;
/**
 * 범례와 차트 사이 (범례 내용 ↔ 차트 내용) — 사용자 결정 2026-11-16 「차트 기준 범례와 간격 위 · 아래 8px」 → 같은 날
 * 16px · 좌우도 16px. 줄 사이 (`LEGEND_ROW_GAP`) · 가로 항목 사이 (`LEGEND_ITEM_GAP`) 와 별개다.
 */
export const LEGEND_CHART_GAP = 16;

/**
 * ADR-352 Phase 2 — 범례 항목에 값 (`legendValues`) 과 진행 막대 (`legendBar`) 를 붙인다. `amounts` 는 항목과 같은 순서의 원래
 * 값이다. 비율의 분모는 `whole` (목표 · 첫 단계), 없으면 보이는 항목의 비음수 합 — 음수가 섞이거나 0 이면 줄표. 끄면 받은 목록
 * 그대로 (HC1).
 */
export function withLegendValues<T extends LegendEntry>(
  entries: readonly T[],
  amounts: readonly (number | undefined)[],
  { legendValues: mode, legendBar }: LegendValueProps,
  format: (value: number) => string,
  /** 비율의 분모 — 하나 또는 항목마다. */
  whole?: number | readonly (number | undefined)[],
): T[] {
  const text = mode === "value" || mode === "share" || mode === "both";
  if (!text && legendBar !== true) return entries as T[];
  const shown = amounts.filter(
    (v, i) => v !== undefined && !entries[i]?.hidden,
  );
  const sum = shown.some((v) => v! < 0)
    ? 0
    : typeof whole === "number"
      ? whole
      : (shown as number[]).reduce((a, b) => a + b, 0);
  return entries.map((entry, i) => {
    const amount = amounts[i];
    if (amount === undefined) return entry;
    const own = (typeof whole === "object" ? whole[i] : undefined) ?? sum;
    const ratio = entry.hidden || !(own > 0) ? null : amount / own;
    const share = ratio === null ? "—" : `${Math.round(ratio * 1000) / 10}%`;
    return {
      ...entry,
      ...(text
        ? {
            value:
              mode === "value"
                ? format(amount)
                : mode === "share"
                  ? share
                  : `${format(amount)} · ${share}`,
          }
        : {}),
      ...(legendBar === true
        ? { ratio: Math.min(1, Math.max(0, ratio ?? 0)) }
        : {}),
    };
  });
}

/** 범례 값 · 진행 막대 설정. */
export type LegendValueProps = Pick<ChartProps, "legendValues" | "legendBar">;

/** 진행 막대의 굵기 · 글자와의 사이 (참조 `ring-legend`). */
const LEGEND_BAR_H = 4;
const LEGEND_BAR_GAP = 4;
/** 진행 막대가 있는 항목의 최소 폭 — 짧은 이름에서도 비율이 읽힌다. */
const LEGEND_BAR_MIN_W = 96;

/** 진행 막대가 있으면 항목마다 더하는 높이. */
const barExtra = (entries: readonly LegendEntry[]): number =>
  entries.some((entry) => entry.ratio !== undefined)
    ? LEGEND_BAR_GAP + LEGEND_BAR_H
    : 0;

/** 흐리기 연결 번호 — 따로 준 번호, 없으면 팔레트 색 번호 (역할 색 항목은 없음). */
export function legendItemKey(item: LegendItem): number | undefined {
  return (
    item.focusKey ??
    (item.swatch.fillPaint === undefined ? item.seriesIndex : undefined)
  );
}

/** 이름과 값 사이. */
const LEGEND_VALUE_GAP = 12;

/** 표식의 폭 · 높이. */
const swatchSize = ({ fillPaint }: LegendEntry): [number, number] =>
  fillPaint?.startsWith("step-")
    ? [LEGEND_STEP, LEGEND_STEP]
    : [LEGEND_SWATCH_W, LEGEND_SWATCH_H];

/** 항목 하나의 폭 (값이 있으면 값까지). */
const entryWidth = (entry: LegendEntry, fontSize: number): number =>
  Math.max(
    entry.ratio === undefined ? 0 : LEGEND_BAR_MIN_W,
    r2(
      legendItemWidth(entry.label, fontSize) +
        swatchSize(entry)[0] -
        LEGEND_SWATCH_W +
        (entry.value === undefined
          ? 0
          : LEGEND_VALUE_GAP + approxTextWidth(entry.value, fontSize)),
    ),
  );

/** 항목 하나의 폭 — `fontSize` 는 범례 글자 크기. */
export function legendItemWidth(label: string, fontSize: number): number {
  // ASCII 범례는 기존 산식을 유지한다. 큰 범주 목록마다 글자 묶음을 나누지 않는다.
  const width = /[^ -~]/.test(label)
    ? approxTextWidth(label, fontSize)
    : approxTextWidth(label, fontSize);
  return r2(LEGEND_SWATCH_W + LEGEND_LABEL_GAP + width);
}

/** 범례가 필요로 하는 높이 (top/bottom) 또는 폭 (left/right) — `fontSize` 는 범례 글자 크기. */
export function legendExtent(
  entries: readonly LegendEntry[],
  position: ChartLegendPosition,
  available: number,
  fontSize: number,
): number {
  if (entries.length === 0) return 0;
  const rowHeight =
    Math.max(LEGEND_SWATCH_H, fontSize) + barExtra(entries) + LEGEND_ROW_GAP;

  if (position === "left" || position === "right") {
    let widest = 0;
    for (const entry of entries) {
      const w = entryWidth(entry, fontSize);
      if (w > widest) widest = w;
    }
    return r2(widest + LEGEND_CHART_GAP);
  }

  let rows = 1;
  let x = 0;
  for (const entry of entries) {
    const w = entryWidth(entry, fontSize);
    if (x > 0 && x + w > available) {
      rows++;
      x = 0;
    }
    x += w + LEGEND_ITEM_GAP;
  }
  // 줄 내용 높이 (마지막 줄 뒤 줄 간격 없음) + 차트 쪽 간격.
  return r2(rows * rowHeight - LEGEND_ROW_GAP + LEGEND_CHART_GAP);
}

/**
 * 범례 자리 떼기 — `position` 쪽 가장자리에서 `extent` (가로면 폭 · 세로면 높이) 만큼 범례 상자를 떼고
 * 남은 그림 영역을 돌려준다. 시리즈 경로 (`layout.ts`) 와 family (`placeLegend`) 가 같은 배치를 쓴다.
 */
export function carveLegend(
  outer: Rect,
  extent: number,
  position: ChartLegendPosition,
): { box: Rect; plot: Rect } {
  const e = r2(extent);
  if (position === "top")
    return {
      box: { x: outer.x, y: outer.y, w: outer.w, h: e },
      plot: { ...outer, y: r2(outer.y + e), h: r2(outer.h - e) },
    };
  if (position === "left")
    return {
      box: { x: outer.x, y: outer.y, w: e, h: outer.h },
      plot: { ...outer, x: r2(outer.x + e), w: r2(outer.w - e) },
    };
  if (position === "right")
    return {
      box: { x: r2(outer.x + outer.w - e), y: outer.y, w: e, h: outer.h },
      plot: { ...outer, w: r2(outer.w - e) },
    };
  return {
    box: { x: outer.x, y: r2(outer.y + outer.h - e), w: outer.w, h: e },
    plot: { ...outer, h: r2(outer.h - e) },
  };
}

/** 범례 자리 이름 — 모르는 값은 기본 (bottom). */
export function legendPositionOf(value: unknown): ChartLegendPosition {
  return value === "top" || value === "left" || value === "right"
    ? value
    : "bottom";
}

/** 필요한 자리와 허용 비율 중 작은 쪽을 쓴다. 좁아도 한 줄과 그림을 각각 절반에 놓을 수 있으면 +N을 남긴다. */
export function reserveLegend(
  outer: Rect,
  entries: readonly LegendEntry[],
  position: ChartLegendPosition,
  fontSize: number,
  fraction: number,
) {
  const side = position === "left" || position === "right";
  const available = side ? outer.w : outer.h;
  const oneLine =
    LEGEND_CHART_GAP + fontSize * (side ? 2 : 1) + barExtra(entries);
  const cap = Math.max(available * fraction, Math.min(oneLine, available / 2));
  const extent = Math.min(
    legendExtent(entries, position, outer.w, fontSize),
    cap,
  );
  return carveLegend(outer, extent, position);
}

/** family 범례 — 작은 카드에서도 그림 자리가 남도록 보통 1/3 까지 쓴다. */
export function placeLegend(input: {
  entries: readonly LegendEntry[];
  outer: Rect;
  position: unknown;
  fontSize: number;
  legendFontSize: number;
}): { legend: LegendScene | null; plot: Rect } {
  const { entries, outer, fontSize, legendFontSize } = input;
  const position = legendPositionOf(input.position);
  const { box, plot } = reserveLegend(
    outer,
    entries,
    position,
    legendFontSize,
    // (값 · 막대가 붙은 옆 범례는 항목이 넓다 — 1/3 이면 한 항목도 들지 못해 「+N」 만 남고 자리만 비었다.)
    (position === "left" || position === "right") &&
      entries.some((e) => e.value !== undefined || e.ratio !== undefined)
      ? 0.45
      : 1 / 3,
  );
  const legend = buildLegend({
    entries,
    box,
    position,
    fontSize,
    legendFontSize,
  });
  return { legend, plot: legend ? plot : outer };
}

function legendBarMarks(
  entry: LegendEntry,
  hit: Rect,
  y: number,
): [RectMark, RectMark] {
  const base = {
    kind: "rect" as const,
    x: hit.x,
    y,
    h: LEGEND_BAR_H,
    seriesIndex: entry.colorIndex,
    radius: LEGEND_BAR_H / 2,
  };
  return [
    { ...base, w: hit.w, fillPaint: "neutral", fillOpacity: 0.2 },
    {
      ...base,
      w: r2(hit.w * entry.ratio!),
      ...(entry.fillPaint ? { fillPaint: entry.fillPaint } : {}),
    },
  ];
}

export function buildLegend(input: LegendInput): LegendScene | null {
  const { entries, box, position, fontSize, legendFontSize } = input;
  if (entries.length === 0) return null;

  const items: LegendItem[] = [];
  const line = Math.max(LEGEND_SWATCH_H, legendFontSize);
  const height = line + barExtra(entries);
  // 글자 mark 는 차트 기본 글자 기준 배율로 크기를 싣는다 (DOM `em` · Skia `metrics.fontSize` 곱).
  const fontScale =
    fontSize > 0 && legendFontSize !== fontSize
      ? legendFontSize / fontSize
      : undefined;
  const vertical = position === "left" || position === "right";

  // 상자의 여백 (`legendExtent` 의 LEGEND_CHART_GAP) 은 그림 쪽에 둔다 — top · left 는 상자 끝,
  //   bottom · right 는 상자 시작. 늘 시작점부터 놓으면 bottom · right 범례가 그림 (축 글자 · 막대) 에 붙는다
  //   (2026-11-16 /fix — 사용자 보고 「legend bottom 일 때 chart 와 여백이 없다」).
  const startX = box.x + (position === "right" ? LEGEND_CHART_GAP : 0);
  const startY = box.y + (position === "bottom" ? LEGEND_CHART_GAP : 0);
  const endX = r2(box.x + box.w - (position === "left" ? LEGEND_CHART_GAP : 0));
  const endY = r2(box.y + box.h - (position === "top" ? LEGEND_CHART_GAP : 0));
  // 다음 항목과 +N 모두 같은 규칙으로 배치한다. 이전 항목을 빼도 별도의 줄 상태를 되감을 필요가 없다.
  function nextHit(w: number): Rect | null {
    const last = items.at(-1)?.hit;
    let x = startX;
    let y = startY;
    if (last) {
      const next = r2(last.x + last.w + LEGEND_ITEM_GAP);
      if (vertical || r2(next + w) > endX) y = last.y + height + LEGEND_ROW_GAP;
      else {
        x = next;
        y = last.y;
      }
    }
    if (r2(x + w) > endX || r2(y + height) > endY) return null;
    return { x: r2(x), y: r2(y), w: r2(w), h: r2(height) };
  }

  // 세로 범례에 값이 있으면 모든 항목이 같은 폭이다 — 값이 오른쪽 끝에 맞춰 선다.
  const column =
    vertical &&
    entries.some((e) => e.value !== undefined || e.ratio !== undefined)
      ? entries.reduce((w, e) => Math.max(w, entryWidth(e, legendFontSize)), 0)
      : 0;
  for (const entry of entries) {
    const label = entry.label;
    const hit = nextHit(column || entryWidth(entry, legendFontSize));
    if (!hit) break;
    const { x, y } = hit;

    // 줄 가운데 — 띠와 글자가 같은 세로 가운데를 쓴다.
    const middle = y + line / 2;
    const [w, h] = swatchSize(entry);
    items.push({
      label,
      seriesIndex: entry.colorIndex,
      hit,
      swatch: {
        kind: "rect",
        x: r2(x),
        y: r2(middle - h / 2),
        w,
        h,
        ...(w === h ? { radius: w / 4 } : {}),
        seriesIndex: entry.colorIndex,
        // 숨긴 항목 (ADR-327 Phase 2-d) 은 neutral 띠 — 글자와 같은 역할 색.
        ...(entry.hidden
          ? { fillPaint: "neutral" as const }
          : entry.fillPaint
            ? { fillPaint: entry.fillPaint }
            : {}),
      },
      text: {
        kind: "text",
        x: r2(x + w + LEGEND_LABEL_GAP),
        y: r2(middle),
        text: label,
        anchor: "start",
        baseline: "middle",
        role: "legend",
        ...(entry.hidden ? { paint: "neutral" as const } : {}),
        ...(fontScale !== undefined ? { fontScale } : {}),
      },
      ...(entry.value !== undefined
        ? {
            value: {
              kind: "text" as const,
              x: r2(x + hit.w),
              y: r2(middle),
              text: entry.value,
              anchor: "end" as const,
              baseline: "middle" as const,
              role: "legend" as const,
              ...(entry.hidden ? { paint: "neutral" as const } : {}),
              ...(fontScale !== undefined ? { fontScale } : {}),
            },
          }
        : {}),
      ...(entry.ratio !== undefined
        ? { bar: legendBarMarks(entry, hit, r2(y + line + LEGEND_BAR_GAP)) }
        : {}),
      ...(entry.focusKey !== undefined ? { focusKey: entry.focusKey } : {}),
      ...(entry.hidden ? { hidden: true } : {}),
      ...(entry.id !== undefined ? { id: entry.id } : {}),
    });
  }
  if (items.length === entries.length) return { position, items };

  // 마지막 줄이 꽉 차면 끝 항목까지 목록에 넣어 버튼 자리를 낸다.
  do {
    const text = "+" + (entries.length - items.length);
    const hit = nextHit(
      Math.max(legendFontSize * 2, labelWidthUpper(text, legendFontSize)),
    );
    if (hit)
      return {
        position,
        items,
        overflow: {
          entries: entries.slice(items.length),
          hit,
          text: {
            kind: "text",
            text,
            x: r2(hit.x + hit.w / 2),
            y: r2(hit.y + hit.h / 2),
            anchor: "middle",
            baseline: "middle",
            role: "legend",
            ...(fontScale !== undefined ? { fontScale } : {}),
          },
        },
      };
  } while (items.pop());
  return null;
}
