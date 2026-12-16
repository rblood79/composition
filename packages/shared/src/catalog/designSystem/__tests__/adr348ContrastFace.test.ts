import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DOM_LEAF_TYPES } from "../../nesting/nestingRules";
import {
  contrastPairIssues,
  designSystemContrastIssues,
} from "../contrastChecks";
import {
  ruleContrastPairs,
  ruleForegroundIssues,
  tableContrastPairs,
} from "../contrastPairs";
import { hydrateDesignSystem } from "../hydrate";
import { SHADCN_DESIGN_SYSTEM } from "../shadcn";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { validateDesignSystem } from "../validate";

// ADR-348 Phase 1 · G1 — where a rule's glyph color stands is the rule's own data (`contrastFace`), so
// the V5 pairs of Checkbox · Radio · Switch · StatusLight (a label beside its face) are judged against
// the layers, the glyph-less leaves are declared `none`, and a glyph color that is no `{color.*}` token
// is refused. Oracle: the generated palettes' contrast values (every color model) and the validator's
// reasons — not the rule data the pairs are read from.

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, any>;
const checks = (found: readonly { check: string; path: string }[]) =>
  found.map((r) => `${r.check} ${r.path}`);

const CONTAINER = ["Checkbox", "Radio", "Switch", "StatusLight"];
const NONE = [
  "MeterFill",
  "ProgressBarFill",
  "SliderFill",
  "SliderThumb",
  "Separator",
];

/** `rule` with every glyph-color leaf equal to one of `from` replaced by `to` (variants · part state). */
function relabel(rule: any, from: string[], to: string): any {
  const copy = json(rule);
  const swap = (value: unknown): unknown => {
    if (typeof value === "string") return from.includes(value) ? to : value;
    if (Array.isArray(value)) return value.map(swap);
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, swap(v)]),
      );
    return value;
  };
  for (const spec of Object.values<any>(copy.variants))
    if (spec.paint?.color) spec.paint.color = swap(spec.paint.color);
  for (const [selector, state] of Object.entries<any>(
    copy.partStateStyles ?? {},
  ))
    if (
      /CheckboxButton%$|RadioButton%$|SwitchButton%$/.test(selector) &&
      state.color
    )
      state.color = swap(state.color);
  return copy;
}

const NEUTRAL = ["{color.neutral-content}", "{color.neutral-content-hover}"];

let serial = 0;
function set(rules: Record<string, unknown>) {
  return hydrateDesignSystem({
    id: `face-probe-${(serial += 1)}`,
    name: "F",
    tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
    rules,
  });
}

describe("ADR-348 the declaration", () => {
  it("is on exactly the nine types, and every `none` is a DOM leaf (no glyph can be drawn)", () => {
    const declared = Object.fromEntries(
      Object.entries(table)
        .filter(([, rule]) => rule.contrastFace !== undefined)
        .map(([type, rule]) => [type, rule.contrastFace]),
    );
    expect(Object.keys(declared).sort()).toEqual(
      [...CONTAINER, ...NONE].sort(),
    );
    for (const type of NONE) {
      expect(declared[type]).toBe("none");
      expect(DOM_LEAF_TYPES.has(type), type).toBe(true);
    }
    for (const type of CONTAINER) expect(declared[type]).toBe("container");
  });

  it("is a lock — a set cannot move it (V6), on a declared type or an undeclared one", () => {
    for (const [type, face] of [
      ["Checkbox", "none"],
      ["Checkbox", "own"],
      ["LinkButton", "none"],
      ["LinkButton", "container"],
    ] as const) {
      const rule = json(table[type]);
      rule.contrastFace = face;
      expect(
        checks(
          validateDesignSystem({
            id: "lock",
            name: "L",
            tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
            rules: { [type]: rule },
          }),
        ),
        `${type} ${face}`,
      ).toContain(`V6 rules.${type}.contrastFace`);
    }
    // (leaving it out is a move too)
    const rule = json(table.Checkbox);
    delete rule.contrastFace;
    expect(
      checks(
        validateDesignSystem({
          id: "lock",
          name: "L",
          tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
          rules: { Checkbox: rule },
        }),
      ),
    ).toContain("V6 rules.Checkbox.contrastFace");
  });

  it("no longer keeps a list of type names", () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, "../contrastPairs.ts"),
      "utf8",
    );
    expect(source).not.toContain("TEXTLESS_FACE_TYPES");
  });
});

describe("ADR-348 the pairs", () => {
  it("a label stands on every layer; a leaf has no pair", () => {
    for (const type of CONTAINER) {
      const pairs = ruleContrastPairs(type, table[type]);
      expect(pairs.length, type).toBeGreaterThan(0);
      expect(new Set(pairs.map((p) => p.background)), type).toEqual(
        new Set(["page-background", "base", "layer-1", "layer-2", "elevated"]),
      );
    }
    for (const type of NONE)
      expect(ruleContrastPairs(type, table[type]), type).toEqual([]);
  });

  it("the label pairs read at 4.5 in every color model's palette (no known pair is skipped)", async () => {
    const pairs = tableContrastPairs(table, CONTAINER);
    // (the label pairs are in — they were out before the declaration)
    expect(
      pairs.some(
        (p) =>
          p.type === "Checkbox" && p.foreground === "neutral-content-hover",
      ),
    ).toBe(true);
    expect(await contrastPairIssues(pairs)).toEqual([]);
    // (the rest of the table is `adr302HubRules`' — e.g. InlineAlert's white on neutral-subdued is a
    //  debt of the default set, not read here)
  });

  it("the default table and the shadcn set have no glyph color outside the tokens", () => {
    for (const [type, rule] of Object.entries(table))
      expect(ruleForegroundIssues(rule), type).toEqual([]);
    const shadcn = hydrateDesignSystem(SHADCN_DESIGN_SYSTEM);
    expect(shadcn.ok).toBe(true);
    if (shadcn.ok)
      for (const type of shadcn.set.replacedTypes)
        expect(
          ruleForegroundIssues(shadcn.set.table[type] as never),
          type,
        ).toEqual([]);
  });
});

describe("ADR-348 the refuted inputs (before: all three passed hydrate with no contrast issue)", () => {
  it("a label color that reads under 4.5 on every layer is refused", async () => {
    const result = set({
      Checkbox: relabel(table.Checkbox, NEUTRAL, "{color.neutral-subtle}"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.set.contrastPairs.length).toBeGreaterThan(0);
    const found = await designSystemContrastIssues(result.set);
    expect(found.length).toBeGreaterThan(0);
    expect(checks(found)).toEqual(
      found.map(() => "V5 rules.Checkbox.variants"),
    );
    expect(found[0]!.message).toMatch(/neutral-subtle on /);
  });

  it("a label color that is no token is refused when the set is read", () => {
    for (const value of ["transparent", "gray", "currentColor"]) {
      const rule = relabel(table.Checkbox, NEUTRAL, value);
      const found = validateDesignSystem({
        id: "nontoken",
        name: "N",
        tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
        rules: { Checkbox: rule },
      });
      expect(
        found.some(
          (r) =>
            r.check === "V5" && r.path.startsWith("rules.Checkbox.variants"),
        ),
        value,
      ).toBe(true);
    }
  });

  it("the contrast of a glyph on its own face is still judged (control: LinkButton)", async () => {
    const rule = json(table.LinkButton);
    rule.variants.accent.paint.color = "{color.layer-1}";
    rule.variants.accent.paint.backgroundColor = "{color.layer-2}";
    const result = set({ LinkButton: rule });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(checks(await designSystemContrastIssues(result.set))).toEqual([
      "V5 rules.LinkButton.variants",
    ]);
  });
});
