import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import "../styles/generated/ToggleButton.css";
import "../styles/generated/Chart.css";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root.unmount();
  host.remove();
});
function draw(
  legendToggle: boolean,
  count = 8,
  chartType: "bar" | "stream" = "bar",
) {
  host = document.createElement("div");
  host.style.setProperty("--catalog-token-size-height-M", "32px");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      chartType={chartType}
      dimension="category"
      metric="value"
      color="series"
      showLegend
      legendPosition="bottom"
      legendToggle={legendToggle}
      isAnimationActive={false}
      data={Array.from({ length: count }, (_, i) => ({
        category: "Jan",
        series: "Department " + i,
        value: i + 1,
      }))}
      style={{ width: 320, height: 180 }}
    />,
  );
}

const button = (label: string) =>
  document.querySelector<HTMLButtonElement>(
    'button[aria-label="' + label + '"]',
  );
const overflow = () =>
  host.querySelector<HTMLButtonElement>("[data-chart-legend-more]");

it("스타일 기본 최소 크기와 관계없이 투명 버튼은 범례에만 겹친다", async () => {
  draw(true, 2);
  await vi.waitFor(() => expect(button("Department 0")).toBeTruthy());
  const b = button("Department 0")!.getBoundingClientRect();
  const hit = host
    .querySelector("[data-chart-legend-hit]")!
    .getBoundingClientRect();
  expect(b.height).toBeCloseTo(hit.height, 1);
  expect(b.width).toBeCloseTo(hit.width, 1);
  expect(b.y).toBeCloseTo(hit.y, 1);
});

it("잘린 위치에 버튼이 없고 더보기에서 키보드로 숨김과 복귀가 가능하다", async () => {
  draw(true);
  await vi.waitFor(() => expect(button("Department 0")).toBeTruthy());
  const bounds = host
    .querySelector(".react-aria-Chart")!
    .getBoundingClientRect();
  for (const el of host.querySelectorAll("button, [data-chart-legend-hit]"))
    expect(el.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      bounds.bottom,
    );
  expect(button("Department 7")).toBeNull();
  expect(
    [...host.querySelectorAll("svg text")].map((t) => t.textContent),
  ).toContain("+4");
  const more = overflow()!;
  more.focus();
  await userEvent.keyboard("{Enter}");
  await vi.waitFor(() => expect(button("Department 7")).toBeTruthy());
  const last = button("Department 7")!;
  last.focus();
  await userEvent.keyboard(" ");
  await vi.waitFor(() =>
    expect(last.getAttribute("aria-pressed")).toBe("false"),
  );
  await userEvent.keyboard(" ");
  await vi.waitFor(() =>
    expect(last.getAttribute("aria-pressed")).toBe("true"),
  );
  await userEvent.keyboard("{Escape}");
  await vi.waitFor(() => expect(document.activeElement).toBe(more));
  expect(button("Department 7")).toBeNull();
});

it.each(["bar", "stream"] as const)(
  "%s — 토글을 사용하지 않아도 나머지 항목 이름을 읽을 수 있다",
  async (type) => {
    draw(false, 8, type);
    await vi.waitFor(() => expect(overflow()).toBeTruthy(), { timeout: 4000 });
    await userEvent.click(overflow()!);
    await vi.waitFor(() =>
      expect(document.querySelector("[role=dialog]")?.textContent).toContain(
        "Department 7",
      ),
    );
    expect(button("Department 7")).toBeNull();
  },
);
