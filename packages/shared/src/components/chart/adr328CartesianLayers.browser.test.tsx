/**
 * ADR-328 Phase 3 (G3) — 직교 묶음의 DOM 경로. 레이어가 있는 bar · line · area · scatter 는 scene host 가 그린다 (Canvas
 * `chart_scene` 과 같은 scene — HC2): `Chart` → family chunk 로드 (`chartFamilyNeeded`) → `computeChartScene` →
 * `FamilySceneHost`. 레이어 없는 Chart 는 지금의 Recharts host 그대로다 (HC1).
 *
 * 1. 경로 — 레이어가 있으면 scene host, 없으면 (없음 · 빈 배열) Recharts host.
 * 2. 그림 — scene 의 표식 수 · 레이어 점 · 둘째 값 축 · 범례.
 * 3. hover — 점 위는 그 점, 점 밖은 범주 (base → 범주 레이어 줄).
 * 4. 창 — Slider 를 끝까지 옮기면 base 와 레이어가 마지막 범주를 같이 그린다 (리뷰 h4).
 * 5. 선택 — 점 · base 막대를 누르면 §6.2 의 key 를 쓰고, 다시 읽으면 그 표식만 제 색이다.
 */
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  CHART_DEFAULT_PROPS,
  chartDotRing,
  computeChartScene,
  getChartDescriptor,
  loadChartFamily,
  resolveChartMetrics,
  type ChartLayer,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type PathMark,
} from "@composition/rendering";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";
import { Chart } from "../Chart";

/**
 * DOM host 는 rule 의 `chart` 채널로 metrics 를 만든다 — 기대 scene 도 같은 값으로 (ADR-352 Phase 1: 산점도 점의
 * 고리 `pointRing` 은 rule 에만 있다. 기본 metrics 로 만들면 레이어 점의 path 가 DOM 과 갈린다).
 */
const METRICS = resolveChartMetrics(resolveComponentRule("Chart")?.chart);
/** 점 하나가 내는 subpath 수 — 점 1 + 고리 (바깥 원 · 안쪽 원) 2. */
const SUBPATHS_PER_DOT = chartDotRing(METRICS) ? 3 : 1;

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const SIZE = { width: 480, height: 320 };
const ROWS: ChartRow[] = [
  { id: "r0", month: "A", sales: 10, plan: 40, rate: 0.2 },
  { id: "r1", month: "B", sales: 20, plan: 30, rate: 0.5 },
  { id: "r2", month: "C", sales: 30, plan: 20, rate: 0.9 },
  { id: "r3", month: "D", sales: 40, plan: 10, rate: 0.4 },
];
const POINT: ChartLayer = {
  id: "L1",
  type: "scatter",
  value: "plan",
  label: "Plan",
  dotRadius: 5,
};
const LINE: ChartLayer = {
  id: "L2",
  type: "line",
  value: "rate",
  label: "Rate",
  axis: "secondary",
};

function draw(props: Record<string, unknown> = {}, rows = ROWS) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      chartType="bar"
      dimension="month"
      metric="sales"
      showLegend
      showTooltip
      isAnimationActive={false}
      layers={[POINT, LINE]}
      {...(props as object)}
      data={rows}
      style={{ width: SIZE.width, height: SIZE.height }}
    />,
  );
}
const layer = () => host!.querySelector<SVGGElement>("[data-chart-family]");
const ready = () => vi.waitFor(() => expect(layer()).not.toBeNull());
/**
 * 점 표식 — scene 은 칠이 같은 점을 path 하나로 낸다 (`buildDotMarks`). DOM 의 path 를 scene 표식의 `d` 로 찾는다.
 * `series` = 칠 자리 (레이어 색 1 · 선택 밖 −1).
 */
const dotMarks = (scene: ChartScene, series: number) =>
  scene.marks.filter(
    (m): m is PathMark =>
      m.kind === "path" && m.fillSeries === series && / A /i.test(m.d),
  );
const drawn = (mark: PathMark) =>
  [...host!.querySelectorAll<SVGPathElement>("[data-chart-family] path")].find(
    (el) => el.getAttribute("d") === mark.d,
  );
const circles = (mark: PathMark) =>
  (mark.d.match(/M/g) ?? []).length / SUBPATHS_PER_DOT;
const texts = () =>
  [...host!.querySelectorAll("[data-chart-family] text")].map(
    (t) => t.textContent,
  );
const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;
const sceneOf = (
  props: Record<string, unknown>,
  rows = ROWS,
  view: Parameters<typeof computeChartScene>[4] = {},
) =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("bar").defaults,
      chartType: "bar",
      dimension: "month",
      metric: "sales",
      showLegend: true,
      showTooltip: true,
      layers: [POINT, LINE],
      ...props,
    } as ChartProps,
    rows,
    SIZE,
    METRICS,
    { windowControl: true, ...view },
  );
const settled = (scene: ChartScene) =>
  vi.waitFor(() =>
    expect(Number(layer()?.dataset.chartMarkCount)).toBe(scene.marks.length),
  );

async function tooltipAt(x: number, y: number): Promise<string> {
  const rect = surface().getBoundingClientRect();
  surface().dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      clientX: rect.left + x,
      clientY: rect.top + y,
    }),
  );
  await vi.waitFor(() =>
    expect(host!.querySelector(".react-aria-Chart-tooltip")).not.toBeNull(),
  );
  return host!.querySelector(".react-aria-Chart-tooltip")!.textContent ?? "";
}
function press(x: number, y: number) {
  const rect = surface().getBoundingClientRect();
  const init = {
    bubbles: true,
    clientX: rect.left + x,
    clientY: rect.top + y,
    pointerType: "mouse",
    isPrimary: true,
    button: 0,
  };
  flushSync(() =>
    surface().dispatchEvent(new PointerEvent("pointerdown", init)),
  );
  flushSync(() => surface().dispatchEvent(new PointerEvent("pointerup", init)));
}

describe("ADR-328 G3 — 경로 (scene host ↔ Recharts host)", () => {
  it("레이어가 있는 막대 — scene host 가 Canvas 와 같은 scene 을 그린다 (표식 수 · 점 4 · 둘째 값 축 · 범례)", async () => {
    draw();
    await ready();
    const scene = sceneOf({});
    await settled(scene);
    expect(layer()!.dataset.chartFamily).toBe("bar");
    const [points] = dotMarks(scene, 1);
    expect(circles(points!)).toBe(4);
    expect(drawn(points!)).toBeDefined();
    // 둘째 값 축의 눈금 글자 (0 ~ 0.9) 와 범례의 레이어 항목.
    expect(texts()).toContain("0.9");
    expect(texts()).toContain("Plan");
    expect(texts()).toContain("Rate");
    expect(host!.querySelector("[layers]")).toBeNull();
  });

  it.each([
    ["없음", undefined],
    ["빈 배열", []],
  ])(
    "HC1 — 레이어 %s: 지금의 Recharts host 그대로 (scene host 가 아니다)",
    async (_name, layers) => {
      draw({ layers });
      await vi.waitFor(() =>
        expect(host!.querySelector(".recharts-wrapper")).not.toBeNull(),
      );
      await vi.waitFor(() =>
        expect(
          host!.querySelectorAll(".recharts-bar-rectangle").length,
        ).toBeGreaterThan(0),
      );
      expect(layer()).toBeNull();
    },
  );

  it("레이어를 더하고 빼면 host 가 바뀐다 (같은 Chart)", async () => {
    draw({ layers: undefined });
    await vi.waitFor(() =>
      expect(host!.querySelector(".recharts-bar-rectangle")).not.toBeNull(),
    );
    draw();
    await ready();
    await settled(sceneOf({}));
    draw({ layers: undefined });
    await vi.waitFor(() => expect(layer()).toBeNull());
    await vi.waitFor(() =>
      expect(host!.querySelector(".recharts-bar-rectangle")).not.toBeNull(),
    );
  });
});

describe("ADR-328 G3 — hover · 창 · 선택", () => {
  it("hover — 점 위는 그 점 (레이어 이름 · 값), 점 밖 띠는 범주 (base → 범주 레이어)", async () => {
    draw();
    await ready();
    const scene = sceneOf({});
    await settled(scene);
    const dot = scene.targets!.find((t) => t.id === "L1:pt-0");
    const on = await tooltipAt(dot!.x, dot!.y);
    expect(on).toContain("Plan");
    expect(on).toContain("40");
    expect(on).not.toContain("Rate");
    await vi.waitFor(async () => {
      const off = await tooltipAt(dot!.x, dot!.y + 40);
      expect(off).toContain("Rate");
      expect(off).toContain("0.2");
      expect(off).not.toContain("Plan");
    });
  });

  it("창 — Slider (scene 이 잡은 자리) 를 끝까지 옮기면 base 와 레이어가 마지막 범주를 같이 그린다", async () => {
    const rows: ChartRow[] = Array.from({ length: 200 }, (_, k) => ({
      id: `r${k}`,
      month: `c${k}`,
      sales: 10 + (k % 7),
      plan: 5 + (k % 5),
    }));
    const props = { budgetOverflow: "window", layers: [POINT] };
    draw(props, rows);
    await ready();
    const scene = sceneOf(props, rows);
    // 비활성 트랙 표식은 그리지 않는다 — 같은 자리에 Slider.
    await settled(scene);
    expect(circles(dotMarks(scene, 1)[0]!)).toBe(scene.windowRange!.end);
    expect(drawn(dotMarks(scene, 1)[0]!)).toBeDefined();
    const track = host!.querySelector<HTMLElement>(".react-aria-Slider")!;
    const box = track.parentElement!.getBoundingClientRect();
    const origin = host!
      .querySelector(".react-aria-Chart")!
      .getBoundingClientRect();
    expect(
      Math.abs(box.left - origin.left - scene.windowTrack!.x),
    ).toBeLessThan(1);
    expect(Math.abs(box.width - scene.windowTrack!.w)).toBeLessThan(1);
    expect(texts()).toContain("c0");
    const [start, end] = [
      ...host!.querySelectorAll<HTMLInputElement>(
        ".react-aria-SliderThumb input",
      ),
    ];
    expect(end!.max).toBe("200");
    // 시작 thumb 의 End = 끝 thumb 자리까지 — 최소 창이 끝을 밀어 창이 한 폭씩 옮겨 간다 (ADR-216). 끝에 닿을 때까지.
    start!.focus();
    for (let k = 0; k < 6; k++) {
      const before = start!.value;
      await userEvent.keyboard("{End}");
      await vi
        .waitFor(() => expect(start!.value).not.toBe(before), { timeout: 400 })
        .catch(() => undefined);
    }
    await vi.waitFor(() => expect(texts()).not.toContain("c0"));
    const last = sceneOf(props, rows, { windowStart: 200, windowEnd: 200 });
    expect(last.windowRange!.end).toBe(200);
    const points = last.targets!.filter((t) => t.layer === "L1");
    expect(points.at(-1)!.title).toBe("c199");
    // 그린 점 = 마지막 창의 scene 의 점 (같은 path).
    await vi.waitFor(() => expect(drawn(dotMarks(last, 1)[0]!)).toBeDefined());
    expect(circles(dotMarks(last, 1)[0]!)).toBe(points.length);
    // base 막대의 마지막 범주도 같은 칸.
    const band = last.targets!.filter((t) => t.id.startsWith("band-")).at(-1)!;
    expect(band.title).toBe("c199");
    expect(Math.abs(band.x - points.at(-1)!.x)).toBeLessThan(0.1);
  });

  it('선택 — 점을 누르면 [행 key, ["layer", id]], 막대를 누르면 기존 key · 다시 읽은 칠은 그 표식만', async () => {
    const changes: string[][] = [];
    draw({
      layers: [POINT],
      selectionMode: "single",
      onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
    });
    await ready();
    const base = { layers: [POINT], selectionMode: "single" };
    const scene = sceneOf(base);
    await settled(scene);
    const point = scene.targets!.find((t) => t.id === "L1:pt-1")!;
    press(point.x, point.y);
    await vi.waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]).toEqual([JSON.stringify(["r1", ["layer", "L1"]])]);
    // 고른 점만 제 색 — 나머지 점 셋은 neutral (Canvas 가 `defaultSelectedKeys` 로 그리는 scene 과 같은 path · 칠).
    const picked = sceneOf(base, ROWS, { selectedKeys: changes[0]! });
    expect(circles(dotMarks(picked, 1)[0]!)).toBe(1);
    expect(circles(dotMarks(picked, -1)[0]!)).toBe(3);
    await vi.waitFor(() =>
      expect(drawn(dotMarks(picked, 1)[0]!)).toBeDefined(),
    );
    expect(drawn(dotMarks(picked, 1)[0]!)!.getAttribute("fill")).toContain(
      "--chart-series-2",
    );
    expect(drawn(dotMarks(picked, -1)[0]!)!.getAttribute("fill")).toContain(
      "--chart-others",
    );
    // base 막대 (범주 C — 점 밖) 를 누르면 327 의 key.
    const band = scene.targets!.find((t) => t.id === "band-2")!;
    press(band.x, scene.plot.y + scene.plot.h - 6);
    await vi.waitFor(() => expect(changes).toHaveLength(2));
    expect(changes[1]).toEqual([JSON.stringify(["C"])]);
    const bar = sceneOf(base, ROWS, { selectedKeys: changes[1]! });
    expect(dotMarks(bar, 1)).toEqual([]);
    await vi.waitFor(() => expect(drawn(dotMarks(bar, -1)[0]!)).toBeDefined());
  });

  it("원본 행 key (Table 행 선택) 를 읽으면 그 행의 점이 제 색이다", async () => {
    draw({
      layers: [POINT],
      selectionMode: "single",
      selectedKeys: ["r2"],
    });
    await ready();
    const scene = sceneOf({ layers: [POINT], selectionMode: "single" }, ROWS, {
      selectedKeys: ["r2"],
    });
    const [own] = dotMarks(scene, 1);
    expect(circles(own!)).toBe(1);
    await vi.waitFor(() => expect(drawn(own!)).toBeDefined());
    expect(drawn(own!)!.getAttribute("fill")).not.toContain("--chart-others");
    // 보조기기도 같은 판정 — 그 점의 option 이 고른 것 (key 는 [행, ["layer", id]] 이지만 원본 행 key 로 골랐다).
    const options = [
      ...host!.querySelectorAll('[role="option"][aria-selected="true"]'),
    ];
    expect(options).toHaveLength(1);
    expect(options[0]!.textContent).toContain("Plan");
  });
});

describe("ADR-328 G3 판독 수리 (2026-12-03)", () => {
  it("원본 행 key 로 고른 점을 다시 누르면 그 행 key 가 빠진다 (multiple — 되풀이해 쌓이지 않는다)", async () => {
    const changes: string[][] = [];
    draw({
      layers: [POINT],
      selectionMode: "multiple",
      selectedKeys: ["r1", "r3"],
      onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
    });
    await ready();
    const scene = sceneOf(
      { layers: [POINT], selectionMode: "multiple" },
      ROWS,
      { selectedKeys: ["r1", "r3"] },
    );
    await settled(scene);
    const point = scene.targets!.find((t) => t.id === "L1:pt-1")!;
    press(point.x, point.y);
    await vi.waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]).toEqual(["r3"]);
  });

  it("single — 원본 행 key 로 고른 점을 누르면 한 번에 해제된다", async () => {
    const changes: string[][] = [];
    draw({
      layers: [POINT],
      selectionMode: "single",
      selectedKeys: ["r1"],
      onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
    });
    await ready();
    const scene = sceneOf({ layers: [POINT], selectionMode: "single" }, ROWS, {
      selectedKeys: ["r1"],
    });
    await settled(scene);
    const point = scene.targets!.find((t) => t.id === "L1:pt-1")!;
    press(point.x, point.y);
    await vi.waitFor(() => expect(changes).toHaveLength(1));
    expect(changes[0]).toEqual([]);
  });
});

describe("ADR-328 G3 — family chunk 로드", () => {
  it("chunk 가 이미 있어도 · 없어도 같은 그림에 닿는다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    draw({
      chartType: "line",
      layers: [{ id: "L1", type: "bar", value: "plan" }],
    });
    await ready();
    expect(layer()!.dataset.chartFamily).toBe("line");
    await vi.waitFor(() =>
      expect(Number(layer()!.dataset.chartMarkCount)).toBeGreaterThan(4),
    );
  });
});
