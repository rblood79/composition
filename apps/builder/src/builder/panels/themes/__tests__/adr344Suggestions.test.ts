/**
 * ADR-344 G3 — 실제 패널의 추천 (`suggestedPalettes`) 을 `adaptive-v1` 90조합 (10색 × 9 Tone) 마다 만들어 적용한다.
 * 팔레트는 채움 (`accent-fill` · hover · 전경) 을 가리지 않고, 적용 전후로 새 대비 미달 경고가 생기지 않는다.
 * (패널의 입력은 견본 = 원색 HEX, Tone = 그 Tone 사다리의 500 단 — `ThemesPanel.tsx`.)
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createThemeDefinition } from "../../../../../../../packages/shared/src/theme/themesCollection";
import { NEUTRAL_PRESETS } from "../../../../../../../packages/shared/src/catalog/document/types";
import { contrastRatio } from "../../../../../../../packages/shared/src/catalog/runtime/accentContrast";
import { adaptiveAccentHex } from "../../../../../../../packages/shared/src/catalog/runtime/accentPresets";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../../../../../../packages/shared/src/catalog/runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import {
  loadThemeLadders,
  themeLadderModule,
} from "../../../../../../../packages/shared/src/catalog/runtime/themeLadders";
import { SPECTRUM_DEFAULT_LADDERS } from "@composition/rendering";
import type { AppliedThemePalette } from "@composition/shared";
import { suggestedPalettes } from "../suggestedPalettes";

const TINTS = [
  "red",
  "orange",
  "yellow",
  "green",
  "turquoise",
  "cyan",
  "blue",
  "indigo",
  "purple",
  "pink",
] as const;
const BACKGROUNDS = [
  "page-background",
  "base",
  "layer-1",
  "layer-2",
  "elevated",
] as const;

function resolve(tint: string, neutral: string, palette?: AppliedThemePalette) {
  const t = createThemeDefinition("adr344-suggest", "suggest");
  t.preset = {
    ...t.preset,
    tint,
    neutral,
    colorModel: "adaptive-v1",
    ...(palette && { suggestedPalette: palette }),
  } as typeof t.preset;
  return resolveThemeSnapshot(t, {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
  });
}

beforeAll(async () => {
  await loadThemeLadders();
});

describe("ADR-344 G3 — 패널의 추천 4종을 적용해도 채움 · 대비가 유지된다", () => {
  for (const tint of TINTS)
    for (const neutral of NEUTRAL_PRESETS)
      it(`${tint}/${neutral}`, () => {
        const ladder =
          neutral === "neutral"
            ? SPECTRUM_DEFAULT_LADDERS.tone.light
            : themeLadderModule()!.toneLadder(neutral, "light");
        const tone = ladder[500]!;
        const plain = resolve(tint, neutral);
        const palettes = suggestedPalettes(adaptiveAccentHex(tint), tone);
        expect(palettes).toHaveLength(4);
        for (const palette of palettes) {
          const withPalette = resolve(tint, neutral, palette);
          // 추천 팔레트가 새 경고를 만들지 않는다
          expect(withPalette.warnings, palette.name).toEqual(plain.warnings);
          for (const mode of ["light", "dark"] as const) {
            const now = withPalette.colors[mode];
            // 채움 · hover · 전경은 팔레트와 무관하다
            for (const role of [
              "accent-fill",
              "accent-fill-hover",
              "on-accent-fill",
            ])
              expect(now[role], `${palette.name} ${mode} ${role}`).toBe(
                plain.colors[mode][role],
              );
            for (const bg of BACKGROUNDS)
              expect(
                contrastRatio(now["accent-fill"]!, now[bg]!),
                `${palette.name} ${mode} fill/${bg}`,
              ).toBeGreaterThanOrEqual(3);
            expect(
              contrastRatio(now["accent-fill"]!, now["on-accent-fill"]!),
            ).toBeGreaterThanOrEqual(4.5);
            expect(
              contrastRatio(now["accent-fill-hover"]!, now["on-accent-fill"]!),
            ).toBeGreaterThanOrEqual(4.5);
            // 선택 표식은 팔레트 3번째 색에서 출발해도 인접 배경과 3 이상
            for (const bg of ["base", "layer-1", "layer-2"])
              expect(
                contrastRatio(now["selection-accent"]!, now[bg]!),
                `${palette.name} ${mode} selection/${bg}`,
              ).toBeGreaterThanOrEqual(3);
            // 어떤 역할도 NaN · 비 HEX 로 새지 않는다
            for (const [role, value] of Object.entries(now))
              if (typeof value === "string" && value.startsWith("#"))
                expect(value, `${palette.name} ${mode} ${role}`).toMatch(
                  /^#[0-9a-f]{6}([0-9a-f]{2})?$/i,
                );
          }
        }
      });
});
