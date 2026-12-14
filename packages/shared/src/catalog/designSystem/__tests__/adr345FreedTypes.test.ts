import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { installThemeMaps } from "../../runtime/themeMaps";
import { setActiveDesignSystem } from "../active";
import { designSystemComponentsCss, designSystemGeneratedSheets } from "../css";
import { hydrateDesignSystem } from "../hydrate";
import { replacementRefusal } from "../replacement";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";

// ADR-345 Phase 2 · 2e-2 — the types whose manual sheet declarations are gone (user decision 1): a set may
// replace them, and its bundle paints them from the set's rule alone (no manual rule names them).

const STYLES = path.resolve(__dirname, "../../../components/styles");
const read = (file: string) => fs.readFileSync(path.join(STYLES, file), "utf8");
const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
interface ProbeRule {
  sizes?: Record<string, { fontWeight?: unknown }>;
}
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<
  string,
  ProbeRule
>;

/** The types 2e-2 moved out of the manual layer (grows with each batch). */
const FREED = [
  "ToggleButton",
  "ToggleButtonGroup",
  "TextField",
  "NumberField",
] as const;
// (TextField · TextArea share a DOM root class — a set replaces them together, V9.)
const WITH_PARTNERS = [...FREED, "TextArea"];

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

describe("ADR-345 2e-2 — freed types", () => {
  it("are replaceable (no manual sheet, no Canvas box, not code-shaped)", () => {
    for (const type of WITH_PARTNERS)
      expect(replacementRefusal(type), type).toBeUndefined();
  });

  it("paint from the set's rule alone — a changed value reaches the bundle, no manual rule names them", () => {
    const rules: Record<string, ProbeRule> = {};
    const changed: Array<{ type: string; value: number }> = [];
    for (const type of WITH_PARTNERS) {
      const rule = json(table[type]);
      const size = Object.values(rule.sizes ?? {}).find(
        (block) => typeof block.fontWeight === "number",
      );
      if (size && FREED.includes(type as (typeof FREED)[number])) {
        size.fontWeight = 777;
        changed.push({ type, value: 777 });
      }
      rules[type] = rule;
    }
    const result = hydrateDesignSystem({
      id: "freed-probe",
      name: "Freed probe",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules,
    });
    if (!result.ok) throw new Error(JSON.stringify(result.rejections));
    const sheets = designSystemGeneratedSheets(result.set);
    const bundle = designSystemComponentsCss(result.set, read, { sheets });
    // (the rule's value is in the generated sheet the bundle carries)
    expect(changed.length).toBeGreaterThan(0);
    expect(bundle).toContain("font-weight: 777");
    // (the manual layer alone — generated sheets blanked — names none of them)
    const manual = designSystemComponentsCss(result.set, read, {
      sheets: new Map(),
      themeSeed: "",
    }).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const type of WITH_PARTNERS)
      expect(manual, type).not.toMatch(
        new RegExp(`\\.react-aria-${type}(?![A-Za-z])`),
      );
  });
});
