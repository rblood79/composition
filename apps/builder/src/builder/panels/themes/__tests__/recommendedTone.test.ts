import { describe, expect, it } from "vitest";
import { TONE_PRESET_HUES } from "../../../../../../../packages/shared/src/catalog/runtime/ladderGenerate";
import { hexToOklch } from "../../../../utils/theme/oklchToHex";
import { TINT_PRESETS } from "../../../../utils/theme/tintToSkiaColors";
import { recommendTone } from "../recommendedTone";

describe("Accent의 추천 Tone", () => {
  it.each([
    ["blue", "gray"],
    ["orange", "stone"],
    ["turquoise", "mist"],
  ] as const)("%s의 색상각과 가장 가까운 %s를 추천한다", (tint, tone) => {
    expect(recommendTone(TINT_PRESETS[tint], TONE_PRESET_HUES)).toBe(tone);
  });

  it.each(["#000000", "#ffffff", "#78797a"])(
    "무채색에 가까운 사용자 Accent %s에는 Neutral을 추천한다",
    (hex) => {
      expect(recommendTone(hexToOklch(hex)!, TONE_PRESET_HUES)).toBe("neutral");
    },
  );

  it("0도를 넘나드는 색상각도 가까운 Tone을 찾는다", () => {
    const hues = { ...TONE_PRESET_HUES, stone: { h: 1, c: 0.01 } };
    expect(recommendTone({ h: 359, c: 0.2 }, hues)).toBe("stone");
  });
});
