import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  type RectMark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

// 나란히 막대 — Recharts 막대 폭 · 묶음 자리가 scene (`bar.ts`) 과 같다 (판독 2026-11-29: 폭을 Recharts 에 맡기면
//   막대마다 정수로 반올림 · 묶음을 왼쪽에 붙여 4 시리즈에서 1.9px 갈렸다 — 묶음 사이 간격이 Canvas 와 달랐다).
//   Recharts 는 묶음 시작만 정수로 반올림한다 (≤ 0.5px).
it("나란히 막대의 x 범위가 scene 과 0.6px 안에서 같다 (범주 · 시리즈 수 × 폭)", async () => {
  const out: string[] = [];
  for (const nC of [2, 3, 4, 6, 9, 13])
    for (const nS of [1, 2, 3, 4])
      for (const width of [240, 333, 517, 800, 1400]) {
        const rows = Array.from({ length: nC }, (_, ci) =>
          Array.from({ length: nS }, (_, si) => ({
            category: `c${ci}`,
            value: 5 + ((ci * 7 + si * 3) % 20),
            series: `s${si}`,
          })),
        ).flat();
        const props = {
          ...CHART_DEFAULT_PROPS,
          chartType: "bar" as const,
          color: "series",
          isAnimationActive: false,
        };
        const size = { width, height: 260 };
        const host = document.createElement("div");
        document.body.append(host);
        const root = createRoot(host);
        root.render(
          <RechartsChart
            renderWindowTrack={renderChartWindowTrack}
            props={props}
            rows={rows}
            size={size}
            metrics={CHART_DEFAULT_METRICS}
            label="t"
          />,
        );
        const scene = computeChartScene(props, rows, size);
        const rects = scene.marks.filter(
          (m): m is RectMark => m.kind === "rect",
        );
        try {
          await vi.waitFor(
            () =>
              expect(
                host.querySelectorAll(".recharts-bar-rectangle path").length,
              ).toBe(rects.length),
            { timeout: 3000 },
          );
        } catch {
          out.push(`count mismatch nC${nC} nS${nS} w${width}`);
          root.unmount();
          host.remove();
          continue;
        }
        const dom = [
          ...host.querySelectorAll<SVGPathElement>(
            ".recharts-bar-rectangle path",
          ),
        ]
          .map((p) => {
            const b = p.getBBox();
            return [b.x, b.x + b.width];
          })
          .sort((a, b) => a[0] - b[0]);
        const sc = rects
          .map((r) => [r.x, r.x + r.w])
          .sort((a, b) => a[0] - b[0]);
        let worst = 0;
        dom.forEach((d, i) => {
          worst = Math.max(
            worst,
            Math.abs(d[0] - sc[i][0]),
            Math.abs(d[1] - sc[i][1]),
          );
        });
        if (worst > 0.6)
          out.push(
            `nC${nC} nS${nS} w${width} worst ${worst.toFixed(2)} dom ${JSON.stringify(dom.slice(0, nS + 1).map((x) => x.map((v) => +v.toFixed(1))))} scene ${JSON.stringify(sc.slice(0, nS + 1))}`,
          );
        root.unmount();
        host.remove();
      }
  expect(out).toEqual([]);
});
