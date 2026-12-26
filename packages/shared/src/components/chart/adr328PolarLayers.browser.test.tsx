/**
 * ADR-328 Phase 1 (G1) — 극좌표 레이어의 DOM 경로 (Q4 소비 경로): `layers` 가 `Chart` 컴포넌트 → 전달 목록
 * (`CHART_FAMILY_PROP_KEYS`) → `computeChartScene` → scene host 까지 닿는다. scene host 는 Canvas (`chart_scene`) 와 같은
 * scene 을 그린다 (HC2) — 여기서는 그 scene 의 레이어 표식 · 범례 · 숨김 · hit 이 DOM 에 나오는지 본다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  chartLayerIdentity,
  computeChartScene,
  getChartDescriptor,
  loadChartFamily,
  type ChartLayer,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import { Chart } from "../Chart";
import { FamilySceneHost } from "./FamilySceneHost";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const ROWS: ChartRow[] = [
  { id: "r0", month: "A", value: 4, target: 5 },
  { id: "r1", month: "B", value: 8, target: 3 },
  { id: "r2", month: "C", value: 6, target: 9 },
];
const LAYERS: ChartLayer[] = [
  {
    id: "L1",
    type: "radialScatter",
    value: "target",
    label: "Goal",
    dotRadius: 5,
  },
];

function draw(props: Record<string, unknown> = {}) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      chartType="radialArea"
      dimension="month"
      metric="value"
      showLegend
      showTooltip
      isAnimationActive={false}
      layers={LAYERS}
      {...(props as object)}
      data={ROWS}
      style={{ width: 400, height: 400 }}
    />,
  );
}

/** 레이어 점 (반지름 5 의 원 — 상자 10 × 10) 의 가운데 (SVG 좌표). */
const dots = () =>
  [...host!.querySelectorAll<SVGPathElement>("[data-chart-family] path")]
    .map((el) => el.getBBox())
    .filter(
      (b) => Math.abs(b.width - 10) < 0.1 && Math.abs(b.height - 10) < 0.1,
    )
    .map((b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 }));
const texts = () =>
  [...host!.querySelectorAll("[data-chart-family] text")].map(
    (t) => t.textContent,
  );

async function tooltipAt(x: number, y: number): Promise<string> {
  const area = host!.querySelector<HTMLElement>("[data-chart-targets]")!;
  const rect = area.getBoundingClientRect();
  area.dispatchEvent(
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

describe("ADR-328 G1 — radialArea + radialScatter 레이어 (DOM host)", () => {
  it("레이어 점 3 개 · 범례에 레이어 항목 · `layers` 는 DOM 속성으로 새지 않는다", async () => {
    draw();
    await vi.waitFor(() => expect(dots()).toHaveLength(3));
    expect(texts()).toContain("Goal");
    expect(host!.querySelector("[layers]")).toBeNull();
  });

  it("hover — 점 위는 그 점 (레이어 이름 · 값), 점 밖 부채꼴은 범주 (base 값)", async () => {
    draw();
    await vi.waitFor(() => expect(dots()).toHaveLength(3));
    // 범주 B (120°) 의 레이어 점 — 값 3.
    const [dot] = dots().sort((a, b) => b.x - a.x);
    const onDot = await tooltipAt(dot!.x, dot!.y);
    expect(onDot).toContain("Goal");
    expect(onDot).toContain("3");
    expect(onDot).not.toContain("Value");
    await vi.waitFor(async () => {
      const off = await tooltipAt(dot!.x + 12, dot!.y + 12);
      expect(off).toContain("Value");
      expect(off).not.toContain("Goal");
    });
  });

  it('숨긴 레이어 (`hiddenSeries` — `["layer", id]`) — 점이 없고 범례 항목은 남는다', async () => {
    draw({ hiddenSeries: [chartLayerIdentity("L1")] });
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-family]")).not.toBeNull(),
    );
    await vi.waitFor(() => expect(texts()).toContain("Goal"));
    expect(dots()).toHaveLength(0);
  });

  it("틀린 레이어 — 그 레이어만 빠지고 base 는 그린다", async () => {
    draw({ layers: [{ id: "x", type: "line", value: "target" }] });
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-family]")).not.toBeNull(),
    );
    await vi.waitFor(() => expect(texts()).toContain("A"));
    expect(dots()).toHaveLength(0);
    expect(texts()).not.toContain("Goal");
  });
});

describe("ADR-328 HC2 — scene host 가 그린 레이어 표식 = Canvas 가 읽는 scene", () => {
  it("레이어 점의 자리 — DOM 상자 가운데 = scene 대상 자리 (0.6 px)", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    const size = { width: 400, height: 400 };
    const props = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("radialColumn").defaults,
      chartType: "radialColumn",
      dimension: "month",
      metric: "value",
      showLegend: true,
      showTooltip: true,
      isAnimationActive: false,
      layers: LAYERS,
    } as ChartProps;
    const scene = computeChartScene(props, ROWS, size, CHART_DEFAULT_METRICS);
    const expected = scene
      .targets!.filter((t) => t.id.startsWith("L1:pt-"))
      .map((t) => ({ x: t.x, y: t.y }));
    expect(expected).toHaveLength(3);
    host = document.createElement("div");
    host.style.cssText = `position:relative;width:${size.width}px;height:${size.height}px`;
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <FamilySceneHost
        props={props}
        rows={ROWS}
        size={size}
        metrics={CHART_DEFAULT_METRICS}
        label="t"
        familyEpoch={0}
        reducedMotion
      />,
    );
    await vi.waitFor(() => expect(dots()).toHaveLength(3));
    const by = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      a.x - b.x || a.y - b.y;
    const drawn = dots().sort(by);
    expected.sort(by).forEach((point, i) => {
      expect(Math.abs(drawn[i]!.x - point.x)).toBeLessThan(0.6);
      expect(Math.abs(drawn[i]!.y - point.y)).toBeLessThan(0.6);
    });
  });
});
