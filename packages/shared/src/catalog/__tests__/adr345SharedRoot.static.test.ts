/**
 * ADR-345 Phase 1 (G1 · round 2 h11 · h15) — the DOM root owners and the required class targets of
 * the default design system set, from the real bindings and rules. A set that replaces a type must
 * keep them (V9 · V12, Phase 2): a shared root is replaced as a pair, a default `classAliases` entry
 * is never dropped.
 */
import { describe, expect, it } from "vitest";
import { activeComponentRulesTable } from "../designSystem/active";
import { catalogSharedRootOwner } from "../designSystem/sharedRoot";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import type { ComponentRule } from "../../types/catalog-style.types";

const TABLE = SPECTRUM2_DESIGN_SYSTEM.table as Readonly<
  Record<string, ComponentRule>
>;

describe("ADR-345 shared DOM roots and required class targets", () => {
  it("one shared root — TextArea is drawn by TextField's sheet", () => {
    const owners: Record<string, string> = {};
    for (const type of Object.keys(activeComponentRulesTable())) {
      const owner = catalogSharedRootOwner(type);
      if (owner) owners[type] = owner;
    }
    expect(owners).toEqual({ TextArea: "TextField" });
    // The owner has its own rule and sheet.
    expect(TABLE.TextField?.structure).toBeDefined();
  });

  it("the pair's common sizes write the same root values except height", () => {
    const area = TABLE.TextArea!.sizes ?? {};
    const field = TABLE.TextField!.sizes ?? {};
    const common = Object.keys(area).filter((size) => size in field);
    expect(common.length).toBeGreaterThan(0);
    for (const size of common) {
      const strip = (values: object) => {
        // (`boxEnd` · `boxGap` · `boxPaddingY` are the field box Group's lengths — TextField's end control,
        //  the multi-line box's top · bottom — not root values)
        const {
          height: _height,
          boxEnd: _boxEnd,
          boxGap: _boxGap,
          boxPaddingY: _boxPaddingY,
          ...rest
        } = values as Record<string, unknown>;
        return rest;
      };
      expect([size, strip(area[size]!)]).toEqual([size, strip(field[size]!)]);
    }
  });

  it("one rule names extra class targets — Input's TextArea and FieldBox", () => {
    const aliases: Record<string, readonly string[]> = {};
    for (const [type, rule] of Object.entries(TABLE)) {
      const list = rule.structure?.classAliases;
      if (list?.length) aliases[type] = list;
    }
    expect(aliases).toEqual({ Input: ["TextArea", "FieldBox"] });
  });
});
