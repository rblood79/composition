/**
 * ADR-352 G7 — 실제 브라우저에 그린 Preview DOM: 데이터가 없는 까닭마다의 화면 (첫 조회 · 실패와 다시 읽기 · 연결 전 · 정말 없음),
 * 가로로 넘기는 heatmap 의 키보드, 나눈 차트, Canvas 와 같은 고리 글자.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { Chart } from "../Chart";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  loadChartFamily,
  type ChartProps,
  type ChartRow,
  type TextMark,
} from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
});

const ROWS: ChartRow[] = ["A", "B", "C"].map((category, i) => ({
  category,
  value: 10 + i * 5,
}));
const BASE = {
  ...CHART_DEFAULT_PROPS,
  chartType: "bar",
  color: "",
  showTooltip: true,
  isAnimationActive: false,
};
const STYLE = { width: 480, height: 240, boxSizing: "border-box" };

function show(own: Record<string, unknown>, locale = "en-US") {
  host ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(host);
  root.render(
    <I18nProvider locale={locale}>
      <Chart
        {...(BASE as object)}
        data={ROWS}
        style={STYLE as object}
        {...own}
      />
    </I18nProvider>,
  );
}
const chart = () => host!.querySelector<HTMLElement>(".react-aria-Chart")!;
const skeleton = () =>
  chart()?.querySelector<SVGElement>("[data-chart-skeleton]") ?? null;
const until = (fn: () => void) => vi.waitFor(fn, { timeout: 8000 });

describe("데이터가 없는 까닭마다 다른 화면", () => {
  it("첫 조회 — 자리 모양과 「불러오는 중」, 가리킬 것 · 수치는 없다", async () => {
    show({ data: [], dataKeys: [], dataNotice: "loading" });
    await until(() =>
      expect(skeleton()?.getAttribute("data-chart-skeleton")).toBe("loading"),
    );
    expect(chart().dataset.chartStatus).toBe("loading");
    expect(chart().querySelector('[role="status"]')!.textContent).toMatch(
      /loading/i,
    );
    expect(chart().querySelector("[data-chart-targets]")).toBeNull();
    expect(skeleton()!.closest("svg")!.getAttribute("aria-hidden")).toBe(
      "true",
    );
    expect(skeleton()!.textContent).toBe("");
    // 도착하면 자리 모양이 사라지고 차트가 선다.
    show({});
    await until(() =>
      expect(chart().querySelector("[data-chart-targets]")).not.toBeNull(),
    );
    expect(skeleton()).toBeNull();
  });
  it("실패 — 이유와 다시 읽기 버튼, 누르면 한 번 부른다", async () => {
    const onRetry = vi.fn();
    show({ data: [], dataKeys: [], dataNotice: "failed", onRetry });
    await until(() =>
      expect(chart().querySelector('[role="alert"] button')).not.toBeNull(),
    );
    expect(skeleton()).toBeNull();
    const button = chart().querySelector<HTMLElement>('[role="alert"] button')!;
    button.focus();
    await userEvent.keyboard("{Enter}");
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it("행이 있으면 실패 · 조회 중이어도 그림을 지킨다", async () => {
    show({ dataNotice: "failed", onRetry: () => undefined });
    await until(() =>
      expect(chart().querySelector("[data-chart-targets]")).not.toBeNull(),
    );
    expect(chart().dataset.chartStatus).toBe("ready");
  });
  it("연결 전 — 멈춘 자리 모양과 그 글자, 낭독도 같은 말", async () => {
    show({ data: undefined });
    await until(() =>
      expect(skeleton()?.getAttribute("data-chart-skeleton")).toBe(
        "placeholder",
      ),
    );
    expect(skeleton()!.textContent).toContain("No data connected");
    expect(chart().querySelector('[role="status"]')!.textContent).toBe(
      "No data connected",
    );
    expect(skeleton()!.getAnimations({ subtree: true })).toHaveLength(0);
  });
  it("연결했는데 행이 없다 — 「No data」, 자리 모양이 아니다", async () => {
    show({ data: [], dataKeys: [] });
    await until(() => expect(chart().textContent).toContain("No data"));
    expect(skeleton()).toBeNull();
  });
  it("한국어 방문자에게는 한국어로 적는다 — 연결 전 · 빈 결과 · 설정 오류", async () => {
    show({ data: undefined }, "ko-KR");
    await until(() =>
      expect(skeleton()?.textContent).toBe("연결된 데이터가 없습니다"),
    );
    expect(chart().querySelector('[role="status"]')!.textContent).toBe(
      "연결된 데이터가 없습니다",
    );
    for (const chartType of ["bar", "funnel"]) {
      show({ data: [], dataKeys: [], chartType }, "ko-KR");
      await until(() => expect(chart().textContent).toBe("데이터가 없습니다"));
    }
    show({ dimension: "nowhere" }, "ko-KR");
    await until(() =>
      expect(chart().textContent).toContain("차트 설정을 확인하세요"),
    );
  });
  it("isSkeleton — 행이 있어도 자리 모양이고 글자는 없다", async () => {
    show({ isSkeleton: true });
    await until(() => expect(skeleton()).not.toBeNull());
    expect(chart().textContent).toBe("");
  });
});

describe("가로로 넘기는 heatmap — 키보드가 가려진 칸까지 간다", () => {
  const CELLS: ChartRow[] = Array.from({ length: 12 }, (_, i) =>
    ["Engine", "Hull"].map((line) => ({
      week: `W${i + 1}`,
      line,
      jobs: i + 1,
    })),
  ).flat();
  const tip = () =>
    host!.querySelector("[data-chart-tooltip-title]")?.textContent ?? "";
  const start = () =>
    Number(
      chart()
        .querySelector("[data-chart-window-n]")!
        .getAttribute("data-chart-window-start"),
    );
  it("끝 칸에서 → 는 창을 한 열 옮기고, ← 로 돌아온다", async () => {
    show({
      chartType: "heatmap",
      data: CELLS,
      dimension: "week",
      rowField: "line",
      metric: "jobs",
      cellWidth: 60,
    });
    await until(() =>
      expect(chart().querySelector("[data-chart-window-n]")).not.toBeNull(),
    );
    const surface = chart().querySelector<HTMLElement>("[data-chart-targets]")!;
    surface.focus();
    for (let i = 1; i <= 12; i++) {
      await userEvent.keyboard("{ArrowRight}");
      await until(() => expect(tip()).toBe(`Engine · W${i}`));
    }
    const last = start();
    expect(last).toBeGreaterThan(0);
    // 오른쪽 끝에서는 툴팁이 왼쪽으로 넘어가 가리킨 칸이 보인다.
    const tipBox = host!
      .querySelector(".react-aria-Chart-tooltip")!
      .getBoundingClientRect();
    const cells = [...chart().querySelectorAll("rect, path")]
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 40 && b.width < 61 && b.height > 20);
    const right = Math.max(...cells.map((b) => b.right));
    const cell = cells.find((b) => b.right === right)!;
    expect(tipBox.right).toBeLessThanOrEqual(cell.left);
    expect(tipBox.left).toBeGreaterThanOrEqual(
      chart().getBoundingClientRect().left,
    );
    // 행 이름은 제자리에 남는다.
    expect(chart().textContent).toContain("Hull");
    // 마지막 열에서는 다음 행의 보이는 첫 칸이다.
    await userEvent.keyboard("{ArrowRight}");
    await until(() => expect(tip()).toBe(`Hull · W${last + 1}`));
    await userEvent.keyboard("{ArrowLeft}");
    await until(() => expect(tip()).toBe(`Hull · W${last}`));
    expect(start()).toBe(last - 1);
  });
});

describe("Canvas 와 같은 그림", () => {
  const texts = () =>
    [...chart().querySelectorAll("text")].map((t) => t.textContent);
  it("나눈 차트 — 칸마다 이름과 그림, 가리키면 그 칸의 값", async () => {
    show({
      facetField: "site",
      facetColumns: 2,
      data: ["North", "South"].flatMap((site, k) =>
        ROWS.map((row) => ({ ...row, site, value: Number(row.value) + k })),
      ),
    });
    await until(() => {
      expect(texts()).toEqual(expect.arrayContaining(["North", "South"]));
      expect(chart().querySelector("[data-chart-targets]")).not.toBeNull();
    });
    chart().querySelector<HTMLElement>("[data-chart-targets]")!.focus();
    await userEvent.keyboard("{ArrowRight}");
    await until(() =>
      expect(
        host!.querySelector(".react-aria-Chart-tooltip")?.textContent,
      ).toContain("10"),
    );
  });
  it("나눈 차트 — 받지 않는 확대 · 구간 도구는 서지 않고, 넘친 범주도 어느 막대엔가 있다", async () => {
    show({
      facetField: "site",
      facetColumns: 2,
      brush: "zoom",
      zoomControls: true,
      layers: [{ id: "L1", type: "line", value: "value" }],
      data: ["North", "South"].flatMap((site) =>
        Array.from({ length: 60 }, (_, i) => ({
          site,
          category: `c${i}`,
          value: 1,
        })),
      ),
    });
    await until(() =>
      expect(chart().querySelector("[data-chart-targets]")).not.toBeNull(),
    );
    chart().querySelector<HTMLElement>("[data-chart-targets]")!.focus();
    await userEvent.keyboard("{End}");
    await until(() =>
      expect(
        host!.querySelector(".react-aria-Chart-tooltip")?.textContent,
      ).toContain("c59"),
    );
    expect(chart().querySelector("button")).toBeNull();
    expect(chart().textContent).not.toMatch(/zoom/i);
  });
  it("radial 누적 반원 — 값 · 고리 이름 · 가운데 글자의 자리가 scene 과 같다", async () => {
    await loadChartFamily("look");
    const own = {
      chartType: "radial",
      color: "series",
      stackType: "stacked",
      startAngle: -90,
      endAngle: 90,
      valueMax: 100,
      arcWidth: "medium",
      showAxis: true,
      showTotal: true,
      showValueLabels: true,
      showLegend: false,
      centerLabel: "used",
      centerNote: "638 free",
      data: ["Phone", "Laptop"].flatMap((category) =>
        ["Photos", "Apps"].map((series, i) => ({
          category,
          series,
          value: 20 + i * 15,
        })),
      ),
    };
    show(own);
    await until(() => expect(texts()).toContain("638 free"));
    const svg = chart().querySelector("svg")!.getBoundingClientRect();
    const scene = computeChartScene(
      { ...BASE, ...own } as unknown as ChartProps,
      own.data,
      { width: svg.width, height: svg.height },
      CHART_DEFAULT_METRICS,
    );
    const wanted = scene.marks.filter((m): m is TextMark => m.kind === "text");
    expect(wanted.map((m) => m.text)).toEqual(
      expect.arrayContaining(["20", "35", "Phone", "Laptop", "used"]),
    );
    const drawn = [...chart().querySelectorAll("text")].map((t) => ({
      text: t.textContent!,
      x: Number(t.getAttribute("x")),
      y: Number(t.getAttribute("y")),
    }));
    for (const mark of wanted)
      expect(
        drawn.some(
          (t) =>
            t.text === mark.text &&
            Math.abs(t.x - mark.x) < 1 &&
            Math.abs(t.y - mark.y) < 1,
        ),
        `${mark.text} @ ${mark.x},${mark.y} — ${JSON.stringify(drawn.filter((t) => t.text === mark.text))}`,
      ).toBe(true);
  });
  it("radial 목표 — 고리마다 제 목표가 한 바퀴다 (scene 의 호와 같은 각도)", async () => {
    show({
      chartType: "radial",
      goalField: "goal",
      arcWidth: "medium",
      cornerRadius: 0,
      data: [
        { category: "A", value: 30, goal: 60 },
        { category: "B", value: 30, goal: 120 },
      ],
      showLegend: false,
    });
    await until(() =>
      expect(
        chart().querySelectorAll(".recharts-radial-bar-sector").length,
      ).toBeGreaterThanOrEqual(2),
    );
    const [a, b] = [
      ...chart().querySelectorAll(".recharts-radial-bar-sector"),
    ].slice(-2);
    const widthOf = (el: Element) => el.getBoundingClientRect().width;
    // 반 바퀴 (A) 는 오른쪽 반원 · 반의반 바퀴 (B) 는 오른쪽 위 — 높이가 폭의 두 배 · 같음.
    const ratio = (el: Element) =>
      el.getBoundingClientRect().height / widthOf(el);
    expect(ratio(a!)).toBeCloseTo(2, 0);
    expect(ratio(b!)).toBeCloseTo(1, 0);
  });
});
