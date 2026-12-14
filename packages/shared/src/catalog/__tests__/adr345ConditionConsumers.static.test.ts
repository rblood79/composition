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
  paintDomOnlyBranches,
  ruleConditionIssues,
} from "../designSystem/conditionConsumers";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import { catalogPaintConditions } from "../resolvers/paintConditions";
import {
  CONDITIONS,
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
    // (the validator's own judgement — `paintDomOnlyBranches`, V3)
    const found = Object.entries(SPECTRUM2_DESIGN_SYSTEM.table).flatMap(
      ([type, rule]) => paintDomOnlyBranches(type, rule),
    );
    expect(found.sort()).toEqual([...DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES]);
  });

  it("no default rule has a condition a replacing rule is refused for (V3 on the default table)", () => {
    const issues = Object.entries(SPECTRUM2_DESIGN_SYSTEM.table).flatMap(
      ([type, rule]) =>
        ruleConditionIssues(type, rule as never, rule as never).map(
          (issue) => `${type}.${issue.path}:${issue.condition}`,
        ),
    );
    expect(issues).toEqual([]);
  });
});
