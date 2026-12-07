/**
 * ADR-327 Phase 3 — 선택 · 실행을 켠 Chart (사용자 결정 4 = listbox · 한 줄 순서, 규칙 = RAC toggle 방식). 두 host:
 * Recharts (두 시리즈 bar) · family (Bar List).
 *
 * 기대값 (하드코딩): bar 4 범주 × 2 시리즈 = option 8, 순서 Mon·a → Mon·b → Tue·a … · 누르기 = 그 막대 선택 (나머지 7 neutral)
 * · Space · Esc · Enter (실행) · 선택을 켜지 않은 Chart 는 role · option 이 없다 (HC1).
 */
import React, { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChartRow } from "@composition/rendering";
import { userEvent } from "vitest/browser";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { catalogChartItems } from "../../catalog/runtime/chartItems";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 4 },
  { category: "Mon", series: "b", value: 6 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Tue", series: "b", value: 2 },
  { category: "Wed", series: "a", value: 7 },
  { category: "Wed", series: "b", value: 3 },
  { category: "Thu", series: "a", value: 8 },
  { category: "Thu", series: "b", value: 9 },
];
const K = (c: string, s: string) => JSON.stringify([c, s]);

function draw(props: Record<string, unknown>, data: ChartRow[] = ROWS) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  flushSync(() =>
    root!.render(
      <Chart
        chartType="bar"
        dimension="category"
        metric="value"
        color="series"
        showLegend={false}
        isAnimationActive={false}
        {...(props as object)}
        data={data}
        style={{ width: 480, height: 320 }}
      />,
    ),
  );
}

const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;
/** 막대 — 그림 순서 (x) : Mon·a, Mon·b, Tue·a … (Recharts 는 시리즈별로 그린다). */
const bars = () =>
  [
    ...host!.querySelectorAll<SVGGraphicsElement>(
      ".recharts-bar-rectangle path",
    ),
  ]
    .filter((el) => el.getBBox().height > 0)
    .sort((a, b) => a.getBBox().x - b.getBBox().x);
const fill = (el: Element) => {
  const f = el.getAttribute("fill") ?? "";
  return f.startsWith("url(#")
    ? (host!
        .querySelector(`[id="${f.slice(5, -1)}"] stop`)
        ?.getAttribute("style") ?? "")
    : f;
};
const neutral = () =>
  bars().filter((el) => fill(el).includes("--chart-others")).length;

/** 막대 가운데를 누름 (움직이지 않은 pointerdown · pointerup). `at` = 다른 자리 (막대 위 빈 띠) · `button` = 버튼. */
function pressBar(
  el: Element,
  { above = false, button = 0 }: { above?: boolean; button?: number } = {},
) {
  const r = el.getBoundingClientRect();
  const init = {
    bubbles: true,
    clientX: r.x + r.width / 2,
    clientY: above ? r.y - 8 : r.y + r.height / 2,
    pointerType: "mouse",
    isPrimary: true,
    button,
  };
  flushSync(() =>
    surface().dispatchEvent(new PointerEvent("pointerdown", init)),
  );
  flushSync(() => surface().dispatchEvent(new PointerEvent("pointerup", init)));
}
const key = (k: string) =>
  flushSync(() =>
    surface().dispatchEvent(
      new KeyboardEvent("keydown", { key: k, bubbles: true }),
    ),
  );

describe("ADR-327 Phase 3 — 선택 · 실행 (listbox)", () => {
  it("HC1 — 선택 · 실행을 켜지 않은 Chart 는 role · option 이 없다", async () => {
    draw({ showTooltip: true });
    await vi.waitFor(() => expect(surface()).not.toBeNull());
    expect(surface().getAttribute("role")).toBeNull();
    key("ArrowRight");
    expect(host!.querySelector("[role=option]")).toBeNull();
  });

  it("listbox — 한 줄 순서 · 이름 · 순번 · activedescendant", async () => {
    const changes: string[][] = [];
    draw({
      selectionMode: "multiple",
      onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
    });
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    expect(surface().getAttribute("role")).toBe("listbox");
    expect(surface().getAttribute("aria-multiselectable")).toBe("true");
    key("ArrowRight");
    key("ArrowRight");
    const active = surface().getAttribute("aria-activedescendant")!;
    const option = host!.querySelector(`[id="${active}"]`)!;
    expect(option.getAttribute("role")).toBe("option");
    expect(option.getAttribute("aria-posinset")).toBe("2");
    expect(option.getAttribute("aria-setsize")).toBe("8");
    expect(option.getAttribute("aria-selected")).toBe("false");
    expect(option.textContent).toBe("Mon, b 6");
    // Space = 선택 (실행 값 — 알림은 Set).
    key(" ");
    expect(changes).toEqual([[K("Mon", "b")]]);
    expect(
      host!
        .querySelector(
          `[id="${surface().getAttribute("aria-activedescendant")}"]`,
        )!
        .getAttribute("aria-selected"),
    ).toBe("true");
    expect(neutral()).toBe(7);
    // 누르기 = 토글 (multiple) — 다른 막대 추가.
    pressBar(bars()[5]!);
    expect(changes.at(-1)!.sort()).toEqual(
      [K("Mon", "b"), K("Wed", "b")].sort(),
    );
    expect(neutral()).toBe(6);
    // 고른 option 은 가리키지 않아도 낭독 요소로 남는다 (선택됨이 읽힌다).
    expect(
      host!.querySelectorAll("[role=option][aria-selected=true]"),
    ).toHaveLength(2);
    // Esc = 지우기.
    key("Escape");
    expect(changes.at(-1)).toEqual([]);
    expect(neutral()).toBe(0);
  });

  // ADR-335 Phase 3 (사용자 답 7(c)) — Home · End go to the first · last option, as RAC ListBox.
  it("Home · End — 처음 · 끝 option", async () => {
    draw({ selectionMode: "single" });
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    const at = () =>
      host!
        .querySelector(
          `[id="${surface().getAttribute("aria-activedescendant")}"]`,
        )
        ?.getAttribute("aria-posinset");
    key("ArrowRight");
    key("ArrowRight");
    key("End");
    expect(at()).toBe("8");
    key("Home");
    expect(at()).toBe("1");
  });

  // ADR-335 Phase 3 — RAC render props: `className` · `style` functions get the render values and a
  // custom `render` draws the root.
  it("render props — className · style 함수 · render", async () => {
    draw({});
    root!.unmount();
    root = createRoot(host!);
    flushSync(() =>
      root!.render(
        <Chart
          chartType="bar"
          dimension="category"
          metric="value"
          isAnimationActive={false}
          data={ROWS}
          selectionMode="single"
          className={({ selectionMode }) => `chart-${selectionMode}`}
          style={({ status }) => ({
            width: 480,
            height: 320,
            outlineColor: status === "ready" ? "red" : "blue",
          })}
          render={(props) => <section {...props} data-custom="" />}
        />,
      ),
    );
    const el = host!.querySelector("[data-custom]") as HTMLElement;
    expect(el.tagName).toBe("SECTION");
    expect(el.className).toBe("chart-single");
    expect(el.style.outlineColor).toBe("red");
    expect(el.style.position).toBe("relative");
  });

  // ADR-335 Phase 3 — a `render` that swaps the root's element: the new element is measured, so the
  // chart draws in it (the box was measured once, on the first element — an empty plot).
  it("render 가 루트 요소를 바꿔도 새 요소를 재고 그린다", async () => {
    // (The first element has no size — a closed panel's; the chart waits. The swapped one has.)
    const chart = (render: (props: object) => React.ReactElement) => (
      <Chart
        chartType="bar"
        dimension="category"
        metric="value"
        color="series"
        showLegend={false}
        isAnimationActive={false}
        data={ROWS}
        style={{ width: 480, height: 320 }}
        render={render as never}
      />
    );
    draw({});
    flushSync(() =>
      root!.render(
        chart((props) => (
          <div
            {...props}
            style={{ ...(props as { style?: object }).style, width: 0 }}
          />
        )),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    flushSync(() => root!.render(chart((props) => <section {...props} />)));
    await vi.waitFor(() => {
      const section = host!.querySelector("section.react-aria-Chart");
      expect(section).not.toBeNull();
      expect(
        [
          ...section!.querySelectorAll<SVGGraphicsElement>(
            ".recharts-bar-rectangle path",
          ),
        ].filter((el) => el.getBBox().height > 0),
      ).toHaveLength(8);
    });
  });

  // ADR-335 Phase 3 — the `render` result is a component that swaps its own element (its state —
  // the Chart does not render again): the attached element is observed (a callback ref).
  it("render 의 컴포넌트가 자기 상태로 요소를 바꿔도 새 요소를 잰다", async () => {
    let open: (() => void) | undefined;
    function Swap(props: Record<string, unknown>) {
      const [shown, setShown] = useState(false);
      open = () => setShown(true);
      return shown ? (
        <section {...props} />
      ) : (
        <div {...props} style={{ ...(props.style as object), width: 0 }} />
      );
    }
    draw({});
    flushSync(() =>
      root!.render(
        <Chart
          chartType="bar"
          dimension="category"
          metric="value"
          color="series"
          showLegend={false}
          isAnimationActive={false}
          data={ROWS}
          style={{ width: 480, height: 320 }}
          render={
            ((props: Record<string, unknown>) => <Swap {...props} />) as never
          }
        />,
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
    flushSync(() => open!());
    await vi.waitFor(() => {
      const section = host!.querySelector("section.react-aria-Chart");
      expect(section).not.toBeNull();
      expect(
        [
          ...section!.querySelectorAll<SVGGraphicsElement>(
            ".recharts-bar-rectangle path",
          ),
        ].filter((el) => el.getBBox().height > 0),
      ).toHaveLength(8);
    });
  });

  // ADR-335 Phase 3 (사용자 답 7(c)) — the root's default name in the site's language.
  it("이름 — 작성값이 없으면 종류 이름, ko 사이트는 한국어", async () => {
    draw({});
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    expect(
      host!.querySelector(".react-aria-Chart")!.getAttribute("aria-label"),
    ).toBe("Bar Chart");
    root!.unmount();
    root = createRoot(host!);
    flushSync(() =>
      root!.render(
        <I18nProvider locale="ko-KR">
          <Chart
            chartType="pie"
            dimension="category"
            metric="value"
            isAnimationActive={false}
            data={ROWS}
            style={{ width: 480, height: 320 }}
          />
        </I18nProvider>,
      ),
    );
    expect(
      host!.querySelector(".react-aria-Chart")!.getAttribute("aria-label"),
    ).toBe("원형 차트");
  });

  it("single · disallowEmptySelection — 같은 막대를 다시 눌러도 그대로", async () => {
    draw({
      selectionMode: "single",
      disallowEmptySelection: true,
      defaultSelectedKeys: [K("Tue", "a")],
    });
    await vi.waitFor(() => expect(neutral()).toBe(7));
    pressBar(bars()[2]!);
    expect(neutral()).toBe(7);
    pressBar(bars()[0]!);
    expect(neutral()).toBe(7);
    expect(fill(bars()[0]!)).toContain("--chart-series-");
    key("Escape");
    expect(neutral()).toBe(7);
  });

  it("부모의 CSS 배율을 바꾼 뒤에도 같은 막대를 클릭해 실행한다", async () => {
    const actions: string[] = [];
    draw({ onAction: (key: string) => actions.push(key) });
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    for (const transform of ["none", "scale(0.75)", "scale(1.25, 0.8)"]) {
      host!.style.transformOrigin = "top left";
      host!.style.transform = transform;
      await userEvent.click(bars()[5]!);
    }
    expect(actions).toEqual(Array(3).fill(K("Wed", "b")));
  });

  it.each(["multiple", "none"] as const)(
    "선택 %s에서 범례로 숨긴 값 열을 전체·개별 항목에서 제외하고 다시 표시한다",
    async (selectionMode) => {
      const data = [
        { day: "Mon", desktop: 10, mobile: 20 },
        { day: "Tue", desktop: 11, mobile: 21 },
      ];
      const props = {
        chartType: "bar",
        dimension: "day",
        dataMode: "columns",
        valueFields: ["desktop", "mobile"],
        color: undefined,
        selectionMode,
        showTooltip: false,
        legendToggle: true,
        showLegend: true,
      };
      draw(props, data);
      await vi.waitFor(() => expect(bars()).toHaveLength(4));
      const button = host!.querySelector<HTMLButtonElement>(
        'button[aria-label="mobile"]',
      )!;
      const read = (keys: "all" | string[]) =>
        catalogChartItems({ ...props, data }, keys);
      const mobile = [K("Mon", "mobile")];
      await userEvent.click(button);
      await vi.waitFor(() => expect(bars()).toHaveLength(2));
      expect(read("all")).toEqual([
        { day: "Mon", desktop: 10 },
        { day: "Tue", desktop: 11 },
      ]);
      expect(read(mobile)).toEqual([]);
      await userEvent.click(button);
      await vi.waitFor(() => expect(bars()).toHaveLength(4));
      expect(read(mobile)).toEqual([{ day: "Mon", mobile: 20 }]);
    },
  );

  it("실행 — 선택이 비었으면 누르기 · Enter 가 실행, 선택이 있으면 누르기 = 선택", async () => {
    const actions: string[] = [];
    draw({
      selectionMode: "multiple",
      onAction: (k: string) => actions.push(k),
    });
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    pressBar(bars()[1]!);
    expect(actions).toEqual([K("Mon", "b")]);
    expect(neutral()).toBe(0);
    key("ArrowRight");
    key(" ");
    expect(neutral()).toBe(7);
    pressBar(bars()[1]!);
    expect(actions).toHaveLength(1);
    expect(neutral()).toBe(6);
  });

  it("실행만 있는 Chart (selectionMode 없음) — option 은 부분까지 · Enter 가 실행 · 칠 그대로", async () => {
    const actions: string[] = [];
    draw({ onAction: (k: string) => actions.push(k) });
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    expect(surface().getAttribute("role")).toBe("listbox");
    expect(surface().getAttribute("aria-multiselectable")).toBeNull();
    key("ArrowRight");
    key("Enter");
    key(" ");
    expect(actions).toEqual([K("Mon", "a")]);
    expect(neutral()).toBe(0);
  });

  it("대상 하나 형태 (Meter — key 종류 none) — 누르기 · Enter 가 실행, key 는 빈 문자열 (항목 = 합친 행)", async () => {
    const actions: string[] = [];
    draw(
      {
        chartType: "meter",
        color: undefined,
        dimension: undefined,
        onAction: (k: string) => actions.push(k),
      },
      [{ value: 40 }, { value: 20 }],
    );
    await vi.waitFor(() =>
      expect(surface()?.getAttribute("role")).toBe("listbox"),
    );
    key("ArrowRight");
    // (실행할 수 있는 option — 보조기기에 비활성으로 알리지 않는다.)
    const meterOption = host!.querySelector(
      `[id="${surface().getAttribute("aria-activedescendant")}"]`,
    )!;
    expect(meterOption.getAttribute("aria-disabled")).toBeNull();
    key("Enter");
    key(" ");
    expect(actions).toEqual([""]);
    // (선택을 켜도 고를 수 없는 option — Space 는 아무것도 안 하고, 선택이 비어 있어 Enter 는 실행.)
    const changes: string[][] = [];
    draw(
      {
        chartType: "meter",
        color: undefined,
        dimension: undefined,
        selectionMode: "single",
        onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
        onAction: (k: string) => actions.push(k),
      },
      [{ value: 40 }, { value: 20 }],
    );
    key("ArrowRight");
    key(" ");
    key("Enter");
    expect(changes).toEqual([]);
    expect(actions).toEqual(["", ""]);
  });

  it("누르기는 그린 막대만 · 주 버튼만 (띠의 빈 자리 · 오른쪽 버튼은 아무것도 아니다)", async () => {
    const actions: string[] = [];
    const changes: string[][] = [];
    draw({ onAction: (k: string) => actions.push(k) });
    await vi.waitFor(() => expect(bars()).toHaveLength(8));
    // (Tue · b = 2 — 짧은 막대. 그 위 8px 는 같은 범주 띠 안의 빈 자리.)
    pressBar(bars()[3]!, { above: true });
    pressBar(bars()[3]!, { button: 2 });
    expect(actions).toEqual([]);
    pressBar(bars()[3]!);
    expect(actions).toEqual([K("Tue", "b")]);
    draw({
      onAction: undefined,
      selectionMode: "multiple",
      onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
    });
    pressBar(bars()[3]!, { above: true });
    pressBar(bars()[3]!, { button: 2 });
    expect(changes).toEqual([]);
  });

  it("선 Chart — 누르기는 그린 점 둘레만 (같은 띠의 먼 자리는 아무것도 아니다)", async () => {
    const actions: string[] = [];
    draw({ chartType: "line", onAction: (k: string) => actions.push(k) });
    /** 첫 선 (시리즈 a) 의 첫 꼭짓점 (Mon · 4) — 화면 좌표. */
    const firstVertex = () => {
      const path = host!.querySelector<SVGPathElement>(".recharts-line-curve");
      const m = path?.getScreenCTM();
      if (!path || !m) return undefined;
      const p = path.getPointAtLength(0);
      return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f };
    };
    await vi.waitFor(() =>
      expect(surface()?.getAttribute("role")).toBe("listbox"),
    );
    const box = surface().getBoundingClientRect();
    const pressAt = (x: number, y: number) => {
      const init = {
        bubbles: true,
        clientX: x,
        clientY: y,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
      };
      flushSync(() =>
        surface().dispatchEvent(new PointerEvent("pointerdown", init)),
      );
      flushSync(() =>
        surface().dispatchEvent(new PointerEvent("pointerup", init)),
      );
    };
    // (Mon 띠 안의 위쪽 — 값 축 9 근처라 점 (4 · 6) 에서 멀다.)
    await vi.waitFor(() => expect(firstVertex()).toBeDefined());
    const v = firstVertex()!;
    pressAt(v.x, box.y + 24);
    expect(actions).toEqual([]);
    pressAt(v.x, v.y);
    expect(actions).toEqual([K("Mon", "a")]);
  });

  it("축소된 Bar List의 막대 클릭은 그 행을 실행한다", async () => {
    const actions: string[] = [];
    draw(
      {
        chartType: "barList",
        color: undefined,
        onAction: (key: string) => actions.push(key),
      },
      [
        { category: "Mon", value: 4 },
        { category: "Tue", value: 3 },
        { category: "Wed", value: 2 },
      ],
    );
    const rects = () =>
      host!.querySelectorAll<SVGRectElement>(
        '[data-chart-family="barList"] rect',
      );
    await vi.waitFor(() => expect(rects()).toHaveLength(3));
    host!.style.transform = "scale(0.65)";
    await userEvent.click(rects()[2]!);
    expect(actions).toEqual([JSON.stringify(["Wed"])]);
  });

  it("family (Bar List) — 누르기 · Space 가 같은 규칙", async () => {
    const changes: string[][] = [];
    draw(
      {
        chartType: "barList",
        color: undefined,
        selectionMode: "single",
        onSelectionChange: (keys: Set<string>) => changes.push([...keys]),
      },
      [
        { category: "Mon", value: 4 },
        { category: "Tue", value: 3 },
        { category: "Wed", value: 2 },
      ],
    );
    await vi.waitFor(() =>
      expect(surface()?.getAttribute("role")).toBe("listbox"),
    );
    key("ArrowRight");
    key("ArrowRight");
    key(" ");
    expect(changes).toEqual([[JSON.stringify(["Tue"])]]);
    const option = host!.querySelector(
      `[id="${surface().getAttribute("aria-activedescendant")}"]`,
    )!;
    expect(option.getAttribute("aria-selected")).toBe("true");
    expect(option.getAttribute("aria-setsize")).toBe("3");
  });
});
