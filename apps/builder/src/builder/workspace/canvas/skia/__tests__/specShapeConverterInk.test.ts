// @vitest-environment node

import { describe, expect, it } from "vitest";

import { specShapesToSkia } from "../specShapeConverter";

/**
 * 2026-11-30 판독 — Chart 칸 안 이름표는 칸 칠 (`inkOn`) 의 **해석된 색** 에서 검정 · 흰색 중 WCAG 대비가 큰 쪽을
 * 그린다 (`chartInkIsWhite` — DOM 은 같은 식의 CSS 상대 색). 칠이 테마 (사용자 토큰) 로 바뀌어도 같은 해석을
 * 거치므로 따라간다. `fill` 은 무시된다.
 */
const textFill = (
  inkOn: string | undefined,
  inkBase?: string,
  inkAlpha?: number,
) =>
  Array.from(
    specShapesToSkia(
      [
        {
          id: "t",
          type: "text",
          text: "Cell",
          x: 0,
          y: 0,
          fill: "#ff0000",
          fontSize: 12,
          fontFamily: "Pretendard",
          ...(inkOn ? { inkOn } : {}),
          ...(inkBase ? { inkBase } : {}),
          ...(inkAlpha !== undefined ? { inkAlpha } : {}),
        },
      ],
      "light",
      100,
      20,
    ).children?.[0]?.text?.color ?? [],
  );

describe("specShapesToSkia — 칠 위 글자 (inkOn)", () => {
  it("진한 칠 위 흰색 · 밝은 칠 위 검정 · 경계 회색 양쪽", () => {
    expect(textFill("#1532ad")).toEqual([1, 1, 1, 1]);
    expect(textFill("#f4f4f4")).toEqual([0, 0, 0, 1]);
    // 휘도 경계 (≈ 0.179) 근처 — #767676 (0.181) 은 검정, #757575 (0.178) 는 흰색.
    expect(textFill("#767676")).toEqual([0, 0, 0, 1]);
    expect(textFill("#757575")).toEqual([1, 1, 1, 1]);
  });
  // 2026-11-30 판독 — 반투명 칠은 바탕 (`inkBase` — Chart 상자 바탕) 과 합성한 색으로 판정한다.
  it("반투명 칠은 바탕과 합성 — 흰 바탕 위 10 % 검정 = 밝음 → 검정, 검정 바탕 위 10 % 흰색 = 어두움 → 흰색", () => {
    expect(textFill("#0000001a", "#ffffff")).toEqual([0, 0, 0, 1]);
    expect(textFill("#ffffff1a", "#000000")).toEqual([1, 1, 1, 1]);
    // 바탕이 없으면 흰 바탕으로 본다.
    expect(textFill("#0000001a")).toEqual([0, 0, 0, 1]);
  });
  // 2026-12-01 — gradient 로 옅어진 칠 (funnel 깔때기 열 글자) 은 그 자리 불투명도를 곱해 합성한다 (DOM 과 같은 식).
  it("inkAlpha — 진한 칠도 0.5 로 옅어진 자리면 흰 바탕 위 밝음 → 검정", () => {
    expect(textFill("#3c3c3c", "#ffffff")).toEqual([1, 1, 1, 1]);
    expect(textFill("#3c3c3c", "#ffffff", 0.5)).toEqual([0, 0, 0, 1]);
  });
  it("inkOn 이 없으면 fill 그대로", () => {
    expect(textFill(undefined)).toEqual([1, 0, 0, 1]);
  });
});
