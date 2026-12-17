/**
 * Chart 팔레트의 색은 서로 구분된다 — 기본 테마의 두 모드에서 팔레트마다 모든 쌍의 OKLab 거리 (사용자 보고
 * 2026-12-10: Mono 5 · 6 번이 light 에서 같은 `#505050` 였다). Tone 을 바꿔도 같은 색이 되지 않는다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_CATEGORICAL_COUNT,
  resolveChartPalette,
} from "@composition/rendering";
import { resolveComponentRule } from "../index";
import { buildThemeColors, TONE_PRESET_HUES } from "../runtime/ladderGenerate";
import { hexToOklch } from "../runtime/oklchToHex";

const lab = (hex: string) => {
  const { l, c, h } = hexToOklch(hex)!;
  const rad = (h * Math.PI) / 180;
  return [l, c * Math.cos(rad), c * Math.sin(rad)] as const;
};
const distance = (a: string, b: string) => {
  const [x, y] = [lab(a), lab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const themes = [
  ["default", buildThemeColors({})],
  ...Object.entries(TONE_PRESET_HUES).map(([name, tone]) => [
    name,
    buildThemeColors({ tone }),
  ]),
] as [string, ReturnType<typeof buildThemeColors>][];

describe.each(themes)("chart palettes — %s", (_name, theme) => {
  it.each([
    ["categorical", "light"],
    ["categorical", "dark"],
    ["mono", "light"],
    ["mono", "dark"],
  ] as const)("%s · %s — every two colors differ", (palette, mode) => {
    const hexes = resolveChartPalette(
      resolveComponentRule("Chart")?.chart,
      palette,
    ).map((token) => theme[mode][token.slice("{color.".length, -1)]!);
    const close = hexes.flatMap((a, i) =>
      hexes
        .slice(i + 1)
        .flatMap((b, k) =>
          distance(a, b) < 0.045 ? [`${i + 1} ${a} · ${i + k + 2} ${b}`] : [],
        ),
    );
    expect(hexes).toHaveLength(
      palette === "categorical" ? CHART_CATEGORICAL_COUNT : 12,
    );
    expect(close).toEqual([]);
  });
});
