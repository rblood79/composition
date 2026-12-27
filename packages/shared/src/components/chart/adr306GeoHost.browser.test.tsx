/**
 * Map (geo family — reaviz `Map`, 2026-12-01) — DOM host 가 scene 을 「복사만」 하는가. 외부 oracle = 브라우저가
 * 실제로 놓은 요소의 속성 · `getBoundingClientRect`. 같은 입력의 scene (`computeChartScene`) 과 mark 수 · 나라
 * path `d` · 표시점 자리 (≤ 0.5 px) 를 대조하고, 표시점 hover 가 그 도시의 툴팁을 여는지 본다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Chart } from "../Chart";
import { seriesVar } from "./svgDecorations";
import {
  CHART_DEFAULT_PROPS,
  computeChartScene,
  createChartInitialProps,
  loadChartFamily,
  resolveChartMetrics,
  type ChartFamily,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

let geo: ChartFamily;
beforeAll(async () => {
  geo = await loadChartFamily("geo");
});

const SIZES = [
  { width: 320, height: 240 },
  { width: 640, height: 360 },
];

function propsOf(extra: Partial<ChartProps> = {}): ChartProps {
  return {
    ...CHART_DEFAULT_PROPS,
    ...createChartInitialProps("map"),
    ...geo.sampleProps("map"),
    isAnimationActive: false,
    showTooltip: true,
    ...extra,
  } as ChartProps;
}

function mount(
  rows: ChartRow[],
  size: { width: number; height: number },
  extra: Partial<ChartProps> = {},
) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...(propsOf(extra) as object)}
      data={rows}
      style={{
        width: size.width,
        height: size.height,
        boxSizing: "border-box",
      }}
    />,
  );
}

function sceneNow(rows: ChartRow[], extra: Partial<ChartProps> = {}) {
  const el = host!.querySelector<HTMLElement>(".react-aria-Chart")!;
  const r = el.getBoundingClientRect();
  return computeChartScene(
    propsOf(extra),
    rows,
    { width: r.width, height: r.height },
    resolveChartMetrics(resolveComponentRule("Chart")?.chart),
  );
}

describe("Map DOM host = scene", () => {
  for (const size of SIZES)
    for (const projection of ["mercator", "naturalEarth"] as const)
      it(`${size.width}×${size.height} ${projection}`, async () => {
        const rows = [...geo.sample("map")];
        mount(rows, size, { projection });
        await vi.waitFor(
          () =>
            expect(host!.querySelector("[data-chart-family]")).not.toBeNull(),
          { timeout: 5000 },
        );
        const scene = sceneNow(rows, { projection });
        expect(scene.pending).toBeUndefined();
        const g = host!.querySelector<SVGGElement>("[data-chart-family]")!;
        expect(Number(g.dataset.chartMarkCount)).toBe(scene.marks.length);
        const origin = g.ownerSVGElement!.getBoundingClientRect();
        const paths = Array.from(g.children).filter(
          (el) => el.tagName === "path",
        ) as SVGPathElement[];
        // (표시점의 이름은 글자다 — ADR-352 Phase 6.)
        const drawn = scene.marks.filter((mark) => mark.kind === "path");
        expect(
          Array.from(g.querySelectorAll("text")).map((el) => el.textContent),
        ).toEqual(
          scene.marks.flatMap((mark) =>
            mark.kind === "text" ? [mark.text] : [],
          ),
        );
        expect(paths).toHaveLength(drawn.length);
        drawn.forEach((mark, i) => {
          expect(paths[i].getAttribute("d")).toBe(mark.d);
          if (i === 0) return;
          // 표시점 — 첫 팔레트 색 · 그 자리.
          expect(paths[i].getAttribute("fill")).toBe(seriesVar(0));
          const box = paths[i].getBoundingClientRect();
          expect(
            Math.abs(box.left - origin.left - mark.bbox.x),
          ).toBeLessThanOrEqual(0.5);
          expect(
            Math.abs(box.top - origin.top - mark.bbox.y),
          ).toBeLessThanOrEqual(0.5);
        });
      });

  it("표시점 hover — 그 도시 이름 툴팁", async () => {
    const rows = [...geo.sample("map")];
    mount(rows, SIZES[1]);
    await vi.waitFor(
      () => expect(host!.querySelector("[data-chart-targets]")).not.toBeNull(),
      { timeout: 5000 },
    );
    const target = (sceneNow(rows).targets ?? []).find(
      (t) => t.title === "Seoul",
    )!;
    const surface = host!.querySelector<HTMLElement>("[data-chart-targets]")!;
    const origin = surface.getBoundingClientRect();
    surface.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: origin.left + target.x,
        clientY: origin.top + target.y,
        bubbles: true,
      }),
    );
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-target]")!.textContent).toContain(
        "Seoul",
      ),
    );
  });
});
