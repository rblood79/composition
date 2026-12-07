import { TAILWIND_PALETTE } from "@composition/rendering";
import { describe, expect, it } from "vitest";
import { hexToOklch } from "../../../../utils/theme/oklchToHex";
import { suggestedPalettes } from "../suggestedPalettes";

const catalog = new Set<string>(
  Object.values(TAILWIND_PALETTE).flatMap(Object.values),
);

describe("Suggested palettes", () => {
  it("첫 칸의 Accent를 유지하고 각 조화에 맞는 서로 다른 카탈로그 색 4개를 채운다", () => {
    const accent = "#236AD4";
    const tone = "#878787";
    const palettes = suggestedPalettes(accent, tone);
    expect(palettes.map(({ name }) => name)).toEqual([
      "Neighboring",
      "Counterpoint",
      "Split Signal",
      "One Material",
    ]);
    expect(
      new Set(palettes.map(({ colors }) => colors.slice(1).join())),
    ).toHaveLength(4);
    for (const { colors } of palettes) {
      expect(colors).toHaveLength(5);
      expect(colors[0]).toBe(accent);
      expect(new Set(colors.map((hex) => hex.toLowerCase()))).toHaveLength(5);
      expect(colors.slice(1).every((hex) => catalog.has(hex))).toBe(true);
    }

    const baseHue = hexToOklch(accent)!.h;
    const rotation = (hex: string) => {
      const angle = (hexToOklch(hex)!.h - baseHue + 360) % 360;
      return angle > 180 ? angle - 360 : angle;
    };
    const [neighbors, opposites, split, tonal] = palettes.map(({ colors }) =>
      colors.slice(1).map(rotation),
    );
    expect(neighbors![0]).toBeLessThan(-10);
    expect(neighbors![2]).toBeGreaterThan(10);
    expect(opposites!.slice(1, 3).every((h) => Math.abs(h) > 150)).toBe(true);
    expect(split![1]).toBeGreaterThan(100);
    expect(split![2]).toBeLessThan(-100);
    expect(tonal!.every((h) => Math.abs(h) < 25)).toBe(true);
  });

  it("같은 무채색을 양쪽에 고르면 Accent는 한 번만 나오고 추천은 무채색 근처에 머문다", () => {
    for (const { colors } of suggestedPalettes("#737373", "#737373")) {
      expect(colors[0]).toBe("#737373");
      expect(new Set(colors)).toHaveLength(5);
      expect(colors.slice(1).every((hex) => hexToOklch(hex)!.c < 0.04)).toBe(
        true,
      );
    }
  });

  it.each(["#fff", "#3660f0"])(
    "%s에서 Tone을 바꾸면 추천색에 반영한다",
    (accent) => {
      const fromTone = (tone: string) =>
        suggestedPalettes(accent, tone).map(({ colors }) => colors.slice(1));
      expect(fromTone("#67787C")).not.toEqual(fromTone("#7c6d67"));
    },
  );
});
