/**
 * ADR-352 Phase 1 (사용자 결정 2026-12-25) — 참조 모양 셋이 DOM 에 닿는다.
 *
 * - 선 · 면의 끝 흐림 (`edgeFade`): Recharts 가 그리는 곡선 · 채움에 scoped style 의 mask 로, scene path 를 직접 그릴 때
 *   (선 gradient) 는 표식의 `fade` 로. 두 길 모두 같은 stop (그림 영역의 두 끝, 0 → 1 → 1 → 0).
 * - 막대 모서리: prop 이 없으면 rule 의 radius 토큰 (테마의 모서리 단계).
 * - 산점도 점: 점 + 바깥 고리 한 쌍 (같은 path 의 채움 — 고리는 반대로 감은 안쪽 원이 판다).
 *
 * scene 값은 `adr352EdgeFade.test.ts` · `adr352BarRadiusScatterRing.test.ts`, Canvas 픽셀은
 * `nodeRendererPath.integration.test.ts` 가 고정한다. 여기서는 그려진 요소의 계산된 스타일과 기하만 본다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadChartFamily, radius } from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const CATEGORIES = ["A", "B", "C", "D", "E", "F"];
const ROWS = CATEGORIES.flatMap((category, i) => [
  { category, value: 10 + i * 4, series: "u" },
  { category, value: 30 - i * 3, series: "v" },
]);
const XY_ROWS = ROWS.map((row) => ({
  ...row,
  category: CATEGORIES.indexOf(row.category) + 1,
}));

function mount(props: Record<string, unknown>, rows: unknown = ROWS) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      isAnimationActive={false}
      {...(props as object)}
      data={rows as never}
      style={{ width: 480, height: 300 }}
    />,
  );
}
const all = (selector: string) =>
  Array.from(host!.querySelectorAll<SVGGraphicsElement>(selector));
const found = async (selector: string, count: number) => {
  await vi.waitFor(() => expect(all(selector)).toHaveLength(count));
  return all(selector);
};

/** 요소에 걸린 mask 의 stop — `[offset, 불투명도]` 와 gradient 의 두 x. 없으면 null. */
function maskOf(el: Element) {
  const value =
    el.getAttribute("mask") ?? getComputedStyle(el).getPropertyValue("mask");
  const id = /#([^")\s]+)/.exec(value ?? "")?.[1];
  const mask = id ? host!.querySelector(`mask[id="${id}"]`) : null;
  if (!mask) return null;
  const fill = mask.querySelector("rect")!.getAttribute("fill") ?? "";
  const gradient = host!.querySelector(`[id="${/#([^")]+)/.exec(fill)?.[1]}"]`);
  if (!gradient) return { id: id!, stops: null, x: null };
  return {
    id: id!,
    stops: Array.from(gradient.querySelectorAll("stop")).map((stop) => [
      Number(stop.getAttribute("offset")),
      Number(getComputedStyle(stop).stopOpacity),
    ]),
    x: [
      Number(gradient.getAttribute("x1")),
      Number(gradient.getAttribute("x2")),
    ],
  };
}
const BOTH = [
  [0, 0],
  [0.15, 1],
  [0.85, 1],
  [1, 0],
];

describe("ADR-352 끝 흐림 — DOM", () => {
  it("line: 곡선에 그림 영역 두 끝의 mask 가 걸리고, 점은 그대로다. 미지정이면 mask 가 없다", async () => {
    mount({ chartType: "line", showDots: true });
    for (const curve of await found(".recharts-line-curve", 2))
      expect(maskOf(curve)).toBeNull();

    mount({ chartType: "line", showDots: true, edgeFade: "both" });
    await vi.waitFor(() =>
      expect(
        all(".recharts-line-curve").every((el) => maskOf(el) !== null),
      ).toBe(true),
    );
    const curves = all(".recharts-line-curve");
    expect(curves).toHaveLength(2);
    const mask = maskOf(curves[0]!)!;
    expect(mask.stops).toEqual(BOTH);
    // 그림 영역 기준 — 선은 끝에서 끝까지 그려져 곡선의 좌우 끝이 stop 0 자리다.
    const box = curves[0]!.getBBox();
    expect(mask.x![0]).toBeCloseTo(box.x, 0);
    expect(mask.x![1]).toBeCloseTo(box.x + box.width, 0);
    for (const dot of all(".recharts-line-dots, .recharts-dot"))
      expect(maskOf(dot)).toBeNull();
  });

  it("area: 채움과 위 경계선 둘 다 같은 mask — 한쪽만 고르면 그쪽 stop 만", async () => {
    mount({ chartType: "area", edgeFade: "start" });
    await found(".recharts-area-area", 2);
    await vi.waitFor(() =>
      expect(
        all(".recharts-area-area").every((el) => maskOf(el) !== null),
      ).toBe(true),
    );
    const fills = all(".recharts-area-area");
    const curves = all(".recharts-area-curve");
    expect(fills).toHaveLength(2);
    expect(curves).toHaveLength(2);
    for (const el of [...fills, ...curves])
      expect(maskOf(el)!.stops).toEqual([
        [0, 0],
        [0.15, 1],
      ]);
  });

  it("area 빗금 + 흐림: 채움의 mask 하나가 둘을 같이 싣는다 (곡선은 흐림만)", async () => {
    mount({ chartType: "area", edgeFade: "both", fillPattern: "stripes" });
    await found(".recharts-area-area", 2);
    await vi.waitFor(() =>
      expect(maskOf(all(".recharts-area-area")[0]!)?.id).toMatch(
        /-fade-stripes$/,
      ),
    );
    const combined = host!.querySelector(
      `mask[id="${maskOf(all(".recharts-area-area")[0]!)!.id}"] rect`,
    )!;
    // 빗금 pattern 으로 칠한 상자에 흐림 mask.
    expect(combined.getAttribute("fill")).toMatch(/-mask-pattern\)$/);
    expect(maskOf(combined)!.stops).toEqual(BOTH);
    expect(maskOf(all(".recharts-area-curve")[0]!)!.stops).toEqual(BOTH);
  });

  it("선 gradient 와 같이 쓰면 scene path 를 직접 그리고 그 묶음에 mask 가 걸린다", async () => {
    mount({ chartType: "line", edgeFade: "both", lineGradient: true });
    const groups = await found("[data-chart-edge-fade]", 2);
    for (const group of groups) {
      expect(maskOf(group)!.stops).toEqual(BOTH);
      expect(group.querySelector("path")!.getAttribute("stroke")).toMatch(
        /^url\(/,
      );
    }
    // Recharts 곡선은 숨는다 (선을 두 번 긋지 않는다).
    for (const curve of all(".recharts-line-curve"))
      expect(curve.getAttribute("stroke")).toBe("none");
  });
});

describe("ADR-352 막대 모서리 — DOM", () => {
  const original = radius.sm;
  afterEach(() => {
    radius.sm = original;
  });
  const rounded = () =>
    all(".recharts-rectangle").map((el) =>
      /[AaQqCc]/.test(el.getAttribute("d") ?? ""),
    );

  it("prop 이 없으면 rule 의 radius 토큰으로 둥글고, 0 을 주면 직각이다", async () => {
    mount({ chartType: "bar" });
    await found(".recharts-rectangle", 12);
    expect(original).toBeGreaterThan(0);
    expect(rounded().every(Boolean)).toBe(true);
    mount({ chartType: "bar", barRadius: 0 });
    await vi.waitFor(() => expect(rounded().some(Boolean)).toBe(false));
  });

  it("테마의 모서리 단계가 0 이면 (토큰 0) 직각이다", async () => {
    radius.sm = 0;
    mount({ chartType: "bar" });
    await found(".recharts-rectangle", 12);
    expect(rounded().some(Boolean)).toBe(false);
  });
});

// 독립 확인 (2026-12-25) — 칸마다 네 모서리가 둥글어 쌓은 칸 사이에 홈이 생겼고, 값 끝 선이 둥근 윤곽 밖으로 나왔다.
describe("ADR-352 쌓은 막대 — DOM", () => {
  it("묶음의 바깥 끝만 둥글다 — 칸 사이 틈은 곧은 2px 이고, 값 끝 선은 곧은 부분만", async () => {
    mount({ chartType: "bar", stackType: "stacked" });
    const cells = await found(".recharts-rectangle", 12);
    const ctx = document.createElement("canvas").getContext("2d")!;
    const boxes = cells.map((el) => {
      const d = el.getAttribute("d")!;
      const box = (el as SVGGraphicsElement).getBBox();
      const path = new Path2D(d);
      // 네 귀퉁이에서 반 px 안쪽 — 직각이면 칠 안, 둥글면 (반지름 4) 칠 밖.
      const filled = (dx: number, dy: number) =>
        ctx.isPointInPath(
          path,
          box.x + (dx ? box.width - 0.5 : 0.5),
          box.y + (dy ? box.height - 0.5 : 0.5),
        );
      return {
        box,
        top: [filled(0, 0), filled(1, 0)],
        bottom: [filled(0, 1), filled(1, 1)],
      };
    });
    // 같은 자리 (x) 의 두 칸이 한 묶음 — 위 칸 (y 가 작은 쪽) · 아래 칸.
    const stacks = new Map<number, typeof boxes>();
    for (const cell of boxes) {
      const key = Math.round(cell.box.x);
      stacks.set(key, [...(stacks.get(key) ?? []), cell]);
    }
    expect(stacks.size).toBe(CATEGORIES.length);
    for (const pair of stacks.values()) {
      const [upper, lower] = pair.sort((a, b) => a.box.y - b.box.y);
      // 위 칸: 위 (값 끝) 는 둥글고 아래 (칸 사이) 는 직각. 아래 칸: 위는 직각, 아래 (바닥선) 는 둥글다.
      expect(upper!.top).toEqual([false, false]);
      expect(upper!.bottom).toEqual([true, true]);
      expect(lower!.top).toEqual([true, true]);
      expect(lower!.bottom).toEqual([false, false]);
      // 두 칸 사이 = 곧은 틈 2px (참조 bar-stacked — 둥근 모서리가 만드는 홈이 아니다).
      expect(upper!.box.y + upper!.box.height + 2).toBeCloseTo(lower!.box.y, 1);
    }
    // 값 끝 선 — 둥근 변 (위 칸의 위) 의 선은 칸 폭보다 양쪽 4 씩 짧고, 직각 변 (아래 칸의 위) 의 선은 칸 폭 그대로다.
    const lines = all(".recharts-bar-rectangle path:not(.recharts-rectangle)")
      .map((el) =>
        /M ([\d.]+) ([\d.]+) L ([\d.]+)/.exec(el.getAttribute("d")!)!,
      )
      .map(([, from, y, to]) => ({
        from: Number(from),
        y: Number(y),
        to: Number(to),
      }));
    expect(lines).toHaveLength(12);
    for (const pair of stacks.values()) {
      const [upper, lower] = pair.sort((a, b) => a.box.y - b.box.y);
      const lineOf = (cell: (typeof boxes)[number]) =>
        lines.find(
          (line) =>
            Math.abs(line.y - cell.box.y) < 3 &&
            line.from >= cell.box.x - 0.1 &&
            line.to <= cell.box.x + cell.box.width + 0.1,
        )!;
      expect(lineOf(upper!).from).toBeCloseTo(upper!.box.x + 4, 1);
      expect(lineOf(upper!).to).toBeCloseTo(
        upper!.box.x + upper!.box.width - 4,
        1,
      );
      expect(lineOf(lower!).from).toBeCloseTo(lower!.box.x, 1);
      expect(lineOf(lower!).to).toBeCloseTo(lower!.box.x + lower!.box.width, 1);
    }
  });
});

describe("ADR-352 산점도 점 — DOM", () => {
  // 독립 확인 (2026-12-25) — Dot Radius 6 이상이면 그림 영역 끝의 점 고리가 요소 상자 밖으로 나가 잘렸다.
  it("큰 점의 고리도 차트 상자 안에 그려진다", async () => {
    mount({ chartType: "scatter", dotRadius: 9 }, XY_ROWS);
    const series = await found("[data-chart-scatter-series]", 2);
    const frame = host!
      .querySelector(".react-aria-Chart")!
      .getBoundingClientRect();
    for (const el of series) {
      expect(el.getAttribute("d")).toContain("A 19 19");
      const box = el.getBoundingClientRect();
      // (화면 좌표는 부동소수 — 0.01px 안.)
      expect(box.left).toBeGreaterThanOrEqual(frame.left - 0.01);
      expect(box.top).toBeGreaterThanOrEqual(frame.top - 0.01);
      expect(box.right).toBeLessThanOrEqual(frame.right + 0.01);
      expect(box.bottom).toBeLessThanOrEqual(frame.bottom + 0.01);
    }
  });

  it("점마다 고리가 한 쌍이다 — 가운데와 고리 위는 칠, 그 사이와 고리 밖은 빈다", async () => {
    mount({ chartType: "scatter" }, XY_ROWS);
    const series = await found("[data-chart-scatter-series]", 2);
    for (const el of series) {
      const d = el.getAttribute("d")!;
      expect(d.match(/M /g)).toHaveLength(CATEGORIES.length * 3);
      expect(el.getAttribute("stroke")).toBe("none");
      // 첫 점: `M (cx − r) cy A r r …`
      const [, left, cy, r] = /^M ([\d.-]+) ([\d.-]+) A ([\d.]+)/.exec(d)!;
      const cx = Number(left) + Number(r);
      const y = Number(cy);
      const ctx = document.createElement("canvas").getContext("2d")!;
      const path = new Path2D(d);
      const hit = (dx: number) => ctx.isPointInPath(path, cx + dx, y);
      expect(Number(r)).toBe(4);
      expect(hit(0)).toBe(true);
      expect(hit(3)).toBe(true);
      expect(hit(5.5)).toBe(false);
      expect(hit(8)).toBe(true);
      expect(hit(10)).toBe(false);
    }
  });
});

// 사용자 결정 2026-12-25 「shadcn 과 동일하게」 — 참조는 가로 격자선의 좌우 끝을 흐린다 (mask 0 / 10 / 90 / 100 %).
//   scene 값은 `adr352GridFade.test.ts`, Canvas 픽셀은 `nodeRendererPath.integration.test.ts` (`renderLine`) 가 고정한다.
describe("ADR-352 격자 끝 흐림 — DOM", () => {
  const SPAN = 0.1;
  /** 격자선 (`--chart-grid` 색) — 흐린 선은 그 색의 gradient 로 긋는다. */
  const gridLines = () =>
    all("line").filter((line) => {
      const stroke = line.getAttribute("stroke") ?? "";
      return stroke.includes("--chart-grid") || stroke.startsWith("url(");
    });
  const flat = (line: Element) =>
    line.getAttribute("y1") === line.getAttribute("y2");
  const gradientOf = (line: Element) => {
    const id = /#([^")]+)/.exec(line.getAttribute("stroke") ?? "")?.[1];
    return id ? host!.querySelector(`linearGradient[id="${id}"]`) : null;
  };

  for (const chartType of ["line", "bar"] as const)
    it(`${chartType}: 가로 격자선은 좌우 끝이 풀리는 gradient 로 긋고, 세로 격자선은 그대로다`, async () => {
      mount({ chartType, gridLine: "dashed", gridFade: true });
      await vi.waitFor(() =>
        expect(all("[data-chart-line-fade]").length).toBeGreaterThan(1),
      );
      const rows = gridLines().filter(flat);
      const columns = gridLines().filter((line) => !flat(line));
      expect(columns.length).toBeGreaterThan(1);
      for (const line of columns)
        expect(line.getAttribute("stroke")).toContain("--chart-grid");
      expect(rows).toEqual(all("[data-chart-line-fade]"));
      for (const line of rows) {
        const gradient = gradientOf(line)!;
        expect(gradient).toBeTruthy();
        // (가로선은 상자 높이가 0 이다 — 상자 기준 gradient 는 그려지지 않는다.)
        expect(gradient.getAttribute("gradientUnits")).toBe("userSpaceOnUse");
        expect(gradient.getAttribute("x1")).toBe(line.getAttribute("x1"));
        expect(gradient.getAttribute("x2")).toBe(line.getAttribute("x2"));
        expect(
          Array.from(gradient.querySelectorAll("stop")).map((stop) => [
            Number(stop.getAttribute("offset")),
            Number(stop.style.stopOpacity),
            stop.style.stopColor,
          ]),
        ).toEqual([
          [0, 0, "var(--chart-grid, currentColor)"],
          [SPAN, 1, "var(--chart-grid, currentColor)"],
          [1 - SPAN, 1, "var(--chart-grid, currentColor)"],
          [1, 0, "var(--chart-grid, currentColor)"],
        ]);
        // 파선 · 굵기는 흐리지 않은 격자선과 같다.
        expect(line.getAttribute("stroke-dasharray")).toBe(
          columns[0]!.getAttribute("stroke-dasharray"),
        );
        // 실제로 그려진다 (칠 서버를 못 찾으면 선이 사라진다).
        expect(getComputedStyle(line).stroke).toContain("url(");
      }
    });

  it("미지정이면 gradient 가 없다 — 지금 격자 그대로", async () => {
    mount({ chartType: "line", gridLine: "dashed" });
    await vi.waitFor(() =>
      expect(gridLines().filter(flat).length).toBeGreaterThan(1),
    );
    expect(all("[data-chart-line-fade]")).toHaveLength(0);
    for (const line of gridLines())
      expect(line.getAttribute("stroke")).toContain("--chart-grid");
  });

  it("레이어를 얹은 차트 (scene host) 도 같은 gradient 로 긋는다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    mount(
      {
        chartType: "bar",
        dimension: "category",
        metric: "value",
        gridLine: "dashed",
        gridFade: true,
        layers: [{ id: "L1", type: "line", value: "plan" }],
      },
      CATEGORIES.map((category, i) => ({
        category,
        value: 10 + i * 4,
        plan: 14 + i * 3,
      })),
    );
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-family]")).toBeTruthy(),
    );
    await vi.waitFor(() =>
      expect(all("[data-chart-line-fade]").length).toBeGreaterThan(1),
    );
    for (const line of all("[data-chart-line-fade]")) {
      expect(flat(line)).toBe(true);
      expect(gradientOf(line)).toBeTruthy();
    }
  });
});

describe("ADR-352 선 · 면의 극값 — DOM 은 값 방향으로 자르지 않는다", () => {
  /** 곡선에 걸린 자르기 상자의 세로 범위 (없으면 null). */
  const clipY = (el: Element) => {
    const holder = el.closest("[clip-path]");
    const id = /#([^")]+)/.exec(holder?.getAttribute("clip-path") ?? "")?.[1];
    const rect = id ? host!.querySelector(`[id="${id}"] rect`) : null;
    if (!rect) return null;
    const y = Number(rect.getAttribute("y"));
    return [y, y + Number(rect.getAttribute("height"))];
  };

  it.each(["line", "area"] as const)(
    "%s — 최댓값 · 최솟값에 닿은 선의 바깥 절반이 잘리지 않는다 (Canvas 와 같다)",
    async (chartType) => {
      // 값 축이 데이터의 끝과 같아지는 표본 (0 ~ 30).
      mount({ chartType, color: "series" }, [
        { category: "A", value: 0, series: "u" },
        { category: "B", value: 30, series: "u" },
        { category: "C", value: 10, series: "u" },
      ]);
      const [curve] = await found(`.recharts-${chartType}-curve`, 1);
      const box = curve!.getBBox();
      const clip = clipY(curve!);
      // 상자가 없으면 자를 것이 없다 — 있으면 선의 바깥까지 담는다.
      if (!clip) return expect(curve!.closest("[clip-path]")).toBeNull();
      expect(clip[0]!).toBeLessThan(box.y - 2);
      expect(clip[1]!).toBeGreaterThan(box.y + box.height + 2);
    },
  );
});

// 축이 데이터를 다 담지 못하는 입력 (고정 끝이 소수 둘째 자리로 깎인 0.05 < 0.053, 넓힌 창의 합계) 에서 DOM 이
//   값 범위를 늘리면 눈금 글자 · 격자와 표식의 비율이 어긋난다 (ADR-352 수리 검증 판독).
describe("ADR-352 — 값이 축 범위를 넘어도 DOM 의 축은 scene 의 눈금 그대로", () => {
  const rows = [
    { category: "A", value: 0.02 },
    { category: "B", value: 0.053 },
    { category: "C", value: 0.04 },
  ];
  it.each(["bar", "line", "area"] as const)(
    "%s — 값 0.02 가 눈금 0.02 의 자리에 있다",
    async (chartType) => {
      mount({ chartType, showAxis: true, valueMax: 0.054 }, rows);
      const mark =
        chartType === "bar" ? "bar-rectangle path" : `${chartType}-curve`;
      const [first] = await found(
        `.recharts-${mark}`,
        chartType === "bar" ? 3 : 1,
      );
      const at =
        chartType === "bar"
          ? first!.getBBox().y
          : Number(/^M[^,]+,([\d.]+)/.exec(first!.getAttribute("d")!)![1]);
      const tick = all("[data-chart-decoration] text").find(
        (t) => t.textContent === "0.02",
      )!;
      expect(Math.abs(at - Number(tick.getAttribute("y")))).toBeLessThan(1);
    },
  );
});
