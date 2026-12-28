import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  loadChartFamily,
  type ChartProps,
  type TextMark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

// 세로 선 · 면의 값 라벨 — 실제 글리프 (DOM) 가 그림 영역 가로 (끝 이름표면 그 앞 · 오른쪽 범례면 범례 앞) 안
//   (판독 2026-11-30: 한글 범주명 · 집계 접미 「합계」 라벨이 글자 폭 상한 0.65em 으로 재여 6px 넘쳤다 — 넓은 글자는
//   1em, `labelWidthUpper`). 범주 · 라벨 종류 · 범례 · 끝 이름표 · 집계 × 무작위 폭.
it("세로 선 · 면 값 라벨 (한글 · 이모지 · 키캡 범주명 · 집계) 의 실제 글리프가 그림 영역 가로 안", async () => {
  let seed = 3;
  const rnd = () =>
    (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const out: string[] = [];
  for (let trial = 0; trial < 8 && out.length < 10; trial++) {
    const nC = 2 + Math.floor(rnd() * 12);
    const rows = Array.from({ length: nC }, (_, ci) => ({
      category: trial % 2 ? `월요일매출${ci}` : `😀1️⃣👨‍👩‍👧${ci}`,
      value: Math.round((rnd() * 140 - 40) * (rnd() < 0.5 ? 1 : 10000)),
      series: "A",
    }));
    for (const chartType of ["line", "area"] as const)
      for (const variant of [
        "plain",
        "legendRight",
        "endLabels",
        "category",
        "aggregate",
      ] as const) {
        const props = {
          ...CHART_DEFAULT_PROPS,
          chartType,
          color: "series",
          showValueLabels: true,
          isAnimationActive: false,
          ...(variant === "legendRight"
            ? { showLegend: true, legendPosition: "right" }
            : {}),
          ...(variant === "endLabels" ? { endLabels: true } : {}),
          ...(variant === "category" ? { labelKey: "category" } : {}),
          ...(variant === "aggregate" ? { budgetOverflow: "aggregate" } : {}),
        } as ChartProps;
        const size = { width: 220 + Math.floor(rnd() * 300), height: 200 };
        const metrics =
          variant === "aggregate"
            ? { ...CHART_DEFAULT_METRICS, minPointGap: 60 }
            : CHART_DEFAULT_METRICS;
        // (끝 이름표의 그림은 켠 차트만 받는 묶음이다.)
        await loadChartFamily("look");
        const scene = computeChartScene(props, rows, size, metrics);
        const host = document.createElement("div");
        host.style.width = `${size.width}px`;
        document.body.append(host);
        const root = createRoot(host);
        root.render(
          <RechartsChart
            renderWindowTrack={renderChartWindowTrack}
            props={props}
            rows={rows}
            size={size}
            metrics={metrics}
            label="t"
          />,
        );
        const expected = scene.marks.filter(
          (m): m is TextMark => m.kind === "text" && m.role === "value",
        );
        try {
          await vi.waitFor(
            () =>
              expect(host.querySelectorAll("svg text").length).toBeGreaterThan(
                expected.length - 1,
              ),
            { timeout: 2000 },
          );
        } catch {
          out.push(`timeout ${chartType} ${variant}`);
        }
        const svg = host.querySelector("svg")!.getBoundingClientRect();
        const legendLeft =
          variant === "legendRight" && scene.legend
            ? Math.min(
                ...[...host.querySelectorAll("[data-chart-decoration] text")]
                  .filter((t) => t.textContent === "A")
                  .map((t) => t.getBoundingClientRect().left - svg.left - 16),
              )
            : Infinity;
        const limit =
          variant === "endLabels"
            ? scene.plot.x + scene.plot.w
            : Math.min(size.width, legendLeft);
        for (const t of [
          ...host.querySelectorAll<SVGTextElement>("svg text"),
        ]) {
          if (t.closest("[data-chart-decoration]")) continue;
          if (!expected.some((m) => m.text === t.textContent)) continue;
          const r = t.getBoundingClientRect();
          const right = r.right - svg.left;
          const left = r.left - svg.left;
          if (right > limit + 0.5 || left < scene.plot.x - 0.5)
            out.push(
              `${chartType} ${variant} w${size.width} "${t.textContent}" L${left.toFixed(1)} R${right.toFixed(1)} limit ${limit.toFixed(1)} plot ${scene.plot.x}-${(scene.plot.x + scene.plot.w).toFixed(1)}`,
            );
        }
        root.unmount();
        host.remove();
      }
  }
  expect(out).toEqual([]);
});
