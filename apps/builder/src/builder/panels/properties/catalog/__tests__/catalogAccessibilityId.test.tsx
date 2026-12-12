import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setHtmlId,
} from "../../../../../../../../packages/shared/src/catalog/commands";
import { I18nProvider } from "@/i18n";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { CatalogWorkspaceProvider } from "@/builder/catalogRuntime/react";
import { nodeLayoutEngine } from "@/builder/catalogRuntime/__tests__/support/nodeLayoutEngine";
import { CatalogAccessibilitySection } from "../CatalogAccessibilitySection";

const BODY = "project:node:home-body" as NodeId;
const SELF = "project:node:id-field" as NodeId;
const RESERVE = "project:node:reserved" as NodeId;
const opened: CatalogWorkspace[] = [];
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:lazy-id" as EntryId<"project">,
        name: "Lazy ID",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `lazy-id-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  opened.push(workspace);
  const node = (id: NodeId, htmlId: string): NodeEntry => ({
    kind: "node",
    id,
    definitionId: "lib:definition:text",
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    metadata: { htmlId },
  });
  const entries = [
    node(SELF, "custom-id"),
    node(RESERVE, "reserve"),
    ...Array.from({ length: 4 }, (_, i) =>
      node(`project:node:t${i}` as NodeId, `text_${i + 1}`),
    ),
  ];
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries,
      rootIds: entries.map((node) => node.id),
      newId: workspace.newId,
    }),
  );
  const identity = workspace.root.recordsOfSource(SELF)[0]!;
  return { workspace, identity };
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe("Accessibility automatic ID hint", () => {
  it("does not search occupied IDs while the stored ID fills the input", async () => {
    const { workspace, identity } = await open();
    const probes = vi.spyOn(workspace.runtime.graph, "nodesWithHtmlId");
    const { container } = render(
      <I18nProvider>
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogAccessibilitySection
            target={{ kind: "node", id: SELF }}
            identity={identity}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    expect(container.querySelector("input")!.value).toBe("custom-id");
    expect(probes).not.toHaveBeenCalled();
  });

  it("shows the same hint as soon as a draft is emptied, follows other IDs and Undo, and preserves invalid-ID feedback", async () => {
    const { workspace, identity } = await open();
    const { container, getByRole } = render(
      <I18nProvider>
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogAccessibilitySection
            target={{ kind: "node", id: SELF }}
            identity={identity}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const input = () => container.querySelector("input")!;
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "" } });
    expect(input().placeholder).toBe("text_5");
    act(() => {
      workspace.execute(setHtmlId({ id: RESERVE, htmlId: "text_5" }));
    });
    expect(input().value).toBe("");
    expect(input().placeholder).toBe("text_6");
    act(() => {
      workspace.undo();
    });
    expect(input().placeholder).toBe("text_5");
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(input().value).toBe("");
    fireEvent.blur(input());
    expect(
      (workspace.runtime.graph.getEntry(SELF) as NodeEntry).metadata?.htmlId,
    ).toBeUndefined();
    expect(input().placeholder).toBe("text_5");
    fireEvent.focus(input());
    fireEvent.change(input(), { target: { value: "bad id" } });
    fireEvent.blur(input());
    expect(getByRole("alert").textContent).not.toBe("");
    expect(input().value).toBe("");
  });
});
