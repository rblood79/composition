/**
 * gauge 가운데 숫자 세기 (사용자 결정 2026-11-30 — reaviz 대조 7차 3번 `Count`).
 *
 * - 진입 animation 이 켜져 있으면 최솟값에서 값까지 같은 숫자 형식으로 세어 올리고 마지막 글자로 끝난다
 * - animation 이 꺼져 있으면 처음부터 마지막 글자
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { createChartInitialProps } from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

function mount(animate: boolean) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...createChartInitialProps("gauge")}
      metric="value"
      data={[{ value: 73 }]}
      isAnimationActive={animate}
      animationBegin={0}
      animationDuration={800}
      style={{ width: 360, height: 260 }}
    />,
  );
}

const valueText = () =>
  host.querySelector<SVGTextElement>("text[data-chart-count-to]");

it("animation 이 켜져 있으면 세어 올린 뒤 마지막 글자로 끝난다", async () => {
  mount(true);
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  const to = Number(valueText()!.getAttribute("data-chart-count-to"));
  expect(to).toBeGreaterThan(0);
  // 세는 중 — 마지막 값보다 작은 수가 보인다.
  const seen: number[] = [];
  await vi.waitFor(
    () => {
      seen.push(Number(valueText()!.textContent?.replace(/[^\d.-]/g, "")));
      expect(seen.some((v) => v < to)).toBe(true);
    },
    { interval: 16, timeout: 1000 },
  );
  // 끝 — 마지막 값 그대로.
  await vi.waitFor(() => expect(valueText()!.textContent).toBe(String(to)), {
    timeout: 2000,
  });
  // 세는 동안의 값은 올라가기만 한다.
  const counted = seen.filter((v) => Number.isFinite(v));
  expect(counted).toEqual([...counted].sort((a, b) => a - b));
});

it("animation 이 꺼져 있으면 처음부터 마지막 글자", async () => {
  mount(false);
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  const to = valueText()!.getAttribute("data-chart-count-to");
  expect(valueText()!.textContent).toBe(to);
  await new Promise((r) => setTimeout(r, 100));
  expect(valueText()!.textContent).toBe(to);
});

function render(props: { animate: boolean; value: number }) {
  root.render(
    <Chart
      {...createChartInitialProps("gauge")}
      metric="value"
      data={[{ value: props.value }]}
      isAnimationActive={props.animate}
      animationBegin={0}
      animationDuration={3000}
      style={{ width: 360, height: 260 }}
    />,
  );
}

it("세는 중 animation 을 끄면 바로 마지막 글자로 멈추고 다시 움직이지 않는다 (Codex 판독)", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render({ animate: true, value: 73 });
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  await vi.waitFor(
    () => expect(Number(valueText()!.textContent)).toBeLessThan(73),
    { interval: 16 },
  );
  render({ animate: false, value: 73 });
  await vi.waitFor(() => expect(valueText()!.textContent).toBe("73"), {
    timeout: 300,
  });
  const seen: string[] = [];
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 50));
    seen.push(valueText()!.textContent ?? "");
  }
  expect(new Set(seen)).toEqual(new Set(["73"]));
});

it("세는 중 값이 바뀌면 새 값으로 끝난다 — 처음 본 옛 숫자로 돌아가지 않는다 (Codex 판독)", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render({ animate: true, value: 73 });
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  await vi.waitFor(
    () => expect(Number(valueText()!.textContent)).toBeLessThan(73),
    { interval: 16 },
  );
  render({ animate: true, value: 41 });
  await vi.waitFor(() => expect(valueText()!.textContent).toBe("41"), {
    timeout: 5000,
  });
  await new Promise((r) => setTimeout(r, 300));
  expect(valueText()!.textContent).toBe("41");
});

// family 진입 fade (3차 「진입 animation」) — 그림이 붙은 뒤 한 번 (2026-11-30 확인: gauge 는 한 번도 돌지 않았다 —
//   Recharts 가 그림 층을 FamilySceneHost 의 effect 뒤 commit 에 붙여 effect 가 빈 ref 를 보고 끝났다).
it("진입 animation 이 켜져 있으면 그림이 붙은 뒤 fade 가 한 번 돈다 · 꺼져 있으면 돌지 않는다", async () => {
  const calls: { children: number; keyframes: string }[] = [];
  const orig = Element.prototype.animate;
  Element.prototype.animate = function (
    this: Element,
    ...args: Parameters<Element["animate"]>
  ) {
    if (this.hasAttribute("data-chart-family"))
      calls.push({
        children: this.childElementCount,
        keyframes: JSON.stringify(args[0]),
      });
    return orig.apply(this, args);
  };
  try {
    mount(true);
    await vi.waitFor(() => expect(valueText()).toBeTruthy());
    await new Promise((r) => setTimeout(r, 300));
    expect(calls).toHaveLength(1);
    expect(calls[0].keyframes).toContain("opacity");
    // 빈 장면이 아니라 gauge 그림 (호 · 숫자 · 끝 글자) 에 걸린다.
    expect(calls[0].children).toBeGreaterThan(2);
    root.unmount();
    host.remove();
    calls.length = 0;
    mount(false);
    await vi.waitFor(() => expect(valueText()).toBeTruthy());
    await new Promise((r) => setTimeout(r, 300));
    expect(calls).toHaveLength(0);
  } finally {
    Element.prototype.animate = orig;
  }
});

// fade 중 다시 그리기 (방향키 · 포인터로 가리키기) — 그림 층이 새로 붙어 fade 가 끊기고 바로 불투명해졌다 (Codex 판독).
it("fade 중 방향키로 가리켜도 그림 층이 그대로이고 fade 가 이어진다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...createChartInitialProps("gauge")}
      metric="value"
      data={[{ value: 73 }]}
      showTooltip
      isAnimationActive
      animationBegin={0}
      animationDuration={3000}
      style={{ width: 360, height: 260 }}
    />,
  );
  await vi.waitFor(() =>
    expect(
      host.querySelector("g[data-chart-family]")?.getAnimations().length,
    ).toBe(1),
  );
  const layer = host.querySelector<SVGGElement>("g[data-chart-family]")!;
  const targets = host.querySelector<HTMLElement>("[data-chart-targets]")!;
  expect(targets).toBeTruthy();
  targets.focus();
  await userEvent.keyboard("{ArrowRight}");
  await new Promise((r) => setTimeout(r, 100));
  const after = host.querySelector<SVGGElement>("g[data-chart-family]")!;
  expect(after).toBe(layer);
  expect(after.getAnimations()).toHaveLength(1);
  expect(Number(getComputedStyle(after).opacity)).toBeLessThan(1);
});

// fade 중 animation 끄기 (「동작 줄이기」 도 같은 길 — `animate` 가 false) — 걸린 fade 를 바로 멈춘다 (Codex 판독).
it("fade 중 animation 을 끄면 fade 가 바로 멈추고 그림이 불투명하다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render({ animate: true, value: 73 });
  await vi.waitFor(() =>
    expect(
      host.querySelector("g[data-chart-family]")?.getAnimations().length,
    ).toBe(1),
  );
  render({ animate: false, value: 73 });
  await vi.waitFor(
    () => {
      const layer = host.querySelector<SVGGElement>("g[data-chart-family]")!;
      expect(layer.getAnimations()).toHaveLength(0);
      expect(getComputedStyle(layer).opacity).toBe("1");
    },
    { timeout: 300 },
  );
});

// 같은 family 안 종류 변경 (gauge → bullet — 그림 층이 그대로) 뒤 끄기 — 옛 fade 도 남지 않는다 (Codex 판독).
it("fade 중 같은 family 종류로 바꾼 뒤 animation 을 끄면 fade 가 하나도 남지 않는다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const kpi = (chartType: "gauge" | "bullet", animate: boolean) => (
    <Chart
      {...createChartInitialProps(chartType)}
      chartType={chartType}
      dimension="kpi"
      metric="value"
      goalField="target"
      data={[{ kpi: "Sales", value: 73, target: 85 }]}
      isAnimationActive={animate}
      animationBegin={0}
      animationDuration={3000}
      style={{ width: 360, height: 260 }}
    />
  );
  root.render(kpi("gauge", true));
  await vi.waitFor(() =>
    expect(
      host.querySelector("g[data-chart-family]")?.getAnimations().length,
    ).toBe(1),
  );
  root.render(kpi("bullet", true));
  await vi.waitFor(() =>
    expect(
      host
        .querySelector("g[data-chart-family]")
        ?.getAttribute("data-chart-family"),
    ).toBe("bullet"),
  );
  // 종류가 바뀌어도 진입 fade 는 하나 — 옛 것을 남기지 않는다.
  await vi.waitFor(() =>
    expect(
      host.querySelector("g[data-chart-family]")!.getAnimations().length,
    ).toBeLessThanOrEqual(1),
  );
  root.render(kpi("bullet", false));
  await vi.waitFor(
    () => {
      const layer = host.querySelector<SVGGElement>("g[data-chart-family]")!;
      expect(layer.getAnimations()).toHaveLength(0);
      expect(getComputedStyle(layer).opacity).toBe("1");
    },
    { timeout: 300 },
  );
});

// bullet 값 막대 자라기 (reaviz `Bar` — 8차 2번, 사용자 결정 2026-11-30) — 진입 fade 와 같은 시간에 왼쪽 끝부터.
it("bullet 값 막대는 진입 때 왼쪽 끝부터 자라고, animation 을 끄면 바로 다 자란 모양이다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const bullet = (animate: boolean) => (
    <Chart
      {...createChartInitialProps("bullet")}
      chartType="bullet"
      dimension="kpi"
      metric="value"
      goalField="target"
      data={[
        { kpi: "Sales", value: 73, target: 85 },
        { kpi: "Profit", value: 40, target: 30 },
      ]}
      isAnimationActive={animate}
      animationBegin={0}
      animationDuration={3000}
      style={{ width: 360, height: 200 }}
    />
  );
  root.render(bullet(true));
  const bars = () => [
    ...host.querySelectorAll<SVGElement>("[data-chart-grow='x']"),
  ];
  await vi.waitFor(() => {
    expect(bars()).toHaveLength(2);
    for (const bar of bars()) expect(bar.getAnimations()).toHaveLength(1);
  });
  // 자라는 중 — 화면 폭이 다 자란 폭보다 좁고, 기준점은 막대 왼쪽 끝 (왼쪽 끝 자리는 그대로).
  await new Promise((r) => setTimeout(r, 200));
  for (const bar of bars()) {
    const full = (bar as SVGGraphicsElement).getBBox();
    const shown = bar.getBoundingClientRect();
    const svg = bar.ownerSVGElement!.getBoundingClientRect();
    expect(shown.width).toBeLessThan(full.width * 0.9);
    expect(shown.left - svg.left).toBeCloseTo(full.x, 0);
  }
  root.render(bullet(false));
  await vi.waitFor(
    () => {
      for (const bar of bars()) {
        expect(bar.getAnimations()).toHaveLength(0);
        const full = (bar as SVGGraphicsElement).getBBox();
        expect(bar.getBoundingClientRect().width).toBeCloseTo(full.width, 0);
      }
    },
    { timeout: 300 },
  );
});
