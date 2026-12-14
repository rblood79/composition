/**
 * ADR-345 Phase 1 (G1 · §4.1 · R12) — the condition consumer data against the real code: the DOM
 * condition classes cover the vocabulary, the Canvas paint input list is what
 * `catalogPaintConditions` returns, and the default set's paint branches on a condition the Canvas
 * never sets are a closed list.
 */
import { describe, expect, it } from "vitest";
import {
  CATALOG_PAINT_CONDITION_INPUTS,
  DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES,
  DOM_CONDITION_CLASSES,
} from "../designSystem/conditionConsumers";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import { catalogPaintConditions } from "../resolvers/paintConditions";
import {
  CONDITIONS,
  conditionTreeKeys,
  DOM_CONDITIONS,
  VALUE_CONDITIONS,
} from "../rule/conditionTree";

describe("ADR-345 condition consumers", () => {
  it("the two DOM condition classes are exactly DOM_CONDITIONS, without overlap", () => {
    const { transient, resting } = DOM_CONDITION_CLASSES;
    expect(transient).toHaveLength(6);
    expect(resting).toHaveLength(10);
    expect(transient.filter((c) => resting.includes(c))).toEqual([]);
    expect([...transient, ...resting].sort()).toEqual(
      [...DOM_CONDITIONS].sort(),
    );
  });

  it("the Canvas paint input list is what catalogPaintConditions returns", () => {
    const real = Object.keys(
      catalogPaintConditions({ size: "M", fillStyle: "outline" }),
    ).sort();
    expect(real).toEqual([...CATALOG_PAINT_CONDITION_INPUTS].sort());
    const vocabulary = new Set<string>([
      ...CONDITIONS,
      ...DOM_CONDITIONS,
      ...VALUE_CONDITIONS,
    ]);
    expect(real.filter((key) => !vocabulary.has(key))).toEqual([]);
  });

  it("the default set's paint branches the Canvas passes as false are a closed list", () => {
    const inputs = new Set(CATALOG_PAINT_CONDITION_INPUTS);
    const values = new Set<string>(VALUE_CONDITIONS);
    const found = new Set<string>();
    for (const [type, rule] of Object.entries(SPECTRUM2_DESIGN_SYSTEM.table))
      for (const variant of Object.values(rule.variants ?? {}))
        for (const [property, tree] of Object.entries(variant.paint ?? {}))
          for (const key of conditionTreeKeys(tree as never))
            if (key !== "default" && !inputs.has(key) && !values.has(key))
              found.add(`${type}.${property}:${key}`);
    expect([...found].sort()).toEqual([...DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES]);
  });
});
