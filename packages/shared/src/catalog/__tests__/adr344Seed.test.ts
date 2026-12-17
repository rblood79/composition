/**
 * ADR-344 — 기본 조합의 seed 는 생성기 출력과 같고 (역할 · 두 축 사다리 · 전경 전체), 생성 모듈 없이 완결한다.
 * 이 파일은 `loadThemeLadders` 를 부르기 전의 상태를 먼저 본다 — 파일 안 순서가 의미를 가진다.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
import { ADAPTIVE_DEFAULT_SEED } from "../runtime/adaptiveDefaultSeed.generated";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { buildThemeColors } from "../runtime/ladderGenerate";
import { hexToOklch } from "../runtime/oklchToHex";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import {
  THEME_LADDERS_PENDING,
  loadThemeLadders,
  themeLadderModule,
} from "../runtime/themeLadders";

function snap(tokens: Record<string, unknown> = {}, preset = {}) {
  const t = createThemeDefinition(
    "adr344-seed",
    "seed",
    undefined,
    tokens as never,
  );
  t.preset = {
    ...t.preset,
    tint: "blue",
    neutral: "neutral",
    colorModel: "adaptive-v1",
    ...preset,
  } as typeof t.preset;
  return resolveThemeSnapshot(t, {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
  });
}

describe("ADR-344 기본 조합 seed", () => {
  it("생성 모듈을 부르기 전에도 완결한다 — 대기 경고 없음 · 최종 전경 포함", () => {
    expect(themeLadderModule()).toBeUndefined();
    const s = snap();
    expect(s.warnings).not.toContain(THEME_LADDERS_PENDING);
    expect(s.warnings).toEqual([]);
    expect({
      light: s.colors.light["on-accent-fill"],
      dark: s.colors.dark["on-accent-fill"],
    }).toEqual(ADAPTIVE_DEFAULT_SEED.adaptive!.onAccentFill);
    // 두 축 사다리가 Spectrum 이 아니라 새 원색의 생성 사다리다 (Light --tint-900 이 Spectrum 의 #3b63fb 가 아니다)
    const tint900 = s.cssVars.find(
      (v) => v.name === "--tint-900" && !v.isDark,
    )!.value;
    expect(tint900).toBe(ADAPTIVE_DEFAULT_SEED.ladders.accent.light[900]);
    expect(tint900.toLowerCase()).not.toBe("#3b63fb");
  });

  it("seed 는 생성기 출력과 같다 (역할 · 사다리 · 전경)", () => {
    const origin = ADAPTIVE_ACCENT_V1.blue.toLowerCase();
    const { c, h } = hexToOklch(origin)!;
    expect(
      buildThemeColors({ accent: { c, h }, adaptive: { origin } }),
    ).toEqual(ADAPTIVE_DEFAULT_SEED);
  });

  it("seed 경로와 생성 경로의 cssVars · 색 맵이 전체가 같다", async () => {
    const seeded = snap();
    await loadThemeLadders();
    // 같은 원색 HEX 를 사용자 색으로 — 색 델타가 있어 생성 모듈로 계산한다
    const generated = snap({
      "color.accent": {
        type: "color",
        value: ADAPTIVE_ACCENT_V1.blue,
        source: "user-defined",
      },
    });
    expect(generated.cssVars).toEqual(seeded.cssVars);
    expect(generated.colors).toEqual(seeded.colors);
  });

  it("첫 화면 모듈은 생성 모듈 (탐색 · 사다리 생성) 을 값으로 import 하지 않는다", () => {
    const dir = new URL("../runtime/", import.meta.url);
    for (const file of [
      "resolveThemeSnapshot.ts",
      "themeLadders.ts",
      "accentPresets.ts",
      "adaptiveDefaultSeed.generated.ts",
    ]) {
      const text = readFileSync(new URL(file, dir), "utf8");
      for (const lazy of ["adaptiveAccent", "ladderGenerate", "paletteRoles"])
        expect(
          new RegExp(`^import (?!type)[^;]*from "\\./${lazy}"`, "m").test(text),
          `${file} → ${lazy}`,
        ).toBe(false);
    }
  });
});
