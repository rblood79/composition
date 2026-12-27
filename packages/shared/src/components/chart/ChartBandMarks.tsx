/**
 * ADR-306 Phase 6 · ADR-352 Phase 3 — 고른 구간의 띠 · 요약과, 묶음의 다른 쪽이 가리킨 자리의 안내선. 범위 선택 · 묶음을 켠
 * 차트만 받는 chunk 다.
 */
import type { Mark, plotLine, Rect, TextMark } from "@composition/rendering";
import type { BrushRange } from "./chartInteraction";
import type { renderMark } from "./svgDecorations";

/** 받은 범주 자리의 안내선 · 값 글자 (scene 좌표 — front overlay 에 그린다). */
export function syncCursorMarks(input: {
  at: number;
  plot: Rect;
  horizontal: boolean;
  text: string | null;
  line: typeof plotLine;
}): Mark[] {
  const { at, plot, horizontal } = input;
  const line = input.line(plot, !horizontal, at, { dash: [3, 3] });
  if (!input.text) return [line];
  const text: TextMark = horizontal
    ? {
        kind: "text",
        x: plot.x + plot.w - 4,
        y: at - 4,
        text: input.text,
        anchor: "end",
        baseline: "bottom",
        role: "value",
      }
    : {
        kind: "text",
        x: at + 4,
        y: plot.y + 4,
        text: input.text,
        anchor: "start",
        baseline: "top",
        role: "value",
      };
  return [line, text];
}

/** a → b 의 바뀐 비율 (a 가 0 이면 null — ztd `changeRatio`). */
export function changeRatio(a: number, b: number): number | null {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === 0) return null;
  return (b - a) / Math.abs(a);
}

export function signedPercent(r: number): string {
  const v = Math.round(r * 1000) / 10;
  return `${v > 0 ? "+" : ""}${v}%`;
}

/**
 * 고른 구간의 띠 (accent 0.14 · 끄는 중 0.1) · 양 끝 선 · 위쪽 요약 (등락 · 구간 이름) · 최고 · 최저 글자
 * (ztd `BrushBand` · `ExtremeTags` — 이름표 바탕 상자는 그리지 않는다, 주석과 같은 편차).
 */
export function brushMarks(input: {
  range: BrushRange;
  centers: readonly number[];
  labels: readonly string[];
  values: readonly (number | undefined)[];
  /** 항목 k 의 최고 · 최저 글자 기준점 (값 축 좌표 — Recharts 는 값 축 scale, family 는 target 의 점). */
  acrossOf: (k: number) => number;
  plot: Rect;
  horizontal: boolean;
  dragging: boolean;
  /** 개요의 구간 — 최고 · 최저 글자를 붙이지 않는다 (작은 그림의 선과 손잡이를 가린다). */
  plain?: boolean;
  formatValue: (v: number) => string;
  line: typeof plotLine;
}): Mark[] {
  const { range, centers, plot, horizontal } = input;
  const a = centers[range.from];
  const b = centers[range.to];
  if (a === undefined || b === undefined) return [];
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const box: Rect = horizontal
    ? { x: plot.x, y: lo, w: plot.w, h: Math.max(1, hi - lo) }
    : { x: lo, y: plot.y, w: Math.max(1, hi - lo), h: plot.h };
  const edge = (at: number) =>
    input.line(plot, !horizontal, at, { paint: "accent", opacity: 0.7 });
  const out: Mark[] = [
    {
      kind: "rect",
      ...box,
      seriesIndex: 0,
      fillPaint: "accent",
      fillOpacity: input.dragging ? 0.1 : 0.14,
    },
    edge(lo),
    edge(hi),
  ];
  const first = input.values[range.from];
  const last = input.values[range.to];
  const ratio =
    first !== undefined && last !== undefined ? changeRatio(first, last) : null;
  const span = `${input.labels[range.from] ?? ""}~${input.labels[range.to] ?? ""}`;
  const main =
    ratio !== null
      ? signedPercent(ratio)
      : last !== undefined
        ? input.formatValue(last)
        : "";
  out.push({
    kind: "text",
    x: horizontal ? plot.x + plot.w - 4 : (lo + hi) / 2,
    y: horizontal ? (lo + hi) / 2 : plot.y + 4,
    text: main ? `${main} · ${span}` : span,
    anchor: horizontal ? "end" : "middle",
    baseline: horizontal ? "middle" : "top",
    role: "value",
  });
  // 최고 · 최저 — 구간 안 값 (같은 값이면 앞의 것).
  let maxK = -1;
  let minK = -1;
  for (let k = range.from; k <= range.to; k++) {
    const v = input.values[k];
    if (v === undefined || !Number.isFinite(v)) continue;
    if (maxK < 0 || v > input.values[maxK]!) maxK = k;
    if (minK < 0 || v < input.values[minK]!) minK = k;
  }
  if (
    !input.dragging &&
    !input.plain &&
    maxK >= 0 &&
    minK >= 0 &&
    maxK !== minK
  ) {
    const tag = (k: number, name: string, above: boolean): TextMark => {
      const v = input.values[k]!;
      const c = centers[k];
      const across = input.acrossOf(k);
      return horizontal
        ? {
            kind: "text",
            x: across + (above ? 6 : -6),
            y: c,
            text: `${name} ${input.formatValue(v)}`,
            anchor: above ? "start" : "end",
            baseline: "middle",
            role: "value",
          }
        : {
            kind: "text",
            x: c,
            y: across + (above ? -8 : 8),
            text: `${name} ${input.formatValue(v)}`,
            anchor: "middle",
            baseline: above ? "bottom" : "top",
            role: "value",
          };
    };
    out.push(tag(maxK, "High", true), tag(minK, "Low", false));
  }
  return out;
}

export function ChartBandMarks({
  band,
  cursor,
  line,
  render,
}: {
  band: Omit<Parameters<typeof brushMarks>[0], "line"> | null;
  cursor: Omit<Parameters<typeof syncCursorMarks>[0], "line"> | null;
  // (그리는 함수는 host 가 준다 — 이 chunk 가 import 하면 host 의 chunk 가 잘게 나뉘어 받는 양이 는다.)
  line: typeof plotLine;
  render: typeof renderMark;
}) {
  return [
    ...(band ? brushMarks({ ...band, line }) : []),
    ...(cursor ? syncCursorMarks({ ...cursor, line }) : []),
  ].map((mark, i) => render(mark, `band-${i}`));
}
