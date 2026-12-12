/**
 * ADR-344 G0 — 변경 전 기준선. 기존 모델 (colorModel 없음) 의 10 tint × 9 Tone 두 모드 역할 값과
 * `cssVars` 전체 해시를 HEAD 에서 한 번 고정한다 (`fixtures/adr344-baseline.json`). 새 모델을 도입하는
 * 단계마다 이 표가 그대로여야 한다 — 달력 선택 칸 (Decision 4) 은 rule 값이라 이 표 밖이다.
 * 파일을 다시 쓰려면 `ADR344_BASELINE_WRITE=1` (승인된 변경 때만 · 새 생성 함수로 재생성 금지).
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { loadThemeLadders } from "../runtime/themeLadders";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import type { TokensSnapshot } from "../../types/catalog-style.types";
import { NEUTRAL_PRESETS } from "../document/types";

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
const ROLES = [
  "accent",
  "accent-hover",
  "accent-pressed",
  "accent-fill",
  "accent-fill-hover",
  "accent-content",
  "on-accent",
  "selection-accent",
  "accent-subtle",
] as const;
const FIXTURE = new URL("./fixtures/adr344-baseline.json", import.meta.url);
/**
 * Phase 3 가 추가한 역할 (`on-accent-fill`) 의 DOM 변수 — 고정본이 만들어진 뒤 생긴 변수라 해시 입력에서만 뺀다.
 * 고정본은 다시 쓰지 않는다. 기존 모델에서 이 역할이 최종 `on-accent` 와 같다는 것은 아래 별도 검사가 본다.
 */
const NEW_ROLE_VAR = "--fg-on-accent-fill";

type Row = {
  light: Record<string, string>;
  dark: Record<string, string>;
  cssVarsSha: string;
  warnings: string[];
};

function compute(): Record<string, Row> {
  const out: Record<string, Row> = {};
  for (const tint of TINTS)
    for (const neutral of NEUTRAL_PRESETS) {
      const t = createThemeDefinition("adr344-base", "base");
      t.preset = { ...t.preset, tint, neutral };
      const s = resolveThemeSnapshot(t, {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      });
      const pick = (m: Record<string, string>) =>
        Object.fromEntries(ROLES.map((r) => [r, m[r] ?? "(none)"]));
      out[`${tint}/${neutral}`] = {
        light: pick(s.colors.light),
        dark: pick(s.colors.dark),
        cssVarsSha: createHash("sha256")
          .update(
            JSON.stringify(
              s.cssVars
                .filter((v) => v.name !== NEW_ROLE_VAR)
                .map((v) => [v.name, v.value, v.isDark, v.color]),
            ),
          )
          .digest("hex"),
        warnings: s.warnings,
      };
    }
  return out;
}

describe("ADR-344 G0 — 기존 모델 90조합 기준선", () => {
  it("역할 값 · cssVars 해시 · 경고가 고정본과 같다", async () => {
    await loadThemeLadders();
    const now = compute();
    if (process.env.ADR344_BASELINE_WRITE === "1") {
      writeFileSync(FIXTURE, `${JSON.stringify(now, null, 2)}\n`);
      return;
    }
    const frozen = JSON.parse(readFileSync(FIXTURE, "utf8"));
    expect(Object.keys(now)).toHaveLength(90);
    expect(now).toEqual(frozen);
  });
});

/**
 * Phase 2 가 바꿀 입력 — 사용자 Custom HEX (경계 `#8C8CBB` · Yellow · 새 기본 Blue 원색 · 무채색), root 토큰, 명시
 * `on-accent` · `base` 델타, 추천 팔레트, 무테마 문서의 가상 테마 경로. 90조합 표와 같은 방식으로 한 번 고정한다.
 */
const EXTRA_FIXTURE = new URL(
  "./fixtures/adr344-baseline-inputs.json",
  import.meta.url,
);
const color = (value: string) => ({
  type: "color" as const,
  value,
  source: "user-defined" as const,
});

function computeInputs(): Record<string, Row> {
  const out: Record<string, Row> = {};
  const run = (
    key: string,
    preset: Record<string, unknown>,
    tokens: TokensSnapshot = {},
    rootTokens: TokensSnapshot = {},
  ) => {
    const t = createThemeDefinition(
      "adr344-inputs",
      "inputs",
      undefined,
      tokens,
    );
    t.preset = { ...t.preset, ...preset } as typeof t.preset;
    const s = resolveThemeSnapshot(t, {
      rootTokens,
      baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
    });
    const pick = (m: Record<string, string>) =>
      Object.fromEntries(ROLES.map((r) => [r, m[r] ?? "(none)"]));
    out[key] = {
      light: pick(s.colors.light),
      dark: pick(s.colors.dark),
      cssVarsSha: createHash("sha256")
        .update(
          JSON.stringify(
            s.cssVars
              .filter((v) => v.name !== NEW_ROLE_VAR)
              .map((v) => [v.name, v.value, v.isDark, v.color]),
          ),
        )
        .digest("hex"),
      warnings: s.warnings,
    };
  };
  // 무테마 문서 — 가상 테마의 기본 preset.
  run("virtual-default", {});
  for (const hex of [
    "#8C8CBB",
    "#F6BE00",
    "#0072CE",
    "#808080",
    "#000000",
    "#FFFFFF",
  ])
    for (const neutral of ["neutral", "mist", "mauve", "stone"])
      run(
        `custom-${hex}/${neutral}`,
        { neutral },
        { "color.accent": color(hex) },
      );
  // root 토큰만 (테마 델타 없음) — 테마 델타가 root 를 덮는 우선순위.
  run(
    "root-accent/neutral",
    { neutral: "neutral" },
    {},
    { "color.accent": color("#E87722") },
  );
  run(
    "root-accent-overridden/neutral",
    { neutral: "neutral" },
    { "color.accent": color("#00965E") },
    { "color.accent": color("#E87722") },
  );
  // 명시 델타.
  run(
    "explicit-on-accent/neutral",
    { neutral: "neutral" },
    { "color.accent": color("#00965E"), "color.on-accent": color("#ffffff") },
  );
  run(
    "explicit-base/mist",
    { neutral: "mist" },
    { "color.base": color("#202020") },
  );
  // 추천 팔레트.
  for (const name of [
    "Neighboring",
    "Counterpoint",
    "Split Signal",
    "One Material",
  ] as const)
    run(`palette-${name}/neutral`, {
      neutral: "neutral",
      suggestedPalette: {
        name,
        colors: ["#0072CE", "#E87722", "#00965E", "#963CBD", "#DA1884"],
      },
    });
  return out;
}

describe("ADR-344 G0 — Phase 2 가 바꿀 입력의 기준선", () => {
  it("Custom HEX · root · 명시 델타 · 추천 팔레트 · 가상 테마가 고정본과 같다", async () => {
    await loadThemeLadders();
    const now = computeInputs();
    if (process.env.ADR344_BASELINE_WRITE === "1") {
      writeFileSync(EXTRA_FIXTURE, `${JSON.stringify(now, null, 2)}\n`);
      return;
    }
    const frozen = JSON.parse(readFileSync(EXTRA_FIXTURE, "utf8"));
    expect(Object.keys(now)).toHaveLength(Object.keys(frozen).length);
    expect(now).toEqual(frozen);
  });
});

describe("ADR-344 Phase 3 — 기존 모델의 `on-accent-fill` 은 최종 `on-accent` 와 같다", () => {
  it("90조합 · 명시 on-accent 입력에서 두 모드 모두", async () => {
    await loadThemeLadders();
    const check = (
      label: string,
      preset: Record<string, unknown>,
      tokens: TokensSnapshot = {},
    ) => {
      const t = createThemeDefinition("adr344-fill", "fill", undefined, tokens);
      t.preset = { ...t.preset, ...preset } as typeof t.preset;
      const s = resolveThemeSnapshot(t, {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      });
      for (const mode of ["light", "dark"] as const)
        expect(s.colors[mode]["on-accent-fill"], `${label} ${mode}`).toBe(
          s.colors[mode]["on-accent"],
        );
    };
    for (const tint of TINTS)
      for (const neutral of NEUTRAL_PRESETS)
        check(`${tint}/${neutral}`, { tint, neutral });
    check(
      "explicit on-accent",
      { tint: "green" },
      {
        "color.on-accent": color("#112233"),
      },
    );
  });
});
