import { describe, expect, it } from "vitest";
import { BUILTIN_FONT_FACES } from "@composition/rendering";
import { DEFAULT_FONT_OPTIONS, getFontWeightOptions } from "../customFonts";

const ALL = ["100", "200", "300", "400", "500", "600", "700", "800", "900"];
const weights = (
  family: string,
  faces: { family: string; weight?: string }[] = [],
) =>
  getFontWeightOptions(family, faces)
    .map((option) => option.value)
    .filter((value) => value !== "reset");

/** 굵기 목록 = 그 서체의 face 가 가진 굵기 (이름 목록이 따로 있으면 새 서체가 빠진다). */
describe("getFontWeightOptions", () => {
  it.each(BUILTIN_FONT_FACES.map((face) => face.family))(
    "%s (가변 서체) 는 100 ~ 900",
    (family) => expect(weights(family)).toEqual(ALL),
  );

  it("고를 수 있는 서체에 다른 서버의 서체가 없다 (ADR-356 사용자 결정 2)", () => {
    expect(DEFAULT_FONT_OPTIONS.map((option) => option.label)).toEqual([
      "Reset",
      "Pretendard",
      "Inter",
      "System Sans",
      "Monospace",
    ]);
  });

  it("코드 서체는 Regular 하나 — 굵게를 고를 수 없다", () => {
    expect(weights("Monoplex KR")).toEqual(["400"]);
    expect(weights('"Monoplex KR", monospace')).toEqual(["400"]);
  });

  it("font-family 목록이면 첫 서체의 굵기", () => {
    expect(weights('"Inter", Arial, sans-serif')).toEqual(ALL);
  });

  it("올린 서체 — face 별 굵기 · 가변 범위 · 굵기 이름", () => {
    const of = (...list: (string | undefined)[]) =>
      weights(
        "Mine",
        list.map((weight) => ({ family: "Mine", weight })),
      );
    expect(of("700", undefined)).toEqual(["400", "700"]);
    expect(of("300 600")).toEqual(["300", "400", "500", "600"]);
    expect(of("bold")).toEqual(["700"]);
  });

  it("face 를 모르는 서체는 400", () => {
    expect(weights("Unknown")).toEqual(["400"]);
  });
});
