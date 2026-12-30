import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { flushSync } from "react-dom";
import { cdp, userEvent } from "vitest/browser";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import styles from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import TableTimelineColumn from "../../../../packages/shared/src/catalog/runtime/tableTimelineColumn.components";
import type { CatalogCompositionRoot } from "../../../../packages/shared/src/catalog/runtime/compositionRoot";

/**
 * 2026-12-28 사용자 「Gantt 마우스오버·스타일 모두 참조에 맞춰」 — shadcn.io `gantt-default`: 가리킨 작업의 막대 ·
 * 이름과 거기 닿는 의존선만 남고, 나머지 막대 · 이름은 0.3, 나머지 의존선은 0.18 (이웃 작업의 막대도 흐려진다).
 */
const css = document.createElement("style");
beforeAll(() => {
  css.textContent = styles;
  document.head.append(css);
  injectPreviewBaseStyles(document);
});
afterAll(() => css.remove());

const rows = [
  { key: "plan", title: "Plan", summary: true },
  {
    key: "a",
    title: "A",
    parentKey: "plan",
    start: "2026-11-23",
    end: "2026-11-24",
    baselineStart: "2026-11-23",
    baselineEnd: "2026-11-24",
  },
  {
    key: "b",
    title: "B",
    parentKey: "plan",
    start: "2026-11-25",
    end: "2026-11-26",
    progress: 50,
    predecessors: ["a"],
  },
  {
    key: "c",
    title: "C",
    start: "2026-11-27",
    end: "2026-11-28",
    predecessors: ["b"],
  },
  { key: "m", title: "M", start: "2026-11-28", end: "2026-11-28" },
];
const props = {
  catalogTimelineZone: "UTC",
  catalogTimelineSource: JSON.stringify({
    scale: "week",
    start: "2026-11-22",
    end: "2026-11-29",
    barLabel: "outside",
    rows,
  }),
};
const root = {
  runtime: { graph: { getEntry: () => undefined } },
  domInputs: new Map([["table", { props }]]),
  subscribeDom: () => () => {},
  environmentLocale: "en-US",
} as unknown as CatalogCompositionRoot;
const runtime = {
  revisionOf: () => 0,
  handlersOf: () => ({}),
  overrideOf: () => undefined,
  subscribe: () => () => {},
};

function open() {
  const host = document.createElement("div");
  host.className = "react-aria-Gantt";
  host.style.cssText = "width:900px;margin:40px";
  document.body.append(host);
  const react = createRoot(host);
  const draw = (keys: readonly string[]) =>
    flushSync(() =>
      react.render(
        createElement(
          I18nProvider,
          { locale: "en-US" } as never,
          createElement(
            "div",
            { role: "treegrid", "data-gantt-body": "" },
            keys.map((key) =>
              createElement(
                "div",
                {
                  key,
                  className: "react-aria-Row",
                  // (RAC Row — 마우스로 가리킨 행만)
                  "data-hovered": "",
                  style: { display: "flex", height: 40, position: "relative" },
                },
                createElement(
                  "div",
                  { style: { width: 140 } },
                  createElement("span", { "data-gantt-row-key": key }, key),
                ),
                createElement(
                  "div",
                  {
                    className: "react-aria-Cell",
                    style: { flex: 1, position: "relative" },
                  },
                  createElement(TableTimelineColumn, {
                    root,
                    owner: "table",
                    part: key,
                    header: false,
                    runtime,
                  } as never),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  draw(rows.map((row) => row.key));
  const table = host.firstElementChild as HTMLElement;
  const opacity = (selector: string) => {
    const el = host.querySelector(selector);
    if (!el) throw Error("missing " + selector);
    return Number(getComputedStyle(el).opacity);
  };
  /** 막대 · 이름 · 의존선의 불투명도를 한 벌로. */
  const look = () => ({
    bars: Object.fromEntries(
      rows.map(({ key }) => [key, opacity(`[data-gantt-key="${key}"]`)]),
    ),
    names: Object.fromEntries(
      rows.map(({ key }) => [key, opacity(`[data-gantt-row-key="${key}"]`)]),
    ),
    links: Object.fromEntries(
      [...host.querySelectorAll<SVGGElement>("[data-gantt-link]")].map((g) => [
        `${g.dataset.ganttFrom}-${g.dataset.ganttTo}`,
        Number(getComputedStyle(g).opacity),
      ]),
    ),
  });
  const bar = (key: string) =>
    host.querySelector<HTMLElement>(`[data-gantt-key="${key}"]`)!;
  return {
    host,
    table,
    draw,
    look,
    bar,
    close() {
      flushSync(() => react.unmount());
      host.remove();
    },
  };
}
const every = (value: number, over: Record<string, number> = {}) => ({
  ...Object.fromEntries(rows.map(({ key }) => [key, value])),
  ...over,
});
const REST = {
  bars: every(1),
  names: every(1),
  links: { "a-b": 1, "b-c": 1 },
};
const until = (check: () => void) => vi.waitFor(check, { timeout: 2000 });
const away = () => userEvent.hover(document.body, { position: { x: 2, y: 2 } });

describe("Gantt 가리킨 작업 강조", () => {
  it("가리키면 바로 진행 · 시작 · 끝 · 기간 · 선행 작업을 줄로 보인다", async () => {
    const g = open();
    try {
      await away();
      await userEvent.hover(g.bar("b"));
      const lines = () =>
        [
          ...document.querySelectorAll(
            '[role="tooltip"] [data-gantt-tooltip] > *',
          ),
        ].map((el) => [...el.children].map((own) => own.textContent).join("|"));
      await until(() =>
        expect(lines().slice(1)).toEqual([
          "Progress|50%",
          "Start|Nov 25, 2026",
          "End|Nov 26, 2026",
          "Duration|1 day",
          "After|A",
        ]),
      );
      // 길이가 없는 마일스톤은 날짜 하나.
      await userEvent.hover(g.bar("m"));
      await until(() =>
        expect(lines().slice(1)).toEqual(["Start|Nov 28, 2026"]),
      );
    } finally {
      await away();
      g.close();
    }
  });

  it("가리킨 막대 · 이름 · 닿는 의존선만 남고 떠나면 돌아온다 (표는 다시 풀지 않는다)", async () => {
    const g = open();
    try {
      await away();
      expect(g.look()).toEqual(REST);
      const link = g.host.querySelector('[data-gantt-from="a"]')!;
      const restColor = getComputedStyle(link).color;
      expect(getComputedStyle(g.bar("a")).transition).toContain("0.12s");
      // (칸이 다시 그려지면 표 record 를 읽는다 — `useGanttScene`)
      const cells = vi.spyOn(root.domInputs, "get");
      const html = g.table.innerHTML;
      await userEvent.hover(g.bar("a"));
      await until(() =>
        expect(g.look()).toEqual({
          bars: every(0.3, { a: 1 }),
          names: every(0.3, { a: 1 }),
          links: { "a-b": 1, "b-c": 0.18 },
        }),
      );
      expect(getComputedStyle(link).color).not.toBe(restColor);
      // 막대 밖 이름 · 기준선도 제 막대를 따른다
      const labels = [
        ...g.host.querySelectorAll("[data-gantt-outside-label]"),
      ].map((el) => [el.textContent, getComputedStyle(el).opacity]);
      expect(labels).toEqual([
        ["A", "1"],
        ["B", "0.3"],
        ["C", "0.3"],
      ]);
      expect(
        getComputedStyle(g.host.querySelector("[data-gantt-baseline]")!)
          .opacity,
      ).toBe("1");
      // 가운데 작업 — 들어오는 선과 나가는 선
      await userEvent.hover(g.bar("b"));
      await until(() =>
        expect(g.look()).toEqual({
          bars: every(0.3, { b: 1 }),
          names: every(0.3, { b: 1 }),
          links: { "a-b": 1, "b-c": 1 },
        }),
      );
      await away();
      await until(() => expect(g.look()).toEqual(REST));
      expect(cells).not.toHaveBeenCalled();
      // (RAC 이 막대에 붙였다 떼는 속성 말고는 남은 것이 없다)
      expect(g.table.innerHTML).toBe(html);
    } finally {
      vi.restoreAllMocks();
      g.close();
    }
  });

  it("묶음 막대를 가리키면 묶음의 막대 · 이름만 남는다", async () => {
    const g = open();
    try {
      await userEvent.hover(g.bar("plan"));
      await until(() =>
        expect(g.look()).toEqual({
          bars: every(0.3, { plan: 1 }),
          names: every(0.3, { plan: 1 }),
          links: { "a-b": 0.18, "b-c": 0.18 },
        }),
      );
      // 터치 뒤 남는 :hover — RAC 이 행을 가리킨 것으로 보지 않으면 흐리지 않는다
      for (const row of g.host.querySelectorAll(".react-aria-Row"))
        row.removeAttribute("data-hovered");
      await until(() => expect(g.look()).toEqual(REST));
    } finally {
      await away();
      g.close();
    }
  });

  it("막대 · 진행률을 끄는 동안에는 강조하지 않고, 놓으면 다시 강조한다", async () => {
    const g = open();
    try {
      for (const target of [
        g.bar("b"),
        g.bar("b").querySelector('[data-gantt-hit-area="progress"]')!,
        g.bar("b").querySelector('[data-gantt-hit-area="end"]')!,
      ]) {
        const box = target.getBoundingClientRect();
        const x = box.left + Math.min(12, box.width / 2),
          y = box.top + box.height / 2;
        const send = (type: string, dx: number, buttons: number) =>
          (
            cdp() as unknown as {
              send(method: string, params: object): Promise<void>;
            }
          ).send("Input.dispatchMouseEvent", {
            type,
            ...framePoint(x + dx, y),
            button: buttons || type === "mouseReleased" ? "left" : "none",
            buttons,
            clickCount: 1,
            pointerType: "mouse",
          });
        await send("mouseMoved", 0, 0);
        await until(() => expect(g.look().bars.a).toBe(0.3));
        await send("mousePressed", 0, 1);
        await send("mouseMoved", 2, 1);
        await send("mouseMoved", 8, 1);
        await until(() => expect(g.look()).toEqual(REST));
        await userEvent.keyboard("{Escape}");
        await send("mouseReleased", 8, 0);
        await until(() =>
          expect(g.table.hasAttribute("data-gantt-dragging")).toBe(false),
        );
        await away();
        await until(() => expect(g.look()).toEqual(REST));
      }
    } finally {
      g.close();
    }
  });

  it("터치는 강조하지 않고, 키보드 초점은 강조한다", async () => {
    const g = open();
    try {
      await away();
      const box = g.bar("c").getBoundingClientRect();
      const init = {
        bubbles: true,
        pointerId: 7,
        pointerType: "touch",
        isPrimary: true,
        clientX: box.left + 10,
        clientY: box.top + 10,
      };
      g.bar("c").dispatchEvent(new PointerEvent("pointerover", init));
      g.bar("c").dispatchEvent(new PointerEvent("pointerenter", init));
      g.bar("c").dispatchEvent(new PointerEvent("pointerdown", init));
      await new Promise((done) => setTimeout(done, 200));
      expect(g.look()).toEqual(REST);
      g.bar("c").dispatchEvent(new PointerEvent("pointercancel", init));

      await userEvent.keyboard("{Tab}");
      g.bar("a").focus();
      await until(() => expect(g.look().bars).toEqual(every(0.3, { a: 1 })));
      // 초점이 있는 채 다른 막대를 가리키면 그 막대 하나만
      await userEvent.hover(g.bar("c"));
      await until(() =>
        expect(g.look()).toEqual({
          bars: every(0.3, { c: 1 }),
          names: every(0.3, { c: 1 }),
          links: { "a-b": 0.18, "b-c": 1 },
        }),
      );
      await away();
      await until(() => expect(g.look().bars).toEqual(every(0.3, { a: 1 })));
      g.bar("a").blur();
      await until(() => expect(g.look()).toEqual(REST));
    } finally {
      g.close();
    }
  });

  it("마우스가 바꿔 닫은 초점 툴팁은 초점이 떠나도 남지 않는다", async () => {
    // (RAC — 전환 없이 닫은 툴팁의 나가는 상태가 남아, 뒤의 렌더가 투명한 툴팁을 다시 붙였다. patches/)
    const g = open();
    const settle = () => new Promise((done) => setTimeout(done, 300));
    const all = () => document.querySelectorAll('[role="tooltip"]');
    try {
      await away();
      await userEvent.keyboard("{Tab}");
      g.bar("a").focus();
      await until(() => expect(all()).toHaveLength(1));
      await userEvent.hover(document.body, { position: { x: 9, y: 9 } });
      await userEvent.hover(g.bar("c"));
      await until(() => expect(all()).toHaveLength(1));
      await away();
      await until(() => expect(all()).toHaveLength(0));
      g.bar("a").blur();
      await settle();
      expect(all()).toHaveLength(0);
    } finally {
      await away();
      g.close();
    }
  });

  it("키보드로 화면 밖 막대에 가면 스크롤이 멎은 뒤 툴팁이 그 막대 옆에 보인다", async () => {
    const g = open();
    // (표가 제 상자 안에서 스크롤한다 — 마지막 행은 화면 밖)
    g.table.style.cssText = "height:125px;overflow:auto;position:relative";
    const tips = () => [...document.querySelectorAll('[role="tooltip"]')];
    const settle = () => new Promise((done) => setTimeout(done, 250));
    const title = () =>
      tips().map((tip) => tip.querySelector("strong")?.textContent);
    try {
      await away();
      await userEvent.keyboard("{Tab}");
      g.bar("a").focus();
      await until(() => expect(title()).toEqual(["A"]));
      g.bar("m").focus();
      await until(() => expect(g.table.scrollTop).toBeGreaterThan(0));
      await settle();
      expect(title()).toEqual(["M"]);
      const bar = g.bar("m").getBoundingClientRect();
      const tip = tips()[0]!.getBoundingClientRect();
      expect(
        Math.min(
          Math.abs(bar.top - tip.bottom),
          Math.abs(tip.top - bar.bottom),
        ),
      ).toBeLessThan(12);
      // 다른 막대를 가리키면 툴팁은 하나다
      // (막대 밖에서 먼저 움직인다 — RAC 은 마지막 입력이 포인터일 때만 가리킴으로 연다)
      await userEvent.hover(document.body, { position: { x: 9, y: 9 } });
      await userEvent.hover(g.bar("c"));
      await until(() => expect(title()).toEqual(["C"]));
      await away();
      // 초점을 받은 뒤의 스크롤 · Escape 에는 닫힌 채로 있다 (RAC 그대로)
      await userEvent.keyboard("{Tab}");
      g.bar("a").focus();
      await settle();
      expect(title()).toEqual(["A"]);
      g.table.scrollTop += 5;
      await settle();
      expect(title()).toEqual([]);
      g.bar("m").focus();
      await settle();
      expect(title()).toEqual(["M"]);
      await userEvent.keyboard("{Escape}");
      await settle();
      expect(title()).toEqual([]);
    } finally {
      g.close();
    }
  });

  it("가리킨 막대의 행이 사라지면 돌아오고, 가리킨 동안 새로 그린 칸은 강조를 잇는다", async () => {
    const g = open();
    try {
      g.draw(["plan", "a", "m"]);
      await userEvent.hover(g.bar("a"));
      await until(() => expect(g.table.dataset.ganttActive).toBe(""));
      flushSync(() => g.draw(rows.map((row) => row.key)));
      await until(() =>
        expect(g.look().links).toEqual({ "a-b": 1, "b-c": 0.18 }),
      );
      g.draw(["plan", "b", "c", "m"]);
      expect(g.table.dataset.ganttActive).toBeUndefined();
      expect(g.host.querySelector("[data-gantt-lit]")).toBeNull();
    } finally {
      await away();
      g.close();
    }
  });

  it("동작 줄이기에서는 바로 바뀐다", async () => {
    const send = (features: object[]) =>
      (
        cdp() as unknown as {
          send(method: string, params: object): Promise<void>;
        }
      ).send("Emulation.setEmulatedMedia", { features });
    const g = open();
    try {
      await send([{ name: "prefers-reduced-motion", value: "reduce" }]);
      for (const selector of [
        '[data-gantt-key="a"]',
        "[data-gantt-link]",
        "[data-gantt-row-key]",
        "[data-gantt-outside-label]",
      ])
        expect(
          getComputedStyle(g.host.querySelector(selector)!).transition,
        ).toMatch(/^none/);
    } finally {
      await send([]);
      g.close();
    }
  });
});

/** iframe 안 좌표 → 창 좌표 (CDP 입력). */
function framePoint(x: number, y: number) {
  const frame = window.frameElement;
  const box = frame?.getBoundingClientRect();
  const scale =
    box && frame ? box.width / (frame as HTMLElement).offsetWidth : 1;
  return { x: (box?.left ?? 0) + x * scale, y: (box?.top ?? 0) + y * scale };
}
