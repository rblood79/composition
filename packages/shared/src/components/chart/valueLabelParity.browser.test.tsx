// 값 라벨 — Publish (Recharts 라벨 · 산점도 직접 그림) 와 scene (Canvas) 이 같은 자리 함수 (`barValueLabel` ·
//   `pointValueLabel`) 와 같은 영역 (`chartValueLabelBox`) 을 쓴다 (판독 2026-11-30: 산점도 라벨만 옛 자리 식으로
//   그려 끝 점 · 맨 위 점에서 Canvas 와 갈렸다). 글자 · 앵커 · 자리 (≤ 1px) 를 맞춘다.
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  type ChartProps,
  type TextMark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

const rows = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: -8, series: "A" },
  { category: "Thu", value: 24, series: "A" },
];
// 산점도 x 는 숫자 축 — 범주 이름 대신 숫자 (끝 점이 축 끝에 놓인다).
const scatterRows = rows.map((row, i) => ({
  ...row,
  category: String(i * 3 + 1),
}));
const ANCHOR = { start: "start", middle: "middle", end: "end" } as const;

it.each([
  ["scatter", "vertical"],
  ["scatter", "horizontal"],
  ["line", "vertical"],
  ["line", "horizontal"],
  ["bar", "vertical"],
  ["bar", "horizontal"],
  // 원형 바깥 이름표 (2026-11-30) — 선 · 글자 자리 함수 (`pieOutsideLabels`) 를 두 consumer 가 같이 쓴다.
  ["pie", "vertical"],
] as const)(
  "%s %s — Publish 값 라벨 = scene 값 라벨 (글자 · 앵커 · 자리)",
  async (chartType, orientation) => {
    const props: ChartProps = {
      ...CHART_DEFAULT_PROPS,
      chartType,
      orientation,
      color: "series",
      showValueLabels: true,
      isAnimationActive: false,
    } as ChartProps;
    const size = { width: 320, height: 240 };
    const data = chartType === "scatter" ? scatterRows : rows;
    const scene = computeChartScene(props, data, size);
    const expected = scene.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "value",
    );
    expect(expected.length).toBeGreaterThan(0);
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    root.render(
      <RechartsChart
        renderWindowTrack={renderChartWindowTrack}
        props={props}
        rows={data}
        size={size}
        metrics={CHART_DEFAULT_METRICS}
        label="t"
      />,
    );
    const domTexts = () =>
      Array.from(host.querySelectorAll<SVGTextElement>("svg text")).filter(
        (t) =>
          !t.closest("[data-chart-decoration]") &&
          expected.some((m) => m.text === t.textContent),
      );
    await vi.waitFor(() => expect(domTexts().length).toBe(expected.length));
    const remaining = [...expected];
    for (const t of domTexts()) {
      const x = Number(t.getAttribute("x"));
      const y = Number(t.getAttribute("y"));
      const at = remaining.findIndex(
        (m) =>
          m.text === t.textContent &&
          Math.abs(m.x - x) <= 1 &&
          Math.abs(m.y - y) <= 1 &&
          ANCHOR[m.anchor] === (t.getAttribute("text-anchor") ?? "start"),
      );
      expect(
        at,
        `${t.outerHTML} vs ${JSON.stringify(remaining)}`,
      ).toBeGreaterThanOrEqual(0);
      remaining.splice(at, 1);
    }
    root.unmount();
    host.remove();
  },
);
