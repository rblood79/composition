import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { formulaRuntimeSync } from "../../../../../../packages/shared/src/collections/formula/engine";
import {
  applyOps,
  collectionsOf,
  openWorkspace,
  ORDERS,
  readRows,
} from "./support/sampleWorldHarness";

/**
 * ADR-355 G1 (c) — an aggregate that sums a formula field, sent before the formula engine is
 * loaded. One test to a file: the engine loads once for a module graph. Before Phase 1 this was
 * refused with `DERIVED_ENGINE_NOT_READY` (F5).
 */
it("goes in at the first try, in one step", async () => {
  const workspace = await openWorkspace("adr355-cold");
  const before = workspace.runtime.graph.revision;
  expect(formulaRuntimeSync()).toBeUndefined();
  await applyOps(ORDERS);
  expect(workspace.runtime.graph.revision).toBe(before + 1);
  expect(readRows("docs")).toMatchObject([{ id: "d1", total: 60 }]);
  workspace.undo();
  await workspace.runtime.settled();
  expect(collectionsOf(workspace)).toHaveLength(0);
});
