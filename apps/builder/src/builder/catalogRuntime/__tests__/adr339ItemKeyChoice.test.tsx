import { fireEvent, render, screen } from "@testing-library/react";
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  addCollection,
  insertNodes,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { createPage } from "../../../../../../packages/shared/src/catalog/commands";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { I18nProvider } from "../../../i18n";
import { CollectionBinding } from "../../components/property/CollectionBinding";
import { useDataStore } from "../../stores/data";
import { bindCatalogDataStore } from "../catalogDataStore";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspaceProvider } from "../react";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** ADR-339 Decision 9 — a Form on a detail page picks 「this page's item」 as its Item key. */
const PAGE = "project:page:post" as EntryId<"page">;
const BODY = "project:node:post-body" as NodeId;
const FORM = "project:node:form" as NodeId;

describe("ADR-339 — the Item key choice", () => {
  it("writes {{ params.id }}; no choice on a page without a param", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:key" as EntryId<"project">,
          name: "p",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `key-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1200, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    useDataStore.getState().reset();
    bindCatalogDataStore(workspace);
    workspace.execute(
      addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:posts",
          name: "Posts",
          schema: [{ id: "f-id", key: "id", type: "string" }],
          mockData: [],
          useMockData: true,
        },
      }),
    );
    const home = workspace.runtime.graph.getEntry(
      "project:node:home-body",
    ) as NodeEntry;
    workspace.execute(
      createPage({
        page: {
          kind: "page",
          id: PAGE,
          route: "/posts/:id",
          name: "Post",
          children: [BODY],
        },
        entries: [{ ...home, id: BODY, children: [], descendantOverrides: [] }],
      }),
    );
    workspace.session.setPage(PAGE);
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            ...home,
            id: FORM,
            definitionId: catalogPaletteDefinitionId(library, "Form"),
            children: [],
            descendantOverrides: [],
          },
        ],
        rootIds: [FORM],
        newId: workspace.newId,
      }),
    );
    const written: (string | undefined)[] = [];
    const view = () =>
      render(
        <I18nProvider initialLocale="en-US">
          <CatalogWorkspaceProvider workspace={workspace}>
            <CollectionBinding
              label="Data source"
              elementId={workspace.root.recordsOfSource(FORM)[0]!}
              value={
                {
                  source: "dataTable",
                  collectionId: "posts",
                  name: "Posts",
                } as never
              }
              onChange={(next) => written.push((next as { key?: string })?.key)}
            />
          </CatalogWorkspaceProvider>
        </I18nProvider>,
      );
    const first = view();
    fireEvent.click(screen.getByRole("button", { name: /Typed key/ }));
    fireEvent.click(
      screen.getByRole("option", { name: "This page's item (:id)" }),
    );
    expect(written).toEqual(["{{ params.id }}"]);
    first.unmount();
    workspace.execute(updatePage({ id: PAGE, fields: { route: "/posts" } }));
    view();
    expect(screen.queryByRole("button", { name: /Typed key/ })).toBeNull();
  });
});
