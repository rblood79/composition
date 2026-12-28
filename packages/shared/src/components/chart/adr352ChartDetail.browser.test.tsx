/**
 * ADR-352 Phase 2 (G2 · G-D1) — 상세 고정과 상세 툴팁을 실제 입력으로 확인한다. 고정은 한 입력에 하나만 일어난다: 선택 ·
 * 실행이 없는 차트의 표식 누르기 · Enter · Space 는 고정이고, 있는 차트에서는 그 계약 그대로다 (고정은 버튼으로만).
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { loadChartFamily } from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

type Row = Record<string, string | number>;
const ROWS: Row[] = ["Mon", "Tue", "Wed", "Thu"].flatMap((category, i) => [
  { category, value: 100 + i * 50, series: "Web", cost: 10 + i },
  { category, value: 300 - i * 50, series: "App", cost: 20 + i },
]);
const escapes = vi.fn();
function mount(own: Record<string, unknown> = {}, rows: readonly Row[] = ROWS) {
  if (!root) {
    escapes.mockClear();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <div
      onKeyDown={(event) => {
        if (event.key === "Escape") escapes();
      }}
    >
      <Chart
        chartType="line"
        color="series"
        showTooltip
        tooltipPin
        isAnimationActive={false}
        {...(own as object)}
        data={rows as never}
        style={{ width: 640, height: 320 }}
      />
      <button type="button" data-outside="">
        outside
      </button>
    </div>,
  );
}
const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;
const pinButton = () =>
  host!.querySelector<HTMLButtonElement>("[data-chart-pin]")!;
const dialog = () => document.querySelector<HTMLElement>("[data-chart-pinned]");
const tip = () => host!.querySelector(".react-aria-Chart-tooltip");
const titleOf = (el: Element | null) =>
  el?.querySelector('[slot="title"], h1, h2, h3, h4')?.textContent;
const ready = () =>
  vi.waitFor(() => {
    expect(surface()).toBeTruthy();
    expect(pinButton()).toBeTruthy();
  });
const at = (fx: number, fy = 0.5) => {
  const box = surface().getBoundingClientRect();
  return { x: box.width * fx, y: box.height * fy };
};
const clickPlot = (fx: number) =>
  userEvent.click(surface(), { position: at(fx) });

describe("ADR-352 P2 — 상세 고정", () => {
  it("표식을 누르면 그 대상이 고정되고, 다른 곳을 가리키거나 눌러도 값이 그대로다", async () => {
    mount();
    await ready();
    await clickPlot(0.36);
    await vi.waitFor(() => expect(dialog()).toBeTruthy());
    const title = titleOf(dialog());
    expect(title).toBe("Tue");
    expect(dialog()!.contains(document.activeElement)).toBe(true);
    expect(dialog()!.textContent).toContain("150");
    expect(dialog()!.textContent).toContain("250");
    // 고정한 동안 툴팁은 없다 — 값은 대화상자에 있다.
    expect(tip()).toBeNull();
    await userEvent.hover(surface(), { position: at(0.95) });
    expect(titleOf(dialog())).toBe("Tue");
    await userEvent.click(host!.querySelector<HTMLElement>("[data-outside]")!);
    expect(titleOf(dialog())).toBe("Tue");
    // 다시 고정 — 그림의 다른 자리를 누르면 그 대상으로 바뀐다.
    await clickPlot(0.95);
    await vi.waitFor(() => expect(titleOf(dialog())).toBe("Thu"));
  });

  it("Escape 는 고정만 닫는다 — 바깥 층으로 올라가지 않고 초점이 그림으로, 같은 대상을 계속 가리킨다", async () => {
    mount();
    await ready();
    surface().focus();
    await userEvent.keyboard("{Home}{ArrowRight}{Enter}");
    await vi.waitFor(() => expect(titleOf(dialog())).toBe("Tue"));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(escapes).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(document.activeElement).toBe(surface()));
    expect(tip()?.textContent).toContain("Tue");
    // Space 도 같은 고정이다.
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(titleOf(dialog())).toBe("Tue"));
  });

  it("페이지를 스크롤해도 고정이 남고 대상 옆을 따라간다", async () => {
    mount();
    await ready();
    // (맨 위에 두면 RAC 가 대화상자를 화면 안으로 당긴다 — 따라가는지 재려면 여유가 있어야 한다.)
    host!.style.marginTop = "200px";
    const tall = document.createElement("div");
    tall.style.height = "3000px";
    document.body.append(tall);
    try {
      await clickPlot(0.36);
      await vi.waitFor(() => expect(dialog()).toBeTruthy());
      const gap = () =>
        dialog()!.getBoundingClientRect().top -
        surface().getBoundingClientRect().top;
      const before = gap();
      window.scrollTo(0, 60);
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(titleOf(dialog())).toBe("Tue");
      expect(Math.abs(gap() - before)).toBeLessThan(2);
    } finally {
      window.scrollTo(0, 0);
      tall.remove();
    }
  });

  it("버튼 — 마지막으로 가리킨 대상을 고정하고, 닫으면 초점이 버튼으로 돌아온다", async () => {
    mount();
    await ready();
    await userEvent.hover(surface(), { position: at(0.64) });
    await vi.waitFor(() => expect(tip()?.textContent).toContain("Wed"));
    await userEvent.click(pinButton());
    await vi.waitFor(() => expect(titleOf(dialog())).toBe("Wed"));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(dialog()).toBeNull());
    await vi.waitFor(() => expect(document.activeElement).toBe(pinButton()));
  });

  // (640px 이상은 대상 옆, 그 아래는 대상 아래에 선다 — 스크롤은 페이지와 차트를 담은 상자 둘 다.)
  it.each([
    [800, "page"],
    [800, "box"],
    [500, "page"],
    [500, "box"],
  ] as const)(
    "고정할 대상이 가로로 화면 밖이어도 대화상자는 화면 안에 열린다 (%i · %s)",
    async (width, scroller) => {
      const before = { w: window.innerWidth, h: window.innerHeight };
      await page.viewport(width, 600);
      try {
        host = document.createElement("div");
        if (scroller === "box") host.style.cssText = "overflow-x:auto";
        document.body.append(host);
        root = createRoot(host);
        root.render(
          <Chart
            chartType="line"
            color="series"
            showTooltip
            tooltipPin
            isAnimationActive={false}
            data={ROWS as never}
            style={{ width: 1600, height: 320 }}
          />,
        );
        await ready();
        if (scroller === "box") host.scrollLeft = 2000;
        else window.scrollTo(2000, 0);
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(surface().getBoundingClientRect().left).toBeLessThan(-600);
        // (가리킨 적이 없다 — 버튼은 첫 대상을 고정하고, 그 자리는 화면 왼쪽 밖이다.)
        await userEvent.click(pinButton());
        await vi.waitFor(() => expect(titleOf(dialog())).toBe("Mon"));
        await new Promise((resolve) => setTimeout(resolve, 200));
        const box = dialog()!.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(window.innerWidth);
        expect(dialog()!.contains(document.activeElement)).toBe(true);
      } finally {
        window.scrollTo(0, 0);
        await page.viewport(before.w, before.h);
      }
    },
  );

  it("선택을 켠 차트 — 누르기는 선택 한 번이고 고정하지 않는다", async () => {
    const onSelectionChange = vi.fn();
    mount({
      chartType: "bar",
      selectionMode: "single",
      onSelectionChange,
    });
    await ready();
    const bar = host!
      .querySelector("[data-chart-bar]")!
      .getBoundingClientRect();
    const box = surface().getBoundingClientRect();
    await userEvent.click(surface(), {
      position: {
        x: bar.x + bar.width / 2 - box.x,
        y: bar.y + bar.height / 2 - box.y,
      },
    });
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
    await userEvent.click(pinButton());
    await vi.waitFor(() => expect(dialog()).toBeTruthy());
    expect(onSelectionChange).toHaveBeenCalledTimes(1);
  });

  it("앞에 행이 끼어들어도 같은 이름을 따라간다 · 사라지면 닫고 알린다", async () => {
    mount();
    await ready();
    await clickPlot(0.36);
    await vi.waitFor(() => expect(titleOf(dialog())).toBe("Tue"));
    const first: Row[] = [
      { category: "Sun", value: 1, series: "Web", cost: 1 },
      { category: "Sun", value: 2, series: "App", cost: 1 },
    ];
    mount({}, [
      ...first,
      ...ROWS.map((r) =>
        r.category === "Tue" && r.series === "Web" ? { ...r, value: 777 } : r,
      ),
    ]);
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("777"));
    expect(titleOf(dialog())).toBe("Tue");
    mount(
      {},
      ROWS.filter((r) => r.category !== "Tue"),
    );
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(
      [...host!.querySelectorAll('[role="status"]')].some((el) =>
        /no longer shown|더 이상/.test(el.textContent ?? ""),
      ),
    ).toBe(true);
  });

  it("이름이 없는 대상 (funnel) 은 값이 바뀌어도 고정이 남고 새 값을 보인다", async () => {
    await loadChartFamily("category");
    const stages = (pay: number): Row[] => [
      { category: "Visit", value: 200 },
      { category: "Signup", value: 120 },
      { category: "Pay", value: pay },
    ];
    const own = { chartType: "funnel", color: undefined };
    mount(own, stages(60));
    await ready();
    surface().focus();
    await userEvent.keyboard("{End}{Enter}");
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("60"));
    mount(own, stages(77));
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("77"));
    // 항목이 사라지면 닫는다.
    mount(own, stages(77).slice(0, 2));
    await vi.waitFor(() => expect(dialog()).toBeNull());
  });

  it("내용이 같은 점이 둘이어도 고정된다 · 그 점이 빠지면 다른 점으로 옮겨 가지 않는다", async () => {
    const own = {
      chartType: "scatter",
      color: undefined,
      dimensionScale: "time",
      jitter: 40,
    };
    const point = (value: number): Row => ({ category: "2026-01-01", value });
    const far: Row = { category: "2026-01-05", value: 90 };
    mount(own, [point(50), point(50), far]);
    await ready();
    surface().focus();
    await userEvent.keyboard("{Home}{ArrowRight}{Enter}");
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("50"));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(dialog()).toBeNull());
    // 같은 x 의 값이 다른 점 — 고정한 점이 빠지면 남은 점을 대신 보이지 않는다.
    mount(own, [point(50), point(20), far]);
    surface().focus();
    await userEvent.keyboard("{Home}{Enter}");
    await vi.waitFor(() => expect(dialog()?.textContent).toContain("50"));
    mount(own, [point(20), far]);
    await vi.waitFor(() => expect(dialog()).toBeNull());
  });

  it("레이어를 얹은 차트 (scene host) 도 같다", async () => {
    await loadChartFamily("layers");
    mount({
      chartType: "bar",
      color: "",
      layers: [{ id: "l1", type: "line", value: "cost" }],
    });
    await ready();
    await clickPlot(0.4);
    await vi.waitFor(() => expect(dialog()).toBeTruthy());
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(dialog()).toBeNull());
    expect(escapes).not.toHaveBeenCalled();
  });

  it("긴 이름 16 계열 — 대화상자는 모두 보이고 화면을 넘지 않는다", async () => {
    const long = Array.from({ length: 16 }, (_, i) =>
      ["Mon", "Tue"].map((category) => ({
        category,
        value: i + 1,
        series: `아주 긴 계열 이름 ${i + 1} — International operations and maintenance`,
      })),
    ).flat();
    mount({}, long);
    await ready();
    await clickPlot(0.2);
    await vi.waitFor(() => expect(dialog()).toBeTruthy());
    expect(dialog()!.querySelectorAll("[data-chart-pinned-row]")).toHaveLength(
      16,
    );
    const box = dialog()!.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(window.innerWidth);
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(dialog()!.scrollWidth).toBeLessThanOrEqual(dialog()!.clientWidth);
  });
});

describe("ADR-352 P2 — 상세 툴팁 · 배지 · 가운데 값", () => {
  it("비교 · 점유율 · 상세 행이 툴팁에 나온다", async () => {
    mount({
      tooltipPin: false,
      tooltipCompare: "previous",
      tooltipShare: true,
      tooltipFields: [{ field: "cost", label: "비용", aggregate: "sum" }],
    });
    await vi.waitFor(() => expect(surface()).toBeTruthy());
    await userEvent.hover(surface(), { position: at(0.36) });
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-change]")).toBeTruthy(),
    );
    const text = tip()!.textContent!;
    // Web 100 → 150 (+50 %), 150 / 400 · 비용 11 + 21.
    expect(text).toContain("+50%");
    expect(text).toContain("37.5%");
    expect(text).toContain("비용");
    expect(text).toContain("32");
  });

  it("값 배지는 첫 계열의 값 자리에 선다 · 안내선 없음 · 고리", async () => {
    mount({
      tooltipPin: false,
      axisBadge: "both",
      guideLine: "none",
      hoverPoint: "ring",
    });
    await vi.waitFor(() => expect(surface()).toBeTruthy());
    await userEvent.hover(surface(), { position: at(0.36) });
    await vi.waitFor(() =>
      expect(
        host!
          .querySelector("[data-chart-value-badge]")
          ?.getAttribute("data-chart-value-badge"),
      ).toBe("150"),
    );
    const line = host!
      .querySelector("[data-chart-value-guide]")!
      .getBoundingClientRect();
    const dot = host!
      .querySelector("[data-chart-active-point]")!
      .getBoundingClientRect();
    expect(Math.abs(line.y - (dot.y + dot.height / 2))).toBeLessThan(1.5);
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-spotlight-pill]")).toBeTruthy(),
    );
    expect(host!.querySelector("[data-chart-spotlight-guide]")).toBeNull();
    expect(host!.querySelector("[data-chart-interaction] line")).toBeNull();
  });

  it("두꺼운 점선 안내선은 둥근 끝이 틈을 메우지 않는다 · 배지는 고대비에서 제 색을 지킨다", async () => {
    mount({
      tooltipPin: false,
      axisBadge: "both",
      guideLine: "dashed",
      guideWidth: 9,
    });
    await vi.waitFor(() => expect(surface()).toBeTruthy());
    await userEvent.hover(surface(), { position: at(0.36) });
    const line = () => host!.querySelector('line[stroke-width="9"]');
    await vi.waitFor(() => expect(line()).toBeTruthy());
    const [, gap] = line()!
      .getAttribute("stroke-dasharray")!
      .split(/[ ,]+/)
      .map(Number);
    expect(gap! - 9).toBeGreaterThanOrEqual(9);
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-value-badge]")).toBeTruthy(),
    );
    for (const badge of [
      host!.querySelector("[data-chart-spotlight-pill]")!,
      host!.querySelector("[data-chart-value-badge]")!.lastElementChild!,
    ])
      expect(getComputedStyle(badge).forcedColorAdjust).toBe("none");
  });

  it("도넛 — 합계 없이 설명 글자만 있어도 가리키는 동안 그 글자가 비키고, 음수가 섞이면 비율은 줄표다", async () => {
    mount(
      {
        chartType: "pie",
        color: undefined,
        arcWidth: "medium",
        showTotal: false,
        centerLabel: "Sales",
        centerValue: "share",
        tooltipShare: true,
      },
      [
        { category: "A", value: 100 },
        { category: "B", value: -50 },
        { category: "C", value: 50 },
      ],
    );
    await ready();
    const center = () => host!.querySelector("[data-chart-active-center]");
    expect(surface().textContent).toContain("Sales");
    surface().focus();
    await userEvent.keyboard("{Home}");
    await vi.waitFor(() => expect(center()).toBeTruthy());
    expect(center()!.getAttribute("data-chart-active-center")).toBe("—");
    expect(surface().textContent).not.toContain("Sales");
  });

  it("도넛 — 가리킨 조각의 비율이 합계를 대신하고, 떼면 합계로 돌아온다", async () => {
    mount(
      {
        chartType: "pie",
        color: "",
        arcWidth: "medium",
        showTotal: true,
        tooltipPin: false,
        centerValue: "share",
      },
      [
        { category: "A", value: 100 },
        { category: "B", value: 300 },
      ],
    );
    await vi.waitFor(() => expect(surface()).toBeTruthy());
    const texts = () =>
      [...host!.querySelectorAll("svg text")].map((t) => t.textContent);
    await vi.waitFor(() => expect(texts()).toContain("400"));
    const box = surface().getBoundingClientRect();
    // 오른쪽 위 1/4 = A (12 시부터 시계 방향).
    await userEvent.hover(surface(), {
      position: {
        x: box.width / 2 + box.height * 0.27,
        y: box.height / 2 - box.height * 0.27,
      },
    });
    await vi.waitFor(() => expect(texts()).toContain("25%"));
    expect(texts()).not.toContain("400");
    await userEvent.hover(host!.querySelector("[data-outside]")!);
    await vi.waitFor(() => expect(texts()).toContain("400"));
  });
});
