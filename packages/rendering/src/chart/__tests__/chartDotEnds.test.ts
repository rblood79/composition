import { describe, expect, it } from "vitest";
import { chartDotPosition, dotsAt } from "../marks/dots";

describe("점 자리 — 처음과 끝 둘 다", () => {
  it("line · area 는 ends 를 읽고, 다른 종류는 전부", () => {
    expect(chartDotPosition({ chartType: "line", dotPosition: "ends" })).toBe(
      "ends",
    );
    expect(chartDotPosition({ chartType: "radar", dotPosition: "ends" })).toBe(
      "all",
    );
  });

  it("첫 점과 끝 점 — 점이 하나면 한 번만", () => {
    expect(dotsAt([1, 2, 3, 4], "ends")).toEqual([1, 4]);
    expect(dotsAt([1], "ends")).toEqual([1]);
    expect(dotsAt([], "ends")).toEqual([]);
  });
});
