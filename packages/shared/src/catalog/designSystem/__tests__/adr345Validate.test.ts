import { describe, expect, it } from "vitest";
import { replacementRefusal } from "../replacement";
import { catalogSharedRootOwner } from "../sharedRoot";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { validateDesignSystem, type DesignSystemRejection } from "../validate";
import { storedRuleOf } from "../authoring";

// ADR-345 §4 (Phase 2 · 2a) — the validator's generator-free checks (V1–V4 · V6–V11). The oracle for the
// allowlist is the default table itself: every rule a set may replace passes as its own replacement.

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<
  string,
  Record<string, unknown>
>;
const TOKENS = json(SPECTRUM2_DESIGN_SYSTEM.tokens);

function definition(
  rules: Record<string, unknown> = {},
  tokens: unknown = TOKENS,
): Record<string, unknown> {
  return { id: "probe", name: "Probe", tokens, rules };
}
const checks = (found: readonly DesignSystemRejection[]) =>
  found.map((r) => `${r.check} ${r.path}`);

/** A type a set may replace whose DOM root group is replaceable too. */
const replaceable = Object.keys(table).filter((type) => {
  if (replacementRefusal(type)) return false;
  const owner = catalogSharedRootOwner(type) ?? type;
  return Object.keys(table)
    .filter((t) => t === owner || catalogSharedRootOwner(t) === owner)
    .every((t) => !replacementRefusal(t));
});

describe("ADR-345 validateDesignSystem", () => {
  it("accepts every replaceable default rule as its own replacement (the allowlist oracle)", () => {
    expect(replaceable.length).toBeGreaterThan(40);
    const rules = Object.fromEntries(
      replaceable.map((type) => [type, storedRuleOf(type)]),
    );
    expect(checks(validateDesignSystem(definition(rules)))).toEqual([]);
  });

  it("accepts tokens only (rules = {}) with another control height and spacing", () => {
    const tokens = json(TOKENS) as unknown as Record<
      string,
      Record<string, number>
    >;
    tokens.controlHeight!.M = 40;
    tokens.spacing!.md = 20;
    expect(validateDesignSystem(definition({}, tokens))).toEqual([]);
  });

  it("accepts a set without a touch set (user decision 2)", () => {
    const { devices: _none, ...tokens } = TOKENS;
    expect(validateDesignSystem(definition({}, tokens))).toEqual([]);
  });

  it("refuses the stored form's shape errors", () => {
    expect(checks(validateDesignSystem(null))).toEqual(["shape "]);
    expect(
      checks(
        validateDesignSystem({ ...definition(), id: "spectrum2", extra: 1 }),
      ),
    ).toEqual(["V7 extra", "shape id"]);
  });

  it("V1 — a type the default set lacks, a code-shaped type, a manual-sheet type", () => {
    const found = checks(
      validateDesignSystem(
        definition({
          Nope: {},
          Gantt: storedRuleOf("Gantt"),
          Tooltip: storedRuleOf("Tooltip"),
        }),
      ),
    );
    expect(found).toEqual([
      "V1 rules.Nope",
      "V1 rules.Gantt",
      "V1 rules.Tooltip",
    ]);
  });

  const type = replaceable[0]!;
  const rule = () => storedRuleOf(type) as Record<string, unknown>;

  it("V6 — D1 · D2 stay the same (element · default size · option values)", () => {
    const changed = rule();
    changed.defaultSize = "XXL";
    changed.sizes = { ...(changed.sizes as object), XXL: {} };
    if (changed.structure)
      (changed.structure as Record<string, unknown>).element = "marquee";
    const found = checks(validateDesignSystem(definition({ [type]: changed })));
    expect(found).toContain(`V6 rules.${type}.defaultSize`);
    expect(found).toContain(`V6 rules.${type}.sizes`);
  });

  it("V7 — an unknown key, an added selector, text outside the grammar", () => {
    const changed = rule();
    changed.notAKey = 1;
    changed.textDecoration = "underline; color: red";
    const found = checks(validateDesignSystem(definition({ [type]: changed })));
    expect(found).toContain(`V7 rules.${type}.notAKey`);
    expect(found).toContain(`V7 rules.${type}.textDecoration`);
  });

  it("V2 · V4 — a token name no table has, a color literal", () => {
    const changed = rule();
    changed.underlay = "{color.not-a-role}";
    changed.textDecoration = "#ff0000";
    const found = checks(validateDesignSystem(definition({ [type]: changed })));
    expect(found).toContain(`V2 rules.${type}.underlay`);
    expect(found).toContain(`V4 rules.${type}.textDecoration`);
  });

  it("V8 · V2 — tokens out of range, a missing name (a set's own shadows pass — 2e)", () => {
    const tokens = json(TOKENS) as unknown as Record<string, any>;
    tokens.controlHeight.M = 0;
    tokens.typography.ratio = 3;
    delete tokens.spacing.md;
    tokens.shadows.light.md = "0 0 1px rgba(0, 0, 0, 0.5)";
    expect(checks(validateDesignSystem(definition({}, tokens))).sort()).toEqual(
      [
        "V2 tokens.spacing.md",
        "V8 tokens.controlHeight.M",
        "V8 tokens.typography.ratio",
      ],
    );
  });
});

// §6.1 row 6 — the condition trees: an inner variant, isCatalogNode, a touch branch without a media query.
describe("ADR-345 validateDesignSystem — V3 conditions", () => {
  const withPaint = replaceable.find((t) => {
    const variants = table[t]!.variants as Record<string, { paint?: object }>;
    return Object.values(variants ?? {}).some(
      (v) => v.paint && "backgroundColor" in v.paint,
    );
  })!;

  it(`refuses an inner variant · isCatalogNode · touch in ${withPaint}'s paint`, () => {
    const changed = storedRuleOf(withPaint) as Record<string, any>;
    const [name, variant] = Object.entries(changed.variants)[0] as [
      string,
      any,
    ];
    variant.paint.backgroundColor = {
      default: "{color.accent}",
      variant: { primary: "{color.accent}" },
      isCatalogNode: "{color.accent}",
      touch: "{color.accent}",
    };
    const found = validateDesignSystem(definition({ [withPaint]: changed }))
      .filter((r) => r.check === "V3")
      .map((r) => r.message.split(" — ")[0]);
    expect([...new Set(found)].sort()).toEqual([
      "isCatalogNode",
      "touch",
      "variant",
    ]);
    expect(name).toBeTruthy();
  });

  it("refuses a key that is no condition", () => {
    const changed = storedRuleOf(withPaint) as Record<string, any>;
    const variant = Object.values(changed.variants)[0] as any;
    variant.paint.backgroundColor = {
      default: "{color.accent}",
      isWobbly: "{color.accent}",
    };
    expect(
      checks(validateDesignSystem(definition({ [withPaint]: changed }))).some(
        (c) => c.startsWith("V3 ") && c.endsWith(".isWobbly"),
      ),
    ).toBe(true);
  });
});

// V10 — a relative length stands only in a size block, and its form needs the block's tokens.
const heightToken = (block: Record<string, unknown>) =>
  [block.height, block.minHeight].some(
    (value) => typeof value === "string" && value.startsWith("{size.height."),
  );
describe("ADR-345 validateDesignSystem — V10 lengths", () => {
  const sized = replaceable.find((t) => {
    const sizes = table[t]!.sizes as Record<string, Record<string, unknown>>;
    return Object.values(sizes ?? {}).some((block) => heightToken(block));
  })!;

  it(`accepts ofHeight in ${sized}'s size block and refuses it elsewhere · malformed`, () => {
    const changed = storedRuleOf(sized) as Record<string, any>;
    const [sizeName, block] = Object.entries(changed.sizes).find(
      ([, b]: [string, any]) => heightToken(b),
    ) as [string, any];
    block.paddingX = { $length: { ofHeight: [3, 8] } };
    expect(
      checks(validateDesignSystem(definition({ [sized]: changed }))),
    ).toEqual([]);
    block.paddingX = { $length: { ofHeight: [3, 0] } };
    changed.textDecoration = { $length: { scaled: 2 } };
    expect(
      checks(validateDesignSystem(definition({ [sized]: changed }))),
    ).toEqual([
      `V10 rules.${sized}.sizes.${sizeName}.paddingX`,
      `V10 rules.${sized}.textDecoration`,
    ]);
  });
});
