import { act, fireEvent, render, screen } from "@testing-library/react";
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  addCollection,
  createPage,
  insertNodes,
  updatePage,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
  PageEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { I18nProvider } from "../../../i18n";
import { CatalogPageItemSection } from "../../panels/properties/catalog/CatalogPageItemSection";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspaceProvider } from "../react";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** ADR-339 Phase 1 — Page Settings' 「Page item」: the automatic answer shown, a choice stored. */
const PAGE = "project:page:post" as EntryId<"page">;
const BODY = "project:node:post-body" as NodeId;

describe("ADR-339 — Page item section", () => {
  it("names the automatic table and field, and stores a chosen title field", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:item" as EntryId<"project">,
          name: "p",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `item-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1200, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const graph = workspace.runtime.graph;
    const home = graph.getEntry("project:node:home-body") as NodeEntry;
    workspace.execute(
      addCollection({
        entry: {
          kind: "collection",
          id: "data:collection:posts",
          name: "Posts",
          schema: [
            { id: "f-id", key: "id", type: "string" },
            { id: "f-title", key: "title", type: "string" },
            { id: "f-short", key: "short", type: "string" },
          ],
          mockData: [],
          useMockData: true,
        },
      }),
    );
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
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogPageItemSection pageId={PAGE} />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const shown = () =>
      screen.queryAllByRole("button").map((button) => button.textContent);
    // Nothing reads a table yet: no table, so no title field control.
    expect(shown().join("|")).toContain("Auto: none");
    expect(screen.queryByText("Title field")).toBeNull();
    act(() => {
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [
            {
              ...home,
              id: "project:node:keyed",
              definitionId: catalogPaletteDefinitionId(library, "frame"),
              children: [],
              descendantOverrides: [],
              binding: {
                collectionId: "data:collection:posts",
                fieldMap: {},
                key: "{{ params.id }}",
              },
            },
          ],
          rootIds: ["project:node:keyed" as NodeId],
          newId: workspace.newId,
        }),
      );
    });
    expect(shown().join("|")).toContain("Auto: Posts");
    expect(shown().join("|")).toContain("Auto: title");
    const trigger = screen
      .getAllByRole("button")
      .find((button) => button.textContent?.includes("Auto: title"))!;
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: "short" }));
    expect((graph.getEntry(PAGE) as PageEntry).record).toEqual({
      collectionId: "data:collection:posts",
      titleFieldId: "data:field:f-short",
    });
    // A route with no `:name` has no section.
    act(() => {
      workspace.execute(updatePage({ id: PAGE, fields: { route: "/posts" } }));
    });
    expect(screen.queryByText("Page item")).toBeNull();
  });
});
