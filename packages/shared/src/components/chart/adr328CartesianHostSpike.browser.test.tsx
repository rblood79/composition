/**
 * ADR-328 G0 — 직교 scene host 시제품 (사용자 결정 2 의 판정 근거). 레이어 없는 bar · line · area 를 두 host 로 그린다:
 * 지금의 Recharts 컨테이너 (`RechartsChart` → `SeriesRechartsChart`) 와 scene host (`FamilySceneHost` — family 종류가 쓰는
 * 것, 같은 `computeChartScene` 의 scene 을 그대로 그린다). 차이 목록:
 *
 * 1. 좌표 — 막대 상자 · 선 · 면의 상자 · 눈금 글자가 같다 (0.6px — 기존 막대 parity 한계).
 * 2. hover — 두 host 모두 scene 의 대상 (`[data-chart-targets]`, ADR-327) 으로 가리킨다. 같은 자리에서 같은 툴팁 제목.
 * 3. 접근성 표면 — 두 host 모두 그림에 `aria-label`, 대상 영역이 focus 를 받는다.
 * 4. 진입 animation — Recharts 는 표식마다, scene host 는 그림 층의 opacity 전환 하나 (본문 Consequences).
 * 5. 범주 창 — scene 은 창 시작을 받는다 (창 40 → 첫 범주 c40). scene host 에는 Slider 가 없다 (Phase 3 가 더한다 — F20).
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { FamilySceneHost } from "./FamilySceneHost";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

const roots: Root[] = [];
const hosts: HTMLDivElement[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) root.unmount();
  for (const host of hosts.splice(0)) host.remove();
});

const SIZE = { width: 480, height: 320 };
const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 12 },
  { category: "Mon", series: "b", value: 30 },
  { category: "Tue", series: "a", value: 25 },
  { category: "Tue", series: "b", value: 8 },
  { category: "Wed", series: "a", value: 41 },
  { category: "Wed", series: "b", value: 17 },
  { category: "Thu", series: "a", value: 6 },
  { category: "Thu", series: "b", value: 22 },
];

const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    dimension: "category",
    metric: "value",
    color: "series",
    showLegend: false,
    showTooltip: true,
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;

function mount(node: React.ReactElement): HTMLDivElement {
  const host = document.createElement("div");
  host.style.cssText = `position:relative;width:${SIZE.width}px;height:${SIZE.height}px`;
  document.body.append(host);
  const root = createRoot(host);
  root.render(node);
  roots.push(root);
  hosts.push(host);
  return host;
}

function both(props: ChartProps, rows: readonly ChartRow[] = ROWS) {
  const recharts = mount(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={props}
      rows={rows}
      size={SIZE}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
    />,
  );
  const scene = mount(
    <FamilySceneHost
      props={props}
      rows={rows}
      size={SIZE}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
      familyEpoch={0}
      reducedMotion={false}
    />,
  );
  return { recharts, scene };
}

type Box = { x: number; y: number; w: number; h: number };
const order = (a: Box, b: Box) => a.x - b.x || a.y - b.y;
const boxes = (host: HTMLElement, selector: string): Box[] =>
  [...host.querySelectorAll<SVGGraphicsElement>(selector)]
    .map((el) => {
      const b = el.getBBox();
      return { x: b.x, y: b.y, w: b.width, h: b.height };
    })
    .filter((b) => b.w > 0 && b.h > 0)
    .sort(order);

function expectSameBoxes(a: Box[], b: Box[]) {
  expect(a.length).toBeGreaterThan(0);
  expect(b).toHaveLength(a.length);
  const off = a.filter((box, i) => {
    const other = b[i]!;
    return (
      Math.abs(box.x - other.x) > 0.6 ||
      Math.abs(box.y - other.y) > 0.6 ||
      Math.abs(box.w - other.w) > 0.6 ||
      Math.abs(box.h - other.h) > 0.6
    );
  });
  expect(off).toEqual([]);
}

const SCENE_BARS = "[data-chart-family] path[fill^='url(#chart-fill']";

const ticks = (host: HTMLElement, selector: string) =>
  [...host.querySelectorAll(selector)].map((n) => n.textContent).sort();

describe("ADR-328 G0 — 레이어 없는 직교 Chart: Recharts host ↔ scene host", () => {
  it("bar — 막대 상자 · 눈금 글자가 같다", async () => {
    const { recharts, scene } = both(P({ chartType: "bar" }));
    await vi.waitFor(() =>
      expect(
        recharts.querySelectorAll(".recharts-bar-rectangle").length,
      ).toBeGreaterThan(0),
    );
    expectSameBoxes(
      boxes(
        recharts,
        ".recharts-bar-rectangle path, .recharts-bar-rectangle rect",
      ),
      // scene host 의 막대 = gradient 칠 path (`GradientRect`).
      boxes(scene, SCENE_BARS),
    );
    expect(ticks(scene, "[data-chart-family] text")).toEqual(
      ticks(recharts, "[data-chart-decoration] text"),
    );
  });

  it("line — 시리즈 선의 상자가 같다", async () => {
    const { recharts, scene } = both(P({ chartType: "line" }));
    await vi.waitFor(() =>
      expect(recharts.querySelectorAll(".recharts-line-curve")).toHaveLength(2),
    );
    expectSameBoxes(
      boxes(recharts, ".recharts-line-curve"),
      // scene 의 시리즈 선 = 채우지 않고 시리즈 색으로 그은 path.
      boxes(scene, "[data-chart-family] path[fill='none']").slice(0, 2),
    );
  });

  it("area — 면의 상자가 같다", async () => {
    const { recharts, scene } = both(P({ chartType: "area" }));
    await vi.waitFor(() =>
      expect(recharts.querySelectorAll(".recharts-area-area")).toHaveLength(2),
    );
    const sceneAreas = [
      ...scene.querySelectorAll<SVGGraphicsElement>("[data-chart-family] path"),
    ]
      .filter((el) => (el.getAttribute("fill") ?? "none") !== "none")
      .map((el) => {
        const b = el.getBBox();
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      })
      .sort(order);
    expectSameBoxes(boxes(recharts, ".recharts-area-area"), sceneAreas);
  });

  it("hover · 접근성 표면 — 두 host 모두 scene 대상 영역 · aria-label · 같은 툴팁 제목", async () => {
    const { recharts, scene } = both(P({ chartType: "bar" }));
    await vi.waitFor(() =>
      expect(recharts.querySelector("[data-chart-targets]")).not.toBeNull(),
    );
    const titles: string[] = [];
    for (const host of [recharts, scene]) {
      const area = host.querySelector<HTMLElement>("[data-chart-targets]")!;
      expect(area.getAttribute("aria-label")).toBe("t");
      expect(area.tabIndex).toBe(0);
      const rect = area.getBoundingClientRect();
      area.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          clientX: rect.left + SIZE.width * 0.6,
          clientY: rect.top + SIZE.height * 0.5,
        }),
      );
      await vi.waitFor(() =>
        expect(host.querySelector(".react-aria-Chart-tooltip")).not.toBeNull(),
      );
      titles.push(
        host.querySelector(".react-aria-Chart-tooltip")!.textContent ?? "",
      );
    }
    expect(titles[1]).toBe(titles[0]);
  });

  it("진입 animation — scene host 는 그림 층의 opacity 전환 하나", async () => {
    const { scene } = both(P({ chartType: "bar", isAnimationActive: true }));
    await vi.waitFor(() =>
      expect(scene.querySelector("[data-chart-family]")).not.toBeNull(),
    );
    const layer = scene.querySelector<SVGGElement>("[data-chart-family]")!;
    await vi.waitFor(() => expect(layer.getAnimations()).toHaveLength(1));
    const bars = [...layer.querySelectorAll(SCENE_BARS)];
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.filter((bar) => bar.getAnimations().length > 0)).toEqual([]);
  });

  it("범주 창 — scene 은 창 시작을 받는다 (창 40 → 첫 범주 c40), scene host 에는 Slider 가 아직 없다", async () => {
    const rows = Array.from({ length: 120 }, (_, i) => ({
      category: `c${i}`,
      value: (i % 11) + 1,
    }));
    const props = P({ chartType: "bar", color: undefined });
    const narrow = { width: 400, height: 300 };
    const first = (start: number) => {
      const s = computeChartScene(props, rows, narrow, CHART_DEFAULT_METRICS, {
        windowStart: start,
      });
      const x = s.axes.find((axis) => axis.axis === "x")!;
      return [x.ticks[0]!.text, s.windowTrack !== undefined];
    };
    expect(first(0)).toEqual(["c0", true]);
    expect(first(40)).toEqual(["c40", true]);
    const { recharts, scene } = both(props, rows);
    await vi.waitFor(() =>
      expect(recharts.querySelectorAll(".react-aria-SliderThumb").length).toBe(
        2,
      ),
    );
    expect(scene.querySelectorAll(".react-aria-SliderThumb")).toHaveLength(0);
  });
});
