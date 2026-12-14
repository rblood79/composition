import { describe, expect, it } from "vitest";
import { withLimitCells } from "../../../collections/limitCells";
import { loadFormulaEngine } from "../../../collections/formula/engine";
import { limitLevelOptions } from "../../../collections/limitLevel";

/**
 * ADR-343 Phase 5 — a limit cell over a computed value is read again once the formula engine is
 * loaded: the first read (engine not loaded) leaves the computed cell empty, and a rows array that
 * stays the same must not keep that answer. (A fresh test file: the engine is loaded here.)
 */
const SCHEMA = [
  { id: "d-fill", key: "fill", type: "number" },
  {
    id: "d-dbl",
    key: "dbl",
    type: "number",
    formula: "'d-fill' * 2",
    limit: { max: 100 },
  },
  {
    id: "d-lvl",
    key: "lvl",
    type: "string",
    options: limitLevelOptions(),
    limitPart: { of: "d-dbl", part: "level" },
  },
] as never;

describe("withLimitCells keeps no answer from before the formula engine loaded", () => {
  it("the same rows · schema read after the engine loads give the grade", async () => {
    const rows = [{ fill: 30 }, { fill: 50 }];
    const before = withLimitCells(rows, SCHEMA, () => undefined as never);
    expect(before.map((row) => (row as { lvl: unknown }).lvl)).not.toEqual([
      "normal",
      "over",
    ]);
    await loadFormulaEngine();
    const after = withLimitCells(rows, SCHEMA, () => undefined as never);
    expect(after.map((row) => (row as { lvl: unknown }).lvl)).toEqual([
      "normal",
      "over",
    ]);
  });
});
