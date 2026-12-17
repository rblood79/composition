import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import { NEUTRAL_PRESETS } from "../document/types";
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
import {
  solveAccentFill,
  type AccentFillInput,
} from "../runtime/adaptiveAccent";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";
import { loadThemeLadders } from "../runtime/themeLadders";

const LIGHT = ["#ffffff", "#ffffff", "#f8f8f8", "#eeeeee", "#ffffff"];
const DARK = ["#111111", "#161616", "#202020", "#282828", "#333333"];
const LAYERS = [
  "page-background",
  "base",
  "layer-1",
  "layer-2",
  "elevated",
] as const;
// Recorded from the original eager rest candidate/sort implementation before this repair.
const ORIGINAL_SHA =
  "731eec3ae9ef8c5847194b637f6ec5b232a8f8214232f8dfb1d2497d828ea162";
beforeAll(async () => {
  await loadThemeLadders();
});

function oracleInputs(): Array<readonly [string, AccentFillInput]> {
  const cases: Array<readonly [string, AccentFillInput]> = [];
  for (const [tint, origin] of Object.entries(ADAPTIVE_ACCENT_V1))
    for (const neutral of NEUTRAL_PRESETS) {
      const theme = createThemeDefinition("origin-oracle", "Origin");
      theme.preset = {
        ...theme.preset,
        tint,
        neutral,
        colorModel: "adaptive-v1",
      };
      const snapshot = resolveThemeSnapshot(theme, {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      });
      for (const mode of ["light", "dark"] as const)
        cases.push([
          `${tint}/${neutral}/${mode}`,
          {
            origin,
            mode,
            backgrounds: LAYERS.map((key) => snapshot.colors[mode][key]!),
          },
        ]);
    }
  let random = 0x344344;
  for (let i = 0; i < 256; i++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    const origin = `#${(random & 0xffffff).toString(16).padStart(6, "0")}`;
    const mode = i % 2 ? "dark" : "light";
    cases.push([
      `random-${i}`,
      {
        origin,
        mode,
        backgrounds:
          i % 8 === 0
            ? ["#ffffff", "#000000", "#eeeeee", "#111111", "#aaaaaa"]
            : mode === "light"
              ? LIGHT
              : DARK,
      },
    ]);
  }
  const extras: AccentFillInput[] = [
    {
      origin: "#000000",
      mode: "light",
      backgrounds: LIGHT,
      lockedHover: "#ffffff",
    },
    {
      origin: "#3366aa",
      mode: "light",
      backgrounds: LIGHT,
      foreground: "#ffffff",
      lockedHover: "#ffffff",
    },
    {
      origin: "#3366aa",
      mode: "light",
      backgrounds: LIGHT,
      lockedFill: "#3366aa",
    },
    {
      origin: "#3366aa",
      mode: "light",
      backgrounds: LIGHT,
      lockedFill: "#3366aa",
      lockedHover: "#3366aa",
    },
    { origin: "#fff", mode: "dark", backgrounds: DARK },
    { origin: "#000000ff", mode: "light", backgrounds: LIGHT },
    { origin: "#AbCdEf", mode: "dark", backgrounds: DARK },
    { origin: "invalid", mode: "light", backgrounds: LIGHT },
    { origin: "#3366aa", mode: "light", backgrounds: ["transparent"] },
    {
      origin: "#3366aa",
      mode: "light",
      backgrounds: LIGHT,
      foreground: "#808080",
    },
    {
      origin: "#3366aa",
      mode: "light",
      backgrounds: LIGHT,
      foreground: "#ffffff80",
    },
  ];
  extras.forEach((input, i) => cases.push([`extra-${i}`, input]));
  return cases;
}

describe("ADR-344 canonical 원색 후보의 lazy 탐색", () => {
  it("원색 보정이 필요한 Yellow에서도 각 후보의 원색 거리는 한 번만 계산한다", () => {
    const original = Math.hypot;
    const calls = new Map<string, number>();
    const hypot = vi.spyOn(Math, "hypot").mockImplementation((...args) => {
      if (new Error().stack?.includes("Array.sort")) {
        const key = args.join(",");
        calls.set(key, (calls.get(key) ?? 0) + 1);
      }
      return original(...args);
    });
    let outcome: ReturnType<typeof solveAccentFill>;
    try {
      outcome = solveAccentFill({
        origin: "#f6be00",
        mode: "light",
        backgrounds: LIGHT,
      });
    } finally {
      hypot.mockRestore();
    }
    expect(outcome).toMatchObject({ ok: true, value: { adjusted: true } });
    expect(calls.size).toBeGreaterThan(20);
    expect(Math.max(...calls.values())).toBe(1);
  });

  it("hover 후보마다 같은 rest Lab과 대비용 luminance를 다시 조회하지 않는다", () => {
    const original = Map.prototype.get;
    let labReads = 0,
      luminanceReads = 0;
    const lookup = vi.spyOn(Map.prototype, "get").mockImplementation(function (
      this: Map<unknown, unknown>,
      key: unknown,
    ) {
      if (key === "#3366aa") {
        const stack = new Error().stack ?? "";
        if (stack.includes("at lab (")) labReads++;
        if (stack.includes("at luminance (")) luminanceReads++;
      }
      return original.call(this, key);
    });
    let outcome: ReturnType<typeof solveAccentFill>;
    try {
      outcome = solveAccentFill({
        origin: "#3366aa",
        mode: "light",
        backgrounds: LIGHT,
      });
    } finally {
      lookup.mockRestore();
    }
    expect(outcome).toMatchObject({ ok: true, value: { fill: "#3366aa" } });
    expect(labReads).toBeGreaterThan(0);
    expect(luminanceReads).toBeGreaterThan(0);
    expect({ labReads, luminanceReads }).toEqual({
      labReads: 1,
      luminanceReads: expect.any(Number),
    });
    expect(luminanceReads).toBeLessThanOrEqual(12);
  });

  it("원색이 실제 선택될 때 restPass grid와 거리 정렬을 먼저 수행하지 않는다", () => {
    const backgrounds = [...LIGHT];
    const rest = vi.spyOn(backgrounds, "every");
    const sort = vi.spyOn(Array.prototype, "sort");
    const originalHypot = Math.hypot;
    let sortedDistances = 0;
    const hypot = vi.spyOn(Math, "hypot").mockImplementation((...args) => {
      if (new Error().stack?.includes("Array.sort")) sortedDistances++;
      return originalHypot(...args);
    });
    let outcome: ReturnType<typeof solveAccentFill>,
      restChecks: number,
      sorts: number;
    try {
      outcome = solveAccentFill({
        origin: "#3366aa",
        mode: "light",
        backgrounds,
      });
      restChecks = rest.mock.calls.length;
      sorts = sort.mock.calls.length;
    } finally {
      rest.mockRestore();
      sort.mockRestore();
      hypot.mockRestore();
    }
    expect(outcome).toMatchObject({
      ok: true,
      value: { fill: "#3366aa", adjusted: false },
    });
    expect({ restChecks, sorts, sortedDistances }).toEqual({
      restChecks: 1,
      sorts: 0,
      sortedDistances: 0,
    });
  });

  it("원색의 locked hover가 실패하면 원래 전체 검색으로 다른 채움을 고른다", () => {
    const backgrounds = [...LIGHT],
      rest = vi.spyOn(backgrounds, "every");
    try {
      const outcome = solveAccentFill({
        origin: "#000000",
        mode: "light",
        backgrounds,
        lockedHover: "#ffffff",
      });
      expect(outcome).toMatchObject({
        ok: true,
        value: { hover: "#ffffff", adjusted: true },
      });
      if (outcome.ok) expect(outcome.value.fill).not.toBe("#000000");
      expect(rest.mock.calls.length).toBeGreaterThan(400);
    } finally {
      rest.mockRestore();
    }
  });

  it("원래 구현으로 고정한 180조합·256canonical·locked/실패/noncanonical 전체 결과가 같다", () => {
    const cases = oracleInputs();
    expect(cases).toHaveLength(447);
    const results = cases.map(([name, input]) => [
      name,
      solveAccentFill(input),
    ]);
    expect(
      createHash("sha256").update(JSON.stringify(results)).digest("hex"),
    ).toBe(ORIGINAL_SHA);
  });
});
