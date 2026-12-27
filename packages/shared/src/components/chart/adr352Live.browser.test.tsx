/**
 * ADR-352 G4a · G4b — 표시 판본: 같은 원천의 두 차트가 서로 섞이지 않고, 멈춘 차트의 그림 · 툴팁 · `!item` · 실행이 한 판본을
 * 읽으며, 이웃은 계속 움직인다. 실제 브라우저에 그린 Preview DOM 을 본다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import { catalogChartItems } from "../../catalog/runtime/chartItems";
import { CHART_DEFAULT_PROPS, type ChartRow } from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
  vi.restoreAllMocks();
});

const T = Date.UTC(2026, 0, 1);
/** `n` 번째 표본 — 1초 간격. */
const sample = (n: number, value = 10 + ((n * 7) % 13)): ChartRow => ({
  id: `s${n}`,
  at: new Date(T + n * 1000).toISOString(),
  value,
});
const batch = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => sample(from + i));
const BASE = {
  ...CHART_DEFAULT_PROPS,
  chartType: "line",
  dimension: "at",
  metric: "value",
  color: "",
  dimensionScale: "time",
  isAnimationActive: false,
  showLegend: false,
  showTooltip: true,
  liveMode: "history",
  livePause: true,
};
const STYLE = { width: 480, height: 240, boxSizing: "border-box" };

function draw(
  charts: readonly Record<string, unknown>[],
  rows: readonly ChartRow[],
  feed: Record<string, unknown> = {},
) {
  host ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(host);
  root.render(
    charts.map((own, i) => (
      <Chart
        key={i}
        {...(BASE as object)}
        // (session 처럼 읽을 때마다 새 배열이다.)
        data={[...rows]}
        dataKeys={rows.map((r) => String(r.id))}
        dataSource={"\nGET /telemetry"}
        recordId={`chart-${i}`}
        style={STYLE as object}
        {...feed}
        {...own}
      />
    )),
  );
}
const chart = (i: number) =>
  host!.querySelectorAll<HTMLElement>(".react-aria-Chart")[i]!;
const surface = (i: number) =>
  chart(i)?.querySelector<HTMLElement>("[data-chart-targets]");
const points = (i: number) =>
  (
    chart(i)
      ?.querySelector(".recharts-line-curve")
      ?.getAttribute("d")
      ?.match(/[MLC]/g) ?? []
  ).length;
const shows = (i: number, n: number) =>
  vi.waitFor(() => expect(points(i)).toBe(n), { timeout: 8000 });
const hold = (i: number) =>
  chart(i).querySelector<HTMLButtonElement>('[data-chart-range-tool="hold"]')!;
/** 멈춤 버튼은 늦게 받는 묶음에 있다 — 나온 뒤에 누른다. */
const pressHold = async (i: number) => {
  await vi.waitFor(() => expect(hold(i)).not.toBeNull(), { timeout: 8000 });
  await userEvent.click(hold(i));
};
const says = (i: number) =>
  chart(i).querySelector(".react-aria-ChartNotice")?.textContent ?? "";
const tip = (i: number) =>
  chart(i).querySelector(".react-aria-Chart-tooltip")?.textContent ?? "";
const move = (i: number, x: number, y = 120) => {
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
const itemIds = (i: number, keys: string[] | "all" = "all") =>
  (
    catalogChartItems(
      { ...BASE, data: [], selectionMode: "single" },
      keys,
      `chart-${i}`,
    ) as { at: string }[]
  ).map((r) => `s${(Date.parse(r.at) - T) / 1000}`);

describe("ADR-352 G4b — 멈춤과 따라가기", () => {
  it("한 차트만 멈춘다 — 세 번 갱신해도 그 그림 · 항목은 그대로고 이웃은 움직인다", async () => {
    const two = [{}, {}];
    draw(two, batch(0, 4));
    await shows(0, 5);
    await shows(1, 5);
    await pressHold(0);
    await vi.waitFor(() => expect(hold(0).dataset.held).toBe("true"));
    for (let k = 1; k <= 3; k++) {
      draw(two, batch(k * 2, 4 + k * 2));
      await new Promise((done) => setTimeout(done, 40));
    }
    await shows(1, 11);
    expect(points(0)).toBe(5);
    expect(says(0)).toContain("Paused");
    expect(says(0)).toContain("updates since");
    expect(says(1)).toBe("");
    expect(itemIds(0)).toEqual(["s0", "s1", "s2", "s3", "s4"]);
    expect(itemIds(1)).toHaveLength(11);
    await pressHold(0);
    await shows(0, 11);
    expect(says(0)).toBe("");
  });

  it("멈춘 동안 만료된 수를 알리고, 따라가면 보존된 이력으로 한 번에 옮긴다", async () => {
    const own = [{ liveCount: 5 }];
    draw(own, batch(0, 4));
    await shows(0, 5);
    await pressHold(0);
    await vi.waitFor(() => expect(hold(0).dataset.held).toBe("true"));
    draw(own, batch(5, 6));
    await vi.waitFor(() => expect(says(0)).toContain("2 expired"));
    draw(own, batch(7, 8));
    await vi.waitFor(() => expect(says(0)).toContain("4 expired"));
    expect(points(0)).toBe(5);
    await pressHold(0);
    await vi.waitFor(() =>
      expect(itemIds(0)).toEqual(["s4", "s5", "s6", "s7", "s8"]),
    );
  });

  it("갱신에 실패하면 마지막 성공값을 두고 알린다. 켜지 않은 차트는 지금처럼 비운다", async () => {
    const two = [{}, { liveMode: "none" }];
    draw(two, batch(0, 4));
    await shows(0, 5);
    await shows(1, 5);
    draw(two, [], {
      dataNotice: "failed",
      dataSource: "\nGET /telemetry",
    });
    await vi.waitFor(() => expect(says(0)).toContain("Update failed"));
    expect(points(0)).toBe(5);
    expect(points(1)).toBe(0);
  });

  it("보기의 앞 요청이 실패해 다시 묻지 못한 것도 실패로 알린다", async () => {
    draw([{}], batch(0, 4));
    await shows(0, 5);
    draw([{}], batch(0, 4), { dataSource: "failed\nGET /telemetry" });
    await vi.waitFor(() => expect(says(0)).toContain("Update failed"));
    expect(points(0)).toBe(5);
  });

  it("쪽을 읽는 중의 일부 결과로 줄어들지 않는다", async () => {
    draw([{ liveMode: "latest" }], batch(0, 9));
    await shows(0, 10);
    draw([{ liveMode: "latest" }], batch(0, 2), { dataNotice: "loading" });
    await new Promise((done) => setTimeout(done, 80));
    expect(points(0)).toBe(10);
  });

  it("질의가 바뀌면 멈춘 판본도 버린다 — 묻기 시작한 때부터", async () => {
    draw([{}], batch(0, 4));
    await shows(0, 5);
    await pressHold(0);
    await vi.waitFor(() => expect(hold(0).dataset.held).toBe("true"));
    // (실제 session 의 차례 — 새 요청의 이름이 먼저 서고, 행은 답이 올 때까지 앞의 것이다.)
    draw([{}], batch(0, 4), {
      dataSource: "stale\nGET /telemetry?base=2",
    });
    // (답이 오기 전은 자리 모양이다 — 앞 질의의 그림도 멈춤 버튼도 없다. ADR-352 Phase 7)
    await vi.waitFor(() =>
      expect(chart(0).dataset.chartStatus).toBe("loading"),
    );
    expect(hold(0)).toBeNull();
    draw([{}], batch(20, 22), { dataSource: "\nGET /telemetry?base=2" });
    await vi.waitFor(() => expect(itemIds(0)).toEqual(["s20", "s21", "s22"]));
    expect(hold(0).dataset.held).toBeUndefined();
  });

  it.each(["history", "latest"] as const)(
    "%s — 새 질의의 답이 늦거나 실패해도 앞 질의의 행을 그리지 않는다",
    async (liveMode) => {
      const own = [{ liveMode }];
      const asked = "stale\nGET /telemetry?base=2";
      draw(own, batch(0, 4));
      await shows(0, 5);
      draw(own, batch(0, 4), { dataSource: asked });
      await shows(0, 0);
      expect(chart(0).dataset.chartRowCount).toBe("0");
      expect(chart(0).dataset.chartNotice).toBe("loading");
      draw(own, [], {
        dataNotice: "failed",
        dataSource: "\nGET /telemetry?base=2",
      });
      await vi.waitFor(() =>
        expect(chart(0).dataset.chartNotice).toBe("failed"),
      );
      // (다시 묻는 동안 session 은 앞 행을 다시 든다.)
      draw(own, batch(0, 4), { dataSource: asked, dataNotice: "incomplete" });
      await new Promise((done) => setTimeout(done, 80));
      expect(chart(0).dataset.chartRowCount).toBe("0");
      expect(chart(0).dataset.chartNotice).toBe("failed");
      // (보기의 앞 요청이 실패했다 — 「일부만」 이 함께 와도 앞 행은 답이 아니다.)
      draw(own, batch(0, 4), {
        dataSource: "failed\nGET /telemetry?base=2",
        dataNotice: "incomplete",
      });
      await new Promise((done) => setTimeout(done, 80));
      expect(chart(0).dataset.chartRowCount).toBe("0");
      draw(own, batch(20, 22), { dataSource: "\nGET /telemetry?base=2" });
      await shows(0, 3);
      expect(chart(0).dataset.chartNotice).toBeUndefined();
    },
  );

  it("같은 질의를 다시 읽는 동안에는 멈춘 판본을 지킨다", async () => {
    draw([{}], batch(0, 4));
    await shows(0, 5);
    await pressHold(0);
    await vi.waitFor(() => expect(hold(0).dataset.held).toBe("true"));
    draw([{}], batch(0, 4), { dataSource: "stale\nGET /telemetry" });
    await new Promise((done) => setTimeout(done, 80));
    expect(hold(0).dataset.held).toBe("true");
    draw([{}], batch(1, 6));
    await new Promise((done) => setTimeout(done, 80));
    expect(itemIds(0)).toEqual(["s0", "s1", "s2", "s3", "s4"]);
  });

  it("멈춘 뒤 바뀐 행은 실행하지 않고 알린다, 그대로인 행은 실행한다", async () => {
    const onAction = vi.fn();
    const own = [{ onAction, showDots: true }];
    draw(own, batch(0, 4));
    await shows(0, 5);
    await pressHold(0);
    await vi.waitFor(() => expect(hold(0).dataset.held).toBe("true"));
    draw(own, [sample(0), sample(1, 99), sample(2)]);
    await new Promise((done) => setTimeout(done, 60));
    const press = async (steps: number) => {
      surface(0)!.focus();
      const key = (name: string) =>
        surface(0)!.dispatchEvent(
          new KeyboardEvent("keydown", { key: name, bubbles: true }),
        );
      key("Home");
      for (let k = 0; k < steps; k++) {
        await new Promise((done) => setTimeout(done, 20));
        key("ArrowRight");
      }
      await new Promise((done) => setTimeout(done, 20));
      key("Enter");
    };
    await press(1);
    await vi.waitFor(() => expect(says(0)).toContain("changed since"));
    expect(onAction).not.toHaveBeenCalled();
    await press(2);
    await vi.waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  });

  it("쌓을 수 없는 행이면 최신 결과만 보이고 까닭을 적는다", async () => {
    draw([{}], batch(0, 4), {
      dataKeys: batch(0, 4).map((_, i) => `row-${i}`),
    });
    await vi.waitFor(() => expect(says(0)).toContain("unique key"));
    draw([{}], batch(2, 4), {
      dataKeys: batch(2, 4).map((_, i) => `row-${i}`),
    });
    await shows(0, 3);
  });
});

describe("ADR-352 G4b — 따라가는 화면", () => {
  it("멈춰 선 포인터는 새 그림에서 그 자리의 값을 가리킨다", async () => {
    const own = [{ liveCount: 6 }];
    draw(own, batch(0, 5));
    await shows(0, 6);
    move(0, 460);
    await vi.waitFor(() => expect(tip(0)).not.toBe(""));
    const before = tip(0);
    draw(own, batch(6, 8));
    await vi.waitFor(() => expect(tip(0)).not.toBe(before));
    expect(tip(0)).not.toBe("");
  });

  it("확대한 구간은 새 표본이 와도 그대로고, 전체 보기가 최신으로 돌린다", async () => {
    const own = [{ zoomControls: true }];
    draw(own, batch(0, 19));
    await shows(0, 20);
    const tool = (name: string) =>
      chart(0).querySelector<HTMLButtonElement>(
        `[data-chart-range-tool="${name}"]`,
      )!;
    await userEvent.click(tool("in"));
    await vi.waitFor(() => expect(points(0)).toBeLessThan(20));
    const kept = points(0);
    draw(own, batch(20, 24));
    await new Promise((done) => setTimeout(done, 120));
    expect(points(0)).toBe(kept);
    await userEvent.click(tool("all"));
    await shows(0, 25);
  });

  it("창으로 보는 막대는 끝을 따라가고, 고른 창은 앞이 만료돼도 같은 막대를 본다", async () => {
    const own = [
      {
        chartType: "bar",
        dimensionScale: undefined,
        budgetOverflow: "window",
        liveCount: 60,
      },
    ];
    const slider = () => [
      ...chart(0).querySelectorAll<HTMLInputElement>('input[type="range"]'),
    ];
    draw(own, batch(0, 59));
    await vi.waitFor(() => expect(slider()).toHaveLength(2), { timeout: 8000 });
    expect(Number(slider()[1]!.value)).toBe(60);
    draw(own, batch(60, 64));
    await vi.waitFor(() => expect(itemIds(0).at(-1)).toBe("s64"));
    expect(Number(slider()[1]!.value)).toBe(60);
    // 시작 손잡이를 옮겨 창을 정한다 — 그 뒤로는 따라가지 않고, 앞이 만료돼 자리가 밀려도 같은 끝을 본다.
    slider()[0]!.focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    const start = Number(slider()[0]!.value);
    draw(own, batch(65, 67));
    await vi.waitFor(() => expect(Number(slider()[1]!.value)).toBe(57));
    expect(Number(slider()[0]!.value)).toBe(start - 3);
    expect(itemIds(0).at(-1)).toBe("s64");
  });

  it("갱신과 가리킴마다 행 전체를 글자로 만들지 않는다", async () => {
    draw([{}], batch(0, 199));
    await shows(0, 200);
    const whole = vi.spyOn(JSON, "stringify");
    const big = () =>
      whole.mock.calls.filter(
        ([v]) =>
          Array.isArray(v) && v.length >= 100 && typeof v[0] === "object",
      ).length;
    draw([{}], batch(200, 204));
    await shows(0, 205);
    move(0, 200);
    move(0, 260);
    await new Promise((done) => setTimeout(done, 60));
    expect(big()).toBe(0);
  });
});
