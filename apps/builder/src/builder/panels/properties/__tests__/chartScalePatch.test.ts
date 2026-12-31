import { describe, expect, it } from "vitest";
import { chartScalePatch } from "../chartScalePatch";

// ADR-352 — 새 Scatter (날짜 X) 에서 「숫자」 를 고르면 「No data」 였다: 고를 수 있는 것은 그릴 X 열이 있을 때뿐이다.
describe("chartScalePatch — 산점도의 범주 간격", () => {
  const dated = [{ category: "2026-05-04", value: 12, series: "A" }];
  const scatter = { chartType: "scatter", dimensionScale: "time" };

  it("숫자 X 로 옮길 열이 없으면 「숫자」 는 고를 수 없다", () => {
    expect(chartScalePatch(scatter, "category", dated)).toBeUndefined();
  });

  it("Y · 크기 밖의 숫자 열이 있으면 X 를 그 열로 옮긴다", () => {
    const rows = [{ category: "2026-05-04", value: 12, size: 3, hours: 5 }];
    expect(chartScalePatch(scatter, "category", rows)).toEqual({
      dimensionScale: "category",
      dimension: "hours",
    });
  });

  it("시간으로 — X 가 날짜가 아니면 날짜 열로 옮기고, 날짜 열이 없어도 고를 수 있다 (입력 형식 칸)", () => {
    const numbers = { chartType: "scatter", dimension: "hours" };
    expect(
      chartScalePatch(numbers, "time", [
        { hours: 5, value: 1, day: "2026-05-04" },
      ]),
    ).toEqual({ dimensionScale: "time", dimension: "day" });
    expect(chartScalePatch(numbers, "time", [{ hours: 5, value: 1 }])).toEqual({
      dimensionScale: "time",
    });
  });

  // 판독 (2027-01-01, ADR-355) — 숨긴 숫자 · 식별자 · 감사 날짜로 X 를 옮겼다.
  it("자동으로 고르지 않는 열로는 옮기지 않는다", () => {
    const rows = [
      {
        day: "2026-05-04",
        inner: 1,
        badge: 7,
        amount: 3,
        madeAt: "2026-05-05",
      },
    ];
    const columns = [
      { key: "day", type: "date" as const, auto: 3 },
      { key: "inner", type: "number" as const, auto: "avoid" as const },
      { key: "badge", type: "number" as const, auto: "avoid" as const },
      { key: "amount", type: "number" as const, auto: 0 },
      { key: "madeAt", type: "date" as const, auto: "avoid" as const },
    ];
    const props = { ...scatter, dimension: "day", metric: "amount" };
    expect(chartScalePatch(props, "category", rows, columns)).toBeUndefined();
    expect(
      chartScalePatch(
        { chartType: "scatter", dimension: "amount", metric: "inner" },
        "time",
        rows,
        columns.filter((column) => column.key !== "day"),
      ),
    ).toEqual({ dimensionScale: "time" });
  });

  it("지금 X 를 읽을 수 있으면 X 는 두고, 행이 없거나 다른 종류면 스케일만 적는다", () => {
    expect(
      chartScalePatch({ chartType: "scatter" }, "category", [
        { category: "3", value: 1 },
      ]),
    ).toEqual({ dimensionScale: "category" });
    expect(chartScalePatch(scatter, "category", [])).toEqual({
      dimensionScale: "category",
    });
    expect(chartScalePatch({ chartType: "line" }, "category", dated)).toEqual({
      dimensionScale: "category",
    });
  });
});
