import { afterEach, describe, expect, it } from "vitest";
import {
  resolveToken,
  ruleSizeLengthRef,
  type TokenRef,
} from "@composition/rendering";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../runtime/themeMaps";
import { createThemeDefinition } from "../../../theme/themesCollection";
import { resolveComponentRule } from "../../resolvers/resolveComponentRule";
import { setActiveDesignSystem } from "../active";
import { hydrateDesignSystem } from "../hydrate";
import { registerDesignSystem } from "../register";
import { designSystemById, registeredDesignSystemIds } from "../registry";
import { replacementRefusal } from "../replacement";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";

// ADR-345 §3 (Phase 2 · 2a) — stored form → runtime form, one object per id@revision.

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, any>;
const TOKENS = json(SPECTRUM2_DESIGN_SYSTEM.tokens) as unknown as Record<
  string,
  any
>;

/** A replaceable type with a size block that has a `{size.height.*}` height · minHeight. */
const sized = Object.keys(table).find(
  (type) =>
    !replacementRefusal(type) &&
    Object.values(table[type].sizes ?? {}).some((block: any) =>
      [block.height, block.minHeight].some(
        (v) => typeof v === "string" && v.startsWith("{size.height."),
      ),
    ),
)!;

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

describe("ADR-345 hydrateDesignSystem", () => {
  it("refuses an invalid stored set with the validator's reasons", () => {
    const result = hydrateDesignSystem({
      id: "x",
      name: "X",
      tokens: TOKENS,
      rules: { Gantt: {} },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.rejections[0]?.check).toBe("V1");
  });

  it("swaps the replaced type in whole and keeps the others the default's", () => {
    const rule = json(table[sized]);
    const result = hydrateDesignSystem({
      id: "probe-swap",
      name: "P",
      tokens: TOKENS,
      rules: { [sized]: rule },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.set.table[sized as never]).not.toBe(table[sized]);
    // (2b: hydrate states each size's control padding — `controlPaddingY` — beside the stored keys)
    const { sizes, ...rest } = result.set.table[sized as never] as Record<
      string,
      any
    >;
    const { sizes: storedSizes, ...storedRest } = rule as Record<string, any>;
    expect(rest).toEqual(storedRest);
    for (const [name, size] of Object.entries(sizes ?? {})) {
      const { controlPaddingY, ...keys } = size as Record<string, unknown>;
      expect(keys).toEqual(storedSizes[name]);
      expect(controlPaddingY === undefined || "paddingY" in keys).toBe(true);
    }
    const other = Object.keys(table).find((t) => t !== sized)!;
    expect(result.set.table[other as never]).toBe(table[other]);
  });

  it("is one object per id@revision — and refuses other content under the same key", () => {
    const definition = {
      id: "probe-once",
      name: "P",
      tokens: TOKENS,
      rules: {},
    };
    const first = hydrateDesignSystem(definition);
    const again = hydrateDesignSystem(json(definition));
    expect(first.ok && again.ok && first.set === again.set).toBe(true);
    const tokens = json(TOKENS);
    tokens.spacing = { ...tokens.spacing, md: 20 };
    expect(hydrateDesignSystem({ ...definition, tokens }).ok).toBe(false);
    expect(
      hydrateDesignSystem({ ...definition, tokens }, { revision: 1 }).ok,
    ).toBe(true);
  });

  it("switching to the same set, back, and to it again works (no second object)", () => {
    const definition = {
      id: "probe-return",
      name: "P",
      tokens: TOKENS,
      rules: {},
    };
    const a = hydrateDesignSystem(definition);
    if (!a.ok) throw new Error("hydrate");
    setActiveDesignSystem(a.set);
    setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
    const b = hydrateDesignSystem(json(definition));
    if (!b.ok) throw new Error("hydrate");
    expect(() => setActiveDesignSystem(b.set)).not.toThrow();
  });

  it("a stored $length reads the installed height × ratio (the set's tokens after the install)", () => {
    const rule = json(table[sized]);
    const [sizeName, block] = Object.entries(rule.sizes).find(
      ([, b]: [string, any]) =>
        [b.height, b.minHeight].some(
          (v: unknown) =>
            typeof v === "string" && v.startsWith("{size.height."),
        ),
    ) as [string, any];
    const heightRef = [block.height, block.minHeight].find(
      (v: unknown) => typeof v === "string" && v.startsWith("{size.height."),
    ) as string;
    block.paddingX = { $length: { ofHeight: [1, 2] } };
    const tokens = json(TOKENS);
    const sizeKey = heightRef.slice("{size.height.".length, -1);
    tokens.controlHeight = { ...tokens.controlHeight, [sizeKey]: 60 };
    const result = hydrateDesignSystem({
      id: "probe-length",
      name: "P",
      tokens,
      rules: { [sized]: rule },
    });
    if (!result.ok) throw new Error(JSON.stringify(result.rejections));
    setActiveDesignSystem(result.set);
    const replacedBlock = (resolveComponentRule(sized) as any).sizes[sizeName];
    expect(ruleSizeLengthRef(replacedBlock, "paddingX")).toBe(
      `{length.size.height.${sizeKey}*1/2}`,
    );
    installThemeMaps(
      resolveThemeSnapshot(createThemeDefinition("t", "t"), {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      }),
    );
    expect(resolveToken(heightRef as TokenRef)).toBe(60);
    expect(replacedBlock.paddingX).toBe(30);
  });
});

describe("ADR-345 design system registry", () => {
  it("has the default set first; an absent id is the default, an unknown one undefined", () => {
    expect(registeredDesignSystemIds()[0]).toBe("spectrum2");
    expect(designSystemById(undefined)).toBe(SPECTRUM2_DESIGN_SYSTEM);
    expect(designSystemById("spectrum2")).toBe(SPECTRUM2_DESIGN_SYSTEM);
    expect(designSystemById("nope")).toBeUndefined();
  });

  it("registers a valid stored set and refuses an invalid one", () => {
    const ok = registerDesignSystem({
      id: "probe-registry",
      name: "P",
      tokens: TOKENS,
      rules: {},
    });
    expect(ok.ok).toBe(true);
    expect(designSystemById("probe-registry")?.id).toBe("probe-registry");
    const bad = registerDesignSystem({
      id: "probe-bad",
      name: "P",
      tokens: TOKENS,
      rules: { Nope: {} },
    });
    expect(bad.ok).toBe(false);
    expect(designSystemById("probe-bad")).toBeUndefined();
  });
});
