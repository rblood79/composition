// @vitest-environment node
/**
 * 차트 글자의 `baseline: "bottom"` — y 가 글자의 alphabetic baseline 이다 (DOM `dominant-baseline: alphabetic`,
 * `svgDecorations` BASELINE_MAP). Skia 변환기가 y 를 글자 위 끝으로 읽어 막대 · 점 위 값 라벨이 한 줄 아래 (점
 * 위) 에 그려졌다 (2026-11-29 live 대조). 줄 상자 가운데 (middle 과 같은 자리) 가 baseline 위 0.35em.
 */
import { describe, expect, it } from "vitest";
import { getLabelLineHeight, type Shape } from "@composition/rendering";
import { specShapesToSkia } from "./specShapeConverter";

const textAt = (
  baseline: "top" | "bottom" | "middle" | "hanging",
): Extract<Shape, { type: "text" }> => ({
  type: "text",
  x: 10,
  y: 50,
  text: "30",
  fontSize: 11,
  fontFamily: "Pretendard",
  fill: "#000000",
  align: "left",
  baseline,
});

const paddingTopOf = (shape: Shape): number =>
  specShapesToSkia([shape], "light", 200, 120).children![0].text!.paddingTop!;

describe("specShapesToSkia — 글자 baseline", () => {
  it("top 은 y 가 글자 줄 위 끝", () => {
    expect(paddingTopOf(textAt("top"))).toBe(50);
  });

  it("bottom 은 y 가 글자 baseline — 줄 상자 가운데가 y 위 0.35em", () => {
    expect(paddingTopOf(textAt("bottom"))).toBeCloseTo(
      50 - getLabelLineHeight(11) / 2 - 11 * 0.35,
      5,
    );
  });

  it("hanging 은 y 가 DOM hanging 기준선 — alphabetic baseline 이 y 아래 0.76em", () => {
    // 줄 상자 가운데는 alphabetic baseline 위 0.35em 이므로 y 아래 (0.76 − 0.35)em.
    expect(paddingTopOf(textAt("hanging"))).toBeCloseTo(
      50 + 11 * (0.76 - 0.35) - getLabelLineHeight(11) / 2,
      5,
    );
  });

  it("bottom 이 상자 위 끝보다 위로 가면 0 에 붙인다", () => {
    expect(paddingTopOf({ ...textAt("bottom"), y: 4 })).toBe(0);
  });
});
