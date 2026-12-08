import { describe, expect, it } from "vitest";
import { buildThemeColors, TONE_PRESET_HUES } from "../runtime/ladderGenerate";
import type { AppliedThemePalette } from "../document/types";
import { contrastRatio } from "../runtime/accentContrast";
import { hexToOklch } from "../runtime/oklchToHex";

// 실제 Themes 패널의 Blue + Neutral 추천. 색상각이 비슷한 One Material도 포함한다.
const PALETTES = [
  ["#3660f0", "#0069a8", "#51a2ff", "#8e51ff", "#372aac"],
  ["#3660f0", "#51a2ff", "#d08700", "#894b00", "#193cb8"],
  ["#3660f0", "#1447e6", "#ff6900", "#5ea500", "#7e2a0c"],
  ["#3660f0", "#372aac", "#1447e6", "#7c86ff", "#a3b3ff"],
] as const satisfies readonly AppliedThemePalette["colors"][];

function distance(first: string, second: string): number {
  const lab = (hex: string) => {
    const { l, c, h } = hexToOklch(hex)!;
    const rad = (h * Math.PI) / 180;
    return [l, c * Math.cos(rad), c * Math.sin(rad)] as const;
  };
  const [l, a, b] = lab(first);
  const [l2, a2, b2] = lab(second);
  return Math.hypot(l - l2, a - a2, b - b2);
}

describe("선택한 팔레트의 컴포넌트 역할", () => {
  it.each(["light", "dark"] as const)(
    "%s 기본 Button · 입력 테두리 · Picker · 선택 상태에서 구별된다",
    (mode) => {
      const seed = buildThemeColors({})[mode];
      const palettes = PALETTES.map(
        (palette) => buildThemeColors({ palette })[mode],
      );
      const controls = [
        "neutral-fill",
        "neutral-outline",
        "neutral-surface",
        "picker-background",
        "selection-accent",
      ];
      for (const colors of palettes) {
        for (const key of controls)
          expect(
            distance(colors[key]!, seed[key]!),
            [key, colors[key], seed[key]].join(" "),
          ).toBeGreaterThan(0.04);
        for (const key of [
          "page-background",
          "base",
          "layer-1",
          "layer-2",
          "popover-background",
          "neutral",
          "neutral-content",
          "positive",
          "negative",
          "notice",
          "disabled",
          "border-disabled",
          "accent-fill",
          "focus-ring",
        ])
          expect(colors[key], key).toBe(seed[key]);
      }
      for (const [index, left] of palettes.entries()) {
        for (const right of palettes.slice(index + 1)) {
          expect(
            distance(left["neutral-fill"]!, right["neutral-fill"]!),
          ).toBeGreaterThan(0.045);
          for (const key of controls)
            expect(
              distance(left[key]!, right[key]!),
              [key, index, left[key], right[key]].join(" "),
            ).toBeGreaterThan(0.015);
        }
      }
    },
  );

  it("모드 · Tone별 생성에서 기존 글자 대비를 유지하고 테두리와 선택 표식이 식별된다", () => {
    const textPairs = [
      ["neutral-content", "neutral-surface"],
      ["neutral-content-hover", "neutral-surface-hover"],
      ["accent-content-hover", "neutral-surface"],
      ["negative-hover", "neutral-surface"],
      ["picker-content", "picker-background"],
      ["picker-content-hover", "picker-background-hover"],
      ["neutral", "accent-subtle"],
      ["accent-content", "accent-subtle"],
    ] as const;
    for (const tone of [
      undefined,
      TONE_PRESET_HUES.slate,
      TONE_PRESET_HUES.stone,
    ]) {
      for (const palette of PALETTES) {
        const resolved = buildThemeColors({ tone, palette });
        for (const mode of ["light", "dark"] as const) {
          const colors = resolved[mode];
          for (const [text, background] of textPairs) {
            expect(
              contrastRatio(colors[text]!, colors[background]!),
              `${mode} ${text} / ${background}`,
            ).toBeGreaterThanOrEqual(4.5);
          }
          for (const key of [
            "neutral-fill",
            "neutral-fill-hover",
            "neutral-fill-pressed",
          ])
            expect(
              contrastRatio(colors[key]!, colors["on-neutral"]!),
            ).toBeGreaterThanOrEqual(4.5);
          for (const key of [
            "neutral-outline",
            "neutral-outline-hover",
            "selection-accent",
            "selection-accent-hover",
          ])
            expect(
              contrastRatio(colors[key]!, colors["layer-1"]!),
              key,
            ).toBeGreaterThanOrEqual(3);
          for (const key of ["selection-accent", "selection-accent-hover"])
            expect(
              contrastRatio(colors[key]!, colors["on-accent"]!),
              key,
            ).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});
