/**
 * ADR-352 Phase 2 (G2) — 범례 ↔ 그림의 양방향 강조, 가리킴 표시 (안내선 · 점 · 칸 확대 · 도형 강조), 반원 pie, 안내문, gauge 의
 * 이전 값부터 잇기를 실제 입력과 계산된 스타일로 확인한다. Canvas 와 같은 글자 · 자리는 scene 을 직접 풀어 견준다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  chartHint,
  computeChartScene,
  CHART_DEFAULT_PROPS,
  loadChartFamily,
  resolveChartMetrics,
  type ChartProps,
} from "@composition/rendering";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

// (마운트가 여백 0 을 준다 — scene 도 같은 여백으로 푼다.)
const METRICS = {
  ...resolveChartMetrics(resolveComponentRule("Chart")?.chart),
  padding: 0,
};
const SIZE = { width: 640, height: 320 };
type Row = Record<string, string | number>;

function mount(props: Record<string, unknown>, rows: readonly Row[]) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      showTooltip
      isAnimationActive={false}
      {...(props as object)}
      data={rows as never}
      style={{
        width: SIZE.width,
        height: SIZE.height,
        padding: 0,
        border: 0,
      }}
    />,
  );
}
const one = <T extends Element = SVGGraphicsElement>(selector: string) =>
  host!.querySelector<T>(selector);
const all = <T extends Element = SVGGraphicsElement>(selector: string) =>
  Array.from(host!.querySelectorAll<T>(selector));
const surface = () => one<HTMLElement>("[data-chart-targets]")!;
const ready = () => vi.waitFor(() => expect(surface()).toBeTruthy());
const opacity = (el: Element) => Number(getComputedStyle(el).opacity);
const item = (label: string) =>
  all("g[data-chart-legend-key]").find((g) => g.textContent!.includes(label))!;
/** 요소의 가운데 (그림 상자 기준). */
const spot = (el: Element, dx = 0.5, dy = 0.5) => {
  const box = el.getBoundingClientRect();
  const own = surface().getBoundingClientRect();
  return {
    x: box.x + box.width * dx - own.x,
    y: box.y + box.height * dy - own.y,
  };
};
const hoverAt = (position: { x: number; y: number }) =>
  userEvent.hover(surface(), { position });

const STAGES = [
  { category: "Visit", value: 200 },
  { category: "Signup", value: 120 },
  { category: "Pay", value: 60 },
];
const TWO = ["A", "B", "C", "D"].flatMap((category, i) => [
  { category, value: 20 + i * 5, series: "East" },
  { category, value: 60 - i * 5, series: "West" },
]);

describe("ADR-352 P2 — 범례와 그림이 서로를 가리킨다", () => {
  it("funnel — 단계 항목을 가리키면 그 단계만 남고, 단계를 가리키면 그 항목만 남는다", async () => {
    await loadChartFamily("category");
    mount(
      {
        chartType: "funnel",
        showLegend: true,
        legendPosition: "right",
        legendValues: "both",
        legendBar: true,
        hoverStyle: "spotlight",
      },
      STAGES,
    );
    await ready();
    expect(item("Signup").textContent).toContain("120 · 60%");
    // 진행 막대 — 바탕 대비 채움이 60 %, Canvas 처럼 둥근 끝.
    const bars = Array.from(item("Signup").querySelectorAll("rect[rx]"));
    const widths = bars.map((b) => Number(b.getAttribute("width")));
    expect(widths[1]! / widths[0]!).toBeCloseTo(0.6, 2);

    await hoverAt(spot(item("Signup"), 0.2, 0.3));
    await vi.waitFor(() => {
      expect(opacity(one(".chart-key-0")!)).toBeCloseTo(0.3);
      expect(opacity(one(".chart-key-1")!)).toBe(1);
      expect(opacity(item("Pay"))).toBeCloseTo(0.3);
    });
    await hoverAt(spot(one(".chart-key-0")!));
    await vi.waitFor(() => {
      expect(opacity(item("Visit"))).toBe(1);
      // (가리킴 강조의 나머지 — 참조 funnel 0.4.)
      expect(opacity(item("Signup"))).toBeCloseTo(0.4);
      expect(opacity(one(".chart-key-1 path")!)).toBeCloseTo(0.4);
    });
  });

  it("손익 범례 — 「손실」 을 가리키면 기준값 아래 조각만 남는다", async () => {
    mount(
      {
        chartType: "line",
        signColors: true,
        gainLabel: "Profit",
        lossLabel: "Loss",
        showLegend: true,
      },
      [5, -5, 5, -3].map((value, i) => ({ category: `d${i}`, value })),
    );
    await ready();
    await hoverAt(spot(item("Loss"), 0.2));
    await vi.waitFor(() => {
      expect(opacity(one(".chart-key-900")!)).toBeCloseTo(0.3);
      expect(opacity(one(".chart-key-901")!)).toBe(1);
    });
  });

  it("범례 값은 두 화면이 같은 글자고, 넘친 항목의 목록에도 있다", async () => {
    const rows = Array.from({ length: 16 }, (_, i) => ({
      category: `긴 이름을 가진 항목 ${i + 1}`,
      value: 10 + i,
    }));
    const props = {
      chartType: "pie",
      showLegend: true,
      legendPosition: "right",
      legendValues: "value",
    };
    mount(props, rows);
    await vi.waitFor(() =>
      expect(all("[data-chart-legend-more]")).toHaveLength(1),
    );
    const scene = computeChartScene(
      { ...CHART_DEFAULT_PROPS, ...props } as unknown as ChartProps,
      rows,
      SIZE,
      METRICS,
    );
    const shown = scene.legend!.items.map((i) => i.value!.text);
    const text = host!.textContent!;
    for (const value of shown) expect(text).toContain(value);
    await userEvent.click(one<HTMLElement>("[data-chart-legend-more]")!);
    await vi.waitFor(() =>
      expect(document.querySelector(".chart-legend-list")!.textContent).toMatch(
        /긴 이름을 가진 항목 1625$/,
      ),
    );
  });

  it("radar — 도형을 가리키면 그 계열만 남고 커진다 (범례가 없어도)", async () => {
    mount(
      {
        chartType: "radar",
        color: "series",
        hoverStyle: "spotlight",
        showLegend: false,
        fillArea: true,
        showDots: false,
      },
      TWO,
    );
    await vi.waitFor(() =>
      expect(all(".recharts-polygon").length).toBeGreaterThanOrEqual(2),
    );
    const shapes = all(".recharts-polygon");
    // 바깥 도형 (West — 꼭짓점 A 쪽) 의 위 끝 바로 안쪽.
    const west = shapes[1]!;
    const box = west.getBoundingClientRect();
    const own = surface().getBoundingClientRect();
    await hoverAt({
      x: own.width / 2,
      y: box.y - own.y + box.height * 0.12,
    });
    await vi.waitFor(() => {
      expect(opacity(shapes[0]!.closest(".chart-key")!)).toBeCloseTo(0.3);
      expect(opacity(west.closest(".chart-key")!)).toBe(1);
      expect(getComputedStyle(west).transform).toContain("1.05");
    });
  });
});

describe("ADR-352 P2 — 가리킴 표시", () => {
  const SPARK = [1, 4, 2, 5, 3].map((value, i) => ({
    category: `d${i}`,
    value,
  }));

  it("radar 강조는 그 차트 안에만 닿는다 — 설정을 켜지 않은 이웃 radar 는 그대로다", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    const radar = (hoverStyle: string, width: number) => (
      <Chart
        {...({
          chartType: "radar",
          color: "series",
          showTooltip: true,
          isAnimationActive: false,
          hoverStyle,
        } as object)}
        data={TWO as never}
        style={{ width, height: 320 }}
      />
    );
    root.render(
      <>
        {radar("default", 640)}
        {radar("spotlight", 400)}
      </>,
    );
    await vi.waitFor(() =>
      expect(all(".recharts-polygon").length).toBeGreaterThanOrEqual(4),
    );
    const plain = one<HTMLElement>("[data-chart-targets]")!;
    const shapes = [...plain.querySelectorAll(".recharts-polygon")];
    await userEvent.hover(plain, {
      position: {
        x: plain.getBoundingClientRect().width / 2,
        y: plain.getBoundingClientRect().height / 2 - 20,
      },
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(shapes.some((el) => el.matches(":hover"))).toBe(true);
    for (const el of shapes)
      expect(getComputedStyle(el).transform).toMatch(
        /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/,
      );
    // 기준점도 이웃의 것이 아니다.
    const styles = [...host.querySelectorAll("[data-chart-shape-focus]")];
    expect(styles).toHaveLength(1);
    expect(styles[0]!.textContent).not.toMatch(
      /(^|[},])\s*(\.recharts-polygon|svg:has)/,
    );
  });

  it("sparkline — 안내선 종류를 고르고, 강조는 가리킨 구간만 선명하다", async () => {
    await loadChartFamily("category");
    mount({ chartType: "sparkline", shape: "line" }, SPARK);
    await ready();
    await hoverAt({ x: 200, y: 100 });
    await vi.waitFor(() =>
      expect(all("[data-chart-interaction] line")).toHaveLength(1),
    );
    expect(one("[data-chart-active-points]")).toBeNull();

    mount(
      {
        chartType: "sparkline",
        shape: "line",
        guideLine: "point",
        hoverStyle: "spotlight",
      },
      SPARK,
    );
    await hoverAt({ x: 210, y: 100 });
    await vi.waitFor(() => {
      expect(all("[data-chart-interaction] > line")).toHaveLength(0);
      expect(one("[data-chart-spotlight-guide]")).toBeTruthy();
      expect(all("[data-chart-active-point]")).toHaveLength(1);
      expect(
        Math.min(...all("[data-chart-spotlight-dim]").map(opacity)),
      ).toBeLessThan(1);
    });
    mount({ chartType: "sparkline", guideLine: "none" }, SPARK);
    await hoverAt({ x: 220, y: 100 });
    await vi.waitFor(() => {
      expect(one("[data-chart-spotlight-guide]")).toBeNull();
      expect(all("[data-chart-interaction] > line")).toHaveLength(0);
    });
  });

  it("candlestick — 오른 봉과 내린 봉의 안내선 색이 다르다", async () => {
    await loadChartFamily("matrix");
    mount(
      {
        chartType: "candlestick",
        metric: "close",
        openField: "open",
        highField: "high",
        lowField: "low",
        guideLine: "plain",
      },
      [
        { category: "2026-10-01", open: 10, high: 14, low: 9, close: 13 },
        { category: "2026-10-02", open: 13, high: 14, low: 8, close: 9 },
      ],
    );
    await ready();
    const color = async (fx: number) => {
      await hoverAt({ x: SIZE.width * fx, y: 120 });
      return vi.waitFor(() => {
        const stop = one("[data-chart-spotlight-guide] stop") as SVGStopElement;
        expect(stop).toBeTruthy();
        // (고른 실선 — 끝도 또렷하다.)
        expect(stop.style.stopOpacity).toBe("1");
        return stop.style.stopColor;
      });
    };
    const up = await color(0.2);
    const down = await color(0.7);
    expect(up).toContain("positive");
    expect(down).toContain("negative");
  });

  it("calendar — 가리킨 칸이 커지고 그 단계의 범례만 남는다", async () => {
    await loadChartFamily("matrix");
    mount(
      { chartType: "calendar", hoverStyle: "grow", showLegend: true },
      Array.from({ length: 28 }, (_, i) => ({
        category: `2026-10-${String(i + 1).padStart(2, "0")}`,
        value: i + 1,
      })),
    );
    await ready();
    const cell = all("[data-chart-family] .chart-key-4 path").at(-1)!;
    await hoverAt(spot(cell));
    await vi.waitFor(() => {
      const hot = one("[data-chart-hot]")!;
      expect(getComputedStyle(hot).transform).toContain("1.3");
      const dims = all("g[data-chart-legend-key]").map(opacity);
      expect(dims.filter((o) => o === 1)).toHaveLength(1);
      expect(dims).toHaveLength(4);
    });
  });

  it("pie 확대 — 가리킨 조각은 제자리에서 커지고 나머지가 흐려진다", async () => {
    mount({ chartType: "pie", hoverStyle: "grow", showLegend: false }, [
      { category: "A", value: 1 },
      { category: "B", value: 1 },
    ]);
    await vi.waitFor(() => expect(all(".recharts-pie-sector")).toHaveLength(2));
    await hoverAt({ x: SIZE.width / 2 + 40, y: SIZE.height / 2 });
    await vi.waitFor(() => {
      const moved = all(".recharts-pie-sector *").map(
        (el) => getComputedStyle(el).transform,
      );
      expect(moved.some((t) => /matrix\(1\.0/.test(t))).toBe(true);
    });
  });
});

describe("ADR-352 P2 — 반원 · 안내문 · gauge", () => {
  it("반원 pie — DOM 조각이 scene 과 같은 상자에 그려진다", async () => {
    const rows = [
      { category: "A", value: 3 },
      { category: "B", value: 1 },
    ];
    const props = {
      chartType: "pie",
      pieSpan: "half",
      arcWidth: "medium",
      showLegend: false,
      showTotal: true,
    };
    mount(props, rows);
    await vi.waitFor(() =>
      expect(all(".recharts-pie-sector path")).toHaveLength(2),
    );
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        ...props,
        showTooltip: true,
      } as unknown as ChartProps,
      rows,
      SIZE,
      METRICS,
    );
    const arc = scene.targets![0]!.arc!;
    const own = surface().getBoundingClientRect();
    const boxes = all(".recharts-pie-sector path").map((p) =>
      p.getBoundingClientRect(),
    );
    const left = Math.min(...boxes.map((b) => b.left)) - own.x;
    const right = Math.max(...boxes.map((b) => b.right)) - own.x;
    const top = Math.min(...boxes.map((b) => b.top)) - own.y;
    const bottom = Math.max(...boxes.map((b) => b.bottom)) - own.y;
    expect(left).toBeCloseTo(arc.cx - arc.r1, 0);
    expect(right).toBeCloseTo(arc.cx + arc.r1, 0);
    expect(top).toBeCloseTo(arc.cy - arc.r1, 0);
    expect(bottom).toBeCloseTo(arc.cy, 0);
    // 가운데 글자가 구멍 안 (아래 변 위) 에 있다.
    const total = all("text").find((t) => t.textContent === "4")!;
    expect(total.getBoundingClientRect().bottom - own.y).toBeLessThan(
      arc.cy + 1,
    );
  });

  it("안내문 — 쉬는 글자는 Canvas 와 같은 자리고, 가리키면 그 대상의 값으로 바뀐다", async () => {
    await loadChartFamily("category");
    const props = { chartType: "funnel", hintText: "Hover a stage" };
    mount(props, STAGES);
    await ready();
    const idle = one('[data-chart-hint="idle"]')!;
    const hint = chartHint(props, SIZE, METRICS)!;
    const text = idle.querySelector("text")!;
    expect(text.textContent).toBe("Hover a stage");
    expect(Number(text.getAttribute("y"))).toBeCloseTo(hint.mark.y, 1);
    expect(surface().getBoundingClientRect().height).toBe(hint.size.height);
    await hoverAt({ x: SIZE.width / 2, y: 130 });
    await vi.waitFor(() => {
      const active = one('[data-chart-hint="active"] text')!;
      expect(active.textContent).toMatch(/^Signup · Count 120/);
      expect(active.getAttribute("y")).toBe(text.getAttribute("y"));
      expect(getComputedStyle(idle).visibility).toBe("hidden");
    });
    await userEvent.unhover(surface());
    await vi.waitFor(() =>
      expect(getComputedStyle(idle).visibility).toBe("visible"),
    );
  });

  it("묶은 사건 — 날짜를 가리키면 툴팁이 그날의 사건을 모두 편다", async () => {
    mount(
      {
        chartType: "line",
        groupEvents: true,
        annotations: [
          { type: "event", x: "b", label: "Release" },
          { type: "event", x: "b", label: "Incident" },
        ],
      },
      ["a", "b", "c"].map((category, i) => ({ category, value: i + 1 })),
    );
    await ready();
    expect(host!.textContent).toContain("Release +1");
    await hoverAt({ x: SIZE.width / 2 + 10, y: 120 });
    await vi.waitFor(() =>
      expect(one(".react-aria-Chart-tooltip")!.textContent).toMatch(
        /Release.*Incident/,
      ),
    );
  });

  it("gauge — 값이 바뀌면 이전 값과 새 값 사이를 지난다 (동작을 끄면 바로)", async () => {
    await loadChartFamily("kpi");
    const row = (value: number) => [{ category: "A", value }];
    const live = {
      chartType: "gauge",
      valueMin: 0,
      valueMax: 100,
      isAnimationActive: true,
      animationDuration: 600,
    };
    mount(live, row(20));
    await vi.waitFor(() => expect(host!.textContent).toContain("20"));
    await new Promise((r) => setTimeout(r, 800));
    const seen = new Set<string>();
    mount(live, row(80));
    const until = performance.now() + 900;
    while (performance.now() < until) {
      seen.add(host!.querySelector("[data-chart-family]")!.textContent!);
      await new Promise((r) => requestAnimationFrame(r));
    }
    const values = [...seen].map((t) => parseFloat(t)).filter(Number.isFinite);
    expect(values.some((v) => v > 20 && v < 80)).toBe(true);
    expect(values.at(-1)).toBe(80);
    mount({ ...live, isAnimationActive: false }, row(30));
    await vi.waitFor(() =>
      expect(
        parseFloat(host!.querySelector("[data-chart-family]")!.textContent!),
      ).toBe(30),
    );
  });
});
