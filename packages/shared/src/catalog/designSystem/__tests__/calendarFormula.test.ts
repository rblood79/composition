/**
 * ADR-345 — X's calendar: a day cell (and the header's nav Buttons) is a one-line control, the header stands
 * `py` over the grid. The Canvas and the DOM read the cell side from one slot (the CalendarGrid rule).
 */
import { afterEach, describe, expect, it } from "vitest";
import { activeComponentRulesTable, setActiveDesignSystem } from "../active";
import { FORMULA_DESIGN_SYSTEM } from "../formula";
import { hydrateDesignSystem } from "../hydrate";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { controlLadder } from "../formula/ladder";
import { manualBoxRule } from "../../document/manualBoxRules";
import { resolveToken, type TokenRef } from "@composition/rendering";
import { catalogCalendarCellSize } from "../../resolvers/resolveCatalogRuleCanvasBox";

const M = controlLadder().M;

describe("formula calendar", () => {
  afterEach(() => setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM));

  it("keeps the default's sizes", () => {
    expect(catalogCalendarCellSize(7)).toBe(30);
    expect(activeComponentRulesTable().Calendar.sizes.M!.gap).toBe(24);
    expect(manualBoxRule("CalendarGrid")!.visual!.width).toBe(238);
  });

  it("draws the heading at the line height its DOM block names", () => {
    const heading = manualBoxRule("CalendarMonth")!.parts!.find(
      (part) => part.childType === "CalendarHeading",
    )!;
    const fontSize = resolveToken(heading.visual.fontSize as TokenRef);
    // (`line-height: var(--text-base--line-height)` — the generator writes the token's 20 / 16)
    expect(Number(fontSize) * Number(heading.visual.lineHeight)).toBe(17.5);
  });

  it("makes the cell a control and the grid follow it", () => {
    const result = hydrateDesignSystem(FORMULA_DESIGN_SYSTEM);
    if (!result.ok) throw new Error(JSON.stringify(result.rejections));
    setActiveDesignSystem(result.set);
    expect(catalogCalendarCellSize(7)).toBe(M.height);
    expect(manualBoxRule("CalendarGrid")!.visual!.width).toBe(
      7 * (M.height + 4),
    );
    for (const type of ["Calendar", "RangeCalendar"] as const)
      expect(activeComponentRulesTable()[type].sizes.M!.gap).toBe(M.py);
  });
});
