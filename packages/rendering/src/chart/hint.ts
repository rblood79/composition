/**
 * ADR-352 Phase 2 — 차트 아래 안내문 한 줄 (`hintText`). 그림은 남은 높이에 그린다 — **두 consumer 가 같이 부른다** (Skia
 * `chart_scene` · DOM `RechartsChart`). 가리키면 DOM 이 같은 자리에 그 대상의 이름 · 값을 대신 적는다 (`chartHintOf`).
 */
import { fitText } from "./families/shapes";
import { chartFrame } from "./frame";
import { r2 } from "./scales";
import type {
  ChartMetrics,
  ChartProps,
  ChartSize,
  ChartTarget,
  TextMark,
} from "./types";

export interface ChartHint {
  /** 안내문을 뺀 그림 크기. */
  size: ChartSize;
  /** 쉬는 글자. */
  mark: TextMark;
  /** 글자가 쓸 폭 · 글자 크기 — 가리킨 값도 같은 자리에서 줄인다. */
  width: number;
  fontSize: number;
}

/** 안내문 자리와 쉬는 글자 — 글이 없거나 상자가 낮으면 null (그림을 우선한다). 자리는 차트 여백 안쪽의 맨 아래 줄이다. */
export function chartHint(
  props: Pick<ChartProps, "hintText">,
  size: ChartSize,
  metrics: ChartMetrics,
): ChartHint | null {
  const text = typeof props.hintText === "string" ? props.hintText.trim() : "";
  const { fontSize } = metrics;
  const room = fontSize * 2;
  if (!text || !(size.height > room * 4)) return null;
  const { outer } = chartFrame(size, metrics);
  return {
    size: { width: size.width, height: r2(size.height - room) },
    mark: {
      kind: "text",
      x: r2(outer.x + outer.w / 2),
      y: r2(outer.y + outer.h - fontSize / 2),
      text: fitText(text, outer.w, fontSize),
      anchor: "middle",
      baseline: "middle",
      role: "tick",
    },
    width: outer.w,
    fontSize,
  };
}

/** 가리킨 대상의 한 줄 — 이름과 앞의 세 값, 쉬는 글자와 같은 자리. */
export function chartHintOf(
  hint: ChartHint,
  target: Pick<ChartTarget, "title">,
  rows: readonly { label: string; text: string; note?: string }[],
): TextMark {
  const text = [
    target.title,
    ...rows
      .slice(0, 3)
      .map((r) => `${r.label} ${r.text}${r.note ? ` (${r.note})` : ""}`),
  ]
    .filter(Boolean)
    .join(" · ");
  return { ...hint.mark, text: fitText(text, hint.width, hint.fontSize) };
}
