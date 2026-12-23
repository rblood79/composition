/**
 * ADR-351 — the Preview is sent a document whose check needs the formula engine before the engine is
 * here (this file never loads it first). The edits that come meanwhile are not lost: the Preview
 * opens at the last of them, and asks for nothing.
 */
import { expect, it, vi } from "vitest";
import { documentOf } from "../../commands/__tests__/fixture";
import { CatalogPreviewReceiver } from "../../preview/receiver";
import { loadFormulaEngine } from "../../../collections/formula/engine";
import { buildCodeCatalogLibrary } from "../codeCatalogLibrary";
import type { NodeEntry } from "../types";

const text = (value: string) =>
  ({
    kind: "node",
    id: "project:node:title",
    definitionId: "lib:definition:text",
    children: [],
    props: { children: { kind: "set", value } },
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as unknown as NodeEntry;
/** Rows counted by a computed parent: its definition is judged by the engine. */
const PARTS = {
  kind: "collection",
  id: "data:collection:parts",
  name: "Parts",
  keyField: "f-code",
  useMockData: true,
  mockData: [],
  schema: [
    { id: "f-code", key: "code", type: "string" },
    { id: "f-raw", key: "raw", type: "string" },
    {
      id: "f-parent",
      key: "parent",
      type: "string",
      formula: "'f-raw'",
      reference: {
        collectionId: "parts",
        keyField: "f-code",
        hierarchy: { name: "Assembly", kind: "containment" },
      },
    },
    {
      id: "f-count",
      key: "count",
      type: "number",
      rollup: {
        from: { collectionId: "parts", field: "f-parent" },
        fn: "count",
      },
    },
  ],
};

it("the edits made while the engine loads are applied after the snapshot, in order", async () => {
  const library = await buildCodeCatalogLibrary();
  const base = documentOf([text("one")], ["title"]);
  const document = {
    ...base,
    entries: {
      ...base.entries,
      [base.projectId]: {
        ...base.entries[base.projectId],
        collectionIds: [PARTS.id],
      },
      [PARTS.id]: PARTS,
    },
  } as never;
  const requests: unknown[] = [];
  const receiver = new CatalogPreviewReceiver(library, (request) =>
    requests.push(request),
  );
  const at = { version: 1, projectId: base.projectId };
  const snapshot = (revision: number) => ({
    type: "CATALOG_SNAPSHOT",
    ...at,
    revision,
    document,
  });
  const edit = (baseRevision: number, value: string) => ({
    type: "CATALOG_DELTA",
    ...at,
    baseRevision,
    revision: baseRevision + 1,
    changed: [text(value)],
    removedIds: [],
  });
  expect(receiver.receive(snapshot(4))).toEqual({ kind: "ignored" });
  // (A newer whole document takes the place of what was held.)
  receiver.receive(edit(4, "lost"));
  receiver.receive(snapshot(5));
  receiver.receive(edit(5, "two"));
  receiver.receive(edit(6, "three"));
  expect(receiver.graph).toBeUndefined();
  await loadFormulaEngine();
  await vi.waitFor(() => expect(receiver.revision).toBe(7));
  expect(
    (receiver.graph!.getEntry("project:node:title" as never) as NodeEntry).props
      .children,
  ).toEqual({ kind: "set", value: "three" });
  expect(requests).toEqual([]);
});
