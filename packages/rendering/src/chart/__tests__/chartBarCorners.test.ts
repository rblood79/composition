import { describe, expect, it } from "vitest";
import { barRectPath, chartBarStyle } from "../marks/bar";

describe("막대 모서리 4방향", () => {
  it("네 방향 값이 없으면 barRadius 하나", () => {
    expect(chartBarStyle({ barRadius: 6 })).toMatchObject({
      radius: 6,
      corners: 6,
    });
  });

  it("있는 방향만 barRadius 를 이긴다 · radius 는 가장 큰 값", () => {
    expect(
      chartBarStyle({
        barRadius: 2,
        barRadiusTopLeft: 8,
        barRadiusTopRight: 0,
      }),
    ).toMatchObject({
      radius: 8,
      corners: { tl: 8, tr: 0, br: 2, bl: 2 },
    });
  });

  it("위 두 모서리만 둥근 상자 — 호 둘, 음수 높이도 같은 상자", () => {
    const corners = { tl: 4, tr: 4, br: 0, bl: 0 };
    const d = barRectPath(10, 20, 30, 40, corners);
    expect(d.match(/A/g)).toHaveLength(2);
    expect(barRectPath(10, 60, 30, -40, corners)).toBe(d);
  });
});
