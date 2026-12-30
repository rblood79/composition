import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setDataEntries } from "../../../../../../packages/shared/src/catalog/commands/data";
import {
  CatalogGraph,
  createCatalogGraph,
} from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { relatedCollectionsOf } from "../../../../../../packages/shared/src/collections/relatedCollections";
import type { DataField } from "../../../types/builder/data.types";
import { useDataStore } from "../../stores/data";
import { bindCatalogDataStore } from "../catalogDataStore";
import { connectNewHierarchy } from "../connectNewHierarchy";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-351 Decision 3 · §4.5 · G3 — 「새 계층」 declares and connects in one step: the binding keeps its
 * view · roles, one undo takes all of it, a refusal writes nothing. And the document refuses — at a
 * commit and when it opens — what is no declared hierarchy.
 */
const TABLE = "project:node:placed" as NodeId;
const target = { kind: "node" as const, id: TABLE };
const COLLECTION = "data:collection:parts" as DataBindingRef["collectionId"];
let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
beforeEach(async () => {
  library ??= await buildCodeCatalogLibrary();
});

const FIELDS: DataField[] = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-up", key: "up", type: "string", label: "Belongs to" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-more", key: "more", type: "boolean" },
  { id: "f-kids", key: "kids", type: "array" },
];
async function open(
  binding: Partial<DataBindingRef>,
  schema: DataField[] = FIELDS,
  endpoint?: Record<string, unknown>,
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr351" as EntryId<"project">,
        name: "ADR-351",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr351-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  useDataStore.getState().reset();
  bindCatalogDataStore(workspace);
  await useDataStore.getState().applyDataChange({
    ops: [
      {
        op: "create_collection",
        id: "parts",
        name: "Parts",
        schema,
        rows: [],
        source: endpoint ? "api" : "manual",
      },
      ...(endpoint
        ? [
            {
              op: "define_api_server" as const,
              server: { key: "api", baseUrl: "https://api.example.test" },
            },
            {
              op: "define_endpoint" as const,
              endpoint: {
                name: "parts",
                method: "GET" as const,
                server: "api",
                path: "/parts",
                queryParams: [
                  {
                    key: "parent",
                    value: "{{ parentKey }}",
                    type: "string" as const,
                    required: false,
                  },
                ],
                keysUnique: true,
                targetCollectionId: "parts",
                ...endpoint,
              },
            },
          ]
        : []),
    ],
    origin: "user",
  } as never);
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: TABLE,
          definitionId: catalogPaletteDefinitionId(library, "Table"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [TABLE],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    catalogBindingCommand(
      [target],
      { collectionId: COLLECTION, fieldMap: {}, ...binding } as DataBindingRef,
      workspace.newId,
    ),
  );
  const document = () => workspace.runtime.graph.exportDocument();
  const node = () =>
    workspace.runtime.graph.getEntry(TABLE) as NodeEntry | undefined;
  const table = () => useDataStore.getState().collections.get("parts")!;
  return { workspace, document, node, table };
}
const entriesOf = (document: ReturnType<CatalogGraph["exportDocument"]>) =>
  JSON.stringify(document.entries);

describe("ADR-351 §4.5 — a new hierarchy from the connection", () => {
  it("declares the key · the hierarchy and connects it; the view and other roles stay; one undo, one redo", async () => {
    const view = {
      where: {
        id: "w",
        op: "and",
        items: [
          {
            id: "c",
            fields: [["data:field:f-name"]],
            op: "contains",
            value: "x",
          },
        ],
      },
    } as never;
    const h = await open({
      view,
      fieldMap: {
        value: "data:field:f-id",
        disabled: "data:field:f-more",
        children: "data:field:f-kids",
      },
    });
    const before = entriesOf(h.document());
    expect(
      await connectNewHierarchy(
        h.workspace,
        target,
        h.table(),
        { kind: "field", fieldId: "f-up" },
        "New hierarchy",
      ),
    ).toEqual({ templateTaken: false });
    expect(h.node()!.binding).toEqual({
      collectionId: COLLECTION,
      view,
      fieldMap: {
        value: "data:field:f-id",
        disabled: "data:field:f-more",
        parentId: "data:field:f-up",
      },
    });
    expect(h.table().keyField).toBe("f-id");
    expect(h.table().schema[1]).toMatchObject({
      type: "reference",
      reference: {
        collectionId: "parts",
        keyField: "f-id",
        hierarchy: { name: "Belongs to", kind: "other" },
      },
    });
    const after = entriesOf(h.document());
    h.workspace.undo();
    expect(entriesOf(h.document())).toBe(before);
    h.workspace.redo();
    expect(entriesOf(h.document())).toBe(after);
    // (The rows under a row are a related list now — by the name of the kind's lower side.)
    expect(
      relatedCollectionsOf([h.table()] as never, h.table() as never, () => "C"),
    ).toEqual([
      {
        collectionId: "parts",
        collectionName: "Parts",
        field: { id: "f-up", key: "up" },
        keyFieldId: "f-id",
        name: "C",
      },
    ]);
  });

  it("no column can be the key: nothing is written", async () => {
    const h = await open({}, [
      { id: "f-code", key: "code", type: "string" },
      { id: "f-up", key: "up", type: "string" },
    ]);
    const before = entriesOf(h.document());
    expect(
      await connectNewHierarchy(
        h.workspace,
        target,
        h.table(),
        { kind: "field", fieldId: "f-up" },
        "New hierarchy",
      ),
    ).toEqual({ refuse: "key" });
    expect(entriesOf(h.document())).toBe(before);
  });

  it("rows with no parent column (사용자 결정 8): a field the requests fill, and the address mapped to it — one undo", async () => {
    const h = await open(
      {},
      [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-more", key: "more", type: "boolean" },
      ],
      {},
    );
    const before = entriesOf(h.document());
    await connectNewHierarchy(
      h.workspace,
      target,
      h.table(),
      { kind: "request", label: "Parent" },
      "New hierarchy",
    );
    const made = h.table().schema[2]!;
    expect(made).toMatchObject({
      key: "parentId",
      reference: {
        hierarchy: {
          name: "Parent",
          hasChildren: "f-more",
          parentFromRequest: true,
        },
      },
    });
    const endpoint = () =>
      [...useDataStore.getState().apiEndpoints.values()][0]!;
    expect(endpoint().querySerialization).toEqual({
      kind: "none",
      childTemplateField: "parentId",
    });
    expect(h.node()!.binding!.fieldMap).toEqual({
      parentId: `data:field:${made.id}`,
    });
    h.workspace.undo();
    expect(entriesOf(h.document())).toBe(before);
    h.workspace.redo();
    // (Another hierarchy does not take the address over.)
    expect(
      await connectNewHierarchy(
        h.workspace,
        target,
        h.table(),
        { kind: "request", label: "Other" },
        "New hierarchy",
      ),
    ).toEqual({ refuse: "template" });
    expect(endpoint().querySerialization?.childTemplateField).toBe("parentId");
  });
});

describe("ADR-351 G3 — a commit and an opened document refuse the same", () => {
  const self = (patch: Record<string, unknown> = {}, keyField = "f-id") => ({
    collectionId: "parts",
    keyField,
    hierarchy: { name: "Up", kind: "other", ...patch },
  });
  const UNDECLARED: [string, string, unknown, string | undefined][] = [
    [
      "a reference to its own table with no mark",
      "HIERARCHY_REQUIRED",
      { collectionId: "parts", keyField: "f-id" },
      "f-id",
    ],
    ["a mark with no declared key", "HIERARCHY_KEY", self(), undefined],
    [
      "a key that is not the declared one",
      "HIERARCHY_KEY",
      self({}, "f-name"),
      "f-id",
    ],
    [
      "a flag that is no boolean column",
      "HIERARCHY_CHILD_FLAG",
      self({ hasChildren: "f-name" }),
      "f-id",
    ],
    ["a kind off the list", "HIERARCHY_KIND", self({ kind: "tree" }), "f-id"],
  ];
  it.each(UNDECLARED)("%s", async (_name, code, reference, keyField) => {
    const h = await open({});
    const change = {
      ops: [
        ...(keyField
          ? [
              {
                op: "update_collection",
                collectionId: "parts",
                patch: { keyField },
              },
            ]
          : []),
        {
          op: "update_field",
          collectionId: "parts",
          fieldId: "f-up",
          patch: { reference },
        },
      ],
      origin: "user",
    } as never;
    await expect(
      useDataStore.getState().applyDataChange(change),
    ).rejects.toMatchObject({ code });
    // (The same entry in a file.)
    const document = structuredClone(h.document()) as unknown as {
      entries: Record<string, { schema: DataField[]; keyField?: string }>;
    };
    const entry = document.entries["data:collection:parts"]!;
    if (keyField) entry.keyField = keyField;
    entry.schema[1]!.reference = reference as never;
    expect(() => createCatalogGraph(document, library)).toThrowError(
      expect.objectContaining({ code }),
    );
  });

  it("a binding · a listed hierarchy that names a plain column", async () => {
    const h = await open({});
    const bind = (fieldMap: Record<string, string>) => () =>
      h.workspace.execute(
        catalogBindingCommand(
          [target],
          { collectionId: COLLECTION, fieldMap } as never,
          h.workspace.newId,
        ),
      );
    expect(bind({ parentId: "data:field:f-up" })).toThrowError(
      expect.objectContaining({ code: "HIERARCHY_BINDING" }),
    );
    expect(bind({ hasChildren: "data:field:f-more" })).toThrowError(
      expect.objectContaining({ code: "HIERARCHY_BINDING" }),
    );
    const document = structuredClone(h.document()) as unknown as {
      entries: Record<string, NodeEntry>;
    };
    (document.entries[TABLE]!.binding as { fieldMap: object }).fieldMap = {
      parentId: "data:field:f-up",
    };
    expect(() => createCatalogGraph(document, library)).toThrowError(
      expect.objectContaining({ code: "HIERARCHY_BINDING" }),
    );
    // (A screen reading the hierarchy keeps its mark.)
    await connectNewHierarchy(
      h.workspace,
      target,
      h.table(),
      { kind: "field", fieldId: "f-up" },
      "New hierarchy",
    );
    await expect(
      useDataStore.getState().applyDataChange({
        ops: [
          {
            op: "update_field",
            collectionId: "parts",
            fieldId: "f-up",
            patch: { type: "string", reference: null },
          },
        ],
        origin: "user",
      } as never),
    ).rejects.toMatchObject({ code: "HIERARCHY_BINDING" });
  });

  it("a Table bound to another collection starts with no listed hierarchy, so its own can be chosen (판독 HIGH-4)", async () => {
    const h = await open({});
    await connectNewHierarchy(
      h.workspace,
      target,
      h.table(),
      { kind: "field", fieldId: "f-up" },
      "New hierarchy",
    );
    h.workspace.execute(
      setFields({
        targets: [target],
        props: {
          treeFields: { kind: "set", value: [{ parentId: "f-up" }] as never },
          treeBy: { kind: "set", value: "f-up" },
        },
      }),
    );
    const props = () =>
      (h.workspace.runtime.graph.getEntry(TABLE) as NodeEntry).props ?? {};
    const bind = (collectionId: string, parentId: string) =>
      h.workspace.execute(
        catalogBindingCommand(
          [target],
          {
            collectionId: `data:collection:${collectionId}`,
            fieldMap: { parentId: `data:field:${parentId}` },
          } as never,
          h.workspace.newId,
        ),
      );
    // (The same collection connected again keeps its list.)
    bind("parts", "f-up");
    expect(props().treeFields).toBeDefined();
    h.workspace.execute(
      setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:people",
            name: "People",
            keyField: "p-id",
            schema: [
              { id: "p-id", key: "id", type: "string" },
              {
                id: "p-boss",
                key: "boss",
                type: "reference",
                reference: {
                  collectionId: "people",
                  keyField: "p-id",
                  hierarchy: { name: "Org", kind: "membership" },
                },
              },
            ],
            mockData: [],
            useMockData: true,
          } as never,
        ],
      }),
    );
    bind("people", "p-boss");
    expect(props().treeFields).toBeUndefined();
    expect(props().treeBy).toBeUndefined();
    // (One step: undo brings the first collection and its list back.)
    h.workspace.undo();
    expect(props().treeFields).toBeDefined();
  });
});
