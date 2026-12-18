import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { installThemeMaps } from "../../runtime/themeMaps";
import { setActiveDesignSystem } from "../active";
import { designSystemComponentsCss, designSystemGeneratedSheets } from "../css";
import {
  catalogButtonGroupGap,
  catalogTabIndicatorStyles,
  manualBoxRule,
} from "../../document/manualBoxRules";
import { hydrateDesignSystem } from "../hydrate";
import { manualSheetPaintedNames } from "../manualScope";
import { replacementRefusal } from "../replacement";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { storedRuleOf } from "../authoring";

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
  "Badge",
  "Switch",
  "Radio",
  "RadioGroup",
  "Checkbox",
  "CheckboxGroup",
  "Tab",
  "Tabs",
  "TabList",
  "TabPanel",
  "SelectionIndicator",
  // 4 — the Select (the rule already carried the trigger's padding · value · popover; its one manual name was a
  //     calendar header's picker, a Calendar-owned part)
  "Select",
  // 5 — the Tag family (`TagGroup.css` is empty: its declarations are the TagGroup rule's part styles)
  "Tag",
  "TagGroup",
  "TagList",
  // 3b-0 — the input box (its one manual declaration, a dead nested block of `ColorPicker.css`, was deleted)
  "Input",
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
      const rule = storedRuleOf(type);
      const size = Object.values<any>(rule.sizes ?? {}).find(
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
    // (the sheets `index.css` imports — a Builder-panel sheet outside the bundle, as `ComponentList.css`,
    //  is no manual layer of the set)
    const imported = [...read("index.css").matchAll(/@import\s+"([^"]+)"/g)]
      .map((match) => match[1]!)
      .filter((file) => !file.includes("generated/"));
    for (const file of imported)
      for (const name of manualSheetPaintedNames(
        read(file),
        path.basename(file),
      ))
        painted.add(name);
    expect(manual.length).toBeGreaterThan(0);
    for (const type of WITH_PARTNERS)
      expect(painted.has(type), type).toBe(false);
  });
  it("the Canvas follows the set — a ButtonGroup's gap and an ActionButton badge's corner come from the active rule", () => {
    const group = storedRuleOf("ButtonGroup") as ProbeRule & {
      sizes: Record<string, { gap?: number }>;
    };
    group.sizes.M!.gap = 33;
    const action = storedRuleOf("ActionButton") as unknown as {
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
  it("the Canvas follows the set — a group's item row height and a Switch's text size come from the active rule", () => {
    type Sized = { sizes: Record<string, Record<string, unknown>> };
    const radio = storedRuleOf("Radio") as unknown as Sized;
    (radio.sizes.M!.indicator as { boxSize: unknown }).boxSize = 41;
    const checkbox = storedRuleOf("Checkbox") as unknown as Sized;
    (checkbox.sizes.M!.indicator as { boxSize: unknown }).boxSize = 43;
    const toggle = storedRuleOf("Switch") as unknown as Sized;
    toggle.sizes.M!.fontSize = "{typography.text-lg}";
    const result = hydrateDesignSystem({
      id: "toggle-follow-probe",
      name: "Toggle follow probe",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: { Radio: radio, Checkbox: checkbox, Switch: toggle },
    });
    if (!result.ok) throw new Error(JSON.stringify(result.rejections));
    const part = (owner: string, child: string) =>
      manualBoxRule(owner)?.parts?.find(
        (entry) => entry.childType === child && entry.size === "M",
      )?.visual;
    expect(part("RadioGroup", "Radio")).toEqual({
      minHeight: "{size.height-sm.M}",
    });
    expect(part("Switch", "Label")?.fontSize).toBe("{typography.text-sm}");
    setActiveDesignSystem(result.set);
    expect(part("RadioGroup", "Radio")).toEqual({ minHeight: 41 });
    expect(part("CheckboxGroup", "Checkbox")).toEqual({ minHeight: 43 });
    expect(part("Switch", "Label")?.fontSize).toBe("{typography.text-lg}");
  });
  it("the Canvas follows the set — the selected Tab's bar (thickness, vertical box, corner) comes from the active rules", () => {
    type Selectors = Record<string, { styles: Record<string, string> }>;
    const rootSelectors = (rule: unknown) =>
      (rule as { structure: { composition: { rootSelectors: Selectors } } })
        .structure.composition.rootSelectors;
    const tab = storedRuleOf("Tab");
    const list = storedRuleOf("TabList");
    rootSelectors(list)[
      '&[data-orientation="horizontal"] .react-aria-Tab .react-aria-SelectionIndicator'
    ]!.styles.height = "5px";
    rootSelectors(list)[
      '&[data-orientation="vertical"] .react-aria-Tab .react-aria-SelectionIndicator'
    ]!.styles.width = "6px";
    rootSelectors(tab)["& .react-aria-SelectionIndicator"]!.styles[
      "border-radius"
    ] = "3px";
    const result = hydrateDesignSystem({
      id: "tab-bar-probe",
      name: "Tab bar probe",
      tokens: json(SPECTRUM2_DESIGN_SYSTEM.tokens),
      rules: { Tab: tab, TabList: list },
    });
    if (!result.ok) throw new Error(JSON.stringify(result.rejections));
    const bar = () =>
      manualBoxRule("Tab")?.parts?.find(
        (part) => part.childType === "SelectionIndicator",
      )?.visual;
    expect(bar()).toEqual({ width: "100%", height: 2, radius: 9999 });
    expect(catalogTabIndicatorStyles("vertical").width).toBe("2px");
    setActiveDesignSystem(result.set);
    expect(bar()).toEqual({ width: "100%", height: 5, radius: 3 });
    expect(catalogTabIndicatorStyles("vertical").width).toBe("6px");
  });
});
