import "fake-indexeddb/auto";
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../../../packages/shared/src/catalog/document/graph";
import {
  buildCodeCatalogLibrary,
  catalogTypeDefinitionId,
} from "../../../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  DataBindingRef,
  NodeEntry,
  NodeId,
} from "../../../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  swapInstance,
} from "../../../../../../../../packages/shared/src/catalog/commands";
import { setWholeField } from "../../../../../../../../packages/shared/src/catalog/commands/fields";
import { definitionTypeName } from "../../../../../../../../packages/shared/src/catalog/commands/context";
import { I18nProvider } from "@/i18n";
import * as itemInsert from "@/builder/catalogRuntime/itemInsert";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { newCatalogProjectDocument } from "@/builder/catalogRuntime/project";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { CatalogWorkspace } from "@/builder/catalogRuntime/workspace";
import { CatalogWorkspaceProvider } from "@/builder/catalogRuntime/react";
import { nodeLayoutEngine } from "@/builder/catalogRuntime/__tests__/support/nodeLayoutEngine";
import { CatalogPropertiesBody } from "../CatalogPropertiesPanel.components";
import { useCatalogPropertiesSelection } from "../CatalogPropertiesPanel.runtime";
import { CatalogItemInsertSection } from "../CatalogItemInsertSection";
import { CatalogSlotItemInsertProvider } from "../CatalogSlotSection";
import { CatalogCollectionExtras } from "../catalogCollectionExtras";
import { QuickConnectHostContext } from "../../../datatable/usage/quickConnectHost";
import { createCatalogQuickConnectHost } from "../../../datatable/usage/catalogQuickConnectHost";
import {
  CatalogItemInsertSnapshotProvider,
  useCatalogItemInsertSnapshot,
} from "../catalogItemInsertSnapshot";

const BODY = "project:node:home-body" as NodeId;
const HOST = "project:node:insert-snapshot" as NodeId;
const opened: CatalogWorkspace[] = [];

async function open(type: string, direct = false) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:insert-snapshot" as EntryId<"project">,
        name: "Insert snapshot",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `insert-snapshot-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  opened.push(workspace);
  const entry: NodeEntry = {
    kind: "node",
    id: HOST,
    definitionId: direct
      ? catalogTypeDefinitionId(type)
      : catalogPaletteDefinitionId(library, type),
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [entry],
      rootIds: [HOST],
      newId: workspace.newId,
    }),
  );
  const identity = workspace.root.recordsOfSource(HOST)[0]!;
  workspace.selectRecords([identity]);
  return { workspace, identity };
}

function Properties() {
  return <CatalogPropertiesBody selection={useCatalogPropertiesSelection()} />;
}

function mount(
  workspace: CatalogWorkspace,
  children: ReactNode = <Properties />,
) {
  return render(
    <I18nProvider>
      <CatalogWorkspaceProvider workspace={workspace}>
        <QuickConnectHostContext.Provider
          value={createCatalogQuickConnectHost(
            workspace,
            {
              apply: async () => ({ applied: [], inverse: [] }),
              collection: () => undefined,
            },
            (name) => name,
          )}
        >
          {children}
        </QuickConnectHostContext.Provider>
      </CatalogWorkspaceProvider>
    </I18nProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const workspace of opened.splice(0)) workspace.dispose();
});

describe("Properties item insert snapshot", () => {
  it("does not mount a Data section when every injected collection control is empty", async () => {
    const { workspace } = await open("Text");
    const { container } = mount(workspace);
    const data = [...container.querySelectorAll(".section")].filter(
      (section) =>
        section.querySelector(".section-title")?.textContent === "Data",
    );
    expect(data).toHaveLength(0);
  });

  it("does not mount an empty Content shell for a host with no slot controls", async () => {
    const { workspace } = await open("ListBox", true);
    const { container } = mount(workspace);
    expect(
      [...container.querySelectorAll(".section")].filter(
        (section) =>
          section.querySelector(".section-title")?.textContent === "Content",
      ),
    ).toHaveLength(0);
  });

  it("keeps an origin's slot content picker", async () => {
    const { workspace } = await open("ListBox");
    const { container } = mount(workspace);
    expect(container.querySelector(".slot-fill-trigger")).not.toBeNull();
  });

  it("restores the same target's slot controls after an origin swap and Undo", async () => {
    const { workspace } = await open("ListBox", true);
    const { container } = mount(workspace);
    expect(container.querySelector(".slot-fill-trigger")).toBeNull();
    act(() =>
      workspace.execute(
        swapInstance({
          id: HOST,
          definitionId: catalogPaletteDefinitionId(
            workspace.runtime.graph.library,
            "ListBox",
          ),
        }),
      ),
    );
    expect(container.querySelector(".slot-fill-trigger")).not.toBeNull();
    act(() => workspace.undo());
    expect(container.querySelector(".slot-fill-trigger")).toBeNull();
  });

  it("keeps contract Data fields and the filter bar's own lists", async () => {
    const table = await open("Table");
    const first = mount(table.workspace);
    expect(first.container.textContent).toContain("Data source");
    first.unmount();
    const bar = await open("FilterBar");
    const second = mount(bar.workspace);
    await waitFor(() =>
      expect(
        second.container.querySelector(".filter-bar-lists"),
      ).not.toBeNull(),
    );
  });

  it("restores collection extras on a binding step and Undo without changing selection", async () => {
    const { workspace, identity } = await open("ListBox");
    const { getByTestId } = mount(
      workspace,
      <CatalogSlotItemInsertProvider
        target={{ kind: "node", id: HOST }}
        type="ListBox"
        identity={identity}
      >
        <CatalogCollectionExtras
          target={{ kind: "node", id: HOST }}
          type="ListBox"
          identity={identity}
          hasNotices={false}
        >
          {({ hasExtras }) => (
            <output data-testid="extras">{String(hasExtras)}</output>
          )}
        </CatalogCollectionExtras>
      </CatalogSlotItemInsertProvider>,
    );
    expect(getByTestId("extras").textContent).toBe("false");
    act(() => {
      workspace.execute(
        setWholeField({
          targets: [{ kind: "node", id: HOST }],
          field: "binding",
          value: {
            collectionId:
              "data:collection:c1" as DataBindingRef["collectionId"],
            fieldMap: {},
          },
        }),
      );
    });
    expect(getByTestId("extras").textContent).toBe("true");
    act(() => workspace.undo());
    expect(getByTestId("extras").textContent).toBe("false");
  });

  it("preserves item roles after selecting a nested row", async () => {
    const { workspace, identity } = await open("ListBox");
    const rows = workspace.readModel.childRows(
      workspace.positionOfRecord(identity)!,
    );
    const row = rows.find(
      (position) =>
        definitionTypeName(workspace.runtime.graph, position.definitionId) ===
        "ListBoxItem",
    )!;
    expect(row).toBeDefined();
    const { container } = mount(workspace);
    act(() => workspace.selectRecords([row.identity]));
    expect(container.textContent).toContain("Label");
    expect(
      [...container.querySelectorAll(".section")].some(
        (section) =>
          section.querySelector(".section-title")?.textContent === "Data",
      ),
    ).toBe(true);
    act(() => workspace.selectRecords([identity]));
    act(() => workspace.selectRecords([row.identity]));
    expect(container.textContent).toContain("Label");
  });

  it.each(["UnregisteredComponent", "Text"])(
    "keeps conservative unknown types and explicit notices (%s)",
    async (type) => {
      const { workspace, identity } = await open("Text");
      const { getByTestId } = mount(
        workspace,
        <CatalogItemInsertSnapshotProvider identity={identity}>
          <CatalogCollectionExtras
            target={{ kind: "node", id: HOST }}
            type={type}
            identity={identity}
            hasNotices={type === "Text"}
          >
            {({ hasExtras }) => (
              <output data-testid="extras">{String(hasExtras)}</output>
            )}
          </CatalogCollectionExtras>
        </CatalogItemInsertSnapshotProvider>,
      );
      expect(getByTestId("extras").textContent).toBe("true");
    },
  );

  it("field readers share the Properties selection target instead of resolving the same record again", async () => {
    const { workspace } = await open("Text");
    const itemOfRecord = workspace.itemOfRecord.bind(workspace);
    const fieldLookups: string[] = [];
    vi.spyOn(workspace, "itemOfRecord").mockImplementation((identity) => {
      if (new Error().stack?.includes("catalogFieldValueSource"))
        fieldLookups.push(identity);
      return itemOfRecord(identity);
    });
    mount(workspace);
    expect(fieldLookups).toHaveLength(0);
  });

  it("a zero-choice selection resolves insert choices and subscribes to its rows once across header/body", async () => {
    const { workspace, identity } = await open("Text");
    const choices = vi.spyOn(itemInsert, "catalogItemInsertChoices");
    const subscriptions = vi.spyOn(workspace.readModel, "subscribeRows");
    const { container } = mount(workspace);
    expect(choices).toHaveBeenCalledTimes(1);
    expect(
      subscriptions.mock.calls.filter(
        ([parent]) =>
          "position" in parent && parent.position.identity === identity,
      ),
    ).toHaveLength(1);
    expect(container.querySelectorAll("[data-item-insert]")).toHaveLength(0);
  });

  it("a slot handled by its own picker adds no position read or row subscription", async () => {
    const { workspace, identity } = await open("ListBox");
    const position = vi.spyOn(workspace, "positionOfRecord");
    const choices = vi.spyOn(itemInsert, "catalogItemInsertChoices");
    const subscriptions = vi.spyOn(workspace.readModel, "subscribeRows");
    const { container } = mount(
      workspace,
      <CatalogSlotItemInsertProvider
        target={{ kind: "node", id: HOST }}
        type="ListBox"
        identity={identity}
      >
        <CatalogItemInsertSection identity={identity} />
        <CatalogItemInsertSection identity={identity} inHeader />
      </CatalogSlotItemInsertProvider>,
    );
    expect(position).not.toHaveBeenCalled();
    expect(choices).not.toHaveBeenCalled();
    expect(subscriptions).not.toHaveBeenCalled();
    expect(container.childElementCount).toBe(0);
  });

  it.each([
    ["ActionButtonGroup", "Insert ActionButton", 0],
    ["ListBox", null, 1],
  ])(
    "%s shares one reading while keeping single/body and multiple/header controls",
    async (type, bodyLabel, headers) => {
      const { workspace, identity } = await open(type);
      const choices = vi.spyOn(itemInsert, "catalogItemInsertChoices");
      const subscriptions = vi.spyOn(workspace.readModel, "subscribeRows");
      const { container, queryByRole } = mount(
        workspace,
        <CatalogItemInsertSnapshotProvider identity={identity}>
          <CatalogCollectionExtras
            target={{ kind: "node", id: HOST }}
            type={type}
            identity={identity}
            hasNotices={false}
          >
            {({ hasExtras }) =>
              hasExtras ? (
                <>
                  <CatalogItemInsertSection identity={identity} />
                  <CatalogItemInsertSection identity={identity} inHeader />
                </>
              ) : null
            }
          </CatalogCollectionExtras>
        </CatalogItemInsertSnapshotProvider>,
      );
      expect(choices).toHaveBeenCalledTimes(1);
      expect(
        subscriptions.mock.calls.filter(
          ([parent]) =>
            "position" in parent && parent.position.identity === identity,
        ),
      ).toHaveLength(1);
      expect(container.querySelectorAll("[data-item-insert]")).toHaveLength(
        headers,
      );
      if (bodyLabel)
        expect(queryByRole("button", { name: bodyLabel })).not.toBeNull();
      else
        expect(container.querySelectorAll(".frame-slot-insert")).toHaveLength(
          0,
        );
    },
  );

  it("shared choices follow row edits and Undo, and each retained build allocates fresh ids", async () => {
    const { workspace, identity } = await open("ActionButtonGroup");
    let snapshot: ReturnType<typeof useCatalogItemInsertSnapshot>;
    function Observe() {
      snapshot = useCatalogItemInsertSnapshot(identity);
      return null;
    }
    const { getByRole } = mount(
      workspace,
      <CatalogItemInsertSnapshotProvider identity={identity}>
        <Observe />
        <CatalogItemInsertSection identity={identity} />
        <CatalogItemInsertSection identity={identity} inHeader />
      </CatalogItemInsertSnapshotProvider>,
    );
    const position = workspace.positionOfRecord(identity)!;
    const rows = () => workspace.readModel.childRows(position);
    const original = rows().map((row) => row.sourceId);
    const initialChoices = snapshot!.choices;
    const beforeRevision = workspace.runtime.graph.revision;
    const beforeHistory = workspace.runtime.historyDepth.undo;
    const execute = vi.spyOn(workspace, "execute");
    execute.mockImplementationOnce(() => {
      throw new Error("INSERT_REJECTED");
    });
    fireEvent.click(getByRole("button", { name: "Insert ActionButton" }));
    expect(rows().map((row) => row.sourceId)).toEqual(original);
    expect(workspace.runtime.graph.revision).toBe(beforeRevision);
    expect(workspace.runtime.historyDepth.undo).toBe(beforeHistory);
    execute.mockRestore();
    fireEvent.click(getByRole("button", { name: "Insert ActionButton" }));
    expect(rows()).toHaveLength(original.length + 1);
    expect(snapshot!.choices).not.toBe(initialChoices);
    const retainedBuild = snapshot!.choices[0].build;
    act(() => {
      workspace.execute(retainedBuild());
      workspace.execute(retainedBuild());
    });
    expect(rows()).toHaveLength(original.length + 3);
    expect(new Set(rows().map((row) => row.sourceId)).size).toBe(
      original.length + 3,
    );
    act(() => {
      workspace.undo();
      workspace.undo();
      workspace.undo();
    });
    expect(rows().map((row) => row.sourceId)).toEqual(original);
    expect(snapshot!.choices).not.toBe(initialChoices);
    act(() => {
      workspace.redo();
    });
    expect(rows()).toHaveLength(original.length + 1);
  });
});
