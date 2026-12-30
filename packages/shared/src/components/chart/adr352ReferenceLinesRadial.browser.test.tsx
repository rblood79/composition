/**
 * 참조 (shadcn.io) 와 같게 — 선 · 원형 갈래의 가리킴 (DOM): stream 은 가리킨 띠, bump 는 가리킨 선, radial 계열은 바늘과
 * 가운데 값. 새로 놓은 차트 그대로 그린다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  completeChartCreationProps,
  createChartInitialProps,
  type ChartType,
} from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

async function place(
  type: ChartType,
  patch: Record<string, unknown> = {},
  count = 1,
  palette?: string,
) {
  const props = await completeChartCreationProps(
    createChartInitialProps(type, palette) as unknown as Record<
      string,
      unknown
    >,
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...(props as object)}
      isAnimationActive={false}
      {...patch}
      style={{ width: 640, height: 360 }}
    />,
  );
  await vi.waitFor(() =>
    expect(
      host!.querySelectorAll("[data-chart-family] path").length,
    ).toBeGreaterThanOrEqual(count),
  );
}
const all = (selector: string) =>
  Array.from(host!.querySelectorAll<SVGGraphicsElement>(selector));
const opacity = (el: Element) => {
  let o = 1;
  for (let e: Element | null = el; e && e !== host; e = e.parentElement)
    o *= Number(getComputedStyle(e).opacity);
  return Math.round(o * 100) / 100;
};
const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;
const middle = (el: Element) => {
  const b = el.getBoundingClientRect();
  const o = surface().getBoundingClientRect();
  return { x: b.x - o.x + b.width / 2, y: b.y - o.y + b.height / 2 };
};
const hover = (position: { x: number; y: number }) =>
  userEvent.hover(surface(), { position });
const leave = () => userEvent.unhover(surface());

it("stream — 이름 위를 가리켜도 그 띠와 이름만 남고 (나머지 0.4), 안내선과 모든 계열의 툴팁이 있다", async () => {
  await place("stream", {}, 6);
  const name = all("[data-chart-family] text").find(
    (el) => el.textContent === "Drama",
  )!;
  const key = name.closest(".chart-key")!.getAttribute("class")!;
  await hover(middle(name));
  const marks = all(
    "[data-chart-family] .chart-key path, [data-chart-family] .chart-key text",
  );
  await vi.waitFor(() =>
    expect(marks.map(opacity)).toEqual(
      marks.map((el) =>
        el.closest(".chart-key")!.getAttribute("class") === key ? 1 : 0.4,
      ),
    ),
  );
  await vi.waitFor(() =>
    expect(all("[data-chart-spotlight-guide]")).toHaveLength(1),
  );
  expect(
    host!.querySelector(".react-aria-Chart-tooltip")!.textContent,
  ).toContain("Movies");
  await leave();
  await vi.waitFor(() =>
    expect(new Set(marks.map(opacity))).toEqual(new Set([1])),
  );
});

it("bump — 시점 사이 선 위를 가리키면 그 선 · 점 · 이름만 남는다 (나머지 0.18)", async () => {
  await place("bump", {}, 6);
  const line = all("[data-chart-family] path").find((el) =>
    el.getAttribute("d")!.includes("C"),
  )! as unknown as SVGPathElement;
  const at = line.getPointAtLength(line.getTotalLength() * 0.42);
  await hover({ x: at.x, y: at.y });
  await vi.waitFor(() => {
    expect(opacity(line)).toBe(1);
    const marks = all("[data-chart-family] [data-chart-focus]");
    // 선 1 · 점 7 · 시작 순위 · 이름.
    expect(marks.filter((el) => opacity(el) === 1)).toHaveLength(10);
    expect(marks.filter((el) => opacity(el) === 0.18)).toHaveLength(50);
  });
});

it.each(["radialColumn", "radialArea"] as const)(
  "%s — 가리키면 흐림 없이 바늘이 서고 가운데 합계가 가리킨 값으로 바뀐다",
  async (type) => {
    await place(type);
    const total = all("[data-chart-family] text[data-chart-focus]");
    expect(total).toHaveLength(2);
    const at = middle(total[0]!);
    const size = getComputedStyle(total[0]!).fontSize;
    const box = surface().getBoundingClientRect();
    await hover({ x: box.width / 2 + 70, y: box.height / 2 + 20 });
    await vi.waitFor(() => {
      const active = all("[data-chart-active-center] text");
      expect(active).toHaveLength(2);
      for (const el of total) expect(getComputedStyle(el).display).toBe("none");
      // 합계와 같은 자리 · 크기.
      expect(middle(active[0]!).x).toBeCloseTo(at.x, 0);
      expect(middle(active[0]!).y).toBeCloseTo(at.y, 0);
      expect(getComputedStyle(active[0]!).fontSize).toBe(size);
    });
    expect(all("[data-chart-interaction] line")).toHaveLength(1);
    const fills = all("[data-chart-family] path[fill]").map(opacity);
    expect(new Set(fills)).toEqual(new Set([1]));
    await leave();
    await vi.waitFor(() =>
      expect(getComputedStyle(total[0]!).display).not.toBe("none"),
    );
  },
);

it("radar — 가리킨 도형만 남고 점까지 같이 커진다 (나머지 0.3)", async () => {
  await place("radar", {}, 4);
  const shapes = all('[data-chart-family] .chart-key path[fill^="url"]');
  expect(shapes).toHaveLength(2);
  await hover(middle(shapes[1]!));
  await vi.waitFor(() => {
    expect(shapes.map(opacity)).toEqual([0.3, 1]);
    const own = getComputedStyle(shapes[1]!);
    expect(own.strokeWidth).toBe("3px");
    expect(own.fillOpacity).toBe("0.35");
    expect(own.transform).toContain("1.05");
  });
  expect(all("[data-chart-interaction] line")).toHaveLength(0);
});

it.each([true, false])(
  "radar — 키보드로 가리키면 안내선이 축을 알리고, 계열을 고르는 차트는 그 계열만 남는다 (scene host %s)",
  async (ringLabels) => {
    const shapes = () =>
      all('.chart-key path[fill^="url"], .chart-key .recharts-polygon');
    await place("radar", { ringLabels }, 0);
    await vi.waitFor(() => expect(shapes()).toHaveLength(2));
    // (앞 시험의 포인터가 도형 위에 남아 있다.)
    await leave();
    surface().focus();
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => {
      expect(all("[data-chart-interaction] line")).toHaveLength(1);
      expect(shapes().map(opacity)).toEqual([1, 1]);
    });

    root!.unmount();
    host!.remove();
    await place("radar", { ringLabels, selectionMode: "multiple" }, 0);
    await vi.waitFor(() => expect(shapes()).toHaveLength(2));
    surface().focus();
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() =>
      expect([...shapes().map(opacity)].sort()).toEqual([0.3, 1]),
    );
  },
);

it("표식이 많은 차트는 한 묶음으로 흐리고 가리킨 점만 위에 다시 그린다", async () => {
  const data = Array.from({ length: 400 }, (_, i) => ({
    category: ["A", "B"][i % 2],
    value: (i * 37) % 100,
    label: `p${i}`,
  }));
  await place("beeswarm", { data }, 400);
  const dots = all("[data-chart-family] path");
  expect(new Set(dots.map(opacity))).toEqual(new Set([1]));
  // 가리킴이 옮겨 가도 묶음 안의 점은 다시 그리지 않고 (React 가 props 를 새로 만들지 않는다), 전환 없이 흐려진다.
  const propsOf = (el: Element) =>
    (el as unknown as Record<string, unknown>)[
      Object.keys(el).find((k) => k.startsWith("__reactProps"))!
    ];
  const before = propsOf(dots[7]!);
  await hover(middle(dots[200]!));
  await vi.waitFor(() => {
    // 흐려지는 요소는 묶음 몇 개뿐이다 (점마다 전환을 걸지 않는다).
    expect(all("[data-chart-dim]").length).toBeLessThan(10);
    const now = all("[data-chart-family] path").map(opacity);
    expect(now.filter((o) => o === 0.3).length).toBe(dots.length);
    expect(now.filter((o) => o === 1)).toHaveLength(1);
  });
  expect(propsOf(dots[7]!)).toBe(before);
  const group = dots[7]!.closest("[data-chart-dim]")!;
  expect(getComputedStyle(group).transitionDuration).toBe("0s");
});

it("stream — 계열을 고르는 차트를 키보드로 가리키면 그 띠만 남는다", async () => {
  await place("stream", { selectionMode: "multiple" }, 6);
  await leave();
  surface().focus();
  await userEvent.keyboard("{ArrowRight}");
  const bands = all("[data-chart-family] .chart-key path");
  await vi.waitFor(() =>
    expect(bands.map(opacity).sort()).toEqual([0.4, 0.4, 0.4, 0.4, 0.4, 1]),
  );
});

it("radar — 동심선의 값을 끈 차트 (Recharts) 도 점이 도형과 같이 커진다", async () => {
  await place("radar", { ringLabels: false }, 0);
  await vi.waitFor(() => expect(all(".recharts-polygon")).toHaveLength(2));
  const shape = all(".recharts-polygon")[1]!;
  await hover(middle(shape));
  await vi.waitFor(() => {
    expect(getComputedStyle(shape).transform).toContain("1.05");
    const dots = all("circle.recharts-dot");
    expect(dots).toHaveLength(8);
    expect(
      dots.filter((el) => getComputedStyle(el).transform.includes("1.05")),
    ).toHaveLength(4);
  });
});

it.each([
  ["pie", { fillPattern: "dots" }, "chart-donut"],
  ["radial", { angleTicks: true }, undefined],
] as const)(
  "%s — scene host 가 그려도 가리킨 값과 합계가 겹치지 않는다",
  async (type, patch, palette) => {
    await place(type, patch, 1, palette);
    const total = all("[data-chart-family] text[data-chart-focus]");
    expect(total).toHaveLength(2);
    const first = all("[data-chart-family] path").find((el) =>
      el.getAttribute("fill")?.includes("series"),
    )!;
    const b = first.getBoundingClientRect();
    const o = surface().getBoundingClientRect();
    // (첫 조각은 12 시에서 시작한다 — 바깥 끝 바로 안쪽.)
    await hover({ x: b.x - o.x + 12, y: b.y - o.y + 6 });
    await vi.waitFor(() => {
      expect(all("[data-chart-active-center] text")).toHaveLength(2);
      for (const el of total) expect(getComputedStyle(el).display).toBe("none");
    });
  },
);
