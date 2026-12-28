import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { ChartTargetTooltip, useChartTargets } from "./chartTargets";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

const longName = "Department of International Sales and Customer Relations ";
function mount(count: number, height = 180, long = false) {
  host = document.createElement("div");
  document.body.append(host);
  host.style.cssText = `
    position:fixed; left:21px; top:37px; width:320px; height:${height}px;
    --chart-tooltip-font-size:12px; --chart-tooltip-line-height:16px;
    --chart-tooltip-title-font-size:14px; --chart-tooltip-title-line-height:20px;
    --chart-tooltip-padding:3px 8px;
  `;
  const target = {
    id: "jan",
    title: long ? longName.repeat(2) : "Jan",
    x: 315,
    y: height - 1,
    rows: [],
    rect: { x: 0, y: 0, w: 320, h: height },
    entries: Array.from({ length: count }, (_, i) => ({
      series: i,
      label: (long ? longName : "Dept ") + i,
      text: String(98760 + i),
    })),
  };
  function Plot() {
    const {
      handlers,
      at,
      target: active,
    } = useChartTargets([target], undefined, false, true);
    return (
      <div
        style={{ position: "relative", width: 320, height }}
        tabIndex={0}
        {...handlers}
      >
        {active && (
          <ChartTargetTooltip
            target={active}
            size={{ width: 320, height }}
            at={at}
          />
        )}
      </div>
    );
  }
  root = createRoot(host);
  flushSync(() => root.render(<Plot />));
  const plot = host.firstElementChild as HTMLElement;
  return {
    key: () =>
      flushSync(() =>
        plot.dispatchEvent(
          new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }),
        ),
      ),
    move: (x: number, y: number) => {
      const rect = plot.getBoundingClientRect();
      flushSync(() =>
        plot.dispatchEvent(
          new PointerEvent("pointermove", {
            bubbles: true,
            clientX: rect.x + x,
            clientY: rect.y + y,
          }),
        ),
      );
    },
  };
}

function tooltip() {
  const tip = host.querySelector<HTMLElement>(".react-aria-Chart-tooltip")!;
  expect(tip).toBeTruthy();
  const bounds = host.getBoundingClientRect();
  const box = tip.getBoundingClientRect();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
  expect(box.left).toBeGreaterThanOrEqual(Math.max(0, bounds.left) - 0.1);
  expect(box.top).toBeGreaterThanOrEqual(Math.max(0, bounds.top) - 0.1);
  expect(box.right).toBeLessThanOrEqual(
    Math.min(document.documentElement.clientWidth, bounds.right) + 0.1,
  );
  expect(box.bottom).toBeLessThanOrEqual(
    Math.min(document.documentElement.clientHeight, bounds.bottom) + 0.1,
  );
  expect(tip.scrollWidth).toBeLessThanOrEqual(tip.clientWidth);
  expect(tip.scrollHeight).toBeLessThanOrEqual(tip.clientHeight);
  return tip;
}

it("긴 제목과 8개 계열 이름을 줄여도 키보드로 연 툴팁의 숫자는 전부 읽힌다", () => {
  mount(8, 180, true).key();
  const tip = tooltip();
  const values = tip.querySelectorAll<HTMLElement>(
    "[data-chart-tooltip-row] > :last-child",
  );
  expect(values).toHaveLength(8);
  values.forEach((value, index) => {
    expect(value.textContent).toBe(String(98760 + index));
    expect(value.clientWidth).toBeGreaterThan(0);
    expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
  });
});

it("같은 대상에서 포인터를 따라가도 네 모서리를 넘지 않는다", async () => {
  const { move } = mount(1);
  move(0, 0);
  const tip = await vi.waitFor(tooltip);
  const origin = tip.getBoundingClientRect();
  move(20, 40);
  const next = tooltip().getBoundingClientRect();
  expect(next.x - origin.x).toBeCloseTo(20);
  expect(next.y - origin.y).toBeCloseTo(32);
  for (const [x, y] of [
    [319, 0],
    [0, 179],
    [319, 179],
  ]) {
    move(x, y);
    expect(tooltip()).toBe(tip);
  }
});

it("포인터가 있던 단일 대상을 키보드로 다시 가리키면 대상 기준점으로 돌아온다", async () => {
  const { move, key } = mount(1);
  move(10, 5);
  const tip = await vi.waitFor(tooltip);
  const start = tip.getBoundingClientRect();
  key();
  const end = tooltip().getBoundingClientRect();
  expect(end.left).toBeGreaterThan(start.left);
  expect(end.top).toBeGreaterThan(start.top);
});

it("값 줄이 없어도 대상 제목을 표시한다", () => {
  mount(0).key();
  expect(tooltip().textContent).toBe("Jan");
});

it("낮은 상자에서 온전한 줄만 보여주고 숨긴 개수를 표시한다", () => {
  mount(18, 110).key();
  const tip = tooltip();
  const shown = tip.querySelectorAll("[data-chart-tooltip-row]").length;
  expect(shown).toBeGreaterThan(0);
  expect(tip.querySelector("[data-chart-tooltip-more]")?.textContent).toBe(
    `…${18 - shown} more`,
  );
});

it("가장자리에 걸친 차트를 스크롤하면 보이는 범위 안에서 재배치한다", async () => {
  const { key } = mount(3, 180, true);
  host.style.left = "-70px";
  host.style.top = "-48px";
  key();
  tooltip();
  host.style.left = `${document.documentElement.clientWidth - 255}px`;
  host.style.top = `${document.documentElement.clientHeight - 120}px`;
  window.dispatchEvent(new Event("scroll"));
  await vi.waitFor(() => tooltip());
});

// ADR-352 G-Visual — 키보드로 연 툴팁이 뜬 채 차트가 화면 밖으로 스크롤되면, 눌린 「…N more」 조각이 화면 끝에 남았다.
it("차트가 화면 밖으로 나가면 툴팁을 감추고, 돌아오면 다시 보인다", async () => {
  const { key } = mount(3);
  key();
  const tip = tooltip();
  host.style.top = "-400px";
  window.dispatchEvent(new Event("scroll"));
  await vi.waitFor(() =>
    expect(getComputedStyle(tip).visibility).toBe("hidden"),
  );
  host.style.top = "37px";
  window.dispatchEvent(new Event("scroll"));
  await vi.waitFor(() =>
    expect(getComputedStyle(tip).visibility).toBe("visible"),
  );
  expect(tip.querySelectorAll("[data-chart-tooltip-row]")).toHaveLength(3);
});

it("값 한 줄도 못 넣는 낮은 그림 (표의 칸) 은 툴팁을 자르지 않고 화면 맨 위 층에 띄운다", async () => {
  const { move } = mount(1, 24);
  host.style.overflow = "hidden";
  const plot = host.firstElementChild as HTMLElement;
  const box = plot.getBoundingClientRect();
  move(60, 12);
  const tip = await vi.waitFor(() => {
    const found = plot.querySelector<HTMLElement>(".react-aria-Chart-tooltip");
    expect(found).not.toBeNull();
    return found!;
  });
  await vi.waitFor(() => expect(tip.matches(":popover-open")).toBe(true));
  const rect = tip.getBoundingClientRect();
  const row = tip.querySelector("[data-chart-tooltip-row]")!;
  const own = row.getBoundingClientRect();
  expect(own.bottom).toBeLessThanOrEqual(rect.bottom);
  expect(row.textContent).toContain("98760");
  expect(rect.height).toBeGreaterThan(box.height);
  // 같은 자리 식 — 포인터의 오른쪽, 화면 안.
  expect(rect.left).toBeCloseTo(box.left + 72, 0);
  expect(rect.top).toBeGreaterThanOrEqual(0);
  expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
});

it("보통 높이의 툴팁은 그림 안에 그대로 있다", async () => {
  const { move } = mount(1, 180);
  const plot = host.firstElementChild as HTMLElement;
  const box = plot.getBoundingClientRect();
  move(60, 90);
  const tip = await vi.waitFor(() => {
    const found = plot.querySelector<HTMLElement>(".react-aria-Chart-tooltip");
    expect(found).not.toBeNull();
    return found!;
  });
  expect(tip.hasAttribute("popover")).toBe(false);
});
