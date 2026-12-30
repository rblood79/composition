/**
 * ADR-352 G3 — 구간: 상세 둘과 개요, 끌기 경계 (3.9 / 4 / 4.1 px), 역방향 · 끝 충돌 · 취소 · 키보드 · 초기화, Ctrl/Cmd + 휠,
 * 이동, 표와의 행 연결. 실제 브라우저에 그린 Preview DOM 을 본다.
 */
import { useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chart } from "../Chart";
import { attachCatalogTableSync } from "../../catalog/runtime/tableChartSync";
import { CHART_DEFAULT_PROPS, type ChartRow } from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
});

const DAY = 86_400_000;
const ROWS: ChartRow[] = Array.from({ length: 24 }, (_, i) => ({
  id: `r${i}`,
  day: new Date(Date.UTC(2026, 2, 20) + i * DAY).toISOString().slice(0, 10),
  value: 10 + ((i * 7) % 13),
}));
const BASE = {
  ...CHART_DEFAULT_PROPS,
  chartType: "line",
  dimension: "day",
  metric: "value",
  color: "",
  dimensionScale: "time",
  isAnimationActive: false,
  showLegend: false,
};
const STYLE = { width: 480, height: 220, boxSizing: "border-box" };

async function mount(
  charts: readonly Record<string, unknown>[],
  rows: ChartRow[] = ROWS,
) {
  host ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(host);
  root.render(
    charts.map((own, i) => (
      <Chart
        key={i}
        {...(BASE as object)}
        data={rows}
        style={STYLE as object}
        {...own}
      />
    )),
  );
  await vi.waitFor(
    () =>
      expect(host!.querySelectorAll("[data-chart-targets]")).toHaveLength(
        charts.length,
      ),
    { timeout: 8000 },
  );
}
const chart = (i: number) =>
  host!.querySelectorAll<HTMLElement>(".react-aria-Chart")[i]!;
const surface = (i: number) =>
  chart(i).querySelector<HTMLElement>("[data-chart-targets]")!;
/** 그린 선의 점 수 — 보이는 관측 수. */
const points = (i: number) =>
  (
    chart(i)
      .querySelector(".recharts-line-curve")
      ?.getAttribute("d")
      ?.match(/[MLC]/g) ?? []
  ).length;
const fire = (
  el: Element,
  type: string,
  x: number,
  y = 100,
  init: PointerEventInit = {},
) => {
  const box = el.getBoundingClientRect();
  el.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 7,
      pointerType: "mouse",
      button: 0,
      clientX: box.left + x,
      clientY: box.top + y,
      buttons: type === "pointerdown" || type === "pointermove" ? 1 : 0,
      ...init,
    }),
  );
};
const drag = (el: Element, from: number, to: number) => {
  fire(el, "pointerdown", from);
  fire(el, "pointermove", (from + to) / 2);
  fire(el, "pointermove", to);
  fire(el, "pointerup", to);
};
const key = (el: Element, name: string, init: KeyboardEventInit = {}) =>
  el.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: name,
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
const settle = () => new Promise((done) => setTimeout(done, 60));
const tool = (i: number, name: string) =>
  chart(i).querySelector<HTMLButtonElement>(
    `[data-chart-range-tool="${name}"]`,
  )!;
const wheel = (el: Element, x: number, init: WheelEventInit) => {
  const box = el.getBoundingClientRect();
  const event = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    clientX: box.left + x,
    clientY: box.top + 110,
    ...init,
  });
  el.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("ADR-352 G3 — 상세 둘과 개요", () => {
  const LINKED = [
    { syncId: "g", syncRange: "overview" },
    { syncId: "g", syncRange: "detail" },
    { syncId: "g", syncRange: "detail" },
    { syncId: "g" },
  ];
  it("개요를 230px 끌면 상세 둘만 좁아지고, 역방향도 같고, Escape 로 모두 돌아온다", async () => {
    await mount(LINKED);
    expect([0, 1, 2, 3].map(points)).toEqual([24, 24, 24, 24]);
    drag(surface(0), 120, 350);
    await vi.waitFor(() => expect(points(1)).toBeLessThan(24));
    const narrowed = points(1);
    expect(narrowed).toBeGreaterThan(4);
    expect(points(2)).toBe(narrowed);
    // 개요는 전체를, 구간을 켜지 않은 차트는 그대로.
    expect([points(0), points(3)]).toEqual([24, 24]);
    key(surface(0), "Escape");
    await vi.waitFor(() => expect(points(1)).toBe(24));
    drag(surface(0), 350, 120);
    await vi.waitFor(() => expect(points(1)).toBe(narrowed));
    expect(points(2)).toBe(narrowed);
  });

  it("손잡이 — 키보드로 한 칸, 끝에서 멈추고 서로 지나치지 않는다", async () => {
    await mount(LINKED.slice(0, 2));
    await vi.waitFor(() =>
      expect(
        host!.querySelectorAll("[data-chart-overview-handle]"),
      ).toHaveLength(2),
    );
    const input = (end: string) =>
      host!.querySelector<HTMLInputElement>(
        `[data-chart-overview-handle="${end}"] input`,
      )!;
    expect(input("start").getAttribute("aria-label")).toContain("2026-03-20");
    input("start").focus();
    key(input("start"), "ArrowRight");
    await vi.waitFor(() => expect(points(1)).toBe(23));
    key(input("start"), "ArrowLeft");
    key(input("start"), "ArrowLeft");
    await settle();
    expect(points(1)).toBe(24);
    key(input("start"), "End");
    await settle();
    expect(points(1)).toBeGreaterThanOrEqual(2);
  });

  it("개요의 구간 안을 끌면 폭을 지킨 채 옮기고 끝에서 멈춘다", async () => {
    await mount(LINKED.slice(0, 2));
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-overview]")).not.toBeNull(),
    );
    drag(surface(0), 100, 220);
    await vi.waitFor(() => expect(points(1)).toBeLessThan(24));
    const width = points(1);
    const first = () => chart(1).textContent;
    const before = first();
    await settle();
    drag(surface(0), 160, 470);
    await vi.waitFor(() => expect(first()).not.toBe(before));
    expect(points(1)).toBe(width);
  });

  it("상세에서 전체로 되돌리면 묶음 모두 돌아온다", async () => {
    await mount(LINKED.slice(0, 3));
    drag(surface(0), 100, 220);
    await vi.waitFor(() => expect(points(2)).toBeLessThan(24));
    await vi.waitFor(() =>
      expect(chart(1).querySelector("[data-chart-zoom-reset]")).not.toBeNull(),
    );
    chart(1)
      .querySelector<HTMLButtonElement>("[data-chart-zoom-reset]")!
      .click();
    await vi.waitFor(() => expect([1, 2].map(points)).toEqual([24, 24]));
    expect(chart(0).querySelector("[data-chart-zoom-reset]")).toBeNull();
  });

  it("손잡이에 초점이 있을 때의 Escape 도 되돌린다", async () => {
    await mount(LINKED.slice(0, 2));
    const start = await vi.waitFor(() => {
      const el = host!.querySelector<HTMLInputElement>(
        '[data-chart-overview-handle="start"] input',
      );
      expect(el).not.toBeNull();
      return el!;
    });
    start.focus();
    key(start, "ArrowRight");
    await vi.waitFor(() => expect(points(1)).toBe(23));
    key(start, "End");
    await vi.waitFor(() => expect(points(1)).toBe(2));
    key(start, "Escape");
    await vi.waitFor(() => expect(points(1)).toBe(24));
  });

  it("날짜순이 아닌 막대도 같은 날만 남긴다", async () => {
    await mount(
      [
        LINKED[0]!,
        { ...LINKED[1], chartType: "bar", dimensionScale: "category" },
      ],
      [...ROWS].reverse(),
    );
    const bars = () =>
      chart(1).querySelectorAll(".recharts-bar-rectangle").length;
    expect(bars()).toBe(24);
    drag(surface(0), 100, 220);
    await vi.waitFor(() => expect(bars()).toBeLessThan(12));
    expect(bars()).toBeGreaterThan(3);
  });

  it("빠르게 끌어 그림 밖에서 놓은 이동은 남지 않는다", async () => {
    await mount(LINKED.slice(0, 2));
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-overview]")).not.toBeNull(),
    );
    drag(surface(0), 100, 220);
    await vi.waitFor(() => expect(points(1)).toBeLessThan(24));
    await settle();
    const axis = () =>
      chart(1).querySelector("[data-chart-decoration]")!.textContent;
    const before = axis();
    fire(surface(0), "pointerdown", 160);
    // (놓은 것을 듣지 못했다 — 다음 이동에는 눌린 버튼이 없다.)
    fire(surface(0), "pointermove", 200, 100, { buttons: 0 });
    fire(surface(0), "pointermove", 320, 100, { buttons: 0 });
    await settle();
    fire(surface(0), "pointerleave", 320);
    await vi.waitFor(() => expect(axis()).toBe(before));
  });

  it("데이터가 바뀐 상세도 받은 구간을 지키고, 겹치지 않으면 비었다고 알린다", async () => {
    await mount(LINKED.slice(0, 2));
    drag(surface(0), 100, 220);
    await vi.waitFor(() => expect(points(1)).toBeLessThan(24));
    root!.render(
      LINKED.slice(0, 2).map((own, i) => (
        <Chart
          key={i}
          {...(BASE as object)}
          data={i === 1 ? [{ id: "x", day: "2030-01-01", value: 3 }] : ROWS}
          style={STYLE as object}
          {...(own as object)}
        />
      )),
    );
    await vi.waitFor(() =>
      expect(
        chart(1).querySelector("[data-chart-range-outside]"),
      ).not.toBeNull(),
    );
  });
});

describe("ADR-352 G3 — 옛 설정만 쓰는 차트", () => {
  it("같은 내용의 새 행이 와도 범위 확대가 된다", async () => {
    await mount([{ brush: "zoom" }]);
    await mount(
      [{ brush: "zoom" }],
      ROWS.map((row) => ({ ...row })),
    );
    drag(surface(0), 100, 220);
    await vi.waitFor(() => expect(points(0)).toBeLessThan(12));
    await mount(
      [{ brush: "zoom" }],
      ROWS.map((row) => ({ ...row })),
    );
    expect(points(0)).toBeGreaterThan(3);
  });

  it("차원이 다른 두 차트는 같은 행을 나눠 가져도 서로 가리키지 않는다", async () => {
    const scope = { page: "p", item: "", source: "flights", keyField: "id" };
    await mount(
      [
        { syncId: "d", syncScope: scope },
        {
          syncId: "d",
          syncScope: scope,
          chartType: "bar",
          dimensionScale: "category",
          dimension: "base",
        },
      ],
      ROWS.map((row, i) => ({ ...row, base: i % 2 ? "B1" : "B2" })),
    );
    await settle();
    surface(0).focus();
    key(surface(0), "Home");
    await settle();
    await settle();
    expect(chart(1).querySelector("[data-chart-interaction] text")).toBeNull();
  });
});

describe("ADR-352 G3 — 누르기와 끌기의 경계", () => {
  it.each([
    [3.9, false],
    [4, true],
    [4.1, true],
  ])("%s px → 누르기가 취소됐다 %s", async (distance, cancelled) => {
    const pressed: string[] = [];
    await mount([
      {
        brush: "select",
        selectionMode: "single",
        onSelectionChange: (keys: Set<string>) => pressed.push([...keys][0]!),
        showDots: true,
      },
    ]);
    const dot = chart(0).querySelector<SVGCircleElement>(
      ".recharts-line-dots > *, [data-chart-selection-dots] path",
    )!;
    const a = dot.getBoundingClientRect();
    const box = surface(0).getBoundingClientRect();
    const x = a.left + a.width / 2 - box.left;
    const y = a.top + a.height / 2 - box.top;
    fire(surface(0), "pointerdown", x, y);
    fire(surface(0), "pointermove", x + distance, y);
    // 되돌아와도 최대 이동 거리가 기준이다.
    fire(surface(0), "pointermove", x, y);
    fire(surface(0), "pointerup", x, y);
    await settle();
    expect(pressed.length).toBe(cancelled ? 0 : 1);
  });

  it("취소 · 캡처 상실은 구간을 정하지 않는다", async () => {
    await mount([{ brush: "zoom" }]);
    for (const end of ["pointercancel", "lostpointercapture"]) {
      fire(surface(0), "pointerdown", 120);
      fire(surface(0), "pointermove", 300);
      fire(surface(0), end, 300);
      fire(surface(0), "pointerup", 300);
      await settle();
      expect(points(0)).toBe(24);
    }
  });

  it("Enter 로 구간을 정한 뒤 누른 채인 Enter 는 표식을 실행하지 않는다", async () => {
    const ran: string[] = [];
    await mount([{ brush: "zoom", onAction: (k: string) => ran.push(k) }]);
    surface(0).focus();
    key(surface(0), "ArrowRight", { shiftKey: true });
    await settle();
    key(surface(0), "ArrowRight", { shiftKey: true });
    await settle();
    key(surface(0), "Enter");
    await vi.waitFor(() => expect(points(0)).toBe(3));
    key(surface(0), "Enter", { repeat: true });
    await settle();
    expect(ran).toEqual([]);
  });
});

describe("ADR-352 G3 — 확대 · 이동", () => {
  const TOOLS = [{ zoomControls: true, rangePresets: ["7", "14"] }];
  it("초점과 포인터가 안에 있을 때의 Ctrl/Cmd + 휠만 소비한다", async () => {
    await mount(TOOLS);
    await vi.waitFor(() => expect(tool(0, "in")).not.toBeNull());
    await settle();
    expect(wheel(surface(0), 240, { deltaY: -120, ctrlKey: true })).toBe(false);
    surface(0).focus();
    expect(wheel(surface(0), 240, { deltaY: -120 })).toBe(false);
    expect(wheel(surface(0), 2, { deltaY: -120, ctrlKey: true })).toBe(false);
    expect(points(0)).toBe(24);
    expect(wheel(surface(0), 240, { deltaY: -120, metaKey: true })).toBe(true);
    await vi.waitFor(() => expect(points(0)).toBeLessThan(24));
  });

  it("확대를 켜지 않은 차트의 Ctrl + 휠은 브라우저 것이다", async () => {
    await mount([{ brush: "zoom" }]);
    surface(0).focus();
    expect(wheel(surface(0), 240, { deltaY: -120, ctrlKey: true })).toBe(false);
  });

  it("버튼 — 확대 · 이동 · 기간 · 전체", async () => {
    await mount(TOOLS);
    await vi.waitFor(() => expect(tool(0, "in")).not.toBeNull());
    expect(tool(0, "out").disabled).toBe(true);
    tool(0, "in").click();
    await vi.waitFor(() => expect(points(0)).toBe(12));
    tool(0, "next").click();
    await settle();
    expect(points(0)).toBe(12);
    tool(0, "last-7").click();
    await vi.waitFor(() => expect(points(0)).toBe(7));
    expect(tool(0, "next").disabled).toBe(true);
    tool(0, "all").click();
    await vi.waitFor(() => expect(points(0)).toBe(24));
  });

  it("이동 모드의 끌기는 폭을 지키고, Escape 는 누른 때로 되돌린다", async () => {
    await mount([{ ...TOOLS[0], brush: "zoom" }]);
    await vi.waitFor(() => expect(tool(0, "in")).not.toBeNull());
    tool(0, "last-7").click();
    await vi.waitFor(() => expect(points(0)).toBe(7));
    tool(0, "pan").click();
    await settle();
    const label = () =>
      chart(0).querySelector("[data-chart-decoration]")!.textContent;
    const at = label();
    fire(surface(0), "pointerdown", 100);
    fire(surface(0), "pointermove", 200);
    fire(surface(0), "pointermove", 420);
    await vi.waitFor(() => expect(label()).not.toBe(at));
    expect(points(0)).toBe(7);
    key(surface(0), "Escape");
    await vi.waitFor(() => expect(label()).toBe(at));
    fire(surface(0), "pointerup", 420);
    expect(points(0)).toBe(7);
  });
});

describe("ADR-352 G3 — 표의 행", () => {
  const scope = { page: "p", item: "", source: "flights", keyField: "id" };
  const table = (keys: readonly string[]) => {
    const el = document.createElement("div");
    el.innerHTML = keys
      .map((k) => `<div role="row" data-key="${k}"><span>${k}</span></div>`)
      .join("");
    host!.append(el);
    return el;
  };
  const marked = (el: Element) =>
    [...el.querySelectorAll("[data-sync-active]")].map(
      (row) => (row as HTMLElement).dataset.key,
    );

  it("차트가 가리킨 행만 표시하고, 다시 쓰는 가상 행을 따라간다 · 표의 행은 차트를 가리킨다", async () => {
    await mount([{ syncId: "t", syncScope: scope }]);
    const el = table(["r3", "r0", "r1"]);
    const leave = attachCatalogTableSync(el, "t", scope);
    surface(0).focus();
    key(surface(0), "Home");
    await vi.waitFor(() => expect(marked(el)).toEqual(["r0"]));
    // 가상 행이 다른 기록으로 바뀐다 — 자리가 아니라 key 를 따른다.
    const rows = el.querySelectorAll<HTMLElement>('[role="row"]');
    rows[1]!.dataset.key = "r9";
    rows[2]!.dataset.key = "r0";
    await vi.waitFor(() => expect(marked(el)).toEqual(["r0"]));
    expect(rows[2]!.hasAttribute("data-sync-active")).toBe(true);
    key(surface(0), "Escape");
    await vi.waitFor(() => expect(marked(el)).toEqual([]));
    fire(rows[0]!.firstElementChild!, "pointerover", 1, 1);
    await vi.waitFor(() =>
      expect(
        chart(0).querySelector("[data-chart-interaction] text")?.textContent,
      ).toContain("2026-03-23"),
    );
    leave();
    await vi.waitFor(() =>
      expect(
        chart(0).querySelector("[data-chart-interaction] text"),
      ).toBeNull(),
    );
  });

  it("겹치는 key · 다른 원천 · 다른 key 열은 잇지 않는다", async () => {
    const twice = ROWS.map((row, i) => (i < 2 ? { ...row, id: "same" } : row));
    await mount([{ syncId: "t", syncScope: scope }], twice);
    const own = table(["same", "r2"]);
    const other = table(["r2"]);
    const byName = table(["r2"]);
    const leaves = [
      attachCatalogTableSync(own, "t", scope),
      attachCatalogTableSync(other, "t", { ...scope, source: "pilots" }),
      attachCatalogTableSync(byName, "t", { ...scope, keyField: "name" }),
    ];
    surface(0).focus();
    key(surface(0), "Home");
    await settle();
    expect(marked(own)).toEqual([]);
    key(surface(0), "ArrowRight");
    key(surface(0), "ArrowRight");
    await vi.waitFor(() => expect(marked(own)).toEqual(["r2"]));
    expect([marked(other), marked(byName)]).toEqual([[], []]);
    leaves.forEach((leave) => leave());
  });
});

describe("ADR-352 Phase 3 — 가리킨 값의 알림", () => {
  it("가리키면 그 값, 놓으면 마지막 값", async () => {
    const said: Record<string, unknown>[] = [];
    await mount([
      { onActiveChange: (v: Record<string, unknown>) => said.push(v) },
    ]);
    await vi.waitFor(() => expect(said.at(-1)?.title).toBe("2026-04-12"));
    expect(said.at(-1)?.active).toBe(false);
    surface(0).focus();
    key(surface(0), "Home");
    await vi.waitFor(() =>
      expect(said.at(-1)).toMatchObject({ active: true, title: "2026-03-20" }),
    );
    key(surface(0), "Escape");
    await vi.waitFor(() => expect(said.at(-1)?.title).toBe("2026-04-12"));
    expect(said).toHaveLength(3);
  });
});

describe("ADR-352 G7 — 구간 상태가 목록의 조건이 읽을 값을 낸다", () => {
  const said = () => {
    const seen: Record<string, unknown>[] = [];
    return {
      seen,
      last: () => seen[seen.length - 1]!,
      onVisibleRangeChange: (value: Record<string, unknown>) =>
        void seen.push(value),
    };
  };
  it("전체를 볼 때는 글자뿐이고, 기간 버튼은 그 기간의 원본 날짜를 낸다 — 되돌리면 비운다", async () => {
    const { last, onVisibleRangeChange } = said();
    await mount([
      { zoomControls: true, rangePresets: ["7"], onVisibleRangeChange },
    ]);
    await vi.waitFor(() => expect(last()).toMatchObject({ count: 24 }));
    expect(last()).not.toHaveProperty("start");
    expect(last()).not.toHaveProperty("values");
    tool(0, "last-7").click();
    await vi.waitFor(() =>
      expect(last()).toMatchObject({
        count: 7,
        start: ROWS[17]!.day,
        end: ROWS[23]!.day,
        values: ROWS.slice(17).map((row) => row.day),
      }),
    );
    tool(0, "all").click();
    await vi.waitFor(() => expect(last()).toMatchObject({ count: 24 }));
    expect(last()).not.toHaveProperty("start");
  });
  it("개요는 전체를 그리면서 고른 구간의 값을 낸다", async () => {
    const { last, onVisibleRangeChange } = said();
    await mount([
      { syncId: "v", syncRange: "overview", onVisibleRangeChange },
      { syncId: "v", syncRange: "detail" },
    ]);
    drag(surface(0), 120, 350);
    await vi.waitFor(() => expect(last()).toHaveProperty("start"));
    const { start, end, count, values } = last() as {
      start: string;
      end: string;
      count: number;
      values: string[];
    };
    expect(values).toHaveLength(count);
    expect([values[0], values[count - 1]]).toEqual([start, end]);
    expect(points(1)).toBe(count);
    expect(points(0)).toBe(24);
  });
  it("이름이 범주인 막대는 고른 범주를 낸다 (순서가 없어 처음 · 끝은 없다)", async () => {
    const { last, onVisibleRangeChange } = said();
    await mount(
      [
        {
          chartType: "bar",
          dimension: "plan",
          dimensionScale: "category",
          brush: "zoom",
          onVisibleRangeChange,
        },
      ],
      ["Starter", "Pro", "Team", "Enterprise"].map((plan, i) => ({
        plan,
        value: 10 + i,
      })),
    );
    drag(surface(0), 180, 320);
    await vi.waitFor(() => expect(last()).toHaveProperty("values"));
    expect(last().values).toEqual(["Pro", "Team"]);
    expect(last()).not.toHaveProperty("start");
  });
  it("제 구간으로 거른 행을 다시 읽는 차트는 한 번 풀리고 멈춘다 (확대와 해제를 오가지 않는다)", async () => {
    const seen: string[] = [];
    const Self = () => {
      const [range, setRange] = useState<Record<string, unknown>>({});
      const rows = range.start
        ? ROWS.filter(
            (row) =>
              String(row.day) >= String(range.start) &&
              String(row.day) <= String(range.end),
          )
        : ROWS;
      return (
        <Chart
          {...(BASE as object)}
          data={rows}
          style={STYLE as object}
          {...({
            rangePresets: ["7"],
            zoomControls: true,
            onVisibleRangeChange: (value: Record<string, unknown>) => {
              seen.push(`${String(value.start)} ${String(value.count)}`);
              setRange(value);
            },
          } as object)}
        />
      );
    };
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
    root.render(<Self />);
    await vi.waitFor(() => expect(points(0)).toBe(24), { timeout: 8000 });
    tool(0, "last-7").click();
    await vi.waitFor(() => expect(seen.length).toBeGreaterThan(1));
    await new Promise((done) => setTimeout(done, 400));
    const settled = seen.length;
    expect(settled).toBeLessThan(6);
    await new Promise((done) => setTimeout(done, 300));
    expect(seen).toHaveLength(settled);
    expect(points(0)).toBe(24);
  });
  it("받은 구간에 이 차트의 행이 없으면 그 구간을 낸다 — 「전체」 와 다르다", async () => {
    const { last, onVisibleRangeChange } = said();
    const later = ROWS.map((row, i) => ({
      ...row,
      day: new Date(Date.UTC(2027, 0, 1) + i * DAY).toISOString().slice(0, 10),
    }));
    await mount([
      { syncId: "w", syncRange: "overview" },
      { syncId: "w", syncRange: "detail", data: later, onVisibleRangeChange },
    ]);
    drag(surface(0), 120, 350);
    await vi.waitFor(() => expect(last()).toHaveProperty("start"));
    expect(String(last().start)).toMatch(/^2026-0[34]/);
    expect(last().end! >= last().start!).toBe(true);
  });
  it("달만 적은 날짜는 마지막 달의 끝 날까지다", async () => {
    const { last, onVisibleRangeChange } = said();
    await mount(
      [
        {
          chartType: "bar",
          dimensionScale: "category",
          rangePresets: ["2"],
          zoomControls: true,
          onVisibleRangeChange,
        },
      ],
      Array.from({ length: 6 }, (_, i) => ({
        day: `2026-0${i + 1}`,
        value: 10 + i,
      })),
    );
    tool(0, "last-2").click();
    await vi.waitFor(() => expect(last()).toHaveProperty("end"));
    expect(last()).toMatchObject({ start: "2026-05", end: "2026-06-30" });
  });
});

describe("ADR-352 G7 — 고른 표식이 목록의 조건이 읽을 값을 낸다", () => {
  it("점을 고르면 내부 key 가 아니라 그 날짜 값을 내고, 풀면 비운다", async () => {
    const seen: (readonly unknown[])[] = [];
    const onSelectedValuesChange = (values: readonly unknown[]) =>
      void seen.push(values);
    await mount([{ selectionMode: "multiple", onSelectedValuesChange }]);
    await vi.waitFor(() => expect(seen.at(-1)).toEqual([]));
    const press = async (name: string) => {
      key(surface(0), name);
      await settle();
    };
    await vi.waitFor(() =>
      expect(surface(0).getAttribute("role")).toBe("listbox"),
    );
    surface(0).focus();
    await press("Home");
    await press(" ");
    await vi.waitFor(() => expect(seen.at(-1)).toEqual([ROWS[0]!.day]));
    await press("ArrowRight");
    await press(" ");
    await vi.waitFor(() =>
      expect(seen.at(-1)).toEqual([ROWS[0]!.day, ROWS[1]!.day]),
    );
    await press(" ");
    await press("ArrowLeft");
    await press(" ");
    await vi.waitFor(() => expect(seen.at(-1)).toEqual([]));
  });
});
