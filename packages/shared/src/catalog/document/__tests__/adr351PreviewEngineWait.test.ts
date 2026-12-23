/**
 * ADR-351 — the Preview is sent a document whose check needs the formula engine before the engine is
 * here (this file never loads it first). The edits that come meanwhile are not lost: the Preview
 * opens at the last of them, and asks for nothing.
 */
import { expect, it, vi } from "vitest";
import { loadFormulaEngine } from "../../../collections/formula/engine";
import { previewOfComputedParents } from "./previewEngineFixture";

it("the edits made while the engine loads are applied after the snapshot, in order", async () => {
  const { receiver, requests, snapshot, edit, shown } =
    await previewOfComputedParents();
  expect(receiver.receive(snapshot(4))).toEqual({ kind: "ignored" });
  // (A newer whole document takes the place of what was held.)
  receiver.receive(edit(4, "lost"));
  receiver.receive(snapshot(5));
  receiver.receive(edit(5, "two"));
  receiver.receive(edit(6, "three"));
  expect(receiver.graph).toBeUndefined();
  await loadFormulaEngine();
  await vi.waitFor(() => expect(receiver.revision).toBe(7));
  expect(shown()).toEqual({ kind: "set", value: "three" });
  expect(requests).toEqual([]);
});
