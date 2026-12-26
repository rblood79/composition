/**
 * ADR-352 Phase 0R (G-Active) — 가리킨 대상 하나가 활성점 · 안내선 · 툴팁을 같이 움직인다.
 *
 * - A1 입력 전환: 포인터를 둔 채 방향키 · End · Escape 를 눌러도 점이 안내선 · 툴팁과 같은 범주에 있다. 포인터 없이
 *   키보드만 써도 점이 나온다.
 * - A2 채움: 선을 나눠 칠하는 설정 (`lineGradient` · `showZeroStroke: false`) 에서도 활성점 안쪽이 계열색이다.
 *
 * 기대 자리는 활성점 계산과 다른 출처에서 읽는다 — 그려진 선 path 의 꼭짓점 (`curve="linear"` 이라 꼭짓점 = 값 자리).
 * 판정은 점의 화면 가운데 · 계산된 칠 · 같은 시점의 툴팁 글자다 (요소 유무만 세지 않는다).
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  loadChartFamily,
  seriesIdentity,
  type ChartLayer,
} from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const SIZE = { width: 688, height: 344 };
const COLORS = ["rgb(201, 10, 20)", "rgb(20, 30, 202)"];
const DAYS = Array.from({ length: 30 }, (_, i) => `Oct ${i + 2}`);
const USERS = DAYS.map((_, i) => 100 + ((i * 37) % 90));
const VIEWS = DAYS.map((_, i) => 400 + ((i * 53) % 300));
type Row = { category: string; value: number | null; series: string };
const ROWS: Row[] = [
  ...DAYS.map((category, i) => ({
    category,
    value: USERS[i]!,
    series: "Users",
  })),
  ...DAYS.map((category, i) => ({
    category,
    value: VIEWS[i]!,
    series: "Views",
  })),
];

function mount(
  props: Record<string, unknown> = {},
  rows: readonly Row[] = ROWS,
) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    host.style.setProperty("--chart-series-1", COLORS[0]!);
    host.style.setProperty("--chart-series-2", COLORS[1]!);
  }
  root.render(
    <Chart
      chartType="line"
      curve="linear"
      showLegend
      showTooltip
      isAnimationActive={false}
      {...(props as object)}
      data={rows as never}
      style={{ width: SIZE.width, height: SIZE.height }}
    />,
  );
}

const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;
const ready = () =>
  vi.waitFor(() =>
    expect(host!.querySelector("[data-chart-targets]")).toBeTruthy(),
  );
const frame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
const settle = async () => {
  await frame();
  await frame();
};

/** 그려진 path 의 꼭짓점 (M · L 만 — `curve="linear"`), 그림 상자 기준 px. */
function vertices(path: SVGPathElement) {
  const origin = surface().getBoundingClientRect();
  const svg = path.ownerSVGElement!.getBoundingClientRect();
  return Array.from(
    (path.getAttribute("d") ?? "").matchAll(/[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g),
  ).map((m) => ({
    x: Number(m[1]) + svg.x - origin.x,
    y: Number(m[2]) + svg.y - origin.y,
  }));
}
/** Recharts host 가 그린 계열 선 (선 · 면의 위 경계) 의 값 자리 — 계열 순서. */
const curves = () =>
  Array.from(
    host!.querySelectorAll<SVGPathElement>(
      ".recharts-line-curve, .recharts-area-curve",
    ),
  ).map(vertices);

/** 활성점 — 화면 가운데 (그림 상자 기준) 와 계산된 칠. */
function activeDots() {
  const origin = surface().getBoundingClientRect();
  return Array.from(
    host!.querySelectorAll<SVGElement>(
      "[data-chart-active-point], .recharts-active-dot circle",
    ),
  ).map((el) => {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      x: box.x + box.width / 2 - origin.x,
      y: box.y + box.height / 2 - origin.y,
      fill: style.fill,
      opacity: Number(style.opacity) * Number(style.fillOpacity),
    };
  });
}
function guide() {
  const line = host!.querySelector<SVGElement>("[data-chart-interaction] line");
  if (!line) return null;
  const origin = surface().getBoundingClientRect();
  const box = line.getBoundingClientRect();
  return {
    x: box.x + box.width / 2 - origin.x,
    y: box.y + box.height / 2 - origin.y,
  };
}
const tip = () =>
  host!.querySelector(".react-aria-Chart-tooltip")?.textContent ?? null;

/**
 * 범주 `ci` 가 활성인 상태 — 계열마다 점 하나가 그 값 자리 (1 px 안) 에 계열색으로 있고, 안내선이 같은 x, 툴팁이 같은
 * 날짜 · 같은 값이다.
 */
async function expectActive(
  ci: number,
  expected: readonly { x: number; y: number }[][],
  values: readonly (readonly number[])[] = [USERS, VIEWS],
) {
  await vi.waitFor(() => {
    const dots = activeDots();
    expect(dots.length, `점 수 (범주 ${ci})`).toBe(expected.length);
    dots.forEach((dot, si) => {
      const at = expected[si]![ci]!;
      expect(Math.abs(dot.x - at.x), `점 x — 계열 ${si}`).toBeLessThanOrEqual(
        1,
      );
      expect(Math.abs(dot.y - at.y), `점 y — 계열 ${si}`).toBeLessThanOrEqual(
        1,
      );
      expect(dot.fill, `점 칠 — 계열 ${si}`).toBe(COLORS[si]);
      expect(dot.opacity, `점 불투명도 — 계열 ${si}`).toBe(1);
    });
    const line = guide();
    expect(line, "안내선").not.toBeNull();
    expect(
      Math.abs(line!.x - expected[0]![ci]!.x),
      "안내선 x",
    ).toBeLessThanOrEqual(1);
    const text = tip();
    expect(text, "툴팁").toContain(DAYS[ci]);
    for (const series of values) expect(text).toContain(String(series[ci]));
  });
}
async function expectNone() {
  await vi.waitFor(() => {
    expect(activeDots(), "활성점").toEqual([]);
    expect(guide(), "안내선").toBeNull();
    expect(tip(), "툴팁").toBeNull();
  });
}
const pointAt = (at: { x: number; y: number }, dy = 0) =>
  userEvent.hover(surface(), {
    position: { x: Math.round(at.x), y: Math.round(at.y + dy) },
  });
/** 포인터를 그림 밖 (host 아래 빈 자리) 으로. */
async function leave() {
  const away = document.createElement("div");
  away.style.cssText = "width:40px;height:40px;margin-top:40px";
  host!.append(away);
  await userEvent.hover(away);
  away.remove();
}

describe("A1 — 입력을 섞어도 점 · 안내선 · 툴팁이 같은 범주", () => {
  it("포인터를 둔 채 → · End · Escape, 다시 포인터", async () => {
    mount();
    await ready();
    const expected = curves();
    expect(expected.map((points) => points.length)).toEqual([30, 30]);
    surface().focus();
    // Oct 17 = 범주 15.
    await pointAt(expected[0]![15]!, 20);
    await expectActive(15, expected);
    await userEvent.keyboard("{ArrowRight}");
    await expectActive(16, expected);
    // 멈춘 포인터는 키보드 이동을 덮지 않는다.
    await settle();
    await expectActive(16, expected);
    await userEvent.keyboard("{End}");
    await expectActive(29, expected);
    await userEvent.keyboard("{Escape}");
    await expectNone();
    // 포인터를 다시 움직이면 그 자리로 한 번만.
    await pointAt(expected[0]![15]!, 24);
    await expectActive(15, expected);
  });

  it("포인터가 그림 밖 — 키보드만으로 Home · → · 키 반복 · End", async () => {
    mount();
    await ready();
    const expected = curves();
    await leave();
    surface().focus();
    await userEvent.keyboard("{Home}");
    await expectActive(0, expected);
    await userEvent.keyboard("{ArrowRight}");
    await expectActive(1, expected);
    await userEvent.keyboard(
      "{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}",
    );
    await expectActive(5, expected);
    await userEvent.keyboard("{End}");
    await expectActive(29, expected);
    await userEvent.keyboard("{Escape}");
    await expectNone();
  });

  it("빠른 이탈 · blur 는 표시를 남기지 않는다", async () => {
    mount();
    await ready();
    const expected = curves();
    await pointAt(expected[0]![8]!, 20);
    await leave();
    await expectNone();
    surface().focus();
    await userEvent.keyboard("{Home}");
    await expectActive(0, expected);
    surface().blur();
    await expectNone();
  });

  it("포인터 이탈은 키보드가 정한 대상을 지우지 않는다 — 포인터가 정한 대상만", async () => {
    mount();
    await ready();
    const expected = curves();
    surface().focus();
    await pointAt(expected[0]![8]!, 20);
    await expectActive(8, expected);
    await userEvent.keyboard("{ArrowRight}");
    await expectActive(9, expected);
    await leave();
    await settle();
    await expectActive(9, expected);
    await pointAt(expected[0]![4]!, 20);
    await expectActive(4, expected);
    await leave();
    await expectNone();
  });

  it("대상이 바뀌면 같은 자리의 다른 범주로 읽지 않는다", async () => {
    mount();
    await ready();
    surface().focus();
    await userEvent.keyboard("{Home}{ArrowRight}{ArrowRight}{ArrowRight}");
    await expectActive(3, curves());
    // 앞의 두 날이 빠진다 — 자리 3 은 이제 Oct 7 이다 (가리킨 것은 Oct 5).
    mount(
      {},
      ROWS.filter(
        (row) => row.category !== DAYS[0] && row.category !== DAYS[1],
      ),
    );
    await settle();
    await expectNone();
    // 같은 범주가 같은 자리에 남는 갱신 (값만 바뀜) 은 대상을 지킨다.
    await userEvent.keyboard("{Home}");
    await vi.waitFor(() => expect(tip()).toContain(DAYS[2]));
    mount(
      {},
      ROWS.filter(
        (row) => row.category !== DAYS[0] && row.category !== DAYS[1],
      ).map((row) => ({ ...row, value: (row.value ?? 0) + 1 })),
    );
    await settle();
    expect(tip()).toContain(DAYS[2]);
    expect(activeDots().length).toBe(2);
  });

  it("툴팁을 끄면 점 · 안내선 · 툴팁이 모두 없다 (포인터 · 키보드)", async () => {
    // (범위 선택을 켜 대상은 남긴다 — 툴팁만 끈 Chart.)
    mount({ showTooltip: false, brush: "select" });
    await ready();
    const expected = curves();
    await pointAt(expected[0]![15]!, 20);
    await settle();
    await expectNone();
    surface().focus();
    await userEvent.keyboard("{ArrowRight}");
    await settle();
    await expectNone();
  });
});

describe("A2 — 선을 나눠 칠해도 활성점 안쪽은 계열색", () => {
  for (const [name, props] of [
    ["line · 기본", {}],
    ["line · lineGradient", { lineGradient: true }],
    ["line · showZeroStroke 끔", { showZeroStroke: false }],
    ["line · 상시점 켬 + lineGradient", { showDots: true, lineGradient: true }],
    ["area · 기본", { chartType: "area" }],
    ["area · lineGradient", { chartType: "area", lineGradient: true }],
  ] as const)
    it(name, async () => {
      // 기대 자리는 나눠 칠하기 전의 선에서 읽는다 (나눠 칠하면 Recharts 선 · 위 경계가 숨거나 빠진다 — 기하는 같다).
      mount("chartType" in props ? { chartType: props.chartType } : {});
      await ready();
      const expected = curves();
      expect(expected.map((points) => points.length)).toEqual([30, 30]);
      mount(props);
      await settle();
      await pointAt(expected[0]![15]!, 20);
      await expectActive(15, expected);
      surface().focus();
      await userEvent.keyboard("{End}");
      await expectActive(29, expected);
    });

  it("테마 색이 바뀌면 활성점도 따라간다", async () => {
    mount();
    await ready();
    const expected = curves();
    mount({ lineGradient: true });
    await settle();
    surface().focus();
    await userEvent.keyboard("{Home}");
    await expectActive(0, expected);
    host!.style.setProperty("--chart-series-1", "rgb(1, 120, 60)");
    await vi.waitFor(() =>
      expect(activeDots().map((dot) => dot.fill)).toEqual([
        "rgb(1, 120, 60)",
        COLORS[1],
      ]),
    );
  });
});

describe("값이 없는 자리 · 숨긴 계열 · 실제 0", () => {
  it("비어 있는 값에는 점을 만들지 않고 0 에는 만든다", async () => {
    // Users 의 마지막 범주 (29) 는 비고 (행 없음 — 범주 순서는 그대로), 범주 28 은 실제 0 이다.
    const rows = ROWS.filter(
      (row) => !(row.series === "Users" && row.category === DAYS[29]),
    ).map((row) =>
      row.series === "Users" && row.category === DAYS[28]
        ? { ...row, value: 0 }
        : row,
    );
    mount({}, rows);
    await ready();
    const [users, views] = curves();
    expect(users!.length).toBe(29);
    expect(views!.length).toBe(30);
    surface().focus();
    await userEvent.keyboard("{End}");
    await vi.waitFor(() => {
      const dots = activeDots();
      expect(dots.length).toBe(1);
      expect(dots[0]!.fill).toBe(COLORS[1]);
      expect(Math.abs(dots[0]!.x - views![29]!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(dots[0]!.y - views![29]!.y)).toBeLessThanOrEqual(1);
      expect(tip()).toContain(DAYS[29]);
    });
    await pointAt(views![28]!, 20);
    await vi.waitFor(() => {
      const dots = activeDots();
      expect(dots.map((dot) => dot.fill)).toEqual(COLORS);
      expect(Math.abs(dots[0]!.x - users![28]!.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(dots[0]!.y - users![28]!.y)).toBeLessThanOrEqual(1);
      // 0 은 값 축의 0 자리 — 계열의 가장 낮은 점이다.
      expect(dots[0]!.y).toBeGreaterThanOrEqual(
        Math.max(...users!.map((point) => point.y)) - 1,
      );
      expect(tip()).toContain(DAYS[28]);
    });
  });

  it("숨긴 계열은 점을 내지 않는다", async () => {
    mount({ defaultHiddenSeries: [seriesIdentity("group", "Users")] });
    await ready();
    const expected = curves();
    expect(expected.length).toBe(1);
    await pointAt(expected[0]![15]!, 20);
    await vi.waitFor(() => {
      const dots = activeDots();
      expect(dots.length).toBe(1);
      expect(dots[0]!.fill).toBe(COLORS[1]);
      expect(Math.abs(dots[0]!.y - expected[0]![15]!.y)).toBeLessThanOrEqual(1);
      expect(tip()).not.toContain("Users");
    });
  });
});

describe("방향 · 누적", () => {
  it("가로 line — 점이 값 자리, 안내선은 같은 y", async () => {
    mount({ orientation: "horizontal" });
    await ready();
    const expected = curves();
    await pointAt({ x: expected[0]![15]!.x + 20, y: expected[0]![15]!.y });
    await vi.waitFor(() => {
      const dots = activeDots();
      expect(dots.length).toBe(2);
      dots.forEach((dot, si) => {
        expect(Math.abs(dot.x - expected[si]![15]!.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(dot.y - expected[si]![15]!.y)).toBeLessThanOrEqual(1);
        expect(dot.fill).toBe(COLORS[si]);
      });
      expect(Math.abs(guide()!.y - expected[0]![15]!.y)).toBeLessThanOrEqual(1);
      expect(tip()).toContain(DAYS[15]);
    });
    surface().focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => {
      const dots = activeDots();
      expect(dots.length).toBe(2);
      expect(Math.abs(dots[0]!.y - expected[0]![16]!.y)).toBeLessThanOrEqual(1);
      expect(tip()).toContain(DAYS[16]);
    });
  });

  it("누적 area — 점이 쌓인 윗선 위", async () => {
    mount({ chartType: "area", stackType: "stacked" });
    await ready();
    const expected = curves();
    expect(expected.map((points) => points.length)).toEqual([30, 30]);
    surface().focus();
    await userEvent.keyboard("{Home}");
    await expectActive(0, expected);
    await pointAt(expected[0]![20]!, 10);
    await expectActive(20, expected);
  });
});

describe("판독 수리 — 층 순서 · 선택 중 색 · 사라진 대상", () => {
  /** 활성점 층이 툴팁과 같은 그림 상자 안에서 툴팁보다 먼저 그려지는가 (툴팁 글자를 덮지 않는다). */
  const pointsUnderTooltip = () => {
    const layer = host!.querySelector("[data-chart-active-points]");
    const tooltip = host!.querySelector(".react-aria-Chart-tooltip");
    expect(layer, "활성점 층").toBeTruthy();
    expect(tooltip, "툴팁").toBeTruthy();
    expect(surface().contains(layer), "활성점 층이 그림 상자 안").toBe(true);
    expect(surface().contains(tooltip), "툴팁이 그림 상자 안").toBe(true);
    expect(
      Boolean(
        tooltip!.compareDocumentPosition(layer!) &
        Node.DOCUMENT_POSITION_PRECEDING,
      ),
      "활성점 층이 툴팁보다 앞 (아래)",
    ).toBe(true);
    // 안내선도 같은 층 순서다.
    const line = host!.querySelector("[data-chart-interaction] line");
    expect(
      Boolean(
        tooltip!.compareDocumentPosition(line!) &
        Node.DOCUMENT_POSITION_PRECEDING,
      ),
      "안내선이 툴팁보다 앞 (아래)",
    ).toBe(true);
  };

  it("활성점 · 안내선은 툴팁 아래 층이다", async () => {
    mount();
    await ready();
    const expected = curves();
    await pointAt(expected[0]![15]!, 20);
    await expectActive(15, expected);
    pointsUnderTooltip();
  });

  it("선택 중 — 활성점의 칠은 그 계열 선의 칠 (선택 밖 계열은 neutral)", async () => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    host.style.setProperty("--chart-series-1", COLORS[0]!);
    host.style.setProperty("--chart-series-2", COLORS[1]!);
    host.style.setProperty("--chart-others", "rgb(120, 120, 120)");
    mount({ selectionMode: "multiple" });
    await ready();
    const strokes = () =>
      Array.from(host!.querySelectorAll(".recharts-line-curve")).map(
        (path) => getComputedStyle(path).stroke,
      );
    expect(strokes()).toEqual(COLORS);
    surface().focus();
    // 첫 option = 첫 범주의 Users 칸 — 고르면 Views 선은 neutral 이 된다.
    await userEvent.keyboard("{Home}{ }");
    await vi.waitFor(() =>
      expect(strokes()).toEqual([COLORS[0], "rgb(120, 120, 120)"]),
    );
    await pointAt(curves()[0]![15]!, 20);
    await vi.waitFor(() => {
      const dots = activeDots();
      expect(dots.length).toBe(2);
      expect(dots.map((dot) => dot.fill)).toEqual(strokes());
    });
  });

  it("대상이 사라졌다 돌아와도 가리킴이 되살아나지 않는다", async () => {
    mount();
    await ready();
    const expected = curves();
    await pointAt(expected[0]![15]!, 20);
    await expectActive(15, expected);
    // 데이터가 비면 그림 상자가 사라진다 (이탈 이벤트가 오지 않는다) — 포인터를 치운 뒤 같은 데이터가 돌아온다.
    mount({}, []);
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-targets]")).toBeNull(),
    );
    await leave();
    mount();
    await ready();
    await settle();
    await expectNone();
    surface().focus();
    surface().blur();
    await settle();
    await expectNone();
  });

  it("Escape 뒤 같은 자리의 이동 이벤트는 표시를 되살리지 않는다", async () => {
    mount();
    await ready();
    const expected = curves();
    let last = { x: 0, y: 0 };
    surface().addEventListener("pointermove", (event) => {
      last = { x: event.clientX, y: event.clientY };
    });
    surface().focus();
    await pointAt(expected[0]![15]!, 20);
    await expectActive(15, expected);
    await userEvent.keyboard("{Escape}");
    await expectNone();
    const move = (dx: number) =>
      surface().dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          clientX: last.x + dx,
          clientY: last.y,
          pointerType: "mouse",
          isPrimary: true,
        }),
      );
    const at = { ...last };
    move(0);
    await settle();
    await expectNone();
    // 실제로 움직이면 그 자리로.
    last = at;
    move(3);
    await expectActive(15, expected);
  });
});

describe("레이어 host (scene host) — 같은 대상 · 같은 점", () => {
  const PLAN: ChartLayer = {
    id: "L1",
    type: "scatter",
    value: "plan",
    label: "Plan",
    dotRadius: 3,
  };
  const WIDE = DAYS.map((day, i) => ({
    id: `r${i}`,
    day,
    users: USERS[i]!,
    plan: 150,
  }));

  it("line + 레이어 — 포인터 · 키보드 · Escape", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    host.style.setProperty("--chart-series-1", COLORS[0]!);
    root.render(
      <Chart
        chartType="line"
        curve="linear"
        dimension="day"
        metric="users"
        showLegend
        showTooltip
        isAnimationActive={false}
        layers={[PLAN]}
        data={WIDE as never}
        style={{ width: SIZE.width, height: SIZE.height }}
      />,
    );
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-family]")).toBeTruthy(),
    );
    // 그려진 base 선 (scene path) 의 꼭짓점.
    const line = await vi.waitFor(() => {
      const found = Array.from(
        host!.querySelectorAll<SVGPathElement>("[data-chart-family] path"),
      ).find(
        (path) =>
          getComputedStyle(path).stroke === COLORS[0] &&
          getComputedStyle(path).fill === "none" &&
          vertices(path).length === 30,
      );
      expect(found, "base 선 path").toBeTruthy();
      return found!;
    });
    const expected = [vertices(line)];
    surface().focus();
    // (점 레이어의 점을 피해 선 아래쪽 띠를 가리킨다.)
    await pointAt({ x: expected[0]![15]!.x, y: SIZE.height * 0.7 });
    await expectActive(15, expected, [USERS]);
    // 툴팁이 활성점 층보다 뒤 (위) — 시리즈 host 와 같은 순서.
    expect(
      Boolean(
        host!
          .querySelector(".react-aria-Chart-tooltip")!
          .compareDocumentPosition(
            host!.querySelector("[data-chart-active-points]")!,
          ) & Node.DOCUMENT_POSITION_PRECEDING,
      ),
    ).toBe(true);
    // 방향키 순서는 범주 → 그 범주의 점 레이어 대상 → 다음 범주 (ADR-328 §6.1). 점 대상에는 base 활성점이 없다.
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => {
      expect(activeDots()).toEqual([]);
      expect(tip()).toContain("Plan");
    });
    await userEvent.keyboard("{ArrowRight}");
    await expectActive(16, expected, [USERS]);
    await userEvent.keyboard("{Escape}");
    await expectNone();
  });
});
