// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import {
  copyNodes,
  duplicateNodes,
  insertNodes,
  pasteNodes,
  removeTargets,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogBoundRow } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { catalogBindingCommand } from "../dataBindingCommand";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29 (Preview 「Duplicate key "project:page:home" found in collection」): duplicating the item a
 * bound list repeats copied its row template mark too — both drew every row under one key and RAC threw
 * for the whole Preview. The copy is a static item.
 */
const BODY = "project:node:home-body" as NodeId;
const LIST = "project:node:list" as NodeId;
const ROWS: CatalogBoundRow[] = ["r1", "r2"].map((key) => ({
  key,
  values: { id: key, label: `Row ${key}`, value: key },
}));

async function open(owner: string, item: string) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:copy-template" as EntryId<"project">,
        name: "Copy template",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `copy-template-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      root: { rows: () => ROWS },
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: LIST,
          definitionId: catalogPaletteDefinitionId(library, owner),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [LIST],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: LIST }],
      { collectionId: "data:collection:c1", fieldMap: {} } as DataBindingRef,
      workspace.newId,
    ),
  );
  const { root } = workspace;
  const graph = workspace.runtime.graph;
  /** The list's item records: the source node and its data row. */
  const items = () =>
    [...root.domInputs.values()]
      .filter((record) => root.typeOf(record) === item)
      .map((record) => ({
        id: record.sourceId as NodeId,
        row: record.rowIndex,
      }));
  const isTemplate = (id: NodeId) =>
    (graph.getEntry(id) as NodeEntry).repeat === true;
  /** The Preview's list mounts (RAC builds its collection). */
  const mounts = () => {
    const host = document.body.appendChild(document.createElement("div"));
    const react = createRoot(host);
    try {
      act(() =>
        react.render(
          renderCatalogDom(
            root,
            root.recordsOfSource(LIST)[0]!,
          ) as ReactElement,
        ),
      );
      return host.childElementCount > 0;
    } finally {
      act(() => react.unmount());
      host.remove();
    }
  };
  return { workspace, graph, items, isTemplate, mounts };
}

describe.each([
  ["Breadcrumbs", "Breadcrumb"],
  ["ListBox", "ListBoxItem"],
])("a bound %s's row template", (owner, item) => {
  it("duplicated: the copy is one static item beside the rows, and the Preview draws", async () => {
    const { workspace, items, isTemplate, mounts } = await open(owner, item);
    const [template] = items();
    expect(items()).toHaveLength(ROWS.length);
    expect(isTemplate(template!.id)).toBe(true);
    const copy = workspace.execute(
      duplicateNodes({ ids: [template!.id], newId: workspace.newId }),
    ).plan.selectAfter![0] as NodeId;
    expect(isTemplate(template!.id)).toBe(true);
    expect(isTemplate(copy)).toBe(false);
    expect(items().map(({ id }) => id)).toEqual([
      ...ROWS.map(() => template!.id),
      copy,
    ]);
    expect(mounts()).toBe(true);
    workspace.undo();
    expect(items()).toHaveLength(ROWS.length);
  });

  it("pasted beside itself it is static too; cut and pasted back it stays the template", async () => {
    const { workspace, graph, items, isTemplate, mounts } = await open(
      owner,
      item,
    );
    const template = items()[0]!.id;
    // (The list's items fill its origin's slot — the place the Builder pastes into.)
    const { address } = (
      graph.getEntry(LIST) as NodeEntry
    ).descendantOverrides.find(
      (override) =>
        override.kind === "fillSlot" && override.childIds.includes(template),
    )!;
    const parent = { kind: "descendant", ownerId: LIST, address };
    const clipboard = copyNodes(graph, [template]);
    const paste = () =>
      workspace.execute(
        pasteNodes({ parent, clipboard, newId: workspace.newId } as Parameters<
          typeof pasteNodes
        >[0]),
      ).plan.selectAfter![0] as NodeId;
    expect(isTemplate(paste())).toBe(false);
    expect(items()).toHaveLength(ROWS.length + 1);
    expect(mounts()).toBe(true);
    workspace.undo();
    workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: template }] }),
    );
    expect(isTemplate(paste())).toBe(true);
    expect(items()).toHaveLength(ROWS.length);
  });
});
