import { beforeAll, describe, expect, it } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import type { TokensSnapshot } from "../../types/catalog-style.types";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { loadThemeLadders } from "../runtime/themeLadders";

const color = (value: string) => ({
  type: "color" as const,
  value,
  source: "user-defined" as const,
});

function snap(
  tokens: TokensSnapshot = {},
  rootTokens: TokensSnapshot = {},
  adaptive = true,
) {
  const theme = createThemeDefinition(
    "final-contrast",
    "Final",
    undefined,
    tokens,
  );
  if (adaptive) theme.preset.colorModel = "adaptive-v1";
  return resolveThemeSnapshot(theme, {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
    rootTokens,
  });
}

function warning(
  s: ReturnType<typeof snap>,
  mode: string,
  a: string,
  b: string,
) {
  return s.warnings.find(
    (w) =>
      w.startsWith("ADR-344") && w.includes(mode) && w.includes(`${a} vs ${b}`),
  );
}

beforeAll(loadThemeLadders);

describe("ADR-344 h1 — 최종 델타 뒤 실제 색상쌍 진단", () => {
  it("명시 링크 색과 전파된 표식이 배경과 같으면 양쪽 충돌을 알리고 값을 보존한다", () => {
    const s = snap({ "color.accent-content": color("#ffffff") });
    expect(s.colors.light["accent-content"]).toBe("#ffffff");
    expect(s.colors.light["selection-accent"]).toBe("#ffffff");
    expect(warning(s, "light", "accent-content", "base")).toContain(
      "1.00 < 4.5",
    );
    expect(warning(s, "light", "selection-accent", "base")).toContain(
      "1.00 < 3",
    );
    expect(
      s.cssVars.find((v) => v.name === "--accent-content" && !v.isDark)?.value,
    ).toBe("#ffffff");
  });

  it("공유 전경은 채움 전경의 보정 결과와 별개로 최종 accent 면과 검사한다", () => {
    const s = snap({ "color.on-accent": color("#000000") });
    expect(s.colors.light["on-accent"]).toBe("#000000");
    expect(warning(s, "light", "on-accent", "accent")).toContain("4.35 < 4.5");
  });

  it("최종 focus.ring-color 우선값을 검사하고 낮은 우선값으로 판정하지 않는다", () => {
    const s = snap({
      "color.focus-ring": color("#000000"),
      "focus.ring-color": color("#ffffff"),
    });
    expect(s.colors.light["focus-ring"]).toBe("#ffffff");
    expect(warning(s, "light", "focus-ring", "base")).toContain("1.00 < 3");
  });

  it("직접 표식 키는 legacy 전파보다 우선하며 최종값만 검사한다", () => {
    const s = snap({
      "color.accent-content": color("#ffffff"),
      "color.selection-accent": color("#000000"),
    });
    expect(s.colors.light["selection-accent"]).toBe("#000000");
    expect(warning(s, "light", "selection-accent", "base")).toBeUndefined();
    expect(warning(s, "dark", "selection-accent", "base")).toBeDefined();
  });

  it("root 값보다 theme 델타가 이기고, 삭제하면 경고도 현재 입력으로 돌아간다", () => {
    const root = { "color.accent-content": color("#ffffff") };
    const s = snap({ "color.accent-content": color("#000000") }, root);
    expect(warning(s, "light", "accent-content", "base")).toBeUndefined();
    expect(
      warning(snap({}, root), "light", "accent-content", "base"),
    ).toBeDefined();
    expect(snap().warnings.filter((w) => w.startsWith("ADR-344"))).toEqual([]);
  });

  it.each(["var(--brand)", "#ffffff80", "transparent"])(
    "%s는 값을 보존하고 모드·역할 쌍을 포함해 측정 불가를 알린다",
    (value) => {
      const s = snap({ "color.accent-content": color(value) });
      expect(s.colors.light["accent-content"]).toBe(value);
      expect(warning(s, "light", "accent-content", "base")).toContain(
        "판정 불가",
      );
      expect(warning(s, "dark", "accent-content", "base")).toContain(value);
    },
  );

  it("기존 모델의 명시값과 경고 정책은 그대로다", () => {
    const s = snap({ "color.accent-content": color("#ffffff") }, {}, false);
    expect(s.colors.light["accent-content"]).toBe("#ffffff");
    expect(s.warnings.some((w) => w.startsWith("ADR-344"))).toBe(false);
  });
});
