/** ADR-351 — a Preview sent a document whose check needs the formula engine. */
import { documentOf } from "../../commands/__tests__/fixture";
import { CatalogPreviewReceiver } from "../../preview/receiver";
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
export const PARTS = {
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

export async function previewOfComputedParents() {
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
  /** The page's one text, as the replica holds it. */
  const shown = () =>
    (receiver.graph?.getEntry("project:node:title" as never) as NodeEntry)
      ?.props.children;
  return { receiver, requests, snapshot, edit, at, shown };
}
