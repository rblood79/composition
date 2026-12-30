/**
 * ADR-352 G4c — 데이터 파일을 그리는 차트: 읽기 · 실패 · 원행 가리킴 · 선택 · 실행 · 확대 · 같은 파일의 두 차트. 파일 해석기는
 * 저장소 대신 blob 주소를 준다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import { catalogChartItems } from "../../catalog/runtime/chartItems";
import { setAssetUrlResolver } from "../../utils/assetRef";
import { chartShown } from "./drawnTargets";
import { peekChartFile } from "./source/fileStore";
import { CHART_DEFAULT_PROPS, type ChartRow } from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
  setAssetUrlResolver(null);
  vi.restoreAllMocks();
});

const REF = `asset:sha256-${"a".repeat(64)}`;
const T = Date.UTC(2026, 0, 1);
const LINE: ChartRow[] = Array.from({ length: 100_000 }, (_, i) => ({
  id: `s${i}`,
  at: new Date(T + i * 60_000).toISOString(),
  egt: i === 99_999 ? 5000 : 600 + ((i * 7919) % 90),
  n1: 90 + ((i * 104729) % 5),
}));
const DOTS: ChartRow[] = Array.from({ length: 50_000 }, (_, i) => ({
  id: `p${i}`,
  x: (i * 7919) % 10_007,
  y: (i * 104_729) % 9973,
}));
const serve = (files: Record<string, unknown>) => {
  const urls = new Map(
    Object.entries(files).map(([ref, value]) => [
      ref,
      URL.createObjectURL(
        new Blob([typeof value === "string" ? value : JSON.stringify(value)]),
      ),
    ]),
  );
  setAssetUrlResolver({
    resolveSync: (ref: string) => urls.get(ref) ?? null,
    ensure: async () => {},
    subscribe: () => () => {},
  } as never);
};
const LINE_PROPS = {
  ...CHART_DEFAULT_PROPS,
  chartType: "line",
  dimension: "at",
  dimensionScale: "time",
  dataMode: "columns",
  valueFields: ["egt", "n1"],
  color: "",
  isAnimationActive: false,
  showLegend: false,
  showTooltip: true,
  // (원본의 표본이 물려 내려와도 읽지 않는다.)
  data: [{ category: "SAMPLE", value: 1 }],
};
const DOT_PROPS = {
  ...LINE_PROPS,
  chartType: "scatter",
  dimension: "x",
  dimensionScale: undefined,
  dataMode: "group",
  valueFields: undefined,
  metric: "y",
};
const STYLE = { width: 640, height: 300, boxSizing: "border-box" };
function draw(charts: readonly Record<string, unknown>[]) {
  host ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(host);
  root.render(
    charts.map((own, i) => (
      <Chart
        key={i}
        {...(LINE_PROPS as object)}
        dataAsset={REF}
        recordId={`file-${i}`}
        style={STYLE as object}
        {...own}
      />
    )),
  );
}
const chart = (i: number) =>
  host!.querySelectorAll<HTMLElement>(".react-aria-Chart")[i]!;
const surface = (i: number) =>
  chart(i)?.querySelector<HTMLElement>("[data-chart-targets]");
const ready = (n = 1) =>
  vi.waitFor(
    () =>
      expect(host!.querySelectorAll("[data-chart-targets]")).toHaveLength(n),
    { timeout: 10_000 },
  );
const tip = (i: number) =>
  chart(i).querySelector(".react-aria-Chart-tooltip")?.textContent ?? "";
const key = (i: number, name: string) =>
  surface(i)!.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: name,
      bubbles: true,
      cancelable: true,
    }),
  );
const settle = (ms = 40) => new Promise((done) => setTimeout(done, ms));
const move = (i: number, x: number, y: number) => {
  const el = surface(i)!;
  const box = el.getBoundingClientRect();
  el.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      pointerType: "mouse",
      clientX: box.left + x,
      clientY: box.top + y,
    }),
  );
};

describe("ADR-352 G4c — 선 10만 행 × 2계열", () => {
  it("마지막 키까지 가리키고, 그림은 줄이고, 표식의 DOM 은 늘지 않는다", async () => {
    serve({ [REF]: LINE });
    draw([{}]);
    await ready();
    expect(chart(0).dataset.chartRowCount).toBe("100000");
    expect(chart(0).textContent).not.toContain("SAMPLE");
    surface(0)!.focus();
    key(0, "End");
    await vi.waitFor(() => expect(tip(0)).toContain("5,000"));
    // (ADR-352 Phase 7 — 나눌 필드가 남아 있어도 파일의 차트는 한 장이고 가리킴이 산다. Canvas 와 같다.)
    draw([{ facetField: "id", facetColumns: 2 }]);
    await settle();
    expect(surface(0)).not.toBeNull();
    key(0, "Home");
    key(0, "End");
    await vi.waitFor(() => expect(tip(0)).toContain("5,000"));
    expect(tip(0)).toContain(LINE[99_999]!.at as string);
    key(0, "ArrowLeft");
    await vi.waitFor(() =>
      expect(tip(0)).toContain(LINE[99_998]!.at as string),
    );
    expect(chart(0).querySelectorAll("*").length).toBeLessThan(400);
    // 선택 · 실행을 켜지 않으면 option 을 만들지 않는다.
    expect(chart(0).querySelector('[role="option"]')).toBeNull();
  });

  it("선택 · 실행 — 줄인 그림에 없는 행도 그 원행 하나를 부르고, 같은 파일의 다른 차트는 그대로다", async () => {
    serve({ [REF]: LINE });
    const onAction = vi.fn();
    const onSelectionChange = vi.fn();
    draw([
      { onAction },
      { selectionMode: "single", onSelectionChange, zoomControls: true },
    ]);
    await ready(2);
    surface(0)!.focus();
    key(0, "Home");
    // (각 시각의 점 둘 — 셋째 시각의 첫 점.)
    for (let k = 0; k < 4; k++) {
      await settle(10);
      key(0, "ArrowRight");
    }
    await settle();
    const option = chart(0).querySelectorAll('[role="option"]');
    expect(option).toHaveLength(1);
    expect(option[0]!.getAttribute("aria-setsize")).toBe("100000");
    expect(option[0]!.getAttribute("aria-posinset")).toBe("3");
    key(0, "Enter");
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
    const read = (i: number, own: string) =>
      catalogChartItems({ ...LINE_PROPS, data: [] }, [own], `file-${i}`);
    expect(read(0, onAction.mock.calls[0]![0])).toEqual([
      expect.objectContaining({ at: LINE[2]!.at, egt: LINE[2]!.egt }),
    ]);
    expect(onSelectionChange).not.toHaveBeenCalled();
    // 둘째 차트만 좁힌다 — 첫 차트의 끝은 그대로.
    const zoomIn = await vi.waitFor(() => {
      const el = chart(1).querySelector<HTMLButtonElement>(
        '[data-chart-range-tool="in"]',
      );
      expect(el).not.toBeNull();
      return el!;
    });
    await userEvent.click(zoomIn);
    await settle();
    surface(1)!.focus();
    key(1, "Home");
    await vi.waitFor(() => expect(tip(1)).not.toBe(""));
    expect(tip(1)).not.toContain(LINE[0]!.at as string);
    key(1, "Enter");
    await vi.waitFor(() => expect(onSelectionChange).toHaveBeenCalledTimes(1));
    surface(0)!.focus();
    key(0, "Home");
    await vi.waitFor(() => expect(tip(0)).toContain(LINE[0]!.at as string));
  });

  it("가리킬 때마다 그림을 다시 만들거나 행을 글자로 만들지 않는다", async () => {
    serve({ [REF]: LINE });
    draw([{}]);
    await ready();
    const path = () => chart(0).querySelector("[data-chart-family] path");
    const before = path();
    const whole = vi.spyOn(JSON, "stringify");
    const from = performance.now();
    for (let x = 60; x < 560; x += 5) move(0, x, 100);
    await settle();
    expect(performance.now() - from).toBeLessThan(1000);
    expect(path()).toBe(before);
    expect(
      whole.mock.calls.filter(([v]) => Array.isArray(v) && v.length > 1000),
    ).toHaveLength(0);
    expect(tip(0)).not.toBe("");
  });
});

describe("ADR-352 G4c — 산점도 5만 점", () => {
  it("가리킨 자리의 가장 가까운 원행을 읽고 고른다", async () => {
    serve({ [REF]: DOTS });
    const onSelectionChange = vi.fn();
    draw([{ ...DOT_PROPS, selectionMode: "single", onSelectionChange }]);
    await ready();
    move(0, 320, 140);
    await vi.waitFor(() => expect(tip(0)).not.toBe(""));
    surface(0)!.focus();
    await settle();
    key(0, "Enter");
    await vi.waitFor(() => expect(onSelectionChange).toHaveBeenCalled());
    const [picked] = [...onSelectionChange.mock.calls[0]![0]] as string[];
    const [item] = catalogChartItems(
      { ...DOT_PROPS, data: [] },
      [picked!],
      "file-0",
    ) as { id: string; y: number }[];
    expect(item!.id).toBe(picked);
    expect(tip(0).replace(/,/g, "")).toContain(String(item!.y));
  });
});

describe("ADR-352 G4c — 읽지 못한 파일 · 수명", () => {
  it.each([
    ["없음", {}, "missing"],
    ["JSON 아님", { [REF]: "{" }, "not JSON"],
    ["중첩", { [REF]: [{ a: { b: 1 } }] }, "cannot read"],
    ["행 아님", { [REF]: { a: 1 } }, "flat rows"],
    ["시각 없음", { [REF]: [{ at: "x", egt: 1 }] }, "no readable"],
  ])("%s — 까닭을 적고 표본으로 대신하지 않는다", async (_n, files, text) => {
    serve(files);
    draw([{}]);
    await vi.waitFor(
      () =>
        expect(chart(0).querySelector('[role="alert"]')?.textContent).toMatch(
          new RegExp(text),
        ),
      { timeout: 5000 },
    );
    expect(chart(0).dataset.chartStatus).toBe("error");
    expect(surface(0)).toBeFalsy();
  });

  it("떠나면 행 · 표시 판본을 놓는다", async () => {
    serve({ [REF]: LINE.slice(0, 100) });
    draw([{}, {}]);
    await ready(2);
    expect(peekChartFile(REF).status).toBe("ready");
    draw([{}]);
    await settle();
    expect(peekChartFile(REF).status).toBe("ready");
    draw([]);
    await settle();
    expect(peekChartFile(REF).status).toBe("pending");
    expect(chartShown("file-0")).toBeUndefined();
  });
});

describe("ADR-352 G4c — 구간 도구와 묶음", () => {
  it("이름 붙인 상태는 툴팁과 같은 원행을 말한다", async () => {
    // Why (2026-12-27 판독): 도구를 켜면 줄인 그림의 대상을 원행 번호로 읽어 다른 값이 나갔다.
    serve({ [REF]: LINE });
    const onActiveChange = vi.fn();
    draw([{ zoomControls: true, onActiveChange }]);
    await ready();
    surface(0)!.focus();
    key(0, "Home");
    for (let k = 0; k < 5; k++) {
      await settle(20);
      key(0, "ArrowRight");
    }
    await vi.waitFor(() => expect(tip(0)).toContain(String(LINE[5]!.egt)));
    await vi.waitFor(() =>
      expect(onActiveChange.mock.lastCall![0]).toMatchObject({
        active: true,
        value: String(LINE[5]!.egt),
      }),
    );
  });

  it("이웃이 가리킨 때가 확대한 구간 밖으로 나가도 그림이 남는다", async () => {
    serve({ [REF]: LINE });
    const synced = {
      syncId: "engine",
      syncScope: { page: "p", item: "" },
      tooltipPin: true,
    };
    draw([{ ...synced, zoomControls: true }, synced]);
    await ready(2);
    await settle(200);
    surface(1)!.focus();
    key(1, "End");
    await settle();
    key(1, "Enter");
    await settle(120);
    const tool = chart(0).querySelector<HTMLElement>(
      '[data-chart-range-tool="in"]',
    )!;
    await userEvent.click(tool);
    await settle(200);
    expect(host!.querySelectorAll("[data-chart-targets]")).toHaveLength(2);
  });

  it("톡 친 뒤 방향키로 가리키면 밖에서 마우스를 움직여도 남는다", async () => {
    serve({ [REF]: LINE });
    draw([{}]);
    await ready();
    const box = surface(0)!.getBoundingClientRect();
    surface(0)!.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerType: "touch",
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2,
      }),
    );
    await vi.waitFor(() => expect(tip(0)).not.toBe(""));
    surface(0)!.focus();
    key(0, "End");
    await vi.waitFor(() => expect(tip(0)).toContain("5,000"));
    document.body.dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
    );
    await settle(120);
    expect(tip(0)).toContain("5,000");
  });

  it("받지 못한 파일은 다시 시도할 수 있다", async () => {
    serve({ [REF]: LINE.slice(0, 50) });
    const real = globalThis.fetch;
    const down = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 503 }));
    draw([{}]);
    const retry = await vi.waitFor(() => {
      const own = chart(0).querySelector("button");
      expect(own).not.toBeNull();
      return own!;
    });
    expect(chart(0).textContent).toContain("could not be loaded");
    down.mockImplementation(real);
    await userEvent.click(retry);
    await ready();
  });
});
