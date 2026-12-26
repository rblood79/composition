/**
 * ADR-352 — 산점도의 가리킴 강조 (사용자 결정 2026-12-25 「scatter 도 shadcn 과 같게 날짜 묶음으로」) 의 DOM.
 *
 * 참조 `scatter-default` 의 마우스 오버: 같은 날짜의 점들을 한꺼번에 가리킨다 — 세로 안내선 · 축 자리의 날짜 배지 · 그
 * 날짜의 계열 값, 가리킨 점은 표식이 커지고 그 위에 활성점이 서며 나머지 점 구름은 옅게 흐려진다. 시간축일 때만 묶는다 —
 * 숫자 x 축은 가리킨 점 하나만 커진다. 키가 없는 산점도는 지금 표시 그대로다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { loadChartFamily, resolveChartMetrics } from "@composition/rendering";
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

const METRICS = resolveChartMetrics(resolveComponentRule("Chart")?.chart);
const SPOT = METRICS.spotlight;
const SIZE = { width: 640, height: 320 };
const WEEKS = [
  "2026-07-20",
  "2026-07-27",
  "2026-08-03",
  "2026-08-10",
  "2026-08-17",
  "2026-08-24",
];
const LABELS = ["Jul 20", "Jul 27", "Aug 3", "Aug 10", "Aug 17", "Aug 24"];
// 날짜마다 두 계열 — 8월 10일 (index 3) 에는 Referral 이 없다.
const ROWS = WEEKS.flatMap((date, i) => [
  { date, signups: 120 + ((i * 47) % 150), series: "Organic" },
  ...(i === 3
    ? []
    : [{ date, signups: 60 + ((i * 31) % 90), series: "Referral" }]),
]);
const TIME = {
  chartType: "scatter",
  dimension: "date",
  metric: "signups",
  color: "series",
  dimensionScale: "time",
};

function mount(props: Record<string, unknown>, rows: unknown = ROWS) {
  if (!root) {
    host = document.createElement("div");
    // (범주 배지의 표면은 생성 CSS 의 변수다 — 테스트 문서에는 그 시트가 없어 참조 값을 직접 준다.)
    host.style.cssText =
      "--chart-pill-height:32px;--chart-pill-padding-x:16px;--chart-pill-padding-y:4px;--chart-pill-font-size:14px;--chart-pill-line-height:18px";
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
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
    expect(host!.querySelector("[data-chart-scatter-series]")).toBeTruthy(),
  );
const all = <T extends Element = SVGGraphicsElement>(selector: string) =>
  Array.from(host!.querySelectorAll<T>(selector));
const opacityOf = (el: Element) => Number(getComputedStyle(el).opacity);
const pillText = () =>
  host!
    .querySelector("[data-chart-spotlight-pill]")
    ?.getAttribute("data-chart-pill-text") ?? null;
const pointAt = (at: { x: number; y: number }) =>
  userEvent.hover(surface(), {
    position: { x: Math.round(at.x), y: Math.round(at.y) },
  });
async function leave() {
  const away = document.createElement("div");
  away.style.cssText = "width:40px;height:40px;margin-top:40px";
  host!.append(away);
  await userEvent.hover(away);
  away.remove();
}
/**
 * 계열의 점 가운데 (그림 상자 좌표, 그린 순서). 점 하나 = 원 + 고리 (바깥 · 안쪽 원) 라 `M` 이 셋씩이다 — 첫 `M` 이 점의
 * 왼쪽 끝 (`circlePath`).
 */
function dotsOf(si: number) {
  const path = host!.querySelector(`[data-chart-scatter-series="${si}"]`)!;
  const origin = surface().getBoundingClientRect();
  const svg = (path as SVGPathElement).ownerSVGElement!.getBoundingClientRect();
  const moves = Array.from(
    (path.getAttribute("d") ?? "").matchAll(/M\s*(-?[\d.]+)[ ,](-?[\d.]+)/g),
  );
  const per = METRICS.pointRing > 0 ? 3 : 1;
  return moves
    .filter((_, i) => i % per === 0)
    .map((m) => ({
      x: Number(m[1]) + METRICS.pointRadius + svg.x - origin.x,
      y: Number(m[2]) + svg.y - origin.y,
    }));
}
const tip = () => host!.querySelector<HTMLElement>(".react-aria-Chart-tooltip");

describe("ADR-352 산점도 날짜 묶음 — 가리킴", () => {
  it("같은 날짜의 점을 한꺼번에 가리킨다 — 안내선 · 날짜 배지 · 두 계열의 표식과 값", async () => {
    mount({ ...TIME, hoverStyle: "spotlight" });
    await ready();
    const organic = dotsOf(0);
    const referral = dotsOf(1);
    expect(organic).toHaveLength(WEEKS.length);
    expect(referral).toHaveLength(WEEKS.length - 1);
    expect(surface().hasAttribute("data-chart-pointing")).toBe(false);

    // 점에서 멀리 떨어진 자리 (그림 영역 위쪽) 여도 그 날짜가 잡힌다.
    await pointAt({ x: organic[2]!.x + 3, y: 30 });
    await vi.waitFor(() => {
      expect(pillText()).toBe(LABELS[2]);
      expect(all("[data-chart-spotlight-guide]")).toHaveLength(1);
      const glyphs = all("[data-chart-active-glyph]");
      const points = all<SVGCircleElement>("[data-chart-active-point]");
      expect(glyphs).toHaveLength(2);
      expect(points).toHaveLength(2);
      // 활성점 = 그린 점의 자리, 반지름 · 테두리는 rule 값 (막대의 값 끝 점과 같은 모양).
      const at = points.map((point) => ({
        x: Number(point.getAttribute("cx")),
        y: Number(point.getAttribute("cy")),
      }));
      expect(at[0]!.x).toBeCloseTo(organic[2]!.x, 0);
      expect(at[0]!.y).toBeCloseTo(organic[2]!.y, 0);
      expect(at[1]!.x).toBeCloseTo(referral[2]!.x, 0);
      expect(at[1]!.y).toBeCloseTo(referral[2]!.y, 0);
      for (const point of points) {
        expect(Number(point.getAttribute("r"))).toBe(SPOT.pointRadius);
        expect(Number(point.getAttribute("stroke-width"))).toBe(SPOT.barRing);
        expect(point.getAttribute("stroke")).toContain(
          "--chart-spotlight-ring",
        );
      }
    });
    // 툴팁 = 그 날짜의 두 계열 값.
    await vi.waitFor(() => {
      const text = tip()?.textContent ?? "";
      expect(text).toContain("Organic");
      expect(text).toContain("Referral");
      expect(text).toContain(String(ROWS[4]!.signups));
      expect(text).toContain(String(ROWS[5]!.signups));
    });

    await leave();
    await vi.waitFor(() => {
      expect(pillText()).toBeNull();
      expect(all("[data-chart-active-glyph]")).toHaveLength(0);
      expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
      expect(surface().hasAttribute("data-chart-pointing")).toBe(false);
    });
  });

  it("가리키는 동안 점 구름은 옅게 흐려지고, 가리킨 점의 표식은 배율만큼 크다", async () => {
    mount({ ...TIME, hoverStyle: "spotlight" });
    await ready();
    const series = all("[data-chart-scatter-series]");
    for (const path of series) {
      expect(opacityOf(path)).toBe(1);
      expect(getComputedStyle(path).filter).toBe("none");
    }
    const organic = dotsOf(0);
    await pointAt({ x: organic[1]!.x, y: 160 });
    await vi.waitFor(() => {
      expect(surface().hasAttribute("data-chart-pointing")).toBe(true);
      for (const path of all("[data-chart-scatter-series]")) {
        expect(opacityOf(path)).toBeCloseTo(SPOT.point, 2);
        expect(getComputedStyle(path).filter).toContain("point-blur");
      }
    });
    // 흐림 filter = rule 의 표준편차, 영역은 그림 전체.
    const blur = host!.querySelector("filter[id$='-point-blur']")!;
    expect(
      Number(
        blur.querySelector("feGaussianBlur")!.getAttribute("stdDeviation"),
      ),
    ).toBe(SPOT.pointBlur);
    expect(Number(blur.getAttribute("width"))).toBe(SIZE.width);
    // 표식의 바깥 지름 = (고리 반지름 + 두께 / 2) × 2 × 배율.
    const reach =
      METRICS.pointRadius * METRICS.pointRing + METRICS.strokeWidth / 2;
    const glyph = all("[data-chart-active-glyph]")[0]!;
    expect(glyph.getBBox().width).toBeCloseTo(reach * 2 * SPOT.pointScale, 0);
    // 가리킨 표식은 흐려지지 않는다.
    expect(opacityOf(glyph)).toBe(1);
    expect(getComputedStyle(glyph).filter).toBe("none");
  });

  it("날짜를 옮기면 배지 · 표식이 따라가고, 한 계열뿐인 날짜는 그 계열만 낸다", async () => {
    mount({ ...TIME, hoverStyle: "spotlight" });
    await ready();
    const organic = dotsOf(0);
    await pointAt({ x: organic[2]!.x, y: 200 });
    await vi.waitFor(() => expect(pillText()).toBe(LABELS[2]));
    await pointAt({ x: organic[3]!.x, y: 200 });
    await vi.waitFor(() => {
      expect(pillText()).toBe(LABELS[3]);
      expect(all("[data-chart-active-glyph]")).toHaveLength(1);
      expect(all("[data-chart-active-point]")).toHaveLength(1);
    });
    // 이웃 날짜와의 가운데가 경계다 — 가운데를 조금 넘으면 다음 날짜.
    const mid = (organic[3]!.x + organic[4]!.x) / 2;
    await pointAt({ x: mid + 4, y: 200 });
    await vi.waitFor(() => expect(pillText()).toBe(LABELS[4]));
    await pointAt({ x: mid - 4, y: 200 });
    await vi.waitFor(() => expect(pillText()).toBe(LABELS[3]));
  });

  it("위쪽 고정 툴팁 — 포인터의 세로 자리가 바뀌어도 그림 영역 위에 선다", async () => {
    mount({ ...TIME, hoverStyle: "spotlight", tooltipPlacement: "top" });
    await ready();
    const organic = dotsOf(0);
    const top = () =>
      tip()!.getBoundingClientRect().top -
      surface().getBoundingClientRect().top;
    await pointAt({ x: organic[2]!.x, y: 80 });
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    const high = top();
    await pointAt({ x: organic[2]!.x, y: 240 });
    await vi.waitFor(() => expect(top()).toBeCloseTo(high, 0));
    expect(high).toBeLessThan(40);
  });
});

describe("ADR-352 산점도 — 묶지 않는 경우", () => {
  const NUMERIC_ROWS = [
    { x: 1, y: 12, series: "A" },
    { x: 2, y: 20, series: "A" },
    { x: 3, y: 8, series: "A" },
    { x: 1, y: 18, series: "B" },
    { x: 2.5, y: 14, series: "B" },
  ];
  const NUMERIC = {
    chartType: "scatter",
    dimension: "x",
    metric: "y",
    color: "series",
  };

  it("숫자 x 축: 가리킨 점 하나만 커지고 구름이 흐려진다 — 안내선 · 배지는 없다", async () => {
    mount(
      { ...NUMERIC, hoverStyle: "spotlight", tooltipPlacement: "top" },
      NUMERIC_ROWS,
    );
    await ready();
    const a = dotsOf(0);
    // 같은 x 의 다른 계열 점 (B 의 x = 1) 은 같이 잡히지 않는다.
    await pointAt(a[0]!);
    await vi.waitFor(() => {
      expect(all("[data-chart-active-glyph]")).toHaveLength(1);
      expect(all("[data-chart-active-point]")).toHaveLength(1);
      expect(surface().hasAttribute("data-chart-pointing")).toBe(true);
      for (const path of all("[data-chart-scatter-series]"))
        expect(opacityOf(path)).toBeCloseTo(SPOT.point, 2);
    });
    expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
    expect(pillText()).toBeNull();
    // 툴팁은 위쪽에 묶이지 않는다 — 가리킨 점 옆.
    const tipTop =
      tip()!.getBoundingClientRect().top -
      surface().getBoundingClientRect().top;
    expect(Math.abs(tipTop - a[0]!.y)).toBeLessThan(80);
    // 점이 없는 자리에서는 아무것도 가리키지 않는다.
    await pointAt({ x: (a[0]!.x + a[1]!.x) / 2, y: 40 });
    await vi.waitFor(() => {
      expect(all("[data-chart-active-glyph]")).toHaveLength(0);
      expect(surface().hasAttribute("data-chart-pointing")).toBe(false);
    });
  });

  it("키가 없으면 지금 표시 그대로다 — 시간축이어도 점 하나, 흐림 · 표식 · 안내선 없음", async () => {
    mount(TIME);
    await ready();
    const organic = dotsOf(0);
    await pointAt(organic[2]!);
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    expect(tip()!.textContent).not.toContain("Referral");
    expect(all("[data-chart-active-glyph]")).toHaveLength(0);
    expect(all("[data-chart-active-point]")).toHaveLength(0);
    expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
    expect(pillText()).toBeNull();
    expect(surface().hasAttribute("data-chart-pointing")).toBe(false);
    expect(host!.querySelector("filter[id$='-point-blur']")).toBeNull();
    for (const path of all("[data-chart-scatter-series]"))
      expect(opacityOf(path)).toBe(1);
    // 점에서 떨어진 자리는 아무것도 가리키지 않는다 (날짜 기둥이 없다).
    await pointAt({ x: organic[2]!.x, y: 20 });
    await vi.waitFor(() => expect(tip()).toBeNull());
  });

  it("툴팁을 끈 산점도는 선택만 켜도 흐려지지 않는다", async () => {
    mount({
      ...TIME,
      hoverStyle: "spotlight",
      showTooltip: false,
      selectionMode: "single",
    });
    await ready();
    const organic = dotsOf(0);
    await pointAt(organic[2]!);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(all("[data-chart-active-glyph]")).toHaveLength(0);
    expect(surface().hasAttribute("data-chart-pointing")).toBe(false);
    for (const path of all("[data-chart-scatter-series]"))
      expect(opacityOf(path)).toBe(1);
  });
});

describe("ADR-352 산점도 날짜 묶음 — 선택 · 레이어", () => {
  it("날짜를 가리킨 채 점을 누르면 그 점 하나가 골라진다 — 날짜 전체가 아니다", async () => {
    const picked: unknown[] = [];
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
        onSelectionChange: (keys: unknown) => picked.push(keys),
      },
      ROWS.map((row, i) => ({ ...row, id: `r${i}` })),
    );
    await ready();
    const referral = dotsOf(1);
    await userEvent.click(surface(), {
      position: {
        x: Math.round(referral[2]!.x),
        y: Math.round(referral[2]!.y),
      },
    });
    await vi.waitFor(() => expect(picked.length).toBeGreaterThan(0));
    const last = picked[picked.length - 1];
    const keys = last instanceof Set ? [...last] : last;
    // 8월 3일의 Referral 행 (Organic r4 · Referral r5).
    expect(keys).toEqual(["r5"]);
  });

  it("선 레이어를 얹은 산점도 (scene host) 는 묶지 않는다 — 가리킨 점 하나의 표식 · 흐림은 같다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    mount(
      {
        chartType: "scatter",
        dimension: "date",
        metric: "signups",
        dimensionScale: "time",
        hoverStyle: "spotlight",
        tooltipPlacement: "top",
        layers: [{ id: "L1", type: "line", value: "plan" }],
      },
      WEEKS.map((date, i) => ({
        date,
        signups: 120 + ((i * 47) % 150),
        plan: 300 + i * 10,
      })),
    );
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-family]")).toBeTruthy(),
    );
    const dims = () => all("[data-chart-spotlight-dim]");
    await vi.waitFor(() => expect(dims()).toHaveLength(1));
    expect(opacityOf(dims()[0]!)).toBe(1);
    // 점의 자리 — 점 path 의 첫 원 (`circlePath` 의 왼쪽 끝 + 반지름).
    const path = dims()[0]!.querySelector("path")!;
    const origin = surface().getBoundingClientRect();
    const svg = path.ownerSVGElement!.getBoundingClientRect();
    const [, x, y] = /M\s*(-?[\d.]+)[ ,](-?[\d.]+)/.exec(
      path.getAttribute("d") ?? "",
    )!;
    const dot = {
      x: Number(x) + METRICS.pointRadius + svg.x - origin.x,
      y: Number(y) + svg.y - origin.y,
    };
    await pointAt(dot);
    await vi.waitFor(() => {
      expect(all("[data-chart-active-glyph]")).toHaveLength(1);
      expect(opacityOf(dims()[0]!)).toBeCloseTo(SPOT.point, 2);
      expect(getComputedStyle(dims()[0]!).filter).toContain("point-blur");
    });
    expect(
      host!.querySelector("filter[id$='-point-blur'] feGaussianBlur"),
    ).toBeTruthy();
    // 날짜 묶음의 표시 (안내선 · 배지) 는 없다.
    expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
    expect(pillText()).toBeNull();
    // 점에서 떨어진 자리 = 레이어의 띠 — 가리킨 점이 없으니 구름은 그대로다.
    await pointAt({ x: dot.x, y: 24 });
    await vi.waitFor(() => {
      expect(all("[data-chart-active-glyph]")).toHaveLength(0);
      expect(opacityOf(dims()[0]!)).toBe(1);
    });
  });
});

describe("ADR-352 산점도 날짜 묶음 — 판독 수리 (2026-12-25)", () => {
  const withIds = (rows: readonly Record<string, unknown>[]) =>
    rows.map((row, i) => ({ ...row, id: `r${i}` }));
  const option = () =>
    host!.querySelector("[data-chart-options] [role='option']")?.textContent ??
    null;

  it("날짜가 촘촘해도 누른 점이 골라진다 — 기둥이 점보다 좁아 이웃 기둥에 들어가도", async () => {
    const DAY = 86_400_000;
    const start = Date.UTC(2026, 0, 1);
    // 120 일 × 한 계열 — 640px 에서 날짜 기둥은 약 5px, 점의 지름은 8px 이다.
    const dense = Array.from({ length: 120 }, (_, i) => ({
      id: `d${i}`,
      date: new Date(start + i * DAY).toISOString().slice(0, 10),
      signups: 100 + ((i * 37) % 160),
      series: "Organic",
    }));
    const picked: string[][] = [];
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
        onSelectionChange: (keys: Iterable<string>) => picked.push([...keys]),
      },
      dense,
    );
    await ready();
    const dots = dotsOf(0);
    expect(dots).toHaveLength(120);
    // 이웃 날짜와의 경계 (점 사이의 가운데) 를 넘긴 자리 — 그린 점 안이지만 이웃 기둥이다.
    const step = dots[41]!.x - dots[40]!.x;
    expect(step).toBeLessThan(METRICS.pointRadius * 2);
    for (const [index, dx] of [
      [40, step / 2 + 0.6],
      [70, -(step / 2 + 0.6)],
      [20, 0],
    ] as const) {
      const before = picked.length;
      await userEvent.click(surface(), {
        position: {
          x: Math.round((dots[index]!.x + dx) * 10) / 10,
          y: Math.round(dots[index]!.y),
        },
      });
      await vi.waitFor(() => expect(picked.length).toBeGreaterThan(before));
      expect(picked[picked.length - 1]).toEqual([`d${index}`]);
    }
  });

  it("낭독 이름 = 날짜 + 그 점의 계열과 값 — 행 key 가 아니다", async () => {
    const rows = withIds(ROWS);
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
      },
      rows,
    );
    await ready();
    const referral = dotsOf(1);
    await pointAt(referral[2]!);
    await vi.waitFor(() =>
      expect(option()).toBe(`2026-08-03, Referral ${ROWS[5]!.signups}`),
    );
    const organic = dotsOf(0);
    await pointAt(organic[2]!);
    await vi.waitFor(() =>
      expect(option()).toBe(`2026-08-03, Organic ${ROWS[4]!.signups}`),
    );
  });

  it("크기 필드의 산점도 — 가리킨 표식은 그 원을 키운 것이고 원도 같이 흐려진다", async () => {
    const rows = WEEKS.map((date, i) => ({
      date,
      signups: 120 + ((i * 47) % 150),
      series: "Organic",
      users: 10 + i * 30,
    }));
    mount({ ...TIME, hoverStyle: "spotlight", sizeField: "users" }, rows);
    await ready();
    const cloud = all("[data-chart-scatter-series]");
    expect(cloud).toHaveLength(1);
    // 가장 큰 점 (마지막 날짜) 의 반지름 — 점 path 의 상자에서 읽는다 (큰 점이 path 의 맨 앞).
    const d = cloud[0]!.getAttribute("d") ?? "";
    const [, left, y, radius] =
      /M\s*(-?[\d.]+)[ ,](-?[\d.]+)\s*A\s*([\d.]+)/.exec(d)!;
    const origin = surface().getBoundingClientRect();
    const svg = (
      cloud[0] as SVGPathElement
    ).ownerSVGElement!.getBoundingClientRect();
    const big = {
      x: Number(left) + Number(radius) + svg.x - origin.x,
      y: Number(y) + svg.y - origin.y,
    };
    expect(Number(radius)).toBeGreaterThan(METRICS.pointRadius * 2);
    await pointAt({ x: big.x, y: 30 });
    await vi.waitFor(() => {
      const glyph = all("[data-chart-active-glyph]");
      expect(glyph).toHaveLength(1);
      expect(glyph[0]!.getBBox().width).toBeCloseTo(
        Number(radius) * 2 * SPOT.pointScale,
        0,
      );
      expect(opacityOf(all("[data-chart-scatter-series]")[0]!)).toBeCloseTo(
        SPOT.point,
        2,
      );
    });
  });

  it("데이터가 바뀌어 같은 자리에 다른 날짜가 오면 가리킴을 버린다 — 다른 날짜로 건너뛰지 않는다", async () => {
    mount({ ...TIME, hoverStyle: "spotlight" });
    await ready();
    surface().focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await vi.waitFor(() => expect(pillText()).toBe(LABELS[1]));
    // 첫 날짜의 행이 빠진다 — 같은 순번의 대상은 다음 날짜다.
    mount(
      { ...TIME, hoverStyle: "spotlight" },
      ROWS.filter((row) => row.date !== WEEKS[0]),
    );
    await vi.waitFor(() => expect(dotsOf(0)).toHaveLength(WEEKS.length - 1));
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(pillText()).toBeNull();
    expect(all("[data-chart-active-glyph]")).toHaveLength(0);
  });

  it("선택 밖 점의 활성점은 neutral 이다 — 고른 점과 같은 색으로 보이지 않는다", async () => {
    const rows = withIds(ROWS);
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
        // 8월 10일의 Organic (r6) 만 골랐다.
        selectedKeys: ["r6"],
      },
      rows,
    );
    await ready();
    const fills = () =>
      all("[data-chart-active-point]").map((point) =>
        point.getAttribute("fill"),
      );
    // 고르지 않은 날짜 (8월 3일) — 두 점 모두 neutral.
    const neutral = all("[data-chart-scatter-series]")
      .map((path) => path.getAttribute("fill"))
      .find((fill) => fill?.includes("--chart-others"));
    expect(neutral).toBeTruthy();
    const other = host!
      .querySelector(
        "[data-chart-scatter-series] ~ [data-chart-scatter-series]",
      )
      ?.getBoundingClientRect();
    expect(other).toBeTruthy();
    const box = surface().getBoundingClientRect();
    // (선택 칠로 path 가 갈려 `dotsOf` 의 계열 자리가 달라진다 — 날짜의 x 는 배지로 맞춘다.)
    for (let x = 60; x < box.width - 20 && pillText() !== LABELS[2]; x += 12)
      await pointAt({ x, y: 30 });
    await vi.waitFor(() => expect(pillText()).toBe(LABELS[2]));
    expect(fills()).toHaveLength(2);
    for (const fill of fills()) expect(fill).toContain("--chart-others");
    for (let x = 60; x < box.width - 20 && pillText() !== LABELS[3]; x += 12)
      await pointAt({ x, y: 30 });
    await vi.waitFor(() => expect(pillText()).toBe(LABELS[3]));
    expect(fills()).toHaveLength(1);
    expect(fills()[0]).toContain("--chart-series-1");
  });
});

// 독립 확인 (evaluator 2026-12-25) — 선택을 켠 날짜 묶음을 키보드로 옮기면 option 은 점마다 바뀌는데 화면이 같았다.
describe("ADR-352 산점도 날짜 묶음 — 키보드로 가리킨 점", () => {
  const glyphs = () =>
    all("[data-chart-active-glyph]").map((glyph) => {
      const box = glyph.getBBox();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });

  it("선택을 켜면 키보드로 가리킨 점만 표식이 남는다 — Enter 가 고를 점이 보인다", async () => {
    const picked: unknown[] = [];
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
        onSelectionChange: (keys: unknown) => picked.push(keys),
      },
      ROWS.map((row, i) => ({ ...row, id: `r${i}` })),
    );
    await ready();
    const organic = dotsOf(0);
    const referral = dotsOf(1);
    surface().focus();
    await userEvent.keyboard("{Home}");
    // 첫 날짜 — 두 점 모두 활성점이 서고, 표식은 첫 option (Organic) 의 점에만.
    await vi.waitFor(() => {
      expect(pillText()).toBe(LABELS[0]);
      expect(all("[data-chart-active-point]")).toHaveLength(2);
      expect(glyphs()).toHaveLength(1);
      expect(glyphs()[0]!.x).toBeCloseTo(organic[0]!.x, 0);
      expect(glyphs()[0]!.y).toBeCloseTo(organic[0]!.y, 0);
    });
    // 같은 날짜의 다음 option — 날짜 표시는 그대로이고 표식만 Referral 의 점으로 옮긴다.
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => {
      expect(pillText()).toBe(LABELS[0]);
      expect(all("[data-chart-active-point]")).toHaveLength(2);
      expect(glyphs()).toHaveLength(1);
      expect(glyphs()[0]!.x).toBeCloseTo(referral[0]!.x, 0);
      expect(glyphs()[0]!.y).toBeCloseTo(referral[0]!.y, 0);
    });
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(picked.length).toBeGreaterThan(0));
    const last = picked[picked.length - 1];
    expect(last instanceof Set ? [...last] : last).toEqual(["r1"]);
  });

  it("포인터로 가리키면 선택을 켜도 날짜의 모든 점에 표식이 선다 — 누른 자리의 점이 골라진다", async () => {
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
      },
      ROWS.map((row, i) => ({ ...row, id: `r${i}` })),
    );
    await ready();
    const organic = dotsOf(0);
    await pointAt({ x: organic[2]!.x, y: 30 });
    await vi.waitFor(() => {
      expect(pillText()).toBe(LABELS[2]);
      expect(glyphs()).toHaveLength(2);
    });
  });

  it("선택을 끄면 키보드로 가리켜도 날짜의 모든 점에 표식이 선다 (option = 날짜 하나)", async () => {
    mount({ ...TIME, hoverStyle: "spotlight" });
    await ready();
    surface().focus();
    await userEvent.keyboard("{Home}");
    await vi.waitFor(() => {
      expect(pillText()).toBe(LABELS[0]);
      expect(glyphs()).toHaveLength(2);
    });
  });
});

// 수리 검증 (2026-12-25) — 누르기를 모든 대상으로 넓힌 뒤의 겹침 규칙.
describe("ADR-352 누른 점 — 겹친 점 · 크기 점", () => {
  const picks = () => {
    const picked: unknown[] = [];
    return {
      picked,
      onSelectionChange: (keys: unknown) => picked.push(keys),
      last: () => {
        const last = picked[picked.length - 1];
        return last instanceof Set ? [...last] : last;
      },
    };
  };

  it("값이 같은 두 계열의 점을 누르면 위에 그린 계열이 골라진다", async () => {
    const same = WEEKS.flatMap((date, i) => [
      { id: `a${i}`, date, signups: 150, series: "Organic" },
      { id: `b${i}`, date, signups: 150, series: "Referral" },
    ]);
    const got = picks();
    mount(
      {
        ...TIME,
        hoverStyle: "spotlight",
        selectionMode: "single",
        idKey: "id",
        onSelectionChange: got.onSelectionChange,
      },
      same,
    );
    await ready();
    const dot = dotsOf(1)[2]!;
    await userEvent.click(surface(), {
      position: { x: Math.round(dot.x), y: Math.round(dot.y) },
    });
    await vi.waitFor(() => expect(got.picked.length).toBeGreaterThan(0));
    expect(got.last()).toEqual(["b2"]);
  });

  it("큰 점의 몸통을 누르면 옆의 작은 점이 아니라 큰 점이 골라진다", async () => {
    const rows = [
      { id: "lo", date: WEEKS[0], signups: 0, users: 1 },
      { id: "big", date: WEEKS[2], signups: 100, users: 400 },
      { id: "small", date: WEEKS[2], signups: 108, users: 1 },
      { id: "hi", date: WEEKS[4], signups: 200, users: 1 },
    ];
    const got = picks();
    mount(
      {
        ...TIME,
        color: undefined,
        hoverStyle: "spotlight",
        sizeField: "users",
        selectionMode: "single",
        idKey: "id",
        onSelectionChange: got.onSelectionChange,
      },
      rows,
    );
    await ready();
    // 점 path 의 원마다 가운데 · 반지름 — 가장 큰 원이 `big`, 그 바로 위의 작은 원이 `small`.
    const path = host!.querySelector<SVGPathElement>(
      "[data-chart-scatter-series]",
    )!;
    const origin = surface().getBoundingClientRect();
    const svg = path.ownerSVGElement!.getBoundingClientRect();
    const circles = Array.from(
      (path.getAttribute("d") ?? "").matchAll(
        /M\s*(-?[\d.]+)[ ,](-?[\d.]+)\s*A\s*([\d.]+)/g,
      ),
      (m) => ({
        x: Number(m[1]) + Number(m[3]) + svg.x - origin.x,
        y: Number(m[2]) + svg.y - origin.y,
        r: Number(m[3]),
      }),
    );
    const big = circles.reduce((a, b) => (b.r > a.r ? b : a));
    const small = circles
      .filter((c) => c !== big && Math.abs(c.x - big.x) < 1)
      .reduce((a, b) => (b.r > a.r ? b : a));
    // 큰 원 안이면서 작은 원의 밖 · 중심은 작은 원이 더 가까운 자리.
    const gap = big.y - small.y;
    const at = { x: big.x, y: small.y + Math.max(small.r + 1, gap / 2 - 1) };
    expect(Math.abs(at.y - big.y)).toBeLessThan(big.r);
    expect(Math.abs(at.y - small.y)).toBeGreaterThan(small.r);
    expect(Math.abs(at.y - small.y)).toBeLessThan(Math.abs(at.y - big.y));
    await userEvent.click(surface(), {
      position: { x: Math.round(at.x), y: Math.round(at.y) },
    });
    await vi.waitFor(() => expect(got.picked.length).toBeGreaterThan(0));
    expect(got.last()).toEqual(["big"]);
  });

  it("그림 영역 끝에 걸친 점은 바깥쪽 절반을 눌러도 골라진다", async () => {
    const got = picks();
    mount(
      {
        chartType: "line",
        dimension: "category",
        metric: "value",
        color: "",
        selectionMode: "single",
        idKey: "id",
        onSelectionChange: got.onSelectionChange,
      },
      ["Jan", "Feb", "Mar"].map((category, i) => ({
        id: `a${i}`,
        category,
        value: 20 + i * 10,
      })),
    );
    await vi.waitFor(() =>
      expect(host!.querySelector(".recharts-line-curve")).toBeTruthy(),
    );
    const curve = host!.querySelector<SVGPathElement>(".recharts-line-curve")!;
    const origin = surface().getBoundingClientRect();
    const svg = curve.ownerSVGElement!.getBoundingClientRect();
    const first = curve.getPointAtLength(0);
    await userEvent.click(surface(), {
      position: {
        x: Math.floor(first.x + svg.x - origin.x) - 2,
        y: Math.round(first.y + svg.y - origin.y),
      },
    });
    await vi.waitFor(() => expect(got.picked.length).toBeGreaterThan(0));
    // (범주 차트의 선택 key 는 행 id 가 아니라 범주다.)
    expect(got.last()).toEqual([JSON.stringify(["Jan"])]);
  });
});
