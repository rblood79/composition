/**
 * ADR-352 G6 · G-D1 — 방문자가 그림을 옮긴다: 지도 확대 · 이동 · 지역 누르기, 지구본 돌리기, 노드 이동, 가지 접기. 입력 하나에
 * 일 하나인지와 초점이 갈 자리를 실제 브라우저에서 본다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import {
  completeChartCreationProps,
  createChartInitialProps,
  type ChartType,
} from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
});

async function draw(
  type: ChartType,
  own: Record<string, unknown> = {},
  least = 5,
) {
  const made = await completeChartCreationProps(createChartInitialProps(type));
  if (!host) {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  }
  root!.render(
    <Chart
      {...(made as object)}
      isAnimationActive={false}
      aria-label="Fleet"
      style={{ width: 640, height: 400, boxSizing: "border-box" } as object}
      {...own}
    />,
  );
  await seen(() =>
    expect(
      host!.querySelectorAll("[data-chart-family] > *").length,
    ).toBeGreaterThan(least),
  );
  if (own.mapZoom !== false && own.moveNodes !== false)
    await seen(() => expect($("[data-chart-visit]")).not.toBeNull());
}
const $ = <T extends Element = HTMLElement>(css: string) =>
  host!.querySelector<T>(css);
const seen = (check: () => void) => vi.waitFor(check, { timeout: 8000 });
const plot = () => $("[data-chart-targets]")!;
const tool = (name: string) =>
  $<HTMLButtonElement>(`[data-chart-visit-tool="${name}"]`)!;
/** 그림의 모양 — 가리킴의 색 · 밝기는 뺀다. */
const art = () =>
  [
    ...host!.querySelectorAll(
      "[data-chart-family] path, [data-chart-family] text",
    ),
  ]
    .map(
      (el) =>
        el.getAttribute("d") ??
        `${el.getAttribute("x")} ${el.getAttribute("y")} ${el.textContent}`,
    )
    .join("|");
const texts = () =>
  [...host!.querySelectorAll("[data-chart-family] text")].map(
    (el) => el.textContent,
  );
const now = () =>
  document.getElementById(plot().getAttribute("aria-activedescendant") ?? "")
    ?.textContent ?? "";
const rest = () => new Promise((r) => setTimeout(r, 450));
const point = (
  kind: string,
  x: number,
  y: number,
  own: PointerEventInit = {},
) => {
  const box = plot().getBoundingClientRect();
  plot().dispatchEvent(
    new PointerEvent(kind, {
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 1,
      button: 0,
      buttons: kind === "pointerup" ? 0 : 1,
      clientX: box.left + x,
      clientY: box.top + y,
      ...own,
    }),
  );
};
const drag = (x: number, y: number, dx: number, dy: number, up = true) => {
  point("pointerdown", x, y);
  point("pointermove", x + dx / 2, y + dy / 2);
  point("pointermove", x + dx, y + dy);
  if (up) point("pointerup", x + dx, y + dy);
};
const wheel = (own: WheelEventInit) => {
  const box = plot().getBoundingClientRect();
  const event = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    clientX: box.left + 320,
    clientY: box.top + 200,
    deltaY: -48,
    ...own,
  });
  plot().dispatchEvent(event);
  return event.defaultPrevented;
};
/** 이름이 `text` 인 노드의 점. */
const dotOf = (text: string) => {
  const own = [...host!.querySelectorAll("[data-chart-family] text")].find(
    (el) => el.textContent === text,
  )!;
  return {
    x: Number(own.getAttribute("x")),
    y: Number(own.getAttribute("y")),
  };
};

describe("지도", () => {
  it("버튼으로 확대 · 전체 보기, Escape 는 전체로 한 번만", async () => {
    await draw("choropleth");
    const first = art();
    expect(tool("home").getAttribute("aria-pressed")).toBe("true");
    expect(tool("out").disabled).toBe(true);
    await userEvent.click(tool("in"));
    await rest();
    expect(art()).not.toBe(first);
    expect(tool("home").getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(tool("home"));
    await rest();
    expect(art()).toBe(first);

    await userEvent.click(tool("in"));
    await rest();
    const outer = vi.fn();
    document.body.addEventListener("keydown", outer);
    plot().focus();
    await userEvent.keyboard("{Escape}");
    await rest();
    expect(art()).toBe(first);
    expect(outer).not.toHaveBeenCalled();
    // 되돌릴 것이 없으면 바깥 층의 것이다.
    await userEvent.keyboard("{Escape}");
    expect(outer).toHaveBeenCalledTimes(1);
    document.body.removeEventListener("keydown", outer);
  });

  it("휠은 Ctrl / Cmd 와 초점이 모두 있을 때만", async () => {
    await draw("choropleth");
    const first = art();
    expect(wheel({ ctrlKey: true })).toBe(false);
    plot().focus();
    expect(wheel({})).toBe(false);
    await rest();
    expect(art()).toBe(first);
    expect(wheel({ ctrlKey: true })).toBe(true);
    await seen(() => expect(art()).not.toBe(first));
    const zoomed = art();
    expect(wheel({ metaKey: true })).toBe(true);
    await seen(() => expect(art()).not.toBe(zoomed));
  });

  it("끌기는 이동 모드에서만, 끄는 중 Escape 는 누른 때로", async () => {
    await draw("choropleth");
    await userEvent.click(tool("in"));
    await rest();
    const zoomed = art();
    drag(320, 200, 60, 0);
    await rest();
    expect(art()).toBe(zoomed);
    await userEvent.click(tool("pan"));
    drag(320, 200, 60, 0);
    await seen(() => expect(art()).not.toBe(zoomed));
    const moved = art();
    drag(320, 200, 40, 20, false);
    await seen(() => expect(art()).not.toBe(moved));
    document.body.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await seen(() => expect(art()).toBe(moved));
    point("pointerup", 360, 220);
    await rest();
    expect(art()).toBe(moved);
  });

  it("지역을 누르면 확대, 같은 지역을 다시 누르면 전체 — 방향키로 고른 지역도", async () => {
    await draw("choropleth");
    const first = art();
    plot().focus();
    await userEvent.keyboard("{ArrowRight}");
    await seen(() => expect(now()).not.toBe(""));
    const name = now();
    await userEvent.keyboard("{Enter}");
    await rest();
    expect(art()).not.toBe(first);
    expect(now()).toBe(name);
    expect(document.activeElement).toBe(plot());
    await userEvent.keyboard("[Space]");
    await rest();
    expect(art()).toBe(first);
  });

  it("선택을 켜면 누르기는 선택만 — 확대는 지역 메뉴로", async () => {
    const chosen = vi.fn();
    await draw("choropleth", {
      selectionMode: "single",
      onSelectionChange: chosen,
    });
    plot().focus();
    await userEvent.keyboard("{ArrowRight}");
    await seen(() => expect(now()).not.toBe(""));
    const first = art();
    await userEvent.click(tool("menu"));
    await seen(() =>
      expect(document.querySelectorAll('[role="menuitem"]').length).toBe(26),
    );
    await userEvent.click(
      [...document.querySelectorAll('[role="menuitem"]')].find((el) =>
        el.textContent!.includes("Korea"),
      )!,
    );
    await rest();
    expect(art()).not.toBe(first);
    expect(chosen).not.toHaveBeenCalled();
    await seen(() => expect(document.activeElement).toBe(tool("menu")));
    const zoomed = $("[data-chart-family] path")!.getAttribute("d");
    plot().focus();
    await userEvent.keyboard("{ArrowRight}[Space]");
    await seen(() => expect(chosen).toHaveBeenCalledTimes(1));
    await rest();
    expect($("[data-chart-family] path")!.getAttribute("d")).toBe(zoomed);
  });

  it("맥박은 표식의 고리만 움직인다", async () => {
    await draw("choropleth", {
      markerPulse: true,
      isAnimationActive: true,
      longitudeField: "lng",
      latitudeField: "lat",
      labelField: "base",
      data: [
        { country: "410", days: 88 },
        { country: "", base: "Osan", lng: 127, lat: 37 },
      ],
    });

    await seen(() =>
      expect(host!.querySelectorAll("[data-chart-pulse]").length).toBe(1),
    );
    expect(getComputedStyle($("[data-chart-pulse]")!).animationName).toBe(
      "chart-pulse",
    );
  });

  it("포인터를 따라 기울고, 벗어나면 제자리로", async () => {
    await draw("choropleth", { pointerTilt: true, mapZoom: true });
    const first = art();
    point("pointermove", 600, 200, { buttons: 0 });
    await rest();
    expect(art()).not.toBe(first);
    // (React 의 leave 는 pointerout 으로 듣는다.)
    plot().dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, relatedTarget: null }),
    );
    await seen(() => expect(art()).toBe(first));
  });
});

/** 한 지역에 몰린 기지 — 돌리거나 옮기면 모두 화면 밖으로 나간다. */
const BASES = [
  { base: "Osan", lng: 127, lat: 37 },
  { base: "Gunsan", lng: 126.6, lat: 35.9 },
];
const AT = {
  dimension: "lng",
  metric: "lat",
  labelField: "base",
  sizeField: "",
  color: "",
  data: BASES,
};

describe("가리킬 것이 모두 화면 밖으로 나가도", () => {
  it("지구본의 끌기 · 초점이 이어진다", async () => {
    await draw("globe", { ...AT, centerLongitude: 127, centerLatitude: 0 }, 2);
    const own = plot();
    own.focus();
    point("pointerdown", 320, 200);
    for (const dx of [80, 180, 260]) {
      point("pointermove", 320 - dx, 200);
      await new Promise((r) => setTimeout(r, 60));
    }
    const far = art();
    point("pointermove", 40, 200);
    await seen(() => expect(art()).not.toBe(far));
    point("pointerup", 40, 200);
    await rest();
    expect(plot()).toBe(own);
    expect(document.activeElement).toBe(own);
    expect(tool("home").getAttribute("aria-pressed")).toBe("false");
  });

  it("데이터가 뒤쪽에 있어도 처음부터 돌릴 수 있다", async () => {
    await draw("globe", { ...AT, centerLongitude: -50, centerLatitude: 0 }, 1);
    const first = art();
    drag(320, 200, 80, 0);
    await seen(() => expect(art()).not.toBe(first));
  });

  it("빈 바다를 확대한 지도에서 Escape 로 돌아온다", async () => {
    await draw("bubbleMap", { ...AT, sizeField: "lat", mapZoom: true });
    const first = art();
    const own = plot();
    own.focus();
    const box = own.getBoundingClientRect();
    for (let i = 0; i < 3; i++) {
      wheel({ ctrlKey: true, deltaY: -96, clientX: box.left + 60 });
      await new Promise((r) => setTimeout(r, 60));
    }
    expect(plot()).toBe(own);
    expect(document.activeElement).toBe(own);
    await userEvent.keyboard("{Escape}");
    await seen(() => expect(art()).toBe(first));
  });
});

it("날아가는 중에 끌면 끈 자리가 남는다", async () => {
  await draw("choropleth");
  await userEvent.click(tool("pan"));
  await userEvent.click(tool("in"));
  await rest();
  const landed = art();
  await userEvent.click(tool("home"));
  await rest();
  await userEvent.click(tool("in"));
  await new Promise((r) => setTimeout(r, 60));
  drag(320, 200, 100, 0);
  await new Promise((r) => setTimeout(r, 40));
  const dropped = art();
  await rest();
  expect(art()).toBe(dropped);
  expect(art()).not.toBe(landed);
});

it("기운 지도를 끌었다 제자리에 놓으면 밀리지 않는다", async () => {
  await draw("choropleth", { pointerTilt: true });
  await userEvent.click(tool("in"));
  await userEvent.click(tool("pan"));
  point("pointermove", 600, 200, { buttons: 0 });
  await new Promise((r) => setTimeout(r, 900));
  const before = art();
  for (let i = 0; i < 3; i++) {
    point("pointerdown", 600, 200);
    point("pointermove", 600, 206);
    point("pointermove", 600, 200);
    point("pointerup", 600, 200);
    await new Promise((r) => setTimeout(r, 60));
  }
  await new Promise((r) => setTimeout(r, 900));
  const firstX = (d: string) => Number(d.match(/-?[\d.]+/)![0]);
  expect(Math.abs(firstX(art()) - firstX(before))).toBeLessThan(1);
});

describe("지구본", () => {
  it("끌기 · 버튼으로 돌고, 취소는 누른 때로, 처음으로 돌아온다", async () => {
    await draw("globe");
    const first = art();
    expect(getComputedStyle(plot()).touchAction).toBe("pan-y");
    drag(320, 200, 80, 0);
    await seen(() => expect(art()).not.toBe(first));
    const turned = art();
    drag(320, 200, 50, 0, false);
    await seen(() => expect(art()).not.toBe(turned));
    point("pointercancel", 370, 200);
    await seen(() => expect(art()).toBe(turned));
    await userEvent.click(tool("home"));
    await seen(() => expect(art()).toBe(first));
    await userEvent.click(tool("east"));
    await seen(() => expect(art()).not.toBe(first));
    plot().focus();
    await userEvent.keyboard("{Escape}");
    await seen(() => expect(art()).toBe(first));
  });
});

describe("관계망", () => {
  it("노드를 끌면 그 노드만 옮겨 가고, 빈 자리는 끌리지 않는다", async () => {
    await draw("nodeLink");
    const labels = texts().filter(Boolean);
    expect(labels).toContain("Central depot");
    plot().focus();
    // 노드의 점 = 누르기가 맞는 자리 — 낭독 이름으로 찾는다.
    const dots = [...host!.querySelectorAll("[data-chart-family] path")]
      .map((el) => el.getAttribute("d")!)
      .filter((d) => (d.match(/A/g) ?? []).length === 2);
    const first = art();
    const [mx, my] = dots[0]!.match(/-?[\d.]+/g)!.map(Number);
    const r = Number(dots[0]!.match(/A\s*([\d.]+)/)![1]);
    // (원 path 는 왼쪽 또는 위 끝에서 시작한다 — 가운데는 한 반지름 안이다.)
    const at = { x: mx! + (dots[0]!.includes(`${r * 2},0`) ? r : 0), y: my! };
    drag(at.x, at.y, 60, 40);
    await seen(() => expect(art()).not.toBe(first));
    expect(texts().filter(Boolean).length).toBeGreaterThan(5);
    expect(tool("home").getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(tool("home"));
    await seen(() => expect(art()).toBe(first));
    drag(2, 60, 80, 40);
    await rest();
    expect(art()).toBe(first);
  });

  it("같은 방향키 — 그림에서는 둘러보기, 대화상자에서는 옮기기", async () => {
    await draw("nodeLink");
    plot().focus();
    await userEvent.keyboard("{ArrowRight}");
    const tip = () => $(".react-aria-Chart-tooltip")?.textContent ?? "";
    await seen(() => expect(tip()).not.toBe(""));
    const told = tip();
    const d = () =>
      [...host!.querySelectorAll("[data-chart-family] path")]
        .map((el) => el.getAttribute("d"))
        .join();
    const placed = d();
    await userEvent.keyboard("{ArrowRight}");
    await seen(() => expect(tip()).not.toBe(told));
    expect(d()).toBe(placed);
    await userEvent.click(tool("move"));
    await seen(() =>
      expect(document.querySelector("[data-chart-node-mover]")).not.toBeNull(),
    );
    const nudge = document.querySelector<HTMLElement>(
      '[data-chart-node-nudge="right"]',
    )!;
    nudge.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await seen(() => expect(d()).not.toBe(placed));
    expect(document.activeElement).toBe(nudge);
    // Escape = 취소: 열기 전 자리, 초점은 연 버튼.
    await userEvent.keyboard("{Escape}");
    await seen(() =>
      expect(document.querySelector("[data-chart-node-mover]")).toBeNull(),
    );
    await seen(() => expect(d()).toBe(placed));
    await seen(() => expect(document.activeElement).toBe(tool("move")));
    await userEvent.click(tool("move"));
    await seen(() =>
      expect(document.querySelector("[data-chart-node-apply]")).not.toBeNull(),
    );
    await userEvent.click(
      document.querySelector('[data-chart-node-nudge="down"]')!,
    );
    await userEvent.click(document.querySelector("[data-chart-node-apply]")!);
    await seen(() =>
      expect(document.querySelector("[data-chart-node-mover]")).toBeNull(),
    );
    expect(d()).not.toBe(placed);
    await seen(() => expect(document.activeElement).toBe(tool("move")));
  });

  // RAC `Toolbar` 는 밖에서 들어온 첫 초점을 전에 쓴 버튼으로 돌린다 — 닫을 때 그 버튼에 초점이 남았다.
  it.each([
    ["nodeLink", "home", "move"],
    ["choropleth", "in", "menu"],
  ] as const)(
    "%s: 다른 버튼을 쓴 뒤 밖을 누르고 연 창도 닫으면 연 버튼으로 돌아간다",
    async (kind, before, opener) => {
      await draw(kind);
      const outside = document.createElement("button");
      outside.style.cssText = "position:fixed;right:0;bottom:0";
      document.body.append(outside);
      try {
        await userEvent.click(tool(before));
        await userEvent.click(outside);
        expect(document.activeElement).toBe(outside);
        const popup = () =>
          document.querySelector("[data-chart-node-mover], [role=menu]");
        await userEvent.click(tool(opener));
        await seen(() => expect(popup()).not.toBeNull());
        await userEvent.keyboard("{Escape}");
        await seen(() => expect(popup()).toBeNull());
        await seen(() => expect(document.activeElement).toBe(tool(opener)));
      } finally {
        outside.remove();
      }
    },
  );
});

describe("트리", () => {
  it("가지를 누르면 접히고, 키보드는 그 노드에 남는다", async () => {
    await draw("nodeTree");
    expect(texts()).toContain("Turbine");
    const { x, y } = dotOf("Engine");
    await userEvent.click(plot(), { position: { x, y } });
    await seen(() => expect(texts()).not.toContain("Turbine"));
    expect(texts()).toContain("Radar");
    plot().focus();
    await userEvent.keyboard("{Home}");
    while (!now().startsWith("Engine"))
      await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard("{Enter}");
    await seen(() => expect(texts()).toContain("Turbine"));
    expect(now()).toMatch(/^Engine/);
    expect(document.activeElement).toBe(plot());
    // 끝 노드는 접을 것이 없다.
    await userEvent.keyboard("{ArrowRight}");
    expect(
      document
        .getElementById(plot().getAttribute("aria-activedescendant")!)!
        .getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("값이 같은 두 가지도 누른 것만 접힌다", async () => {
    await draw(
      "nodeTree",
      {
        color: "",
        data: [
          { target: "Jet", source: "", value: 9 },
          { target: "Left", source: "Jet", value: 5 },
          { target: "Right", source: "Jet", value: 5 },
          { target: "Pump A", source: "Left", value: 1 },
          { target: "Pump B", source: "Right", value: 1 },
        ],
      },
      5,
    );
    await userEvent.click(plot(), { position: dotOf("Right") });
    await seen(() => expect(texts()).not.toContain("Pump B"));
    expect(texts()).toContain("Pump A");
  });

  it("메뉴로 접고 펼친다 — 선택을 켠 차트에서도", async () => {
    const chosen = vi.fn();
    await draw("nodeTree", {
      selectionMode: "single",
      onSelectionChange: chosen,
    });
    const { x, y } = dotOf("Engine");
    await userEvent.click(plot(), { position: { x, y } });
    await seen(() => expect(chosen).toHaveBeenCalledTimes(1));
    expect(texts()).toContain("Turbine");
    await userEvent.click(tool("menu"));
    const item = (name: string) =>
      [...document.querySelectorAll('[role="menuitemcheckbox"]')].find(
        (el) => el.textContent === name,
      )!;
    await seen(() => expect(item("Avionics")).toBeDefined());
    expect(item("Avionics").getAttribute("aria-checked")).toBe("true");
    await userEvent.click(item("Avionics"));
    await seen(() => expect(texts()).not.toContain("Radar"));
    expect(texts()).toContain("Turbine");
    expect(chosen).toHaveBeenCalledTimes(1);
  });
});

it("표는 접은 자리와 상관없이 모두 싣는다", async () => {
  await draw("nodeTree", { tableView: true, collapsedNodes: ["Engine"] });
  expect(texts()).not.toContain("Turbine");
  await seen(() =>
    expect(
      $<HTMLButtonElement>('[data-chart-range-tool="table"]'),
    ).not.toBeNull(),
  );
  await userEvent.click($('[data-chart-range-tool="table"]')!);
  await seen(() =>
    expect($("[data-chart-table]")?.textContent).toContain("Turbine"),
  );
});
