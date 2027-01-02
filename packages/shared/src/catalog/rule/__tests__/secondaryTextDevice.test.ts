/**
 * Timeline's date · description and Step's description are one step under their title (`text-2xs` · `xs` · `sm` …):
 * a literal px stayed the desktop size on a touch device while the title grew, so the line under the title
 * ended smaller than the ladder's step. They read the step's variable like every other Text.
 */
import { describe, expect, it } from "vitest";
import { TIMELINE_ITEM_RULE as TIMELINE_ITEM_RULE_NEUTRAL } from "../timeline";
import { STEP_RULE as STEP_RULE_NEUTRAL } from "../stepList";
import { connectRules } from "../../connection/webSelectors";

const STEP_RULE = connectRules(STEP_RULE_NEUTRAL);
const TIMELINE_ITEM_RULE = connectRules(TIMELINE_ITEM_RULE_NEUTRAL);

type SizeSelectors = Record<string, Record<string, Record<string, string>>>;
const selectorsOf = (rule: unknown): SizeSelectors =>
  (rule as { structure: { composition: { sizeSelectors: SizeSelectors } } })
    .structure.composition.sizeSelectors;

describe("a secondary text follows the device ladder", () => {
  it("Timeline: date and description are the step under the title", () => {
    const sizes = selectorsOf(TIMELINE_ITEM_RULE);
    const fontOf = (size: string, slot: string) =>
      sizes[size]![`.react-aria-Text[slot="${slot}"]`]!["font-size"];
    for (const slot of ["date", "description"]) {
      expect(fontOf("S", slot)).toBe("var(--text-2xs)");
      expect(fontOf("M", slot)).toBe("var(--text-xs)");
      expect(fontOf("L", slot)).toBe("var(--text-sm)");
    }
  });

  it("Step: the description is the step under the label", () => {
    const sizes = selectorsOf(STEP_RULE);
    const fontOf = (size: string) =>
      sizes[size]!['.react-aria-Text[slot="description"]']!["font-size"];
    expect(fontOf("S")).toBe("var(--text-2xs)");
    expect(fontOf("M")).toBe("var(--text-xs)");
    expect(fontOf("L")).toBe("var(--text-sm)");
    expect(fontOf("XL")).toBe("var(--text-base)");
  });
});
