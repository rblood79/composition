import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { catalogPageRecordOf } from "../../../../../../packages/shared/src/catalog/document/pageRecord";
import type {
  CollectionEntry,
  DataCollectionId,
  EntryId,
  NodeEntry,
  NodeId,
  PageEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  createPage,
  insertNodes,
  updateCollection,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

import { collectionTitleFieldOf } from "../../../../../../packages/shared/src/collections/fieldMeaning";
import { classifyTableCellDisplay } from "../../../../../../packages/shared/src/collections/cellValue";
import {
  resolveFieldRoles,
  toItemProjectionRow,
} from "../../../../../../packages/shared/src/collections/resolveCollectionItems";
import { referenceNameOf } from "../../panels/datatable/grid/DataGrid.runtime";
import type { DataTable } from "../../../types/builder/data.types";

/**
 * ADR-341 Phase 2 (G2) — the table's title field, one function (`collectionTitleFieldOf` —
 * 사용자 결정 2: declared → `title` → `name` → `label` → the first plain text field). The places
 * that know the table read it: a detail page's title (ADR-339), the Data grid's reference cell
 * (ADR-338 사용자 결정 4 changed — it was the target's first text field). An object cell and an
 * item without a label role take a declared title only (HC6).
 */
const PAGE = "project:page:member" as EntryId<"page">;
const BODY = "project:node:member-body" as NodeId;
const TEAMS = "data:collection:teams" as DataCollectionId;
const teams = (patch: Partial<CollectionEntry> = {}): CollectionEntry => ({
  kind: "collection",
  id: TEAMS,
  name: "Teams",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-slug", key: "slug", type: "string" },
    { id: "f-owner", key: "owner", type: "string" },
    { id: "f-name", key: "name", type: "string" },
  ],
  mockData: [],
  useMockData: true,
  ...patch,
});
const field = (id: string) => `data:field:${id}` as const;

async function memberSite() {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:record" as EntryId<"project">,
        name: "p",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `record-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  const graph = workspace.runtime.graph;
  const home = graph.getEntry("project:node:home-body") as NodeEntry;
  workspace.execute(addCollection({ entry: teams() }));
  workspace.execute(
    createPage({
      page: {
        kind: "page",
        id: PAGE,
        route: "/teams/:teamId/members/:memberId",
        name: "Member",
        children: [BODY],
      },
      entries: [{ ...home, id: BODY, children: [], descendantOverrides: [] }],
    }),
  );
  let count = 0;
  const keyed = (
    key: string,
    value?: string,
    collectionId: DataCollectionId = TEAMS,
  ) => {
    const id = `project:node:keyed-${count++}` as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, "frame"),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId,
              fieldMap: value ? { value: field(value) } : {},
              key,
            },
          },
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  };
  const page = () => graph.getEntry(PAGE) as PageEntry;
  const answer = () => catalogPageRecordOf(graph, PAGE);
  const edit = (fields: Parameters<typeof updatePage>[0]["fields"]) =>
    workspace.execute(updatePage({ id: PAGE, fields }));
  return { workspace, graph, keyed, page, answer, edit };
}

const asTable = (entry: CollectionEntry): DataTable =>
  ({
    ...entry,
    id: entry.id.replace(/^data:collection:/, ""),
    project_id: "p",
  }) as unknown as DataTable;

describe("ADR-341 Phase 2 — the title field", () => {
  it("collectionTitleFieldOf — declared · title · name · label · the first plain text field · none", () => {
    const of = (schema: CollectionEntry["schema"], extra = {}) =>
      collectionTitleFieldOf({ schema, ...extra })?.key;
    const base = teams().schema;
    expect(of(base)).toBe("name");
    expect(of(base, { titleField: "f-owner" })).toBe("owner");
    expect(of([...base, { id: "f-title", key: "title", type: "string" }])).toBe(
      "title",
    );
    expect(of([...base, { id: "f-label", key: "label", type: "string" }])).toBe(
      "name",
    );
    // (No name — the first text field that is no key, no format, no choices, not code-like.)
    expect(
      of(
        [
          { id: "f-id", key: "id", type: "string" },
          { id: "f-mail", key: "mail", type: "string", format: "email" },
          {
            id: "f-state",
            key: "state",
            type: "string",
            options: [{ value: "A" }],
          },
          { id: "f-sn", key: "sn", type: "string", role: "identifier" },
          { id: "f-qty", key: "qty", type: "number" },
          { id: "f-memo", key: "memo", type: "string" },
        ],
        { keyField: "f-id" },
      ),
    ).toBe("memo");
    expect(
      of([{ id: "f-id", key: "id", type: "string" }], { keyField: "f-id" }),
    ).toBe(undefined);
  });

  it("a detail page's title reads the declared title field before the guess", async () => {
    const h = await memberSite();
    h.keyed("{{ params.teamId }}");
    expect(h.answer()?.titleFieldId).toBe(field("f-name"));
    h.workspace.execute(
      updateCollection({ entry: teams({ titleField: "f-owner" }) }),
    );
    expect(h.answer()?.titleFieldId).toBe(field("f-owner"));
    // (A title the page stores still wins — ADR-339.)
    h.edit({ record: { titleFieldId: field("f-slug") } });
    expect(h.answer()?.titleFieldId).toBe(field("f-slug"));
  });

  it("the Data grid's reference cell names its target by the title field (ADR-338 사용자 결정 4 changed)", () => {
    const target = asTable({
      ...teams(),
      mockData: [{ id: "t1", slug: "core", owner: "Kim", name: "Core team" }],
    });
    const collections = new Map([[target.id, target]]);
    const member = {
      id: "f-team",
      key: "team",
      type: "reference",
      reference: { collectionId: target.id, keyField: "f-id" },
    } as never;
    // (Before: the target's first text field beside its key — `slug` · 「core」.)
    expect(referenceNameOf(collections, member, "t1").name).toBe("Core team");
    const declared = asTable({
      ...teams({ titleField: "f-owner" }),
      mockData: [{ id: "t1", slug: "core", owner: "Kim", name: "Core team" }],
    });
    expect(
      referenceNameOf(new Map([[declared.id, declared]]), member, "t1").name,
    ).toBe("Kim");
  });

  it("an object cell takes its field's declared title only — children alone keep getItemLabel's order", () => {
    const value = { title: "부품 A", label: "A-01" };
    const site = {
      key: "part",
      type: "object",
      children: [
        { id: "f-t", key: "title", type: "string" },
        { id: "f-l", key: "label", type: "string" },
      ],
    };
    expect(classifyTableCellDisplay(value, site)).toEqual({
      kind: "text",
      text: "A-01",
    });
    expect(
      classifyTableCellDisplay(value, { ...site, titleField: "f-t" }),
    ).toEqual({ kind: "text", text: "부품 A" });
    expect(
      classifyTableCellDisplay([value], {
        ...site,
        type: "array",
        titleField: "f-t",
      }),
    ).toMatchObject({ kind: "tags", items: ["부품 A"] });
  });

  it("an item without a label role takes the declared title only (HC6)", () => {
    const row = { id: "t1", label: "L", owner: "Kim" };
    const schema = teams().schema;
    expect(
      toItemProjectionRow(row, 0, resolveFieldRoles({}, schema)).label,
    ).toBe("L");
    expect(
      toItemProjectionRow(
        row,
        0,
        resolveFieldRoles({}, schema, undefined, "f-owner"),
      ).label,
    ).toBe("Kim");
  });
});
