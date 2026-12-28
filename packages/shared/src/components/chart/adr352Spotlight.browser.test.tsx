/**
 * ADR-352 Phase 1-C — 가리킴 강조 (`hoverStyle: spotlight`) 와 위쪽 고정 툴팁 (`tooltipPlacement: top`) 의 DOM.
 *
 * 사용자 요청 (2026-12-25 「마우스 오버시에 효과는」) — 참조의 마우스 오버: 선 · 면은 나머지를 흐리고 가리킨 시점의 앞 · 뒤
 * 사이만 선명하게, 막대는 나머지 막대를 흐리고 값 끝에 점, 원형은 가리킨 조각을 바깥으로 옮기고 나머지를 흐린다. 수치는
 * rule `chart.spotlight` 다 (여기서는 계산된 스타일과 기하로 본다). 키가 없는 차트는 지금 표시 그대로다.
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

const SPOT = resolveChartMetrics(
  resolveComponentRule("Chart")?.chart,
).spotlight;
const SIZE = { width: 640, height: 320 };
const DAYS = Array.from({ length: 12 }, (_, i) => `D${i + 1}`);
const ROWS = DAYS.flatMap((category, i) => [
  { category, value: 100 + ((i * 37) % 90), series: "Users" },
  { category, value: 300 + ((i * 53) % 200), series: "Views" },
]);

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
      curve="linear"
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
const all = <T extends Element = SVGGraphicsElement>(selector: string) =>
  Array.from(host!.querySelectorAll<T>(selector));
const opacityOf = (el: Element) => Number(getComputedStyle(el).opacity);
/** 범주 배지가 지금 보이는 이름 (칸마다 값이 쌓여 있어 `textContent` 로는 읽지 못한다). */
const pillText = () =>
  host!
    .querySelector("[data-chart-spotlight-pill]")
    ?.getAttribute("data-chart-pill-text") ?? null;
/** 그림 상자 기준의 요소 가운데. */
const centerOf = (el: Element) => {
  const origin = surface().getBoundingClientRect();
  const box = el.getBoundingClientRect();
  return {
    x: box.x + box.width / 2 - origin.x,
    y: box.y + box.height / 2 - origin.y,
  };
};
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
/** 다시 긋는 선을 자르는 상자의 가로 범위 — clipPath 안 요소는 화면 상자가 없어 속성으로 읽는다 (그림 상자 좌표). */
function clipSpan() {
  const rect = host!.querySelector("[data-chart-spotlight-lines] rect");
  if (!rect) return null;
  const x = Number(rect.getAttribute("x"));
  return { from: x, to: x + Number(rect.getAttribute("width")) };
}
/** 선 path 의 꼭짓점 (그림 상자 기준) — 범주마다 하나. */
function vertices(path: Element) {
  const origin = surface().getBoundingClientRect();
  const svg = (path as SVGPathElement).ownerSVGElement!.getBoundingClientRect();
  return Array.from(
    (path.getAttribute("d") ?? "").matchAll(/[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g),
  ).map((m) => ({
    x: Number(m[1]) + svg.x - origin.x,
    y: Number(m[2]) + svg.y - origin.y,
  }));
}

describe("ADR-352 가리킴 강조 — 선 · 면", () => {
  it("line: 가리키면 선이 흐려지고 앞 · 뒤 범주 사이만 계열색으로 다시 긋는다 — 떠나면 되돌아온다", async () => {
    mount({ chartType: "line", hoverStyle: "spotlight" });
    await ready();
    const curves = all(".recharts-line-curve");
    expect(curves).toHaveLength(2);
    const points = vertices(curves[0]!);
    expect(points).toHaveLength(DAYS.length);
    for (const curve of curves) expect(opacityOf(curve)).toBe(1);

    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    await vi.waitFor(() => {
      for (const curve of all(".recharts-line-curve"))
        expect(opacityOf(curve)).toBeCloseTo(SPOT.line, 2);
      const lines = all("[data-chart-spotlight-line]");
      expect(lines).toHaveLength(2);
      // 다시 긋는 선은 그린 선과 같은 path 이고 계열색 · 불투명하다.
      lines.forEach((line, si) => {
        // (scene path 와 Recharts path 는 글자 형식이 다르다 — 꼭짓점으로 견준다.)
        const drawn = vertices(all(".recharts-line-curve")[si]!);
        const stroke = line.querySelector("path")!;
        const again = vertices(stroke);
        expect(again).toHaveLength(drawn.length);
        again.forEach((point, i) => {
          expect(point.x).toBeCloseTo(drawn[i]!.x, 0);
          expect(point.y).toBeCloseTo(drawn[i]!.y, 0);
        });
        expect(opacityOf(line)).toBe(1);
        expect(getComputedStyle(stroke).stroke).toBe(
          getComputedStyle(all(".recharts-line-curve")[si]!).stroke,
        );
      });
      // 자르는 상자 = 범주 4 ~ 6 사이.
      const span = clipSpan()!;
      expect(span.from).toBeCloseTo(points[4]!.x, 0);
      expect(span.to).toBeCloseTo(points[6]!.x, 0);
    });
    // 가리킨 점 — 반지름과 둘레의 옅은 원 (rule 값).
    const dots = all("[data-chart-active-point]");
    expect(dots).toHaveLength(2);
    for (const dot of dots)
      expect(Number(dot.getAttribute("r"))).toBe(SPOT.pointRadius);
    const halos = all("[data-chart-active-halo]");
    expect(halos).toHaveLength(2);
    for (const halo of halos) {
      expect(Number(halo.getAttribute("r"))).toBe(SPOT.haloRadius);
      expect(Number(getComputedStyle(halo).fillOpacity)).toBeCloseTo(
        SPOT.haloOpacity,
        2,
      );
    }

    await leave();
    await vi.waitFor(() => {
      expect(all("[data-chart-spotlight-line]")).toHaveLength(0);
      for (const curve of all(".recharts-line-curve"))
        expect(opacityOf(curve)).toBe(1);
    });
  });

  it("안내선은 양 끝이 흐려지는 실선이고, 가리킨 범주의 배지가 축 자리에 서며 가린 눈금 글자만 숨는다", async () => {
    mount({ chartType: "line", hoverStyle: "spotlight" });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    const ticks = () => all<SVGTextElement>('text[data-chart-text="tick"]');
    const opacities = () =>
      ticks().map((tick) => getComputedStyle(tick).opacity);
    expect(new Set(opacities())).toEqual(new Set(["1"]));
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    await vi.waitFor(() =>
      expect(all("[data-chart-spotlight-guide] rect")).toHaveLength(1),
    );
    const guide = all("[data-chart-spotlight-guide] rect")[0]!;
    expect(Number(guide.getAttribute("width"))).toBe(1);
    expect(centerOf(guide).x).toBeCloseTo(points[5]!.x, 0);
    const edge = SPOT.guideFade * 100;
    expect(
      all<SVGStopElement>("[data-chart-spotlight-guide] stop").map((stop) => [
        stop.getAttribute("offset"),
        stop.style.stopOpacity,
      ]),
    ).toEqual([
      ["0%", "0"],
      [`${edge}%`, "1"],
      [`${100 - edge}%`, "1"],
      ["100%", "0"],
    ]);
    // 점선 안내선은 없다 — 실선이 대신한다. 선 · 면의 점에는 테두리가 없다.
    expect(all("[data-chart-interaction] line")).toHaveLength(0);
    for (const dot of all("[data-chart-active-point]"))
      expect(dot.hasAttribute("stroke")).toBe(false);

    const pill = host!.querySelector<HTMLElement>(
      "[data-chart-spotlight-pill]",
    )!;
    expect(pillText()).toBe(DAYS[5]);
    const origin = surface().getBoundingClientRect();
    const box = pill.getBoundingClientRect();
    expect(box.x + box.width / 2 - origin.x).toBeCloseTo(points[5]!.x, 0);
    // (그림 영역 아래 — 가장 낮은 선 꼭짓점보다 아래다.)
    expect(box.top - origin.y).toBeGreaterThan(
      Math.max(...points.map((point) => point.y)),
    );
    const covered = (tick: Element) => {
      const own = tick.getBoundingClientRect();
      return (
        own.right > box.left &&
        own.left < box.right &&
        own.bottom > box.top &&
        own.top < box.bottom
      );
    };
    expect(ticks().some(covered)).toBe(true);
    // 배지는 가린 눈금 글자의 자리에 선다 — 세로 가운데가 같다 (참조: 배지가 날짜 글자를 그 자리에서 대신한다).
    const under = ticks().find(covered)!.getBoundingClientRect();
    expect(
      Math.abs(box.top + box.height / 2 - (under.top + under.height / 2)),
    ).toBeLessThan(1.5);
    await vi.waitFor(() =>
      expect(opacities()).toEqual(
        ticks().map((tick) => (covered(tick) ? "0" : "1")),
      ),
    );

    // 오른쪽 끝 범주 — 배지가 그림 상자 밖으로 나가지 않는다.
    const last = points[points.length - 1]!;
    await pointAt({ x: last.x - 2, y: last.y + 20 });
    await vi.waitFor(() => expect(pillText()).toBe(DAYS.at(-1)));
    const end = host!
      .querySelector("[data-chart-spotlight-pill]")!
      .getBoundingClientRect();
    expect(end.right).toBeLessThanOrEqual(
      surface().getBoundingClientRect().right + 0.5,
    );

    await leave();
    await vi.waitFor(() => {
      expect(host!.querySelector("[data-chart-spotlight-pill]")).toBeNull();
      expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
      expect(new Set(opacities())).toEqual(new Set(["1"]));
    });
  });

  it("배지의 이름은 조각마다 한 칸씩 굴러 바뀐다 — 칸에는 값이 한 번씩 쌓이고 보이는 줄만 창에 든다", async () => {
    const dates = [
      ...Array.from({ length: 6 }, (_, i) => `Oct ${26 + i}`),
      ...Array.from({ length: 6 }, (_, i) => `Nov ${1 + i}`),
    ];
    mount(
      { chartType: "line", hoverStyle: "spotlight" },
      dates.map((category, i) => ({ category, value: 10 + ((i * 7) % 9) })),
    );
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    const cols = () => all<HTMLElement>("[data-chart-pill-col]");
    /** 칸의 창 안에 든 줄의 글자. */
    const shown = () =>
      cols().map((col) => {
        const win = col.getBoundingClientRect();
        const mid = win.top + win.height / 2;
        const row = Array.from(
          col.querySelectorAll<HTMLElement>("[data-chart-pill-row]"),
        ).find((el) => {
          const own = el.getBoundingClientRect();
          return own.top <= mid && own.bottom >= mid;
        });
        return row?.textContent ?? null;
      });
    await pointAt({ x: points[2]!.x, y: points[2]!.y + 20 });
    await vi.waitFor(() => expect(pillText()).toBe(dates[2]));
    expect(cols()).toHaveLength(2);
    expect(
      cols().map((col) =>
        Array.from(col.querySelectorAll("[data-chart-pill-row]")).map(
          (row) => row.textContent,
        ),
      ),
    ).toEqual([
      ["Oct", "Nov"],
      ["26", "27", "28", "29", "30", "31", "1", "2", "3", "4", "5", "6"],
    ]);
    await vi.waitFor(() => expect(shown()).toEqual(["Oct", "28"]));
    const width = host!
      .querySelector("[data-chart-spotlight-pill]")!
      .getBoundingClientRect().width;
    // 굴림에 전환 시간 (rule) 이 걸린다 — 동작 줄이기에서는 바로 바뀐다.
    if (matchMedia("(prefers-reduced-motion: no-preference)").matches)
      for (const stack of all<HTMLElement>("[data-chart-pill-stack]")) {
        const style = getComputedStyle(stack);
        expect(style.transitionProperty).toContain("transform");
        expect(parseFloat(style.transitionDuration) * 1000).toBeCloseTo(
          SPOT.duration,
          0,
        );
      }
    const before = cols();
    await pointAt({ x: points[8]!.x, y: points[8]!.y + 20 });
    await vi.waitFor(() => expect(pillText()).toBe(dates[8]));
    await vi.waitFor(() => expect(shown()).toEqual(["Nov", "3"]));
    // 같은 요소가 구른다 (다시 만들면 전환이 시작 상태를 잃는다) · 폭은 그대로다 (칸 = 가장 넓은 값).
    expect(cols()).toEqual(before);
    expect(
      host!
        .querySelector("[data-chart-spotlight-pill]")!
        .getBoundingClientRect().width,
    ).toBeCloseTo(width, 1);
  });

  // 판독 M1 — 모양이 다른 이름 (낱말 수 · 길이) 은 굴리지 않는다: 배지는 가리킨 이름만큼의 폭이고 가운데가 가리킨 자리다.
  it("낱말 수가 다른 범주 이름은 칸 없이 글자만 낸다 — 배지가 이름보다 넓게 비지 않는다", async () => {
    const names = [
      "Korea",
      "Japan",
      "United Arab Emirates",
      "Papua New Guinea",
    ];
    mount(
      { chartType: "bar", hoverStyle: "spotlight" },
      names.map((category, i) => ({ category, value: 10 + i * 5 })),
    );
    await ready();
    const bars = all(".recharts-bar-rectangle");
    await vi.waitFor(() => expect(bars.length).toBe(names.length));
    await pointAt(centerOf(bars[0]!));
    await vi.waitFor(() => expect(pillText()).toBe("Korea"));
    const pill = host!.querySelector<HTMLElement>(
      "[data-chart-spotlight-pill]",
    )!;
    expect(pill.querySelectorAll("[data-chart-pill-col]")).toHaveLength(0);
    expect(pill.textContent).toBe("Korea");
    const short = pill.getBoundingClientRect().width;
    await pointAt(centerOf(bars[2]!));
    await vi.waitFor(() => expect(pillText()).toBe(names[2]));
    const long = host!
      .querySelector("[data-chart-spotlight-pill]")!
      .getBoundingClientRect().width;
    expect(long).toBeGreaterThan(short + 40);
  });

  // 독립 확인 2026-12-25 — 축과 범례를 끈 차트는 그림 영역이 상자 바닥까지라 배지가 상자 아래로 빠졌고 (다음 요소에
  //   가려 이름을 읽을 수 없었다), 상자보다 긴 이름은 배지가 상자 밖으로 넘쳤다.
  it("배지는 그림 상자 안에 남는다 — 축 · 범례를 끈 차트에서도, 상자보다 긴 이름에서도", async () => {
    mount({
      chartType: "line",
      hoverStyle: "spotlight",
      showAxis: false,
      showLegend: false,
    });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    await pointAt({ x: points[5]!.x, y: points[5]!.y });
    await vi.waitFor(() => expect(pillText()).toBe(DAYS[5]));
    const frame = () => surface().getBoundingClientRect();
    const box = () =>
      host!
        .querySelector("[data-chart-spotlight-pill]")!
        .getBoundingClientRect();
    expect(box().bottom).toBeLessThanOrEqual(frame().bottom + 0.5);
    expect(box().top).toBeGreaterThanOrEqual(frame().top - 0.5);

    // (글자만으로 그림 상자 640px 보다 넓은 이름.)
    const long = Array.from(
      { length: 3 },
      () => "KF-16 19th Fighter Wing Jungwon Air Base Maintenance Squadron",
    ).join(" ");
    mount(
      { chartType: "bar", hoverStyle: "spotlight" },
      [long, `${long} B`, "C"].map((category, i) => ({
        category,
        value: 10 + i,
      })),
    );
    const bars = () => all(".recharts-bar-rectangle");
    await vi.waitFor(() => expect(bars()).toHaveLength(3));
    await pointAt(centerOf(bars()[0]!));
    await vi.waitFor(() => expect(pillText()).toBe(long));
    expect(box().left).toBeGreaterThanOrEqual(frame().left - 0.5);
    expect(box().right).toBeLessThanOrEqual(frame().right + 0.5);
  });

  // 판독 M2 — 가리킨 채로 선택하면 차트가 다시 그려진다. 축 눈금 글자 요소가 새로 만들어지면 배지가 숨긴 글자가 다시
  //   나타나 배지 양옆으로 드러난다 (배지의 effect 는 선택을 모른다).
  it("가리킨 채로 선택이 바뀌어도 배지가 가린 눈금 글자는 숨은 그대로다", async () => {
    const chart = (selectedKeys: string[]) =>
      mount({
        chartType: "line",
        hoverStyle: "spotlight",
        dimension: "category",
        metric: "value",
        color: "series",
        selectionMode: "single",
        selectedKeys,
      });
    chart([]);
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    const ticks = () => all<SVGTextElement>('text[data-chart-text="tick"]');
    const hidden = () =>
      ticks()
        .filter((tick) => getComputedStyle(tick).opacity === "0")
        .map((tick) => tick.textContent);
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    await vi.waitFor(() => expect(hidden()).toContain(DAYS[5]));
    const before = hidden();
    // 포인터는 그대로 두고 선택만 바뀐다 (누르기 · 키보드 선택 · 밖에서 준 값 모두 같은 다시 그리기다).
    chart([JSON.stringify([DAYS[5], "Users"])]);
    await vi.waitFor(() =>
      expect(host!.querySelector('[aria-selected="true"]')).toBeTruthy(),
    );
    await new Promise((done) => requestAnimationFrame(() => done(null)));
    expect(pillText()).toBe(DAYS[5]);
    expect(hidden()).toEqual(before);
    // 떼면 모두 돌아온다 (선택은 남는다).
    await leave();
    await vi.waitFor(() => expect(hidden()).toEqual([]));
  });

  // 수리 검증 HIGH (2026-12-25) — 축 글자 층을 유지하게 바꾸자 (위 테스트의 수리) 그동안 통째 재생성이 가리던 key 중복이
  //   드러났다: 보조 축은 주 축과 같은 종류 (`x` · `y`) 라 key 가 겹쳐, 눈금 수가 바뀌면 옛 눈금이 지워지지 않고 쌓였다.
  it("보조 축을 켠 차트의 데이터가 바뀌어도 축 눈금이 쌓이지 않는다", async () => {
    const rows = (count: number, scale: number) =>
      DAYS.slice(0, count).map((category, i) => ({
        category,
        value: scale * (3 + i),
      }));
    const draw = (data: unknown) =>
      mount({ chartType: "bar", secondaryAxis: "both" }, data);
    const counts = () => ({
      ticks: all('text[data-chart-text="tick"]').length,
      lines: all("[data-chart-decoration] > line").length,
    });
    const settled = async (bars: number) => {
      await ready();
      await vi.waitFor(() =>
        expect(all(".recharts-bar-rectangle")).toHaveLength(bars),
      );
      await new Promise((done) => requestAnimationFrame(() => done(null)));
      return counts();
    };
    // 기준 — 각 데이터를 새로 그렸을 때의 수.
    draw(rows(6, 40));
    const six = await settled(6);
    root!.unmount();
    host!.remove();
    root = undefined;
    host = undefined;
    draw(rows(2, 40));
    const two = await settled(2);
    // (전제 — 두 데이터의 눈금 수가 다르다. 같으면 쌓임을 가리지 못한다.)
    expect(two.ticks).not.toBe(six.ticks);
    // 같은 차트에서 2 → 6 → 2 로 바꿔도 새로 그린 것과 같다.
    draw(rows(6, 40));
    expect(await settled(6)).toEqual(six);
    draw(rows(2, 40));
    expect(await settled(2)).toEqual(two);
  });

  it("키가 없으면 안내선은 점선 그대로이고 배지가 없다 — 점의 테두리도 그대로다", async () => {
    mount({ chartType: "line" });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    await vi.waitFor(() =>
      expect(all("[data-chart-interaction] line")).toHaveLength(1),
    );
    expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
    expect(host!.querySelector("[data-chart-spotlight-pill]")).toBeNull();
    for (const dot of all("[data-chart-active-point]"))
      expect(dot.hasAttribute("stroke")).toBe(true);
  });

  it("끝 범주를 가리키면 남은 한쪽만 다시 긋는다", async () => {
    mount({ chartType: "line", hoverStyle: "spotlight" });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    const last = points.length - 1;
    await pointAt({ x: points[last]!.x - 2, y: points[last]!.y + 20 });
    await vi.waitFor(() => {
      const span = clipSpan()!;
      expect(span.from).toBeCloseTo(points[last - 1]!.x, 0);
      expect(span.to).toBeCloseTo(points[last]!.x, 0);
    });
  });

  it("area: 채움과 윤곽이 같이 흐려지고 위 경계선의 구간을 다시 긋는다", async () => {
    mount({ chartType: "area", hoverStyle: "spotlight" });
    await ready();
    const points = vertices(all(".recharts-area-curve")[0]!);
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 10 });
    await vi.waitFor(() => {
      for (const el of all(".recharts-area-curve, .recharts-area-area"))
        expect(opacityOf(el)).toBeCloseTo(SPOT.area, 2);
      expect(all("[data-chart-spotlight-line]")).toHaveLength(2);
    });
  });

  it("빈 범주가 낀 선 (`connectNulls`) 은 가장 가까운 앞 관측까지 다시 긋는다", async () => {
    const rows = ["D1", "D2", "D3", "D4", "D5"].map((category, i) => ({
      category,
      value: i === 3 ? null : 100 + i * 20,
      series: "Users",
    }));
    mount(
      { chartType: "line", hoverStyle: "spotlight", connectNulls: true },
      rows,
    );
    await ready();
    // (빈 범주 D4 는 꼭짓점이 없다 — D1 · D2 · D3 · D5.)
    const points = vertices(all(".recharts-line-curve")[0]!);
    expect(points).toHaveLength(4);
    await pointAt({ x: points[3]!.x - 2, y: points[3]!.y + 20 });
    await vi.waitFor(() => {
      const span = clipSpan()!;
      expect(span.from).toBeCloseTo(points[2]!.x, 0);
      expect(span.to).toBeCloseTo(points[3]!.x, 0);
    });
  });

  it("예측 구간을 가리키면 다시 긋는 선도 파선이다 — 실제 값처럼 읽히지 않는다", async () => {
    mount({
      chartType: "line",
      hoverStyle: "spotlight",
      annotations: [{ type: "forecast", x: "D8" }],
    });
    await ready();
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.85, y: box.height * 0.5 });
    await vi.waitFor(() => {
      const strokes = all("[data-chart-spotlight-line] path");
      expect(strokes.length).toBeGreaterThan(0);
      expect(
        strokes.some((path) => path.hasAttribute("stroke-dasharray")),
      ).toBe(true);
      // 나눠 칠한 계열 묶음도 같이 흐려진다.
      expect(
        opacityOf(host!.querySelector('[data-chart-series-decor="line"]')!),
      ).toBeCloseTo(SPOT.line, 2);
    });
  });

  it("툴팁을 끈 차트는 선택만 켜도 흐려지지 않는다 — 강조는 툴팁을 켠 차트의 것이다", async () => {
    mount({
      chartType: "line",
      hoverStyle: "spotlight",
      showTooltip: false,
      selectionMode: "single",
    });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    // (가리킨 대상은 있다 — 선택 표면이 받는다.)
    await vi.waitFor(() =>
      expect(surface().getAttribute("aria-activedescendant")).toBeTruthy(),
    );
    for (const curve of all(".recharts-line-curve"))
      expect(opacityOf(curve)).toBe(1);
    expect(host!.querySelector("[data-chart-spotlight-rules]")).toBeNull();
    expect(all("[data-chart-spotlight-line]")).toHaveLength(0);
  });

  it("선택을 켠 선 차트 — 키보드로 가리킨 계열의 점만 둘레 원이 남는다 (포인터는 모든 계열)", async () => {
    mount({
      chartType: "line",
      hoverStyle: "spotlight",
      selectionMode: "single",
    });
    await ready();
    surface().focus();
    await userEvent.keyboard("{Home}");
    await vi.waitFor(() => {
      expect(all("[data-chart-active-point]")).toHaveLength(2);
      expect(all("[data-chart-active-halo]")).toHaveLength(1);
    });
    const first = centerOf(all("[data-chart-active-halo]")[0]!);
    await userEvent.keyboard("{ArrowRight}");
    await vi.waitFor(() => {
      expect(all("[data-chart-active-halo]")).toHaveLength(1);
      expect(centerOf(all("[data-chart-active-halo]")[0]!).y).not.toBeCloseTo(
        first.y,
        0,
      );
    });
    // (같은 범주다 — 계열만 바뀌었다.)
    expect(centerOf(all("[data-chart-active-halo]")[0]!).x).toBeCloseTo(
      first.x,
      0,
    );
    const points = vertices(all(".recharts-line-curve")[0]!);
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    await vi.waitFor(() =>
      expect(all("[data-chart-active-halo]")).toHaveLength(2),
    );
  });

  it("키가 없으면 지금 표시 그대로다 — 흐림 · 다시 긋는 선 · 둘레 원 없음", async () => {
    mount({ chartType: "line" });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    await pointAt({ x: points[5]!.x, y: points[5]!.y + 20 });
    await vi.waitFor(() =>
      expect(all("[data-chart-active-point]")).toHaveLength(2),
    );
    for (const curve of all(".recharts-line-curve"))
      expect(opacityOf(curve)).toBe(1);
    expect(all("[data-chart-spotlight-line]")).toHaveLength(0);
    expect(all("[data-chart-active-halo]")).toHaveLength(0);
    expect(host!.querySelector("[data-chart-spotlight-rules]")).toBeNull();
  });
});

describe("ADR-352 가리킴 강조 — 막대 · 원형", () => {
  it("bar: 가리킨 범주 밖의 막대만 흐려지고, 가리킨 막대의 값 끝에 점이 선다", async () => {
    mount({ chartType: "bar", hoverStyle: "spotlight" });
    await ready();
    const bars = all(".recharts-bar-rectangle");
    expect(bars).toHaveLength(DAYS.length * 2);
    // 범주 3 의 두 막대 (계열마다 범주 순서로 그린다).
    const mine = [bars[3]!, bars[DAYS.length + 3]!];
    await pointAt(centerOf(mine[0]!));
    await vi.waitFor(() => {
      const now = all(".recharts-bar-rectangle");
      const active = [now[3]!, now[DAYS.length + 3]!];
      for (const bar of now)
        expect(opacityOf(bar)).toBeCloseTo(
          active.includes(bar) ? 1 : SPOT.bar,
          2,
        );
      const dots = all("[data-chart-active-point]");
      expect(dots).toHaveLength(2);
      // 막대의 점은 바탕색 테두리 · 둘레 원 없음 (참조: 선 · 면의 점과 다르다). 안내선은 없고 배지는 선다.
      expect(all("[data-chart-active-halo]")).toHaveLength(0);
      for (const dot of dots)
        expect(Number(dot.getAttribute("stroke-width"))).toBe(SPOT.barRing);
      expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
      expect(pillText()).toBe(DAYS[3]);
      dots.forEach((dot, si) => {
        const bar = active[si]!.querySelector(".recharts-rectangle")!;
        const origin = surface().getBoundingClientRect();
        const box = bar.getBoundingClientRect();
        const at = centerOf(dot);
        // 값 끝 = 막대 위 변의 가운데.
        expect(at.x).toBeCloseTo(box.x + box.width / 2 - origin.x, 0);
        expect(at.y).toBeCloseTo(box.y - origin.y, 0);
      });
    });
    await leave();
    await vi.waitFor(() => {
      for (const bar of all(".recharts-bar-rectangle"))
        expect(opacityOf(bar)).toBe(1);
      expect(all("[data-chart-active-point]")).toHaveLength(0);
    });
  });

  // 독립 확인 2026-12-25 — 테두리는 흰색 고정 (`halo`) 이 아니라 차트 바탕색 변수다 (다크 테마에서 흰 고리가 됐다).
  it("bar: 값 끝 점의 테두리는 차트 바탕색 변수다 — 선 · 면의 기본 점 고리 색이 아니다", async () => {
    host?.style.setProperty("--chart-spotlight-ring", "rgb(11, 22, 33)");
    mount({ chartType: "bar", hoverStyle: "spotlight" });
    await ready();
    host!.style.setProperty("--chart-spotlight-ring", "rgb(11, 22, 33)");
    const bars = all(".recharts-bar-rectangle");
    await pointAt(centerOf(bars[4]!));
    await vi.waitFor(() =>
      expect(all("[data-chart-active-point]").length).toBeGreaterThan(0),
    );
    for (const dot of all("[data-chart-active-point]")) {
      expect(dot.getAttribute("stroke")).toContain("--chart-spotlight-ring");
      expect(getComputedStyle(dot).stroke).toBe("rgb(11, 22, 33)");
    }
  });

  it("bar: 값 끝 점의 색 = 가리킨 막대의 색 — 범주색 · 강조 밖 neutral", async () => {
    const single = DAYS.map((category, i) => ({ category, value: 50 + i * 7 }));
    const colorAt = async (index: number) => {
      await pointAt(centerOf(all(".recharts-bar-rectangle")[index]!));
      let color = "";
      await vi.waitFor(() => {
        const dot = all("[data-chart-active-point]")[0];
        expect(dot).toBeTruthy();
        expect(
          host!.querySelector(".react-aria-Chart-tooltip")!.firstElementChild!
            .textContent,
        ).toBe(DAYS[index]);
        color = dot!.getAttribute("data-chart-active-point")!;
      });
      return color;
    };
    mount(
      { chartType: "bar", hoverStyle: "spotlight", colorBy: "category" },
      single,
    );
    await ready();
    expect(await colorAt(0)).toBe("0");
    expect(await colorAt(3)).toBe("3");
    mount(
      { chartType: "bar", hoverStyle: "spotlight", highlight: ["D4"] },
      single,
    );
    await ready();
    const lit = await colorAt(3);
    const rest = await colorAt(0);
    expect(lit).toBe("0");
    expect(Number(rest)).toBeLessThan(0);
  });

  it("bar: 키가 없으면 막대가 흐려지지 않고 점도 없다", async () => {
    mount({ chartType: "bar" });
    await ready();
    await pointAt(centerOf(all(".recharts-bar-rectangle")[3]!));
    await vi.waitFor(() =>
      expect(host!.querySelector(".react-aria-Chart-tooltip")).toBeTruthy(),
    );
    for (const bar of all(".recharts-bar-rectangle"))
      expect(opacityOf(bar)).toBe(1);
    expect(all("[data-chart-active-point]")).toHaveLength(0);
  });

  it("pie: 가리킨 조각은 바깥으로 옮겨지고 나머지는 흐려진다", async () => {
    const slices = ["A", "B", "C", "D"].map((category, i) => ({
      category,
      value: 10 + i * 5,
    }));
    mount({ chartType: "pie", hoverStyle: "spotlight" }, slices);
    await ready();
    await vi.waitFor(() =>
      expect(all(".chart-spotlight-arc")).toHaveLength(slices.length),
    );
    const shiftOf = (el: Element) => {
      const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
      return Math.hypot(m.m41, m.m42);
    };
    for (const arc of all(".chart-spotlight-arc")) {
      expect(shiftOf(arc)).toBe(0);
      expect(opacityOf(arc)).toBe(1);
    }
    await pointAt(centerOf(all(".chart-spotlight-arc .recharts-sector")[1]!));
    await vi.waitFor(() => {
      const arcs = all(".chart-spotlight-arc");
      const active = arcs.filter((arc) =>
        arc.hasAttribute("data-chart-active-arc"),
      );
      expect(active).toHaveLength(1);
      // (원형에는 범주 축이 없다 — 배지 · 안내선을 내지 않는다.)
      expect(host!.querySelector("[data-chart-spotlight-pill]")).toBeNull();
      expect(all("[data-chart-spotlight-guide]")).toHaveLength(0);
      expect(shiftOf(active[0]!)).toBeCloseTo(SPOT.arcShift, 1);
      for (const arc of arcs)
        if (arc !== active[0]) {
          expect(shiftOf(arc)).toBe(0);
          expect(opacityOf(arc)).toBeCloseTo(SPOT.arc, 2);
        }
    });
  });
});

describe("ADR-352 가리킴 강조 — 원형의 전환 · 남은 키", () => {
  const SLICES = ["A", "B", "C", "D"].map((category, i) => ({
    category,
    value: 10 + i * 5,
  }));
  const shiftOf = (el: Element) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    return Math.hypot(m.m41, m.m42);
  };

  it("pie: 조각의 이동 · 흐림에 전환 시간 (rule) 이 걸린다", async () => {
    mount({ chartType: "pie", hoverStyle: "spotlight" }, SLICES);
    await ready();
    await vi.waitFor(() =>
      expect(all(".chart-spotlight-arc")).toHaveLength(SLICES.length),
    );
    if (!matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    for (const arc of all(".chart-spotlight-arc")) {
      const style = getComputedStyle(arc);
      expect(style.transitionProperty).toContain("transform");
      expect(style.transitionProperty).toContain("opacity");
      expect(parseFloat(style.transitionDuration) * 1000).toBeCloseTo(
        SPOT.duration,
        0,
      );
    }
  });

  // 가리킨 대상이 바뀔 때 Recharts 트리를 새로 만들면 Recharts Pie 가 조각 묶음을 다시 만든다 — 전환이 시작 상태를
  //   잃고 (새 요소는 바로 끝 상태로 그려진다), 눌러서 초점을 받은 조각이 사라져 초점이 body 로 빠진다.
  for (const hoverStyle of ["spotlight", "default"] as const)
    it(`pie (${hoverStyle}): 가리킨 조각이 바뀌어도 조각 요소는 그대로다 — 누른 뒤에도 방향키 · Escape 가 먹는다`, async () => {
      mount({ chartType: "pie", hoverStyle }, SLICES);
      await ready();
      await vi.waitFor(() =>
        expect(all(".recharts-pie-sector")).toHaveLength(SLICES.length),
      );
      const before = all(".recharts-pie-sector");
      const active = () => surface().querySelector("[data-chart-active-arc]");
      await pointAt(centerOf(before[1]!));
      await vi.waitFor(() => expect(active()).toBeTruthy());
      await pointAt(centerOf(before[2]!));
      await vi.waitFor(() => expect(before[2]!.contains(active())).toBe(true));
      expect(before.every((sector) => sector.isConnected)).toBe(true);

      const at = centerOf(before[2]!);
      await userEvent.click(surface(), {
        position: { x: Math.round(at.x), y: Math.round(at.y) },
      });
      // 초점은 조각이 아니라 그림 상자다 — 조각에 초점 테두리가 남지 않고, 가리킨 option 이 읽힌다.
      expect(document.activeElement).toBe(surface());
      const title = () =>
        host!.querySelector(".react-aria-Chart-tooltip")?.firstElementChild
          ?.textContent;
      const from = title();
      await userEvent.keyboard("{ArrowRight}");
      await vi.waitFor(() => expect(title()).not.toBe(from));
      await userEvent.keyboard("{Escape}");
      await vi.waitFor(() => {
        expect(active()).toBeNull();
        expect(host!.querySelector(".react-aria-Chart-tooltip")).toBeNull();
      });
    });

  it("그림 안을 눌러도 초점은 그림 상자다 (bar · pie) — Tab 은 차트 안에 머물지 않는다", async () => {
    for (const [chartType, selector] of [
      ["bar", ".recharts-bar-rectangle"],
      ["pie", ".recharts-pie-sector"],
    ] as const) {
      mount({ chartType }, SLICES);
      await ready();
      await vi.waitFor(() => expect(all(selector)).toHaveLength(SLICES.length));
      const at = centerOf(all(selector)[1]!);
      await userEvent.click(surface(), {
        position: { x: Math.round(at.x), y: Math.round(at.y) },
      });
      expect(document.activeElement).toBe(surface());
      // (Recharts Pie 의 뿌리 묶음은 Tab 자리가 아니다 — 그림 상자 하나만 Tab 을 받는다.)
      await userEvent.keyboard("{Tab}");
      expect(host!.contains(document.activeElement)).toBe(false);
      root!.unmount();
      host!.remove();
      root = undefined;
      host = undefined;
    }
  });

  it("pie: 조각이 하나뿐이면 옮기지 않는다 — 차트가 통째로 밀리지 않는다", async () => {
    mount({ chartType: "pie", hoverStyle: "spotlight" }, SLICES.slice(0, 1));
    await ready();
    await vi.waitFor(() => expect(all(".chart-spotlight-arc")).toHaveLength(1));
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.5, y: box.height * 0.3 });
    await vi.waitFor(() =>
      expect(
        all(".chart-spotlight-arc")[0]!.hasAttribute("data-chart-active-arc"),
      ).toBe(true),
    );
    expect(shiftOf(all(".chart-spotlight-arc")[0]!)).toBe(0);
  });

  it("radial 의 강조는 고리째 — 가리킨 호가 밀리거나 밝아지지 않고, 나머지 고리는 바탕까지 흐려진다", async () => {
    mount(
      { chartType: "radial", hoverStyle: "spotlight", tooltipPlacement: "top" },
      SLICES,
    );
    await ready();
    await vi.waitFor(() =>
      expect(all(".recharts-radial-bar-sector").length).toBeGreaterThan(0),
    );
    // (호는 12 시에서 시작한다 — 맨 바깥 고리의 위 끝 바로 안쪽.)
    const arc = all(".recharts-radial-bar-sector")[0]!;
    const box = arc.getBoundingClientRect();
    const at = centerOf(arc);
    await pointAt({
      x: at.x - box.width / 2 + 8,
      y: at.y - box.height / 2 + 5,
    });
    await vi.waitFor(() => {
      for (const kind of [
        ".recharts-radial-bar-sectors > *",
        ".chart-ring-track",
      ]) {
        const rings = all(kind).map(opacityOf);
        expect(rings.length).toBe(SLICES.length);
        expect(rings).toEqual(rings.map((_, i) => (i === 0 ? 1 : 0.35)));
      }
    });
    for (const own of all(".chart-spotlight-arc")) {
      expect(getComputedStyle(own).transform).toBe("matrix(1, 0, 0, 1, 0, 0)");
      expect(own.closest("[filter]")).toBeNull();
    }
  });

  it("남은 `tooltipPlacement: top` 은 pie 의 툴팁을 위쪽에 묶지 않는다 — 포인터를 따른다", async () => {
    mount({ chartType: "pie", tooltipPlacement: "top" }, SLICES);
    await ready();
    await vi.waitFor(() =>
      expect(all(".recharts-pie-sector").length).toBe(SLICES.length),
    );
    // 아래쪽 반에 있는 조각을 가리킨다 — 위쪽 고정이면 툴팁이 그림 맨 위 (12px 안팎) 에 선다.
    const lowest = all(".recharts-pie-sector")
      .map(centerOf)
      .sort((a, b) => b.y - a.y)[0]!;
    await pointAt(lowest);
    await vi.waitFor(() =>
      expect(host!.querySelector(".react-aria-Chart-tooltip")).toBeTruthy(),
    );
    const origin = surface().getBoundingClientRect();
    const top =
      host!.querySelector(".react-aria-Chart-tooltip")!.getBoundingClientRect()
        .top - origin.y;
    expect(top).toBeGreaterThan(SIZE.height * 0.3);
  });
});

// 레이어를 얹은 직교 차트는 scene host 가 그린다 — 시리즈 host 와 같은 표시여야 한다 (두 DOM host 의 결과가 같다).
describe("ADR-352 가리킴 강조 — 레이어를 얹은 차트 (scene host)", () => {
  const PLAN = DAYS.map((category, i) => ({
    category,
    value: 100 + ((i * 37) % 90),
    plan: 120 + ((i * 11) % 60),
  }));
  const layered = (props: Record<string, unknown>) =>
    mount(
      {
        dimension: "category",
        metric: "value",
        hoverStyle: "spotlight",
        tooltipPlacement: "top",
        ...props,
      },
      PLAN,
    );
  const host2 = () => host!.querySelector("[data-chart-family]");
  const dims = () => all("[data-chart-spotlight-dim]").map(opacityOf);

  it("bar + line 레이어: 가리킨 범주 밖의 막대만 흐려지고 값 끝 점 · 위쪽 툴팁이 선다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    layered({
      chartType: "bar",
      layers: [{ id: "L1", type: "line", value: "plan" }],
    });
    await vi.waitFor(() => expect(host2()).toBeTruthy());
    await vi.waitFor(() => expect(dims()).toHaveLength(DAYS.length));
    expect(new Set(dims())).toEqual(new Set([1]));
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.5, y: box.height * 0.6 });
    await vi.waitFor(() => {
      const now = dims();
      expect(now.filter((o) => o === 1)).toHaveLength(1);
      expect(now.filter((o) => Math.abs(o - SPOT.bar) < 0.01)).toHaveLength(
        DAYS.length - 1,
      );
      const dots = all("[data-chart-active-point]");
      expect(dots).toHaveLength(1);
      expect(Number(dots[0]!.getAttribute("r"))).toBe(SPOT.pointRadius);
      // 막대의 값 끝 점은 둘레 원 없이 바탕색 테두리다 (시리즈 host 와 같다).
      expect(all("[data-chart-active-halo]")).toHaveLength(0);
      expect(Number(dots[0]!.getAttribute("stroke-width"))).toBe(SPOT.barRing);
      expect(pillText()).toBeTruthy();
    });
    const tip = host!.querySelector(".react-aria-Chart-tooltip")!;
    const top = tip.getBoundingClientRect().top - box.top;
    await pointAt({ x: box.width * 0.5, y: box.height * 0.3 });
    await vi.waitFor(() =>
      expect(
        host!
          .querySelector(".react-aria-Chart-tooltip")!
          .getBoundingClientRect().top - box.top,
      ).toBeCloseTo(top, 0),
    );
  });

  it("누적 bar + line 레이어: 값 끝 선도 막대와 같이 흐려진다 (시리즈 host 와 같다)", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    layered({
      chartType: "bar",
      stackType: "stacked",
      layers: [{ id: "L1", type: "line", value: "plan" }],
    });
    await vi.waitFor(() => expect(host2()).toBeTruthy());
    // 막대 12 + 값 끝 선 12 (누적 막대는 값 끝 선이 기본).
    await vi.waitFor(() => expect(dims()).toHaveLength(DAYS.length * 2));
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.5, y: box.height * 0.6 });
    await vi.waitFor(() => {
      const now = dims();
      expect(now.filter((o) => o === 1)).toHaveLength(2);
      expect(now.filter((o) => Math.abs(o - SPOT.bar) < 0.01)).toHaveLength(
        (DAYS.length - 1) * 2,
      );
    });
  });

  it("area + 손익 색 + 레이어: 채움 · 윤곽 조각이 모두 면의 값으로 흐려진다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    layered({
      chartType: "area",
      signColors: true,
      layers: [{ id: "L1", type: "line", value: "plan" }],
    });
    await vi.waitFor(() => expect(host2()).toBeTruthy());
    await vi.waitFor(() => expect(dims().length).toBeGreaterThan(1));
    const count = dims().length;
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.5, y: box.height * 0.5 });
    await vi.waitFor(() => {
      const now = dims();
      expect(now).toHaveLength(count);
      for (const o of now) expect(o).toBeCloseTo(SPOT.area, 2);
    });
  });

  it("line + line 레이어 (선택): 레이어 선의 option 은 base 의 점 하나를 가리키지 않는다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    mount(
      {
        dimension: "category",
        metric: "value",
        color: "series",
        chartType: "line",
        hoverStyle: "spotlight",
        selectionMode: "single",
        layers: [{ id: "L1", type: "line", value: "plan" }],
      },
      ROWS.map((row, k) => ({ ...row, plan: 120 + ((k * 11) % 60) })),
    );
    await vi.waitFor(() => expect(host2()).toBeTruthy());
    const position = () =>
      host!
        .querySelector("[data-chart-options] [role='option']")
        ?.getAttribute("aria-posinset") ?? null;
    surface().focus();
    // 첫 범주의 option = base 선의 점 → 레이어 선. base option 은 자기 점, 레이어 option 은 (활성점이 없는 계열이라) 표식을
    //   특정 점 하나로 좁히지 않는다 (base 계열이 둘이어야 「하나로 좁혔다」 와 갈린다).
    await userEvent.keyboard("{Home}");
    await vi.waitFor(() => expect(position()).toBe("1"));
    expect(all("[data-chart-active-point]")).toHaveLength(2);
    expect(all("[data-chart-active-halo]")).toHaveLength(1);
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await vi.waitFor(() => expect(position()).toBe("3"));
    expect(all("[data-chart-active-halo]")).toHaveLength(2);
  });

  it("line + bar 레이어: 선이 흐려지고 가리킨 구간을 다시 긋는다", async () => {
    await loadChartFamily("category");
    await loadChartFamily("layers");
    layered({
      chartType: "line",
      layers: [{ id: "L1", type: "bar", value: "plan" }],
    });
    await vi.waitFor(() => expect(host2()).toBeTruthy());
    await vi.waitFor(() => expect(dims()).toHaveLength(1));
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.5, y: box.height * 0.5 });
    await vi.waitFor(() => {
      expect(dims()[0]).toBeCloseTo(SPOT.line, 2);
      expect(all("[data-chart-spotlight-line]")).toHaveLength(1);
      expect(clipSpan()).not.toBeNull();
    });
  });
});

describe("ADR-352 위쪽 고정 툴팁", () => {
  const tip = () =>
    host!.querySelector<HTMLElement>(".react-aria-Chart-tooltip");
  const tipBox = () => {
    const origin = surface().getBoundingClientRect();
    const box = tip()!.getBoundingClientRect();
    return {
      left: box.left - origin.x,
      right: box.right - origin.x,
      top: box.top - origin.y,
    };
  };

  it("같은 범주에서 포인터의 세로 자리가 바뀌어도 툴팁은 위쪽 그대로다 — 미지정이면 포인터를 따른다", async () => {
    mount({ chartType: "line", tooltipPlacement: "top" });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    await pointAt({ x: points[4]!.x, y: 80 });
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    const high = tipBox();
    await pointAt({ x: points[4]!.x, y: 240 });
    await vi.waitFor(() => expect(tipBox().top).toBeCloseTo(high.top, 0));
    // 그림 영역의 위쪽 (여백 안) 이고 가리킨 자리의 오른쪽이다.
    expect(high.top).toBeLessThan(40);
    expect(high.left).toBeGreaterThan(points[4]!.x);

    mount({ chartType: "line" });
    await pointAt({ x: points[4]!.x, y: 80 });
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    const followed = tipBox().top;
    await pointAt({ x: points[4]!.x, y: 240 });
    await vi.waitFor(() =>
      expect(Math.abs(tipBox().top - followed)).toBeGreaterThan(100),
    );
  });

  it("bar: 가리킨 범주의 띠 밖에 선다 — 가리킨 막대와 값 끝 점을 덮지 않는다", async () => {
    mount({
      chartType: "bar",
      hoverStyle: "spotlight",
      tooltipPlacement: "top",
    });
    await ready();
    const bars = all(".recharts-bar-rectangle");
    const mine = [bars[3]!, bars[DAYS.length + 3]!];
    await pointAt(centerOf(mine[0]!));
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    // (그림 상자의 화면 자리는 포인터를 옮길 때 달라질 수 있다 — 잴 때마다 다시 읽는다.)
    const edge = (bars: Element[], side: "left" | "right") => {
      const origin = surface().getBoundingClientRect();
      const xs = bars.map(
        (bar) => bar.getBoundingClientRect()[side] - origin.x,
      );
      return side === "left" ? Math.min(...xs) : Math.max(...xs);
    };
    await vi.waitFor(() => {
      const now = all(".recharts-bar-rectangle");
      expect(tipBox().left).toBeGreaterThan(
        edge([now[3]!, now[DAYS.length + 3]!], "right"),
      );
    });
    // 오른쪽 끝 범주에서는 띠의 왼쪽으로 넘어간다.
    // (가리키면 막대 요소가 다시 그려진다 — 다시 찾는다.)
    const again = all(".recharts-bar-rectangle");
    const last = [again[DAYS.length - 1]!, again[DAYS.length * 2 - 1]!];
    await pointAt(centerOf(last[1]!));
    await vi.waitFor(() => {
      const now = all(".recharts-bar-rectangle");
      expect(tip()!.firstElementChild!.textContent).toBe(DAYS.at(-1));
      expect(tipBox().right).toBeLessThan(
        edge([now[DAYS.length - 1]!, now[DAYS.length * 2 - 1]!], "left"),
      );
    });
  });

  it("가로 방향 차트는 위쪽에 고정하지 않는다 — 포인터를 따른다", async () => {
    mount({
      chartType: "bar",
      orientation: "horizontal",
      tooltipPlacement: "top",
    });
    await ready();
    const box = surface().getBoundingClientRect();
    await pointAt({ x: box.width * 0.5, y: 100 });
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    const first = tipBox().top;
    await pointAt({ x: box.width * 0.5, y: 220 });
    await vi.waitFor(() =>
      expect(Math.abs(tipBox().top - first)).toBeGreaterThan(60),
    );
  });

  it("오른쪽에 자리가 모자라면 가리킨 자리의 왼쪽으로 넘어간다", async () => {
    mount({ chartType: "line", tooltipPlacement: "top" });
    await ready();
    const points = vertices(all(".recharts-line-curve")[0]!);
    const last = points[points.length - 1]!;
    await pointAt({ x: last.x - 2, y: 120 });
    await vi.waitFor(() => expect(tip()).toBeTruthy());
    await vi.waitFor(() => expect(tipBox().right).toBeLessThan(last.x));
  });
});
