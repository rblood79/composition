import { describe, expect, it } from "vitest";
import { DataOpSchema } from "@composition/shared";
import { reduceDataOps } from "./dataChange";
import { collectionUpdateToOps } from "./dataChangeDiff";

const action = {
  id: "ship",
  name: "출고",
  endpointId: "ship",
  required: ["id"],
  confirmation: "출고합니까?",
  refresh: ["orders"],
};
describe("업무 동작 저장 왕복", () => {
  it("생성·수정·undo·삭제 복원에서도 정의를 보존한다", () => {
    const created = reduceDataOps(
      new Map(),
      [
        DataOpSchema.parse({
          op: "create_collection",
          id: "orders",
          name: "Orders",
          schema: [],
          actions: [action],
        }),
      ],
      { projectId: "p" },
    );
    const table = created.collections.get("orders")!;
    expect(table.actions).toEqual([action]);
    const ops = collectionUpdateToOps(table, {
      actions: [{ ...action, name: "확정" }],
    }).ops;
    const updated = reduceDataOps(created.collections, ops, { projectId: "p" });
    const restored = reduceDataOps(
      updated.collections,
      JSON.parse(JSON.stringify(updated.inverse)),
      { projectId: "p" },
    );
    expect(restored.collections.get("orders")!.actions).toEqual([action]);
    const removed = reduceDataOps(
      restored.collections,
      [{ op: "delete_collection", collectionId: "orders" }],
      { projectId: "p" },
    );
    const back = reduceDataOps(
      removed.collections,
      JSON.parse(JSON.stringify(removed.inverse)),
      { projectId: "p" },
    );
    expect(back.collections.get("orders")!.actions).toEqual([action]);
  });
});
