/**
 * ADR-353 Phase 3 (G1) — the rule rows a Publish document installs read as the build-time table's.
 *
 * Every row is stored (`storeRuleRow`), sent through JSON and installed into the Publish table
 * (`scopedRuleTableSource.ts`), then compared with the row it came from: values, which keys are
 * getters, the length ref a getter reads, and which keys a size takes from the default size.
 */
import { isFilledSizeKey, ruleSizeLengthRef } from "@composition/rendering";
import { describe, expect, it } from "vitest";
import { COMPONENT_RULES_TABLE } from "../../generated/componentRulesTable";
import { storeRuleRow } from "../ruleRowStoredForm";
import {
  CatalogRuleNotInstalledError,
  DEFAULT_RULE_TABLE,
  declareRuleRows,
  installStoredRuleRows,
  installWholeRuleTable,
  ruleRowInstalled,
} from "../scopedRuleTableSource";

const WHOLE = COMPONENT_RULES_TABLE as unknown as Record<string, object>;
const SCOPED = DEFAULT_RULE_TABLE as unknown as Record<string, object>;
const NAMES = Object.keys(WHOLE);

/** What differs between a row and its installed copy (paths — at most a dozen). */
function differences(a: unknown, b: unknown, path: string, out: string[]) {
  if (out.length > 12) return;
  if (
    typeof a !== typeof b ||
    Array.isArray(a) !== Array.isArray(b) ||
    (a === null) !== (b === null)
  )
    return void out.push(`${path}: kind`);
  if (typeof a !== "object" || a === null)
    return void (
      Object.is(a, b) || out.push(`${path}: ${String(a)} ≠ ${String(b)}`)
    );
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
    const at = `${path}.${key}`;
    if (!(key in left) || !(key in right)) {
      out.push(`${at}: ${key in left ? "missing" : "added"}`);
      continue;
    }
    const getter = (value: object) =>
      Boolean(Object.getOwnPropertyDescriptor(value, key)?.get);
    if (getter(left) !== getter(right)) out.push(`${at}: getter`);
    if (ruleSizeLengthRef(left, key) !== ruleSizeLengthRef(right, key))
      out.push(`${at}: length ref`);
    if (isFilledSizeKey(left, key) !== isFilledSizeKey(right, key))
      out.push(`${at}: filled`);
    differences(left[key], right[key], at, out);
  }
}

describe("ADR-353 Phase 3 — rule rows as a Publish document installs them", () => {
  it("a declared row that is not installed throws when read — and is not listed", () => {
    declareRuleRows(NAMES);
    expect(Object.keys(SCOPED)).toEqual([]);
    expect("Button" in SCOPED).toBe(true);
    expect(() => SCOPED.Button).toThrow(CatalogRuleNotInstalledError);
    // (a name the build does not know is no row — as in the whole table)
    expect(SCOPED.NoSuchType).toBeUndefined();
  });

  it("every row installed from its stored form reads as the table's row", () => {
    const stored = JSON.parse(
      JSON.stringify(
        Object.fromEntries(
          NAMES.map((name) => [name, storeRuleRow(name, WHOLE[name])]),
        ),
      ),
    ) as Record<string, unknown>;
    // (two installs — a row installed before is kept, the rest arrive later)
    const half = Math.floor(NAMES.length / 2);
    const pick = (names: string[]) =>
      Object.fromEntries(names.map((name) => [name, stored[name]]));
    installStoredRuleRows(pick(NAMES.slice(0, half)));
    expect(ruleRowInstalled(NAMES[0]!)).toBe(true);
    expect(ruleRowInstalled(NAMES[half]!)).toBe(false);
    const first = SCOPED[NAMES[0]!];
    installStoredRuleRows(pick(NAMES));
    expect(SCOPED[NAMES[0]!]).toBe(first);
    const differing: string[] = [];
    for (const name of NAMES) {
      const out: string[] = [];
      differences(WHOLE[name], SCOPED[name], name, out);
      if (out.length) differing.push(...out.slice(0, 3));
    }
    expect(differing).toEqual([]);
    expect(Object.keys(SCOPED).sort()).toEqual([...NAMES].sort());
  });

  it("the whole table installs in its own key order, with its own rows", () => {
    installWholeRuleTable(COMPONENT_RULES_TABLE);
    expect(Object.keys(SCOPED)).toEqual(NAMES);
    for (const name of NAMES) expect(SCOPED[name]).toBe(WHOLE[name]);
  });
});
