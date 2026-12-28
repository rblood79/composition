/**
 * ADR-352 G7 — 표의 칸 안 차트의 키보드. 칸 안의 방향키는 RAC 표가 갖는다 (칸 안의 초점 자리 → 다음 칸): 차트는 그림 상자
 * 하나만 자리로 내고, 방향키로 점을 옮길 수 없으므로 초점만으로 값을 말한다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
} from "react-aria-components";
import { Chart } from "../Chart";
import { CHART_DEFAULT_PROPS } from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
});

const ROWS = Array.from({ length: 8 }, (_, i) => ({
  id: `r${i}`,
  day: `2026-03-0${i + 1}`,
  value: 10 + i * 3,
}));
async function mount(own: Record<string, unknown>) {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  root.render(
    <>
      <button type="button">before</button>
      <Table aria-label="Plans">
        <TableHeader>
          <Column isRowHeader>Plan</Column>
          <Column>Trend</Column>
          <Column>End</Column>
        </TableHeader>
        <TableBody>
          {["p1", "p2"].map((id) => (
            <Row key={id} id={id}>
              <Cell>{id}</Cell>
              <Cell>
                <Chart
                  {...(CHART_DEFAULT_PROPS as object)}
                  {...({
                    dimension: "day",
                    metric: "value",
                    color: "",
                    showTooltip: true,
                    isAnimationActive: false,
                    showLegend: false,
                    ...own,
                  } as object)}
                  data={ROWS}
                  style={{ width: 160, height: 40 } as object}
                />
              </Cell>
              <Cell>end</Cell>
            </Row>
          ))}
        </TableBody>
      </Table>
    </>,
  );
  await vi.waitFor(
    () =>
      expect(host!.querySelectorAll("[data-chart-targets]")).toHaveLength(2),
    { timeout: 8000 },
  );
  await vi.waitFor(() =>
    expect(host!.querySelector(".recharts-wrapper")).toBeTruthy(),
  );
  host.querySelector("button")!.focus();
}
const at = () => {
  const el = document.activeElement!;
  return el.matches("[data-chart-targets]")
    ? "chart"
    : (el.getAttribute("role") ?? el.tagName);
};
const tips = () =>
  [...host!.querySelectorAll(".react-aria-Chart-tooltip")].map((el) =>
    el.textContent!.trim(),
  );

describe.each([
  ["sparkline", { chartType: "sparkline" }],
  ["line", { chartType: "line" }],
])("칸 안 차트의 키보드 — %s", (_, own) => {
  it("방향키 한 번에 그림 상자로, 다시 한 번에 다음 칸으로 — 초점에서 툴팁이 값을 말한다", async () => {
    await mount(own);
    await userEvent.keyboard("{Tab}");
    expect(at()).toBe("row");
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    await vi.waitFor(() => expect(at()).toBe("chart"));
    await vi.waitFor(() => expect(tips()).toHaveLength(1));
    expect(tips()[0]).toMatch(/\d/);
    await userEvent.keyboard("{ArrowRight}");
    expect(at()).toBe("gridcell");
    expect(document.activeElement!.textContent).toBe("end");
    await vi.waitFor(() => expect(tips()).toHaveLength(0));
    await userEvent.keyboard("{ArrowLeft}");
    await vi.waitFor(() => expect(at()).toBe("chart"));
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(at()).toBe("chart"));
    expect(document.activeElement!.closest("[role=row]")!.textContent).toMatch(
      /^p2/,
    );
  });
});
