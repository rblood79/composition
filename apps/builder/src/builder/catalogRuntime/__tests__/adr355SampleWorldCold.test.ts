import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { formulaRuntimeSync } from "../../../../../../packages/shared/src/collections/formula/engine";
import { COVER_MODEL } from "../../panels/datatable/presets/world/__tests__/support/coverModel";
import { buildSampleChange } from "../../panels/datatable/presets/world/build";
import {
  applyOps,
  checked,
  collectionsOf,
  openWorkspace,
} from "./support/sampleWorldHarness";

/** ADR-355 G1 — a world whose model sums a formula goes in at the first try (the engine cold). */
it("a sample world with a computed aggregate is made at the first try", async () => {
  const workspace = await openWorkspace("adr355-world-cold");
  const { ops } = buildSampleChange(
    {
      industry: "manufacturing",
      size: "small",
      seed: 3,
      refDate: "2026-12-31",
      locale: "ko",
    },
    [COVER_MODEL],
    { newId: () => crypto.randomUUID() },
  );
  expect(formulaRuntimeSync()).toBeUndefined();
  await applyOps(ops);
  expect(collectionsOf(workspace)).toHaveLength(15);
  expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
  workspace.undo();
  await workspace.runtime.settled();
  expect(collectionsOf(workspace)).toHaveLength(0);
});
