/** 터치 — 톡 친 자리를 가리킨 채로 둔다 (손가락을 떼면 오는 이탈이 툴팁을 지우지 않는다). */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import {
  completeChartCreationProps,
  createChartInitialProps,
} from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

/** 브라우저가 톡 치기 · 화면 밀기에 보내는 포인터 이벤트 순서. */
const TAP = ["pointerover", "pointerdown", "pointerup", "pointerout"];
const PAN = ["pointerover", "pointerdown", "pointercancel", "pointerout"];
function touch(el: Element, x: number, y: number, types: readonly string[]) {
  for (const type of types)
    el.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerType: "touch",
        pointerId: 7,
        button: 0,
        clientX: x,
        clientY: y,
        relatedTarget: document.body,
      }),
    );
}
const tip = () =>
  host!.querySelector(".react-aria-Chart-tooltip")?.textContent ?? "";
const settle = () => new Promise((done) => setTimeout(done, 120));

it.each([
  ["bar", ".recharts-bar-rectangle path"],
  ["beeswarm", "[data-chart-family] path"],
] as const)("%s", async (type, selector) => {
  const props = await completeChartCreationProps(
    createChartInitialProps(type) as unknown as Record<string, unknown>,
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...(props as object)}
      isAnimationActive={false}
      showTooltip
      style={{ width: 640, height: 360 }}
    />,
  );
  await vi.waitFor(() =>
    expect(host!.querySelectorAll(selector).length).toBeGreaterThan(3),
  );
  const mark = host.querySelectorAll(selector)[2]!;
  const { x, y, width, height } = mark.getBoundingClientRect();
  const at = [x + width / 2, y + height / 2] as const;
  touch(mark, ...at, PAN);
  await settle();
  await vi.waitFor(() => expect(tip()).toBe(""));
  touch(mark, ...at, TAP);
  await settle();
  expect(tip()).not.toBe("");
  // 그림 밖을 누르면 지운다
  touch(document.body, 1, 1, ["pointerdown"]);
  await settle();
  await vi.waitFor(() => expect(tip()).toBe(""));
});

it.each([
  ["선택", { selectionMode: "single" }],
  ["고정", { tooltipPin: true }],
] as const)(
  "%s 을 켠 막대 — 이탈이 오지 않아도 밖을 누르거나 마우스가 밖에서 움직이면 지운다",
  async (kind, patch) => {
    const props = await completeChartCreationProps(
      createChartInitialProps("bar") as unknown as Record<string, unknown>,
    );
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    root.render(
      <Chart
        {...(props as object)}
        isAnimationActive={false}
        showTooltip
        {...patch}
        style={{ width: 640, height: 360 }}
      />,
    );
    const bars = () => host!.querySelectorAll(".recharts-bar-rectangle path");
    await vi.waitFor(() => expect(bars().length).toBeGreaterThan(3));
    const tap = async () => {
      const mark = bars()[2]!;
      const { x, y, width, height } = mark.getBoundingClientRect();
      // (누른 표식이 다시 그려지면 브라우저는 pointerout 을 보내지 않는다)
      touch(mark, x + width / 2, y + height / 2, TAP.slice(0, 3));
      await settle();
      if (kind === "선택") expect(tip()).not.toBe("");
      // (고정 창은 늦게 받는 chunk 다 — 처음은 `settle` 보다 오래 걸릴 수 있다.)
      else
        await vi.waitFor(() =>
          expect(document.querySelector("[data-chart-pinned]")).not.toBeNull(),
        );
    };
    const unpin = async () => {
      if (kind === "선택") return;
      const close = document.querySelector<HTMLElement>(
        "[data-chart-pinned] button",
      )!;
      touch(close, 1, 1, ["pointerdown"]);
      close.click();
      // (고정을 풀면 초점이 그림으로 돌아와 그 자리를 계속 가리킨다)
      await vi.waitFor(() => expect(tip()).not.toBe(""));
      await settle();
    };
    await tap();
    await unpin();
    touch(document.body, 1, 1, ["pointerdown"]);
    await settle();
    await vi.waitFor(() => expect(tip()).toBe(""));
    await tap();
    await unpin();
    document.body.dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
    );
    await settle();
    await vi.waitFor(() => expect(tip()).toBe(""));
  },
);

it("톡 친 뒤 방향키로 가리키면 밖에서 마우스를 움직여도 남는다", async () => {
  const props = await completeChartCreationProps(
    createChartInitialProps("bar") as unknown as Record<string, unknown>,
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...(props as object)}
      isAnimationActive={false}
      showTooltip
      style={{ width: 640, height: 360 }}
    />,
  );
  const bars = () => host!.querySelectorAll(".recharts-bar-rectangle path");
  await vi.waitFor(() => expect(bars().length).toBeGreaterThan(3));
  const mark = bars()[2]!;
  const { x, y, width, height } = mark.getBoundingClientRect();
  touch(mark, x + width / 2, y + height / 2, TAP);
  await settle();
  const plot = host.querySelector<HTMLElement>('[tabindex="0"]')!;
  plot.focus();
  plot.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }),
  );
  await settle();
  expect(tip()).not.toBe("");
  document.body.dispatchEvent(
    new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
  );
  await settle();
  expect(tip()).not.toBe("");
});
