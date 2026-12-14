import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { installThemeMaps } from "../../runtime/themeMaps";
import { setActiveDesignSystem } from "../active";
import { designSystemComponentsCss, designSystemGeneratedSheets } from "../css";
import {
  catalogButtonGroupGap,
  manualBoxRule,
} from "../../document/manualBoxRules";
import { hydrateDesignSystem } from "../hydrate";
import { manualSheetPaintedNames } from "../manualScope";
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
  "Button",
  "ActionButton",
  "ButtonGroup",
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
    });
    // (a name scoped to the parts without a catalog node, or a container's own part, is not a declaration
    //  on the type's nodes — `manualScope.ts`; the bundle is one text, so the sheets' container-owned
    //  patterns are applied sheet by sheet over the files the bundle inlines)
    const painted = new Set<string>();
    for (const file of fs.readdirSync(STYLES).filter((f) => f.endsWith(".css")))
      for (const name of manualSheetPaintedNames(read(file), file))
        painted.add(name);
    expect(manual.length).toBeGreaterThan(0);
    for (const type of WITH_PARTNERS)
      expect(painted.has(type), type).toBe(false);
  });
  it("the Canvas follows the set — a ButtonGroup's gap and an ActionButton badge's corner come from the active rule", () => {
    const group = json(table.ButtonGroup) as ProbeRule & {
      sizes: Record<string, { gap?: number }>;
    };
    group.sizes.M!.gap = 33;
    const action = json(table.ActionButton) as unknown as {
      structure: {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      };
    };
    action.structure.composition.sizeSelectors.M![".react-aria-Badge"]![
      "border-radius"
    ] = "7px";
    const result = hydrateDesignSystem({
      id: "canvas-follow-probe",
      name: "Canvas follow probe",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: { ButtonGroup: group, ActionButton: action },
    });
    if (!result.ok) throw new Error(JSON.stringify(result.rejections));
    expect(catalogButtonGroupGap("M")).toBe(12);
    setActiveDesignSystem(result.set);
    expect(catalogButtonGroupGap("M")).toBe(33);
    const gaps = manualBoxRule("ButtonGroup")?.conditional?.filter(
      (entry) => entry.when.size === "M" && entry.visual?.gap !== undefined,
    );
    expect(gaps?.map((entry) => entry.visual?.gap)).toEqual([33]);
    const corner = manualBoxRule("ActionButton")?.parts?.find(
      (part) => part.size === "M",
    );
    expect(corner?.visual).toEqual({ radius: "7px" });
  });
});
