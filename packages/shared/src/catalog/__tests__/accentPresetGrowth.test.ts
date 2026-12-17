import { expect, it, vi } from "vitest";
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
import { TINT_PRESETS } from "../runtime/tintToSkiaColors";
import { hexToOklch } from "../runtime/oklchToHex";

it("legacy tint values stay unchanged", () => {
  expect(TINT_PRESETS.blue).toEqual({ h: 266.315, c: 0.22049 });
  expect(TINT_PRESETS.pink).toEqual({ h: 347.813, c: 0.177717 });
  expect(Object.keys(TINT_PRESETS)).toEqual(Object.keys(ADAPTIVE_ACCENT_V1));
});

it("an appended preset is accepted by Theme validation and legacy tint generation", async () => {
  vi.resetModules();
  vi.doMock("@composition/rendering/primitives/accentPresets", () => ({
    ADAPTIVE_ACCENT_V1: { ...ADAPTIVE_ACCENT_V1, added: "#123456" },
  }));
  try {
    const { TINT_PRESETS: extended } =
      await import("../runtime/tintToSkiaColors");
    const { validateCatalogEntry } = await import("../document/validation");
    const { c, h } = hexToOklch("#123456")!;
    expect(extended).toEqual({ ...TINT_PRESETS, added: { c, h } });
    const theme = {
      kind: "theme",
      id: "project:theme:extended",
      name: "Extended",
      tokenIds: [],
      preset: {
        tint: "added",
        neutral: "neutral",
        radius: "md",
        darkMode: "light",
      },
    };
    expect(() => validateCatalogEntry(theme)).not.toThrow();
    expect(() =>
      validateCatalogEntry({
        ...theme,
        preset: { ...theme.preset, tint: "missing" },
      }),
    ).toThrow();
  } finally {
    vi.doUnmock("@composition/rendering/primitives/accentPresets");
    vi.resetModules();
  }
});
