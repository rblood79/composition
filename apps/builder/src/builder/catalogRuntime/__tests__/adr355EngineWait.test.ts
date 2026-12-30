import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { describe, expect, it } from "vitest";
import {
  formulaRuntimeSync,
  loadFormulaEngine,
} from "../../../../../../packages/shared/src/collections/formula/engine";
import {
  applyOps,
  collectionsOf,
  formulaField,
  openWorkspace,
} from "./support/sampleWorldHarness";

/** ADR-355 F5 — an aggregate that sums a formula field, before the formula engine is loaded. */
const ORDERS: DataOp[] = [
  {
    op: "create_collection",
    id: "docs",
    name: "docs",
    keyField: "d-id",
    schema: [
      { id: "d-id", key: "id", type: "string" },
      {
        id: "d-total",
        key: "total",
        type: "number",
        rollup: {
          from: { collectionId: "lines", field: "l-doc" },
          fn: "sum",
          field: "l-amount",
        },
      },
    ],
    rows: [{ id: "d1" }],
  },
  {
    op: "create_collection",
    id: "lines",
    name: "lines",
    keyField: "l-id",
    schema: [
      { id: "l-id", key: "id", type: "string" },
      {
        id: "l-doc",
        key: "doc",
        type: "reference",
        reference: { collectionId: "docs", keyField: "d-id", constraints: {} },
      },
      { id: "l-qty", key: "qty", type: "number" },
      { id: "l-price", key: "price", type: "number" },
      formulaField("l-amount", "amount", "'l-qty' * 'l-price'"),
    ],
    rows: [{ id: "l1", doc: "d1", qty: 2, price: 30 }],
  },
];

describe("ADR-355 F5 — a change that needs the formula engine", () => {
  it("is refused while the engine is not loaded (the defect Phase 1 repairs)", async () => {
    const workspace = await openWorkspace("adr355-cold");
    expect(formulaRuntimeSync()).toBeUndefined();
    await expect(applyOps(ORDERS)).rejects.toMatchObject({
      code: "DERIVED_ENGINE_NOT_READY",
    });
    expect(collectionsOf(workspace)).toHaveLength(0);
    // (The refusal starts the load: the same change goes in once it is here.)
    await loadFormulaEngine();
    await applyOps(ORDERS);
    expect(collectionsOf(workspace)).toHaveLength(2);
  });
});
