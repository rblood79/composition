// reaviz 프로퍼티 대응 (2026-12-01 — 사용자 「누락된 reaviz prop 추가」) — Publish (Recharts) 가 scene · Skia 와 같은
//   그림을 내는가: 막대 모서리 · 범주 틈 · 묶음 안 틈 · 배경 막대 · 값 끝 선 · 값 글자 자리, 원형 조각 틈 · 모서리 ·
//   값 비례 반지름, 선 두께, 산점도 점 반지름 · 번짐. 기준은 같은 props 의 `computeChartScene`.
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_GLOW_SIGMA,
  barRectPath,
  computeChartScene,
  type ChartProps,
  type ChartRow,
  type Mark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";

const rows: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
  { category: "Wed", value: 25, series: "B" },
];
const SIZE = { width: 360, height: 260 };
let cleanup: (() => void) | null = null;
afterEach(() => {
  cleanup?.();
  cleanup = null;
});

const full = (patch: Partial<ChartProps>) =>
  ({
    ...CHART_DEFAULT_PROPS,
    color: "series",
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;

function mount(patch: Partial<ChartProps>, data = rows): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={full(patch)}
      rows={data}
      size={SIZE}
      metrics={CHART_DEFAULT_METRICS}
      label="t"
    />,
  );
  cleanup = () => {
    root.unmount();
    host.remove();
  };
  return host;
}

const sceneOf = (patch: Partial<ChartProps>, data = rows) =>
  computeChartScene(full(patch), data, SIZE, CHART_DEFAULT_METRICS);

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
/** 두 path 의 명령 글자가 같고 숫자가 tol 안에서 같다. */
function expectSamePath(actual: string, expected: string, tol = 0.6) {
  expect(actual.replace(/[^A-Za-z]/g, "")).toBe(
    expected.replace(/[^A-Za-z]/g, ""),
  );
  const a = numbers(actual);
  const e = numbers(expected);
  expect(a.length).toBe(e.length);
  a.forEach((v, i) =>
    expect(Math.abs(v - e[i]), `${actual}\n${expected}`).toBeLessThanOrEqual(
      tol,
    ),
  );
}

type RectMark = Extract<Mark, { kind: "rect" }>;
type PathMark = Extract<Mark, { kind: "path" }>;
const sortKey = (d: string) => {
  const [x, y] = numbers(d);
  return x * 10000 + y;
};

it("막대 — 모서리 · 범주 틈 · 묶음 안 틈: DOM 막대 path = scene 막대 상자", async () => {
  const patch = {
    chartType: "bar" as const,
    barRadius: 5,
    barPadding: 30,
    barGap: 4,
  };
  const host = mount(patch);
  const bars = () =>
    Array.from(
      host.querySelectorAll<SVGPathElement>("path.recharts-rectangle"),
    );
  await vi.waitFor(() => expect(bars().length).toBe(6));
  const expected = (
    sceneOf(patch).marks.filter(
      (m) => m.kind === "rect" && m.fillGradient,
    ) as RectMark[]
  )
    .map((m) => barRectPath(m.x, m.y, m.w, m.h, m.radius))
    .sort((p, q) => sortKey(p) - sortKey(q));
  const actual = bars()
    .map((b) => b.getAttribute("d")!)
    .sort((p, q) => sortKey(p) - sortKey(q));
  actual.forEach((d, i) => expectSamePath(d, expected[i]));
});

it("막대 — 배경 막대는 가리킨 범주에만 (reaviz `GuideBar` `active` · 0.15) · 값 끝 선 = scene", async () => {
  const patch = { chartType: "bar" as const, guideBar: true, rangeLines: true };
  const host = mount(patch);
  await vi.waitFor(() =>
    expect(host.querySelectorAll("path.recharts-rectangle").length).toBe(6),
  );
  // 가리키기 전에는 없다 (2026-12-01 — 그전 늘 보였다).
  expect(
    host.querySelectorAll(".recharts-bar-background-rectangle").length,
  ).toBe(0);
  const scene = sceneOf(patch);
  const ranges = (scene.marks as PathMark[])
    .filter((m) => m.kind === "path" && m.strokeSeries !== undefined)
    .map((m) => m.d)
    .sort((p, q) => sortKey(p) - sortKey(q));
  const domRanges = Array.from(
    host.querySelectorAll<SVGPathElement>(
      ".recharts-bar-rectangle path[stroke-width]",
    ),
  )
    .filter((p) => p.getAttribute("fill") === "none")
    .map((p) => p.getAttribute("d")!)
    .sort((p, q) => sortKey(p) - sortKey(q));
  expect(domRanges).toHaveLength(6);
  domRanges.forEach((d, i) => expectSamePath(d, ranges[i]));
  // 첫 막대를 가리키면 그 범주의 배경 막대 (나란히 두 시리즈) 가 0.15 로.
  await userEvent.hover(host.querySelector("path.recharts-rectangle")!);
  await vi.waitFor(() =>
    expect(
      host.querySelectorAll(".recharts-bar-background-rectangle").length,
    ).toBe(2),
  );
  for (const guide of host.querySelectorAll(
    ".recharts-bar-background-rectangle",
  ))
    expect(guide.getAttribute("fill-opacity")).toBe("0.15");
  cleanup?.();
});

it("막대 — 값 글자 자리 center · bottom = scene 글자 자리", async () => {
  for (const position of ["center", "bottom"] as const) {
    const patch = {
      chartType: "bar" as const,
      showValueLabels: true,
      valueLabelPosition: position,
    };
    const host = mount(patch);
    await vi.waitFor(() =>
      expect(host.querySelectorAll("path.recharts-rectangle").length).toBe(6),
    );
    const expected = sceneOf(patch).marks.filter(
      (m) => m.kind === "text" && m.role === "value",
    ) as Extract<Mark, { kind: "text" }>[];
    expect(expected).toHaveLength(6);
    // 값 글자마다 같은 글자 · 자리 (±1px) 의 DOM text 가 있다 (축 눈금 글자는 자리가 달라 맞지 않는다).
    await vi.waitFor(() => {
      const texts = Array.from(host.querySelectorAll("text"));
      for (const label of expected)
        expect(
          texts.some(
            (t) =>
              t.textContent === label.text &&
              Math.abs(Number(t.getAttribute("x")) - label.x) <= 1 &&
              Math.abs(Number(t.getAttribute("y")) - label.y) <= 1,
          ),
          `${label.text}@${label.x},${label.y}`,
        ).toBe(true);
    });
    cleanup?.();
  }
});

it("원형 — 조각 틈 · 모서리 · 값 비례 반지름: DOM 조각 path = scene 조각 path", async () => {
  const pieRows = rows.filter((r) => r.series === "A");
  const patch = {
    chartType: "pie" as const,
    padAngle: 4,
    cornerRadius: 6,
    explode: true,
  };
  const host = mount(patch, pieRows);
  const sectors = () =>
    Array.from(host.querySelectorAll<SVGPathElement>("path.recharts-sector"));
  await vi.waitFor(() => expect(sectors().length).toBe(3));
  const expected = (sceneOf(patch, pieRows).marks as PathMark[])
    .filter((m) => m.kind === "path" && m.fillSeries !== undefined)
    .map((m) => m.d);
  expect(expected).toHaveLength(3);
  const actual = sectors().map((s) => s.getAttribute("d")!);
  for (const d of actual)
    expect(
      expected.some((e) => {
        try {
          expectSamePath(d, e, 0.05);
          return true;
        } catch {
          return false;
        }
      }),
      d,
    ).toBe(true);
});

it("pie 틈 반지름 (padRadius, 3단계 D4a) — DOM 조각 = scene 조각 (변이 나란한 틈)", async () => {
  const pieRows = rows.filter((r) => r.series === "A");
  const patch = {
    chartType: "pie" as const,
    padAngle: 4,
    padRadius: 120,
    cornerRadius: 3,
  };
  const host = mount(patch, pieRows);
  const sectors = () =>
    Array.from(host.querySelectorAll<SVGPathElement>("path.recharts-sector"));
  await vi.waitFor(() => expect(sectors().length).toBe(3));
  const expected = (sceneOf(patch, pieRows).marks as PathMark[])
    .filter((m) => m.kind === "path" && m.fillSeries !== undefined)
    .map((m) => m.d);
  expect(expected).toHaveLength(3);
  // 각도 틈 (padRadius 없음) 과 다른 모양이어야 한다 — 같은 path 면 이 대조가 아무것도 잡지 않는다.
  const angular = (
    sceneOf({ ...patch, padRadius: 0 }, pieRows).marks as PathMark[]
  )
    .filter((m) => m.kind === "path" && m.fillSeries !== undefined)
    .map((m) => m.d);
  expect(angular).not.toEqual(expected);
  const actual = sectors().map((s) => s.getAttribute("d")!);
  for (const d of actual)
    expect(
      expected.some((e) => {
        try {
          expectSamePath(d, e, 0.05);
          return true;
        } catch {
          return false;
        }
      }),
      d,
    ).toBe(true);
});

it("선 두께 · 산점도 점 반지름 · 번짐 = scene", async () => {
  const host = mount({ chartType: "line", lineWidth: 1.5 });
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".recharts-line-curve").length).toBe(2),
  );
  for (const curve of host.querySelectorAll(".recharts-line-curve"))
    expect(Number(curve.getAttribute("stroke-width"))).toBe(1.5);
  cleanup?.();
  const scatterRows: ChartRow[] = [
    { category: 1, value: 12, series: "A" },
    { category: 2, value: 20, series: "A" },
    { category: 3, value: 8, series: "A" },
  ];
  const patch = { chartType: "scatter" as const, dotRadius: 9, glow: true };
  const s = mount(patch, scatterRows);
  await vi.waitFor(() =>
    expect(s.querySelectorAll("[data-chart-scatter-series]").length).toBe(1),
  );
  const dot = s.querySelector<SVGPathElement>("[data-chart-scatter-series]")!;
  const expected = (sceneOf(patch, scatterRows).marks as PathMark[]).find(
    (m) => m.kind === "path" && m.fillSeries !== undefined,
  )!;
  expect(expected.glow).toBe(true);
  expectSamePath(dot.getAttribute("d")!, expected.d, 0.01);
  const id = /url\(#([^)]+)\)/.exec(dot.getAttribute("filter") ?? "")?.[1];
  expect(id).toBeTruthy();
  expect(
    Number(
      s
        .querySelector(`filter[id="${id}"] feDropShadow`)!
        .getAttribute("stdDeviation"),
    ),
  ).toBe(CHART_GLOW_SIGMA);
});

// reaviz 기본 그리기 대조 (2026-12-01 1번 묶음) — 누적 막대 칸 gradient · 값 끝 선 3px 기본 · 선 · 면 점 자리.
it("누적 막대 — 칸 gradient (5 % 0.1 → 90 % 0.7) · 값 끝 선 3px 기본 = scene", async () => {
  const patch = { chartType: "bar" as const, stackType: "stacked" as const };
  const host = mount(patch);
  await vi.waitFor(() =>
    expect(host.querySelectorAll("path.recharts-rectangle").length).toBe(6),
  );
  const scene = sceneOf(patch);
  const rects = scene.marks.filter(
    (m) => m.kind === "rect" && m.fillGradient,
  ) as RectMark[];
  const key = (g: { x1: number; y1: number; x2: number; y2: number }) =>
    `M ${g.x1},${g.y1} L ${g.x2},${g.y2}`;
  const expected = rects.map((m) => key(m.fillGradient!));
  const grads = Array.from(
    host.querySelectorAll<SVGLinearGradientElement>("linearGradient"),
  ).filter((g) => g.querySelectorAll("stop").length === 2);
  const actual = grads
    .filter((g) =>
      Array.from(g.querySelectorAll("stop")).every(
        (s, i) =>
          Number(s.getAttribute("offset")) === [0.05, 0.9][i] &&
          Number(s.style.stopOpacity) === [0.1, 0.7][i],
      ),
    )
    .map((g) =>
      key({
        x1: Number(g.getAttribute("x1")),
        y1: Number(g.getAttribute("y1")),
        x2: Number(g.getAttribute("x2")),
        y2: Number(g.getAttribute("y2")),
      }),
    )
    .sort((p, q) => sortKey(p) - sortKey(q));
  expected.sort((p, q) => sortKey(p) - sortKey(q));
  expect(actual).toHaveLength(expected.length);
  // Recharts 막대 x 는 scene 과 0.1px 안에서 갈린다 (band 반올림) — 같은 끝점 · 방향.
  actual.forEach((d, i) => expectSamePath(d, expected[i]));
  const domRanges = Array.from(
    host.querySelectorAll<SVGPathElement>(".recharts-bar-rectangle path"),
  ).filter((p) => p.getAttribute("fill") === "none");
  expect(domRanges).toHaveLength(6);
  for (const p of domRanges) expect(p.getAttribute("stroke-width")).toBe("3");
});

it.each(["line", "area"] as const)(
  "%s 점 자리 first · last — 보이는 DOM 점 = scene 점",
  async (chartType) => {
    for (const dotPosition of ["first", "last"] as const) {
      const patch = { chartType, showDots: true, dotPosition };
      const host = mount(patch);
      await vi.waitFor(() =>
        expect(host.querySelectorAll(".recharts-dot").length).toBe(6),
      );
      const visible = Array.from(
        host.querySelectorAll<SVGCircleElement>(".recharts-dot"),
      ).filter((c) => getComputedStyle(c).display !== "none");
      expect(visible).toHaveLength(2);
      const expected = (sceneOf(patch).marks as PathMark[])
        .filter(
          (m) =>
            m.kind === "path" &&
            m.fillSeries !== undefined &&
            !m.fillGradient &&
            / A /.test(m.d),
        )
        .map((m) => m.bbox.x + m.bbox.w / 2)
        .sort((a, b) => a - b);
      expect(expected).toHaveLength(2);
      const xs = visible
        .map((c) => Number(c.getAttribute("cx")))
        .sort((a, b) => a - b);
      xs.forEach((x, i) =>
        expect(Math.abs(x - expected[i])).toBeLessThanOrEqual(0.6),
      );
      cleanup?.();
    }
  },
);

// 2번 묶음 (2026-12-01) — 막대 최소 길이 (Recharts `minPointSize`) · 원형 작은 조각 이름표 = scene.
it("막대 최소 길이 — DOM 막대 path = scene 막대 상자 (작은 값 · 음수 포함)", async () => {
  const small: ChartRow[] = [
    { category: "Mon", value: 30, series: "A" },
    { category: "Tue", value: 0.4, series: "A" },
    { category: "Wed", value: -0.6, series: "A" },
  ];
  const patch = { chartType: "bar" as const, barMinHeight: 14 };
  const host = mount(patch, small);
  const bars = () =>
    Array.from(
      host.querySelectorAll<SVGPathElement>("path.recharts-rectangle"),
    );
  await vi.waitFor(() => expect(bars().length).toBe(3));
  const expected = (
    sceneOf(patch, small).marks.filter(
      (m) => m.kind === "rect" && m.fillGradient,
    ) as RectMark[]
  )
    .map((m) => barRectPath(m.x, m.y, m.w, m.h, m.radius))
    .sort((p, q) => sortKey(p) - sortKey(q));
  const actual = bars()
    .map((b) => b.getAttribute("d")!)
    .sort((p, q) => sortKey(p) - sortKey(q));
  expect(actual).toHaveLength(3);
  // Recharts 는 음수 막대를 음수 높이 path 로 낸다 — 같은 상자로 맞춘다 (`M x,y h w v h`).
  const box = (d: string) => {
    const [x, y, w, h] = numbers(d);
    return [Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h)];
  };
  const byX = (a: number[], b: number[]) => a[0] - b[0];
  const domBoxes = actual.map(box).sort(byX);
  const sceneBoxes = expected.map(box).sort(byX);
  domBoxes.forEach((b, i) =>
    b.forEach((v, k) =>
      expect(
        Math.abs(v - sceneBoxes[i][k]),
        `${b} vs ${sceneBoxes[i]}`,
      ).toBeLessThanOrEqual(0.6),
    ),
  );
  // 짧은 두 막대는 14px.
  const heights = (
    sceneOf(patch, small).marks.filter((m) => m.kind === "rect") as RectMark[]
  ).map((m) => m.h);
  expect(heights.filter((h) => h === 14)).toHaveLength(2);
});

it("원형 displayAllLabels — 작은 조각 이름표가 DOM 에도 (scene 글자 = DOM 글자)", async () => {
  const pieRows: ChartRow[] = [
    { category: "Big", value: 97 },
    { category: "Mid", value: 30 },
    { category: "Tiny", value: 1 },
  ];
  for (const displayAllLabels of [false, true]) {
    const patch = {
      chartType: "pie" as const,
      showValueLabels: true,
      labelKey: "category" as const,
      displayAllLabels,
    };
    const host = mount(patch, pieRows);
    await vi.waitFor(() =>
      expect(host.querySelectorAll("path.recharts-sector").length).toBe(3),
    );
    const expected = (sceneOf(patch, pieRows).marks as Mark[])
      .filter((m) => m.kind === "text" && m.role === "value")
      .map((m) => (m as Extract<Mark, { kind: "text" }>).text)
      .sort();
    expect(expected.includes("Tiny")).toBe(displayAllLabels);
    await vi.waitFor(() => {
      const texts = Array.from(host.querySelectorAll("text")).map(
        (t) => t.textContent,
      );
      for (const t of expected) expect(texts).toContain(t);
      expect(texts.includes("Tiny")).toBe(displayAllLabels);
    });
    cleanup?.();
  }
});

// Codex 종료 판독 (2026-12-01) — 누적 막대의 음수 칸 최소 길이 · 길이 0 칸의 값 끝 선.
const stackedRows: ChartRow[] = [
  { category: "Mon", value: 30, series: "A" },
  { category: "Mon", value: -0.1, series: "B" },
  { category: "Tue", value: 10, series: "A" },
  { category: "Tue", value: 0, series: "B" },
  { category: "Wed", value: 20, series: "A" },
  { category: "Wed", value: -5, series: "B" },
];
const domBox = (d: string) => {
  const [x, y, w, h] = numbers(d);
  return [Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h)];
};

it("누적 막대 최소 길이 — 음수 칸은 0 선 아래로 (DOM 막대 상자 = scene)", async () => {
  const patch = {
    chartType: "bar" as const,
    stackType: "stacked" as const,
    barMinHeight: 14,
  };
  const host = mount(patch, stackedRows);
  const bars = () =>
    Array.from(
      host.querySelectorAll<SVGPathElement>("path.recharts-rectangle"),
    );
  await vi.waitFor(() => expect(bars().length).toBe(6));
  const key = (b: number[]) => b[0] * 1e4 + b[1];
  const sceneBoxes = (
    sceneOf(patch, stackedRows).marks.filter(
      (m) => m.kind === "rect" && m.fillGradient,
    ) as RectMark[]
  )
    .map((m) => [m.x, m.y, m.w, m.h])
    .sort((a, b) => key(a) - key(b));
  const domBoxes = bars()
    .map((b) => domBox(b.getAttribute("d")!))
    .sort((a, b) => key(a) - key(b));
  domBoxes.forEach((b, i) =>
    b.forEach((v, k) =>
      expect(
        Math.abs(v - sceneBoxes[i][k]),
        `${b} vs ${sceneBoxes[i]}`,
      ).toBeLessThanOrEqual(0.6),
    ),
  );
});

it("누적 막대 값 끝 선 — 길이 0 칸에는 Canvas · DOM 모두 선이 없다", async () => {
  const patch = { chartType: "bar" as const, stackType: "stacked" as const };
  const host = mount(patch, stackedRows);
  await vi.waitFor(() =>
    expect(
      host.querySelectorAll("path.recharts-rectangle").length,
    ).toBeGreaterThan(0),
  );
  // 두께는 min(3, 칸 길이) (3단계 D3a — reaviz `RangeLines` 안쪽 띠) 라 작은 칸은 3 보다 얇다 — 선 mark 로 센다.
  const sceneLines = (sceneOf(patch, stackedRows).marks as Mark[]).filter(
    (m) => m.kind === "path" && m.strokeSeries !== undefined && !m.fillSeries,
  );
  const domLines = Array.from(
    host.querySelectorAll<SVGPathElement>(
      '.recharts-bar-rectangle path[fill="none"][stroke-width]',
    ),
  );
  // 값 0 인 Tue · B 칸만 빠진다 — 5 칸.
  expect(sceneLines).toHaveLength(5);
  expect(domLines).toHaveLength(5);
});

// 3단계 D3a (2026-12-01) — 값 축 범위 · 묶음 사이 px · 값 끝 선 두께 · 자리: DOM 막대 · 값 끝 선 = scene.
it.each([
  {
    name: "값 축 범위 (valueMin 5 · valueMax 40) — 막대가 그림 바닥에서",
    patch: { valueMin: 5, valueMax: 40 },
    data: rows.map((r) => ({ ...r, value: Number(r.value) + 10 })),
  },
  { name: "묶음 사이 24px", patch: { groupPadding: 24 }, data: rows },
  {
    name: "값 끝 선 4px · bottom",
    patch: {
      rangeLines: true,
      rangeLineWidth: 4,
      rangeLinePosition: "bottom" as const,
    },
    data: rows,
  },
  {
    name: "가로 · 누적 값 끝 선 (기본 3px)",
    patch: {
      orientation: "horizontal" as const,
      stackType: "stacked" as const,
    },
    data: rows,
  },
])("막대 D3a — $name: DOM = scene", async ({ patch, data }) => {
  const full = { chartType: "bar" as const, ...patch };
  const host = mount(full, data);
  const bars = () =>
    Array.from(
      host.querySelectorAll<SVGPathElement>("path.recharts-rectangle"),
    );
  await vi.waitFor(() => expect(bars().length).toBe(6));
  const scene = sceneOf(full, data);
  const expected = (
    scene.marks.filter((m) => m.kind === "rect" && m.fillGradient) as RectMark[]
  )
    .map((m) => barRectPath(m.x, m.y, m.w, m.h, m.radius))
    .sort((p, q) => sortKey(p) - sortKey(q));
  bars()
    .map((b) => b.getAttribute("d")!)
    .sort((p, q) => sortKey(p) - sortKey(q))
    .forEach((d, i) => expectSamePath(d, expected[i]));
  const sceneRanges = (scene.marks as PathMark[])
    .filter((m) => m.kind === "path" && m.strokeSeries !== undefined)
    .sort((p, q) => sortKey(p.d) - sortKey(q.d));
  const domRanges = Array.from(
    host.querySelectorAll<SVGPathElement>(
      ".recharts-bar-rectangle path[stroke-width]",
    ),
  )
    .filter((p) => p.getAttribute("fill") === "none")
    .sort(
      (p, q) => sortKey(p.getAttribute("d")!) - sortKey(q.getAttribute("d")!),
    );
  expect(domRanges.length).toBe(sceneRanges.length);
  domRanges.forEach((p, i) => {
    expectSamePath(p.getAttribute("d")!, sceneRanges[i].d);
    expect(
      Math.abs(
        Number(p.getAttribute("stroke-width")) -
          (sceneRanges[i].strokeWidth ?? 0),
      ),
    ).toBeLessThanOrEqual(0.05);
  });
});

// 3단계 D3b (2026-12-01) — 막대 목표 표시 (`goalField`): DOM 목표선 · 차이 띠 = scene, 툴팁 Target 줄.
it.each([
  { name: "세로", patch: {} },
  { name: "가로", patch: { orientation: "horizontal" as const } },
])("막대 D3b — 목표 표시 $name: DOM = scene", async ({ patch }) => {
  const goalRows: ChartRow[] = [
    { category: "Mon", value: 12, goal: 20, series: "A" },
    { category: "Tue", value: 30, goal: 24, series: "A" },
    { category: "Mon", value: 20, goal: 20, series: "B" },
    { category: "Tue", value: 8, goal: 14, series: "B" },
  ];
  const full = { chartType: "bar" as const, goalField: "goal", ...patch };
  const host = mount(full, goalRows);
  await vi.waitFor(() =>
    expect(host.querySelectorAll("path.recharts-rectangle").length).toBe(4),
  );
  const scene = sceneOf(full, goalRows);
  const sceneLines = (scene.marks as Mark[]).filter(
    (m) => m.kind === "line" && m.role === "reference" && m.width === 2,
  ) as Extract<Mark, { kind: "line" }>[];
  const sceneDeltas = (scene.marks as Mark[]).filter(
    (m) => m.kind === "rect" && m.fillPaint !== undefined && !m.fillGradient,
  ) as RectMark[];
  expect(sceneLines).toHaveLength(4);
  expect(sceneDeltas).toHaveLength(3);
  const domLines = Array.from(
    host.querySelectorAll<SVGLineElement>(
      '[data-chart-decoration] line[stroke-width="2"]',
    ),
  ).map((l) => ["x1", "y1", "x2", "y2"].map((k) => Number(l.getAttribute(k))));
  const domRects = Array.from(
    host.querySelectorAll<SVGRectElement>("[data-chart-decoration] rect"),
  ).map((r) =>
    ["x", "y", "width", "height"].map((k) => Number(r.getAttribute(k))),
  );
  for (const m of sceneLines)
    expect(
      domLines.some((d) =>
        [m.x1, m.y1, m.x2, m.y2].every((v, i) => Math.abs(v - d[i]) <= 0.6),
      ),
      JSON.stringify(m),
    ).toBe(true);
  for (const m of sceneDeltas)
    expect(
      domRects.some((d) =>
        [m.x, m.y, m.w, m.h].every((v, i) => Math.abs(v - d[i]) <= 0.6),
      ),
      JSON.stringify(m),
    ).toBe(true);
});

it("막대 D3b — 막대 안에 걸친 목표선이 막대 위에 그려진다", async () => {
  const host = mount({ chartType: "bar" as const, goalField: "goal" }, [
    { category: "Mon", value: 30, goal: 24 },
  ]);
  await vi.waitFor(() =>
    expect(host.querySelectorAll("path.recharts-rectangle")).toHaveLength(1),
  );
  const bar = host.querySelector("path.recharts-rectangle")!;
  await vi.waitFor(() => {
    const line = host.querySelector(
      '[data-chart-decoration] line[stroke-width="2"]',
    )!;
    expect(
      bar.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

it("막대 D3b — 툴팁에 시리즈 줄마다 목표 줄", async () => {
  const goalRows: ChartRow[] = [
    { category: "Mon", value: 12, goal: 20, series: "A" },
    { category: "Mon", value: 20, goal: 25, series: "B" },
  ];
  const host = mount(
    { chartType: "bar", goalField: "goal", showTooltip: true },
    goalRows,
  );
  await vi.waitFor(() =>
    expect(host.querySelectorAll("path.recharts-rectangle").length).toBe(2),
  );
  await userEvent.hover(host.querySelector("path.recharts-rectangle")!);
  await vi.waitFor(() => {
    const text = document.body.textContent ?? "";
    expect(text).toContain("A · Target");
    expect(text).toContain("B · Target");
    expect(text).toContain("25");
  });
});

it("막대 D3b — 범례 항목을 가리키면 다른 시리즈의 목표선 · 차이 띠도 흐려진다", async () => {
  const goalRows: ChartRow[] = [
    { category: "Mon", value: 12, goal: 20, series: "A" },
    { category: "Tue", value: 30, goal: 24, series: "A" },
    { category: "Mon", value: 20, goal: 26, series: "B" },
    { category: "Tue", value: 8, goal: 14, series: "B" },
  ];
  const host = mount(
    { chartType: "bar", goalField: "goal", showLegend: true },
    goalRows,
  );
  await vi.waitFor(() =>
    expect(
      host.querySelectorAll("[data-chart-legend-key]").length,
    ).toBeGreaterThanOrEqual(2),
  );
  const shown = (el: Element) => {
    let o = 1;
    for (let e: Element | null = el; e && e !== host; e = e.parentElement)
      o *= Number(getComputedStyle(e).opacity);
    return o;
  };
  const marks = () => [
    ...host.querySelectorAll('[data-chart-decoration] line[stroke-width="2"]'),
    ...Array.from(host.querySelectorAll("[data-chart-decoration] rect")).filter(
      (r) => r.getAttribute("width") === "1",
    ),
  ];
  expect(marks()).toHaveLength(8);
  const legend = host.querySelectorAll("[data-chart-legend-key]")[1];
  await userEvent.hover(legend);
  // 가리킨 B 의 넷은 그대로, A 의 넷은 흐림.
  await vi.waitFor(() => {
    const o = marks().map(shown);
    expect(o.filter((v) => v < 0.5)).toHaveLength(4);
    expect(o.filter((v) => v === 1)).toHaveLength(4);
  });
});

it("막대 D3b — 누적 막대는 목표 표시가 없으니 툴팁 목표 줄도 없다 (Codex 판독)", async () => {
  const goalRows: ChartRow[] = [
    { category: "Mon", value: 12, goal: 20, series: "A" },
    { category: "Mon", value: 20, goal: 25, series: "B" },
  ];
  const host = mount(
    {
      chartType: "bar",
      goalField: "goal",
      showTooltip: true,
      stackType: "stacked",
    },
    goalRows,
  );
  await vi.waitFor(() =>
    expect(host.querySelectorAll("path.recharts-rectangle").length).toBe(2),
  );
  await userEvent.hover(host.querySelector("path.recharts-rectangle")!);
  // 툴팁이 뜬 뒤 (시리즈 두 줄) 에 목표 줄이 없는지 본다.
  const tip = () =>
    document.querySelector<HTMLElement>(".react-aria-Chart-tooltip");
  await vi.waitFor(() => {
    expect(tip()?.textContent ?? "").toContain("12");
    expect(tip()?.textContent ?? "").toContain("20");
  });
  expect(tip()!.textContent).not.toContain("Target");
});
