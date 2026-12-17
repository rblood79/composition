/**
 * ADR-344 G2 — `adaptive-v1` 색 모델. 기대값은 breakdown §1 「전경색 선택의 결과」 표 (설계 때 코드와 독립으로
 * 잰 값) 에서 가져온다 — 생성기 출력으로 정답을 만들지 않는다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import { NEUTRAL_PRESETS } from "../document/types";
import { contrastRatio } from "../runtime/accentContrast";
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { hexToOklch } from "../runtime/oklchToHex";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { loadThemeLadders, themeNeedsLadders } from "../runtime/themeLadders";
import type { TokensSnapshot } from "../../types/catalog-style.types";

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
type Tint = (typeof TINTS)[number];
const BACKGROUNDS = [
  "page-background",
  "base",
  "layer-1",
  "layer-2",
  "elevated",
] as const;

/** 표의 「흑백 선택」 칸 — W 흰 글자 · B 검정 글자 (원색 유지), null = 보정. */
const EXPECTED: Record<
  Tint,
  { light: "W" | "B" | null; dark: "W" | "B" | null }
> = {
  red: { light: "W", dark: "W" },
  orange: { light: null, dark: "B" },
  yellow: { light: null, dark: "B" },
  green: { light: "B", dark: "B" },
  turquoise: { light: "B", dark: "B" },
  cyan: { light: "B", dark: "B" },
  blue: { light: "W", dark: "W" },
  indigo: { light: "W", dark: null },
  purple: { light: "W", dark: null },
  pink: { light: "W", dark: "W" },
};

const color = (value: string) => ({
  type: "color" as const,
  value,
  source: "user-defined" as const,
});

function snap(
  tint: string,
  neutral: string,
  tokens: TokensSnapshot = {},
  preset: Record<string, unknown> = {},
) {
  const t = createThemeDefinition("adr344-gen", "gen", undefined, tokens);
  t.preset = {
    ...t.preset,
    tint,
    neutral,
    colorModel: "adaptive-v1",
    ...preset,
  } as typeof t.preset;
  return resolveThemeSnapshot(t, {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
  });
}

function oklabDistance(a: string, b: string): number {
  const lab = (hex: string) => {
    const { l, c, h } = hexToOklch(hex)!;
    const r = (h * Math.PI) / 180;
    return [l, c * Math.cos(r), c * Math.sin(r)] as const;
  };
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

beforeAll(async () => {
  await loadThemeLadders();
});

describe("ADR-344 G2 — 기본 180 (10색 × 9 Tone × 2모드)", () => {
  for (const tint of TINTS)
    for (const neutral of NEUTRAL_PRESETS)
      it(`${tint}/${neutral}`, () => {
        const s = snap(tint, neutral);
        const origin = ADAPTIVE_ACCENT_V1[tint];
        for (const mode of ["light", "dark"] as const) {
          const roles = s.colors[mode];
          const fill = roles["accent-fill"]!;
          const hover = roles["accent-fill-hover"]!;
          const fg = s.colors[mode]["on-accent-fill"]!;
          const want = EXPECTED[tint][mode];
          // 표: 원색이 남는 칸은 정확히 이 칸들이다
          if (want) {
            expect(fill.toLowerCase()).toBe(origin.toLowerCase());
            expect(fg).toBe(want === "W" ? "#ffffff" : "#000000");
          } else {
            expect(fill.toLowerCase()).not.toBe(origin.toLowerCase());
          }
          // 모든 칸 — 제약 (unrounded)
          for (const bg of BACKGROUNDS)
            expect(contrastRatio(fill, roles[bg]!)).toBeGreaterThanOrEqual(3);
          expect(contrastRatio(fill, fg)).toBeGreaterThanOrEqual(4.5);
          expect(contrastRatio(hover, fg)).toBeGreaterThanOrEqual(4.5);
          expect(hover.toLowerCase()).not.toBe(fill.toLowerCase());
          expect(oklabDistance(fill, hover)).toBeGreaterThanOrEqual(0.02);
          for (const v of [fill, hover, fg])
            expect(v).toMatch(/^#[0-9a-f]{6}$/i);
        }
        expect(s.warnings.filter((w) => w.includes("ADR-344"))).toEqual([]);
      });

  it("원색이 남는 칸은 정확히 144/180 이다", () => {
    let kept = 0;
    for (const tint of TINTS)
      for (const neutral of NEUTRAL_PRESETS) {
        const s = snap(tint, neutral);
        for (const mode of ["light", "dark"] as const)
          if (
            s.colors[mode]["accent-fill"]!.toLowerCase() ===
            ADAPTIVE_ACCENT_V1[tint].toLowerCase()
          )
            kept++;
      }
    expect(kept).toBe(144);
  });
});

describe("ADR-344 G2 — Custom · 경계 · 동등성", () => {
  it("#8C8CBB Light: Mist 는 보정, Mauve 는 원색 유지 (반올림 전 값)", () => {
    const mist = snap("blue", "mist", { "color.accent": color("#8C8CBB") });
    const mauve = snap("blue", "mauve", { "color.accent": color("#8C8CBB") });
    const min = (s: ReturnType<typeof snap>) =>
      Math.min(
        ...BACKGROUNDS.map((bg) =>
          contrastRatio("#8c8cbb", s.colors.light[bg]!),
        ),
      );
    expect(min(mist)).toBeLessThan(3);
    expect(min(mauve)).toBeGreaterThanOrEqual(3);
    expect(mist.colors.light["accent-fill"]!.toLowerCase()).not.toBe("#8c8cbb");
    expect(mauve.colors.light["accent-fill"]!.toLowerCase()).toBe("#8c8cbb");
  });

  it("프리셋과 같은 HEX 를 color.accent 로 넣으면 cssVars · 역할이 같다 (10색 × 3 Tone)", () => {
    for (const tint of TINTS)
      for (const neutral of ["neutral", "mist", "stone"]) {
        const preset = snap(tint, neutral);
        const custom = snap("blue", neutral, {
          "color.accent": color(ADAPTIVE_ACCENT_V1[tint]),
        });
        expect(custom.cssVars, `${tint}/${neutral}`).toEqual(preset.cssVars);
        expect(custom.colors).toEqual(preset.colors);
      }
    // 3자리 · 대소문자 · 알파는 같은 불투명 6자리로 정규화
    const a = snap("blue", "neutral", { "color.accent": color("#0072CE") });
    const b = snap("blue", "neutral", { "color.accent": color("#0072ceff") });
    expect(b.cssVars).toEqual(a.cssVars);
  });

  it("무채색 · 극단 입력은 NaN 없이 제약을 만족한다", () => {
    for (const hex of ["#000000", "#ffffff", "#808080", "#8a8a8a", "#ff0000"])
      for (const neutral of ["neutral", "mist", "stone"]) {
        const s = snap("blue", neutral, { "color.accent": color(hex) });
        for (const mode of ["light", "dark"] as const) {
          const roles = s.colors[mode];
          const fg = s.colors[mode]["on-accent-fill"]!;
          for (const bg of BACKGROUNDS)
            expect(
              contrastRatio(roles["accent-fill"]!, roles[bg]!),
              `${hex}/${neutral}/${mode}/${bg}`,
            ).toBeGreaterThanOrEqual(3);
          expect(
            contrastRatio(roles["accent-fill"]!, fg),
          ).toBeGreaterThanOrEqual(4.5);
          expect(
            contrastRatio(roles["accent-fill-hover"]!, fg),
          ).toBeGreaterThanOrEqual(4.5);
        }
        expect(s.warnings.filter((w) => w.includes("ADR-344"))).toEqual([]);
      }
  });

  it("입력 순서가 달라도 같은 결과다", () => {
    const a = snap("blue", "mist", {
      "color.accent": color("#F6BE00"),
      "color.base": color("#202020"),
    });
    const b = snap("blue", "mist", {
      "color.base": color("#202020"),
      "color.accent": color("#F6BE00"),
    });
    expect(b.cssVars).toEqual(a.cssVars);
  });
});

describe("ADR-344 G2 — 명시 토큰은 역할 계산의 입력", () => {
  it("명시한 배경 (양 극단) 에 대해서도 원색 보정이 맞는다", () => {
    const s = snap("green", "neutral", {
      "color.base": color("#ffffff"),
      "color.layer-2": color("#202020"),
    });
    const roles = s.colors.light;
    expect(roles.base).toBe("#ffffff");
    for (const mode of ["light", "dark"] as const)
      for (const bg of ["base", "layer-2", "layer-1", "elevated"] as const)
        expect(
          contrastRatio(s.colors[mode]["accent-fill"]!, s.colors[mode][bg]!),
          `${mode}/${bg}`,
        ).toBeGreaterThanOrEqual(3);
  });

  it("명시 accent-fill 은 그대로 남고 전경만 그 위에서 고른다", () => {
    const s = snap("green", "neutral", {
      "color.accent-fill": color("#123456"),
    });
    expect(s.colors.light["accent-fill"]).toBe("#123456");
    expect(s.colors.dark["accent-fill"]).toBe("#123456");
    expect(
      contrastRatio("#123456", s.colors.light["on-accent-fill"]!),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("명시 on-accent 는 전경 선택보다 우선한다", () => {
    const s = snap("green", "neutral", { "color.on-accent": color("#ffffff") });
    expect(s.colors.light["on-accent-fill"]!).toBe("#ffffff");
    expect(s.colors.dark["on-accent-fill"]!).toBe("#ffffff");
    // 흰 글자 4.5 를 만족하도록 채움이 따라온다
    expect(
      contrastRatio(s.colors.light["accent-fill"]!, "#ffffff"),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("ADR-344 G2 — 명시값과 풀 수 없는 입력 (판독 수리)", () => {
  it("명시 accent-fill 위의 전경도 글자 대비 4.5 를 지킨다 — 흑백이 갈리는 중간 명도 (Dark)", () => {
    const s = snap("blue", "neutral", {
      "color.accent-fill": color("#3366aa"),
    });
    for (const mode of ["light", "dark"] as const) {
      const fg = s.colors[mode]["on-accent-fill"]!;
      expect(contrastRatio("#3366aa", fg), mode).toBeGreaterThanOrEqual(4.5);
    }
    // 흰 글자로 통과하는 색에 검정을 고르지 않는다
    expect(s.colors.dark["on-accent-fill"]!).toBe("#ffffff");
  });

  it("잠긴 채움이 명시 전경과 충돌하면 경고를 남긴다", () => {
    const s = snap("blue", "neutral", {
      "color.accent-fill": color("#ffcc00"),
      "color.on-accent": color("#ffffff"),
    });
    expect(s.colors.light["accent-fill"]).toBe("#ffcc00");
    expect(s.warnings.some((w) => w.includes("ADR-344"))).toBe(true);
  });

  it("잠긴 채움의 hover 후보는 잠긴 색의 hue 에서 나온다 (원색 hue 가 아니다)", () => {
    const s = snap("blue", "neutral", {
      "color.accent-fill": color("#cc3333"),
    });
    const hue = (hex: string) => hexToOklch(hex)!.h;
    const diff = Math.abs(
      hue(s.colors.dark["accent-fill-hover"]!) - hue("#cc3333"),
    );
    expect(Math.min(diff, 360 - diff)).toBeLessThan(15);
  });

  it("해가 없으면 같은 원색의 기존 보정값 (사다리 수리 결과) 으로 돌아간다", async () => {
    const ladders = await loadThemeLadders();
    for (const tint of ["red", "purple"] as const) {
      const origin = ADAPTIVE_ACCENT_V1[tint].toLowerCase();
      const { c, h } = hexToOklch(origin)!;
      const impossible = ladders.buildThemeColors({
        accent: { c, h },
        adaptive: { origin, foreground: "#808080" },
      });
      const legacy = ladders.buildThemeColors({ accent: { c, h } });
      for (const mode of ["light", "dark"] as const) {
        const failed = impossible.adaptive!.failures.some((f) =>
          f.startsWith(mode),
        );
        if (!failed) continue;
        expect(impossible[mode]["accent-fill"], `${tint}/${mode}`).toBe(
          legacy[mode]["accent-fill"],
        );
        expect(impossible[mode]["accent-fill-hover"], `${tint}/${mode}`).toBe(
          legacy[mode]["accent-fill-hover"],
        );
      }
      expect(impossible.adaptive!.failures.length).toBeGreaterThan(0);
      expect(
        impossible.adaptive!.failures.every(
          (f) => !/^(light|dark) (light|dark):/.test(f),
        ),
      ).toBe(true);
    }
  });

  it("seed 경로가 내보낸 전경을 바꿔도 seed 는 오염되지 않는다", () => {
    const s = snap("blue", "neutral");
    s.colors.light["on-accent-fill"] = "#123456";
    expect(snap("blue", "neutral").colors.light["on-accent-fill"]).not.toBe(
      "#123456",
    );
  });
});

describe("ADR-344 G2 — 추천 팔레트는 채움을 가리지 않는다", () => {
  const PALETTES = [
    "Neighboring",
    "Counterpoint",
    "Split Signal",
    "One Material",
  ];
  const COLORS = ["#0072CE", "#E87722", "#00965E", "#963CBD", "#DA1884"];
  it("10색 × 9 Tone × 4 팔레트 — 채움 · hover · 전경이 팔레트 없는 결과와 같고 제약을 지킨다", () => {
    for (const tint of TINTS)
      for (const neutral of NEUTRAL_PRESETS) {
        const plain = snap(tint, neutral);
        for (const name of PALETTES) {
          const withPalette = snap(
            tint,
            neutral,
            {},
            { suggestedPalette: { name, colors: COLORS } },
          );
          for (const mode of ["light", "dark"] as const) {
            const key = `${tint}/${neutral}/${name}/${mode}`;
            expect(withPalette.colors[mode]["accent-fill"], key).toBe(
              plain.colors[mode]["accent-fill"],
            );
            expect(withPalette.colors[mode]["accent-fill-hover"], key).toBe(
              plain.colors[mode]["accent-fill-hover"],
            );
            expect(withPalette.colors[mode]["on-accent-fill"], key).toBe(
              plain.colors[mode]["on-accent-fill"],
            );
            for (const bg of BACKGROUNDS)
              expect(
                contrastRatio(
                  withPalette.colors[mode]["accent-fill"]!,
                  withPalette.colors[mode][bg]!,
                ),
                `${key}/${bg}`,
              ).toBeGreaterThanOrEqual(3);
            for (const value of Object.values(withPalette.colors[mode]))
              expect(value).not.toMatch(/NaN/);
          }
          expect(
            withPalette.warnings.filter((w) => w.includes("ADR-344")),
          ).toEqual([]);
        }
      }
  });
});

describe("ADR-344 G2 — 로드 판정 (seed 와 생성 모듈)", () => {
  it("기본 조합 하나만 모듈 없이 완결한다", () => {
    const adaptive = { colorModel: "adaptive-v1" as const };
    // 새 모델의 기본 조합 — 색 델타 · 팔레트 · 다른 축이 없다
    expect(
      themeNeedsLadders(
        { tint: "blue", neutral: "neutral", ...adaptive },
        undefined,
      ),
    ).toBe(false);
    expect(
      themeNeedsLadders(
        { tint: "blue", neutral: "neutral", ...adaptive },
        undefined,
        true,
      ),
    ).toBe(true);
    expect(
      themeNeedsLadders(
        { tint: "blue", neutral: "neutral", ...adaptive },
        "#0072CE",
      ),
    ).toBe(true);
    expect(
      themeNeedsLadders(
        { tint: "red", neutral: "neutral", ...adaptive },
        undefined,
      ),
    ).toBe(true);
    expect(
      themeNeedsLadders(
        { tint: "blue", neutral: "mist", ...adaptive },
        undefined,
      ),
    ).toBe(true);
    expect(
      themeNeedsLadders(
        { tint: "blue", neutral: "neutral", suggestedPalette: {}, ...adaptive },
        undefined,
      ),
    ).toBe(true);
    // 기존 모델은 지금 그대로 — Blue · Neutral 은 Spectrum seed
    expect(
      themeNeedsLadders({ tint: "blue", neutral: "neutral" }, undefined),
    ).toBe(false);
    expect(
      themeNeedsLadders({ tint: "blue", neutral: "neutral" }, undefined, true),
    ).toBe(false);
  });
});
