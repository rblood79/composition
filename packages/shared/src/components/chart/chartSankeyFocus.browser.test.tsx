/**
 * sankey hover 흐리기 (사용자 2026-11-30 — reaviz `Sankey` 대조: 범례 없이 차트 자체를 가리키면 비슷하게 흐린다).
 *
 * - 노드를 가리키면 그 노드 + 이어진 흐름 + 이웃 노드 (· 그 노드 이름) 만 남고 나머지는 흐리다.
 * - 흐름을 가리키면 그 흐름 + 양 끝 노드만 남는다 — 흐름 띠 어디를 가리켜도 (가운데 점 둘레만이 아니다).
 * - 벗어나면 돌아온다. scene 의 `Mark.focus` 목록과 DOM 의 흐림 표시가 같다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import {
  CHART_DEFAULT_PROPS,
  computeChartScene,
  createChartInitialProps,
  loadChartFamily,
  resolveChartMetrics,
  type ChartFamily,
  type ChartProps,
  type ChartScene,
} from "@composition/rendering";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";
import { CHART_LEGEND_DIM_OPACITY } from "./svgDecorations";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

let family: ChartFamily;
beforeAll(async () => {
  family = await loadChartFamily("network");
});

function propsOf(showTooltip = true): ChartProps {
  return {
    ...CHART_DEFAULT_PROPS,
    ...createChartInitialProps("sankey"),
    ...family.sampleProps("sankey"),
    isAnimationActive: false,
    showTooltip,
  } as ChartProps;
}

async function mount(showTooltip = true): Promise<ChartScene> {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const rows = [...family.sample("sankey")];
  root.render(
    <Chart
      {...(propsOf(showTooltip) as object)}
      data={rows}
      style={{ width: 720, height: 420, boxSizing: "border-box" }}
    />,
  );
  await vi.waitFor(() =>
    expect(host!.querySelector("[data-chart-focus]")).toBeTruthy(),
  );
  const el = host.querySelector<HTMLElement>(".react-aria-Chart")!;
  const r = el.getBoundingClientRect();
  return computeChartScene(
    propsOf(showTooltip),
    rows,
    { width: r.width, height: r.height },
    resolveChartMetrics(resolveComponentRule("Chart")?.chart),
  );
}

const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;

/** scene 좌표 (차트 상자 기준) 에 포인터를 둔다. */
async function pointAt(x: number, y: number) {
  await userEvent.hover(surface(), { position: { x, y } });
}

/** 가리킨 대상의 `focus` 목록에 든 mark 만 남고 나머지는 흐리다 — 수와 실제 불투명도. */
async function expectFocus(scene: ChartScene, id: string) {
  const focusable = scene.marks.filter(
    (m) => m.kind !== "line" && m.focus !== undefined,
  );
  const kept = focusable.filter(
    (m) => m.kind !== "line" && m.focus!.includes(id),
  ).length;
  await vi.waitFor(() => {
    const all = host!.querySelectorAll("[data-chart-focus]");
    const dim = host!.querySelectorAll("[data-chart-dim]");
    expect(all.length).toBe(focusable.length);
    expect(all.length - dim.length).toBe(kept);
    expect(dim.length).toBeGreaterThan(0);
    for (const el of dim)
      expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(
        CHART_LEGEND_DIM_OPACITY,
        2,
      );
  });
}

async function expectRestored() {
  await userEvent.hover(host!.firstElementChild as HTMLElement, {
    position: { x: 1, y: 1 },
  });
  await userEvent.unhover(surface());
  await vi.waitFor(() => {
    expect(host!.querySelectorAll("[data-chart-dim]")).toHaveLength(0);
    for (const el of host!.querySelectorAll("[data-chart-focus]"))
      expect(Number(getComputedStyle(el).opacity)).toBe(1);
  });
}

it("노드를 가리키면 그 노드 · 이어진 흐름 · 이웃 노드 · 그 이름만 남는다", async () => {
  const scene = await mount();
  // 흐름이 가장 많이 이어진 노드 — 남는 것과 흐린 것이 둘 다 있다.
  const node = [...(scene.targets ?? [])]
    .filter((t) => t.id.startsWith("node-") && t.rect)
    .sort(
      (a, b) =>
        scene.marks.filter((m) => m.kind !== "line" && m.focus?.includes(b.id))
          .length -
        scene.marks.filter((m) => m.kind !== "line" && m.focus?.includes(a.id))
          .length,
    )[0]!;
  const rect = node.rect!;
  await pointAt(rect.x + rect.w / 2, rect.y + rect.h / 2);
  await expectFocus(scene, node.id);
  expect(host!.querySelector(`[data-chart-target="${node.id}"]`)).toBeTruthy();
  // 노드 자신 · 그 이름 글자는 남는다.
  const names = scene.marks.filter(
    (m) => m.kind === "text" && m.focus?.includes(node.id),
  );
  expect(names.length).toBeGreaterThan(0);
  await expectRestored();
});

it("흐름 띠의 시작 쪽 (가운데 점에서 먼 곳) 을 가리켜도 그 흐름 · 양 끝 노드만 남는다", async () => {
  const scene = await mount();
  // 가장 긴 흐름 — 시작 끝 바로 안쪽 (가운데 점 둘레 반지름 + 12 밖).
  const link = [...(scene.targets ?? [])]
    .filter((t) => t.id.startsWith("link-") && t.path)
    .map((t) => {
      const m = t.path!.match(/^M([\d.-]+),([\d.-]+)/)!;
      const z = t.path!.match(/ ([\d.-]+),([\d.-]+)Z$/)!;
      const x = Number(m[1]) + 3;
      const y = (Number(m[2]) + Number(z[2])) / 2;
      return { t, x, y, far: Math.hypot(t.x - x, t.y - y) - (t.r ?? 0) };
    })
    .sort((a, b) => b.far - a.far)[0]!;
  expect(link.far).toBeGreaterThan(12);
  await pointAt(link.x, link.y);
  await expectFocus(scene, link.t.id);
  expect(
    host!.querySelector(`[data-chart-target="${link.t.id}"]`),
  ).toBeTruthy();
  // 남는 그림 = 흐름 하나 + 양 끝 노드 사각형 둘 (+ 그 두 노드의 이름 · 값 글자).
  const kept = scene.marks.filter(
    (m) => m.kind !== "line" && m.focus?.includes(link.t.id),
  );
  expect(kept.filter((m) => m.kind === "path")).toHaveLength(1);
  expect(kept.filter((m) => m.kind === "rect")).toHaveLength(2);
  await expectRestored();
});

it("Show Tooltip 을 꺼도 hover · 방향키 흐리기는 남는다 (툴팁 상자만 없다)", async () => {
  const scene = await mount(false);
  const node = (scene.targets ?? []).find(
    (t) => t.id.startsWith("node-") && t.rect,
  )!;
  expect(node).toBeTruthy();
  const rect = node.rect!;
  await pointAt(rect.x + rect.w / 2, rect.y + rect.h / 2);
  await expectFocus(scene, node.id);
  expect(host!.querySelector("[data-chart-target]")).toBeNull();
  await expectRestored();
  // 방향키 — 첫 대상부터.
  surface().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expectFocus(scene, scene.targets![0].id);
  expect(host!.querySelector("[data-chart-target]")).toBeNull();
});

// 5단계 D5d — reaviz `SankeyNode` `opacity`: 쉬면 0.9, 가리킨 노드 (와 그 노드를 focus 에 둔 이웃 노드) 는 1.
it("노드 불투명도 — 쉬면 0.9, 가리키면 그 노드 1 (흐린 노드는 0.9 그대로)", async () => {
  const scene = await mount();
  const nodeRects = () => [
    ...host!.querySelectorAll<SVGRectElement>("rect[data-chart-focus]"),
  ];
  expect(nodeRects().length).toBeGreaterThan(3);
  for (const r of nodeRects())
    expect(r.getAttribute("fill-opacity")).toBe("0.9");
  const node = scene.targets!.find((t) => t.id.startsWith("node-") && t.rect)!;
  const rect = node.rect!;
  await pointAt(rect.x + rect.w / 2, rect.y + rect.h / 2);
  await vi.waitFor(() => {
    const hot = nodeRects().filter(
      (r) =>
        Math.abs(Number(r.getAttribute("x")) - rect.x) < 0.01 &&
        Math.abs(Number(r.getAttribute("y")) - rect.y) < 0.01,
    );
    expect(hot).toHaveLength(1);
    expect(hot[0].getAttribute("fill-opacity")).toBe("1");
    for (const r of nodeRects().filter((r) => r.hasAttribute("data-chart-dim")))
      expect(r.getAttribute("fill-opacity")).toBe("0.9");
  });
  await expectRestored();
  for (const r of nodeRects())
    expect(r.getAttribute("fill-opacity")).toBe("0.9");
});
