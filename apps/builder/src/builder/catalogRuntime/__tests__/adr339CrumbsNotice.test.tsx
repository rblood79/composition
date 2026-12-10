import { act, render, screen } from "@testing-library/react";
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { PAGES_SYSTEM_COLLECTION_ID } from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { I18nProvider } from "../../../i18n";
import { CollectionBinding } from "../../components/property/CollectionBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspaceProvider } from "../react";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-339 R7 — a Pages Breadcrumbs that still leaves `:name` pages out says so in its Data source
 * (nothing rewrites it).
 */
const CRUMBS = "project:node:crumbs" as NodeId;
const NOTICE = /leaves detail pages out/;

describe("ADR-339 — the old view notice", () => {
  it("shows with the condition and not without it", async () => {
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:notice" as EntryId<"project">,
          name: "p",
        }),
        await buildCodeCatalogLibrary(),
      ),
      new CatalogStorage(indexedDB, `notice-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1200, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as NodeId },
        entries: [
          {
            kind: "node",
            id: CRUMBS,
            definitionId: "lib:definition:origin-component-breadcrumbs",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [CRUMBS],
        newId: workspace.newId,
      }),
    );
    const binding: DataBindingRef = {
      collectionId: PAGES_SYSTEM_COLLECTION_ID,
      fieldMap: { label: "data:field:f-pages-name" },
    };
    const bind = (value: DataBindingRef) =>
      workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id: CRUMBS }],
          value,
          workspace.newId,
        ),
      );
    bind(binding);
    const record = workspace.root.recordsOfSource(CRUMBS)[0]!;
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CollectionBinding
            label="Data source"
            elementId={record}
            value={{ source: "dataTable", name: "Pages" } as never}
            onChange={() => {}}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    expect(screen.queryByText(NOTICE)).toBeNull();
    act(() => {
      bind({
        ...binding,
        view: {
          where: {
            id: "pages-default",
            op: "and",
            items: [
              {
                id: "pages-not-dynamic",
                fields: [["data:field:f-pages-isDynamic"]],
                op: "equals",
                value: false,
              },
            ],
          },
        },
      });
    });
    expect(screen.queryByText(NOTICE)).not.toBeNull();
  });
});
