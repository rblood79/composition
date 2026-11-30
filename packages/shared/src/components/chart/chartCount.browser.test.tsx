/**
 * gauge 가운데 숫자 세기 (사용자 결정 2026-11-30 — reaviz 대조 7차 3번 `Count`).
 *
 * - 진입 animation 이 켜져 있으면 최솟값에서 값까지 같은 숫자 형식으로 세어 올리고 마지막 글자로 끝난다
 * - animation 이 꺼져 있으면 처음부터 마지막 글자
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { createChartInitialProps } from "@composition/rendering";
import { Chart } from "../Chart";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

function mount(animate: boolean) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...createChartInitialProps("gauge")}
      metric="value"
      data={[{ value: 73 }]}
      isAnimationActive={animate}
      animationBegin={0}
      animationDuration={800}
      style={{ width: 360, height: 260 }}
    />,
  );
}

const valueText = () =>
  host.querySelector<SVGTextElement>("text[data-chart-count-to]");

it("animation 이 켜져 있으면 세어 올린 뒤 마지막 글자로 끝난다", async () => {
  mount(true);
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  const to = Number(valueText()!.getAttribute("data-chart-count-to"));
  expect(to).toBeGreaterThan(0);
  // 세는 중 — 마지막 값보다 작은 수가 보인다.
  const seen: number[] = [];
  await vi.waitFor(
    () => {
      seen.push(Number(valueText()!.textContent?.replace(/[^\d.-]/g, "")));
      expect(seen.some((v) => v < to)).toBe(true);
    },
    { interval: 16, timeout: 1000 },
  );
  // 끝 — 마지막 값 그대로.
  await vi.waitFor(() => expect(valueText()!.textContent).toBe(String(to)), {
    timeout: 2000,
  });
  // 세는 동안의 값은 올라가기만 한다.
  const counted = seen.filter((v) => Number.isFinite(v));
  expect(counted).toEqual([...counted].sort((a, b) => a - b));
});

it("animation 이 꺼져 있으면 처음부터 마지막 글자", async () => {
  mount(false);
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  const to = valueText()!.getAttribute("data-chart-count-to");
  expect(valueText()!.textContent).toBe(to);
  await new Promise((r) => setTimeout(r, 100));
  expect(valueText()!.textContent).toBe(to);
});

function render(props: { animate: boolean; value: number }) {
  root.render(
    <Chart
      {...createChartInitialProps("gauge")}
      metric="value"
      data={[{ value: props.value }]}
      isAnimationActive={props.animate}
      animationBegin={0}
      animationDuration={3000}
      style={{ width: 360, height: 260 }}
    />,
  );
}

it("세는 중 animation 을 끄면 바로 마지막 글자로 멈추고 다시 움직이지 않는다 (Codex 판독)", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render({ animate: true, value: 73 });
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  await vi.waitFor(
    () => expect(Number(valueText()!.textContent)).toBeLessThan(73),
    { interval: 16 },
  );
  render({ animate: false, value: 73 });
  await vi.waitFor(() => expect(valueText()!.textContent).toBe("73"), {
    timeout: 300,
  });
  const seen: string[] = [];
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, 50));
    seen.push(valueText()!.textContent ?? "");
  }
  expect(new Set(seen)).toEqual(new Set(["73"]));
});

it("세는 중 값이 바뀌면 새 값으로 끝난다 — 처음 본 옛 숫자로 돌아가지 않는다 (Codex 판독)", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render({ animate: true, value: 73 });
  await vi.waitFor(() => expect(valueText()).toBeTruthy());
  await vi.waitFor(
    () => expect(Number(valueText()!.textContent)).toBeLessThan(73),
    { interval: 16 },
  );
  render({ animate: true, value: 41 });
  await vi.waitFor(() => expect(valueText()!.textContent).toBe("41"), {
    timeout: 5000,
  });
  await new Promise((r) => setTimeout(r, 300));
  expect(valueText()!.textContent).toBe("41");
});
