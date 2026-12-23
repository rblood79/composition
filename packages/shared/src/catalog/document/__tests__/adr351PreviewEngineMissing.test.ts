/**
 * ADR-351 — the formula engine cannot be loaded (its chunk fails): the Preview still opens the
 * document the Builder judged, follows its edits, and shows no count it cannot know.
 */
import { expect, it, vi } from "vitest";
import { withRollupCells } from "../../../collections/rollupCells";
import { withComputedCells } from "../../../collections/formula/compute";
import { viewRunSchema } from "../../../collections/view/evaluate";
import { PARTS, previewOfComputedParents } from "./previewEngineFixture";

vi.mock("../../../collections/formula/instance", () => ({
  createFormulaEngine: () => Promise.reject(new Error("chunk load failed")),
}));

it("opens at the last edit, then takes edits of the page and of the tables", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { receiver, requests, snapshot, edit, at, shown } =
    await previewOfComputedParents();
  receiver.receive(snapshot(4));
  receiver.receive(edit(4, "two"));
  await vi.waitFor(() => expect(receiver.revision).toBe(5));
  expect(shown()).toEqual({ kind: "set", value: "two" });
  expect(receiver.receive(edit(5, "three"))).toMatchObject({ kind: "delta" });
  expect(
    receiver.receive({
      type: "CATALOG_DELTA",
      ...at,
      baseRevision: 6,
      revision: 7,
      changed: [{ ...PARTS, name: "Renamed" }],
      removedIds: [],
    }),
  ).toMatchObject({ kind: "delta" });
  // (Another whole document opens at once.)
  expect(receiver.receive(snapshot(8))).toMatchObject({ kind: "snapshot" });
  // (Every other check holds.)
  const broken = snapshot(9) as { document: { entries: object } };
  broken.document = {
    ...broken.document,
    entries: {
      ...broken.document.entries,
      [PARTS.id]: {
        ...PARTS,
        schema: PARTS.schema.filter((field) => field.id !== "f-parent"),
      },
    },
  };
  expect(receiver.receive(broken)).toMatchObject({ kind: "rejected" });
  expect(requests).toEqual([]);
  expect(log).toHaveBeenCalledTimes(1);
  log.mockRestore();
});

it("a count of rows gathered by a computed field stays empty, not 0", () => {
  const schema = viewRunSchema(PARTS.schema as never);
  const rows = withComputedCells(
    [
      { code: "A", raw: null },
      { code: "B", raw: "A" },
    ],
    PARTS.schema as never,
  );
  const counted = withRollupCells(rows, schema, () => ({ schema, rows }));
  expect(counted.map((row) => (row as { count?: unknown }).count)).toEqual([
    null,
    null,
  ]);
});

it("nor is one that reads a computed field through its period or a limit's grade", () => {
  const parent = [{ id: "A" }];
  const child = [{ parent: "A", raw: "2099-01-01", qty: 3 }];
  const up = { collectionId: "p", keyField: "p-id" };
  const childSchema = viewRunSchema([
    { id: "c-parent", key: "parent", type: "string", reference: up },
    { id: "c-raw", key: "raw", type: "date" },
    { id: "c-qty", key: "qty", type: "number" },
    { id: "c-start", key: "start", type: "date", formula: "'c-raw'" },
    {
      id: "c-double",
      key: "double",
      type: "number",
      formula: "'c-qty' * 2",
      limit: { max: 5 },
    },
    {
      id: "c-grade",
      key: "grade",
      type: "string",
      limitPart: { of: "c-double", part: "level" },
    },
  ] as never);
  const count = (rollup: object) => {
    const schema = viewRunSchema([
      { id: "p-id", key: "id", type: "string" },
      {
        id: "p-n",
        key: "n",
        type: "number",
        rollup: { from: { collectionId: "c", field: "c-parent" }, ...rollup },
      },
    ] as never);
    const [row] = withRollupCells(parent, schema, () => ({
      schema: childSchema,
      rows: child,
      periods: [{ id: "life", start: "c-start" }] as never,
    }));
    return (row as { n?: unknown }).n ?? null;
  };
  expect(count({ fn: "count" })).toBe(1);
  expect(count({ fn: "count", period: "life" })).toBeNull();
  expect(count({ fn: "uniqueCount", field: "c-grade" })).toBeNull();
});
