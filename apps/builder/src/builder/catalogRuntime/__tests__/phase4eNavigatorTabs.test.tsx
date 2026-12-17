import "fake-indexeddb/auto";
import { ListLayout } from "react-aria-components/Virtualizer";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  __setChartFamilyLoaderForTest,
  categoryFamilyForTest,
} from "./chartFamilyRetry.fixture";
import { pendingLibraryChartFamilies } from "../libraryChartFamilies";
import { catalogComponentPageId } from "../componentsPage";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  applyLayout,
  deleteLayout,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { I18nProvider } from "../../../i18n";
import { CatalogNavigatorPanel } from "../../panels/navigator/catalog/CatalogNavigatorPanel";
import { catalogComponentCommands } from "../componentActions";
import {
  catalogDefinitionList,
  catalogNavigatorTabOf,
  catalogNewLayoutCommand,
} from "../layouts";
import {
  COMPONENTS_VIEW,
  PROJECT_COMPONENTS_VIEW,
  componentsViewRoot,
} from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspaceProvider } from "../react";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { preloadChartFamilies } from "./support/chartFamilies";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { registerCommand } from "../../stores/commandRegistry";

/**
 * ADR-248 4e Navigator tabs (user proposal 2026-10-01): Pages / Components / Layouts — each tab
 * lists its own entries over the Layers of what the Canvas shows; entering a definition edit view
 * selects its tab, leaving it returns to Pages, and the Pages tab leaves the view.
 */
const BODY = "project:node:home-body" as NodeId;

async function open() {
  await preloadChartFamilies();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:navtabs" as EntryId<"project">,
        name: "Tabs",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr248-4e-navtabs-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: "project:node:title" as NodeId,
          definitionId: "lib:definition:heading",
          children: [],
          props: { children: { kind: "set", value: "T" } },
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: ["project:node:title" as NodeId],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    catalogComponentCommands.create(
      "project:node:title" as NodeId,
      "Title",
      workspace.newId,
    ),
  );
  workspace.execute(catalogNewLayoutCommand("Shell", workspace.newId));
  const graph = workspace.runtime.graph;
  const [layout, component] = catalogDefinitionList(graph);
  return { workspace, graph, layout: layout!, component: component! };
}

describe("ADR-248 4e Navigator tabs", () => {
  it("double-clicking a layer icon selects only its target before zooming; labels and chevrons do not zoom", async () => {
    const { workspace } = await open();
    const selected = () =>
      workspace.session.getSnapshot().selection.map((item) => item.identity);
    const zoom = vi.fn(() => selected());
    const canRun = vi.fn(() => selected().length === 1);
    const unregister = registerCommand({
      id: "zoomToSelection",
      handler: zoom,
      canRun,
      scope: "canvas-focused",
      priority: 0,
      allowInInput: false,
      disabled: false,
    });
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    try {
      const layers = screen.getByRole("treegrid", { name: "Layers" });
      const bodyRow = within(layers).getByText("Body").closest(".elementItem")!;
      fireEvent.doubleClick(bodyRow.querySelector(".layer-node-icon")!);
      const bodyId = workspace.itemsOfNode(BODY, 1)[0]!.identity;
      expect(zoom.mock.results[0].value).toEqual([bodyId]);
      expect(zoom).toHaveBeenLastCalledWith({ scope: "canvas-focused" });

      const childRow = [...layers.querySelectorAll(".elementItem")].find(
        (row) => row !== bodyRow,
      )!;
      expect(childRow).toBeTruthy();
      const childId = workspace.itemsOfNode(
        "project:node:title" as NodeId,
        1,
      )[0]!.identity;
      act(() => workspace.selectRecords([bodyId, childId]));
      fireEvent.doubleClick(childRow.querySelector(".layer-node-icon")!);
      expect(selected()).toEqual([childId]);
      expect(zoom.mock.results[1].value).toEqual([childId]);

      fireEvent.doubleClick(childRow.querySelector(".elementItemLabelText")!);
      fireEvent.doubleClick(bodyRow.querySelector(".layer-expand-button")!);
      expect(zoom).toHaveBeenCalledTimes(2);

      canRun.mockReturnValue(false);
      fireEvent.doubleClick(bodyRow.querySelector(".layer-node-icon")!);
      expect(selected()).toEqual([bodyId]);
      expect(zoom).toHaveBeenCalledTimes(2);
    } finally {
      view.unmount();
      unregister();
      workspace.dispose();
    }
  });

  it("lists each kind on its own and maps a definition to its tab", async () => {
    const { graph, layout, component } = await open();
    expect(
      catalogDefinitionList(graph, "component").map((item) => item.name),
    ).toEqual(["Title"]);
    expect(
      catalogDefinitionList(graph, "layout").map((item) => item.name),
    ).toEqual(["Shell"]);
    expect(catalogNavigatorTabOf(graph, component.id)).toBe("components");
    expect(catalogNavigatorTabOf(graph, layout.id)).toBe("layouts");
    expect(catalogNavigatorTabOf(graph, undefined)).toBe(undefined);
  });

  it("prepares chart chunks only on Components intent and enters Library in one root", async () => {
    const { workspace, graph } = await open();
    const loader = vi.fn(async () => categoryFamilyForTest());
    const restore = __setChartFamilyLoaderForTest("category", loader);
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    try {
      const tab = screen.getByRole("tab", { name: "Components" });
      const page = catalogComponentPageId(COMPONENTS_VIEW);
      const roots = vi.fn();
      const dispose = workspace.subscribeRoot(roots);
      expect(loader).not.toHaveBeenCalled();
      fireEvent.pointerEnter(tab, { pointerType: "mouse" });
      fireEvent.pointerEnter(tab, { pointerType: "mouse" });
      await vi.waitFor(() => expect(pendingLibraryChartFamilies()).toEqual([]));
      expect(loader).toHaveBeenCalledTimes(1);
      expect(workspace.session.getSnapshot().definitionView).toBeUndefined();
      expect(graph.storedEntry(page)).toBeUndefined();
      expect(roots).not.toHaveBeenCalled();
      fireEvent.click(tab);
      expect(graph.storedEntry(page)).toBeDefined();
      expect(roots).toHaveBeenCalledTimes(1);
      dispose();
    } finally {
      view.unmount();
      workspace.dispose();
      restore();
    }
  });

  it.each([false, true])(
    "coalesces an immediate click with chart loading, cancelled=%s",
    async (cancel) => {
      const { workspace } = await open();
      let finish!: () => void;
      const restore = __setChartFamilyLoaderForTest(
        "category",
        () =>
          new Promise((resolve) => {
            finish = () => resolve(categoryFamilyForTest());
          }),
      );
      const view = render(
        <I18nProvider initialLocale="en-US">
          <CatalogWorkspaceProvider workspace={workspace}>
            <CatalogNavigatorPanel />
          </CatalogWorkspaceProvider>
        </I18nProvider>,
      );
      const roots = vi.fn();
      const dispose = workspace.subscribeRoot(roots);
      try {
        fireEvent.click(screen.getByRole("tab", { name: "Components" }));
        expect(roots).not.toHaveBeenCalled();
        if (cancel)
          fireEvent.click(screen.getByRole("tab", { name: "Layouts" }));
        await act(async () => {
          finish();
        });
        expect(
          workspace.session.getSnapshot().definitionView === COMPONENTS_VIEW,
        ).toBe(!cancel);
        expect(roots).toHaveBeenCalledTimes(1);
      } finally {
        dispose();
        view.unmount();
        workspace.dispose();
        restore();
      }
    },
  );

  it("the tabs follow the edit view and the Pages tab leaves it", async () => {
    const { workspace, layout, component } = await open();
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const tab = (name: string) => screen.getByRole("tab", { name });
    const panel = () => screen.getByRole("tabpanel");
    expect(tab("Pages").getAttribute("aria-selected")).toBe("true");

    // Components: the built-in origins' page and the project's components page (one page for
    // them all — no item per component, user 2026-10-14), no Add layout.
    fireEvent.click(tab("Components"));
    expect(tab("Components").getAttribute("aria-selected")).toBe("true");
    expect(within(panel()).getByText("Library")).toBeTruthy();
    expect(within(panel()).getByText("Local")).toBeTruthy();
    expect(within(panel()).queryByText("Title")).toBeNull();
    expect(within(panel()).queryByText("Shell")).toBeNull();
    expect(within(panel()).queryByLabelText("Add layout")).toBeNull();
    // Choosing the tab opens the first of the two, Library.
    expect(workspace.session.getSnapshot().definitionView).toBe(
      COMPONENTS_VIEW,
    );
    expect(
      within(panel())
        .getByText("Library")
        .closest('[role="row"]')!
        .getAttribute("aria-selected"),
    ).toBe("true");

    // Layouts: the layout and Add layout.
    fireEvent.click(tab("Layouts"));
    expect(within(panel()).getByText("Shell")).toBeTruthy();
    expect(within(panel()).queryByText("Title")).toBeNull();
    expect(within(panel()).getByLabelText("Add layout")).toBeTruthy();

    // An edit view entered elsewhere (Properties "Go to origin") selects its tab.
    act(() => workspace.showDefinition(component.id));
    expect(tab("Components").getAttribute("aria-selected")).toBe("true");
    act(() => workspace.showDefinition(layout.id));
    expect(tab("Layouts").getAttribute("aria-selected")).toBe("true");
    // Leaving the view returns to Pages.
    act(() => workspace.showDefinition(undefined));
    expect(tab("Pages").getAttribute("aria-selected")).toBe("true");

    // The Pages tab leaves an open view.
    act(() => workspace.showDefinition(component.id));
    fireEvent.click(tab("Pages"));
    expect(workspace.session.getSnapshot().definitionView).toBe(undefined);
    expect(tab("Pages").getAttribute("aria-selected")).toBe("true");
    workspace.dispose();
  });

  it("keeps both component pages on one canvas and follows tree and canvas selection", async () => {
    const { workspace } = await open();
    const session = workspace.session;
    const home = session.getSnapshot().pageId;
    const reveal = vi.fn();
    workspace.subscribeReveal(reveal);
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Components" }));
    const root = workspace.root;
    const library = componentsViewRoot(COMPONENTS_VIEW);
    const local = componentsViewRoot(PROJECT_COMPONENTS_VIEW);
    const selected = () => session.getSnapshot().selection[0]?.target;
    expect(selected()).toEqual({ kind: "node", id: library });
    expect(
      root.pageRootRecords().map((id) => root.domInputs.get(id)?.sourceId),
    ).toEqual([library, local]);
    const tree = () =>
      within(screen.getByRole("treegrid", { name: "Components" }));
    fireEvent.click(tree().getByText("Local"));
    expect(workspace.root === root).toBe(true);
    expect(selected()).toEqual({ kind: "node", id: local });
    expect(reveal).toHaveBeenLastCalledWith(PROJECT_COMPONENTS_VIEW);
    act(() => session.clearSelection());
    fireEvent.click(tree().getByText("Local"));
    expect(selected()).toEqual({ kind: "node", id: local });
    act(() => workspace.selectRecords(root.recordsOfSource(library)));
    expect(session.getSnapshot().definitionView).toBe(COMPONENTS_VIEW);
    expect(
      tree()
        .getByText("Library")
        .closest('[role="row"]')
        ?.getAttribute("aria-selected"),
    ).toBe("true");
    act(() => workspace.selectRecords(root.recordsOfSource(local)));
    expect(session.getSnapshot().definitionView).toBe(PROJECT_COMPONENTS_VIEW);
    expect(session.getSnapshot().pageId).toBe(home);
    fireEvent.click(tree().getByText("Library"));
    expect(reveal).toHaveBeenLastCalledWith(COMPONENTS_VIEW);
    expect(workspace.root === root).toBe(true);
    fireEvent.click(screen.getByRole("tab", { name: "Pages" }));
    expect(session.getSnapshot().pageId).toBe(home);
    expect(workspace.root.pageRootRecords()).toHaveLength(1);
    workspace.dispose();
  });

  it("Components uses its two fixed rows and follows Library override changes without reading layouts", async () => {
    const { workspace } = await open();
    const readLayouts = vi.spyOn(workspace.readModel, "layouts");
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    try {
      fireEvent.click(screen.getByRole("tab", { name: "Components" }));
      const reset = () =>
        screen.getByLabelText("Reset origins (all)") as HTMLButtonElement;
      expect(reset().disabled).toBe(true);
      fireEvent.click(screen.getByLabelText("Unlock Library — edit"));
      expect(reset().disabled).toBe(false);
      fireEvent.click(screen.getByLabelText("Lock library"));
      expect(reset().disabled).toBe(true);
      expect(readLayouts).not.toHaveBeenCalled();
    } finally {
      view.unmount();
      readLayouts.mockRestore();
      workspace.dispose();
    }
  });

  it("keeps the list still on page activation and follows an explicit selection", async () => {
    const { workspace } = await open();
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    try {
      fireEvent.click(screen.getByLabelText("Add page"));
      const home = "project:page:home" as EntryId<"page">;
      const reads = vi.spyOn(ListLayout.prototype, "getLayoutInfo");
      try {
        act(() => workspace.session.setPage(home));
        const header = screen.getByRole("treegrid", { name: "Pages" });
        expect(
          within(header)
            .getByText("Home")
            .closest('[role="row"]')
            ?.getAttribute("aria-selected"),
        ).toBe("true");
        reads.mockClear();
        await act(async () => {
          await new Promise(requestAnimationFrame);
        });
        expect(reads.mock.calls.filter(([id]) => id === home)).toHaveLength(0);
        act(() =>
          workspace.selectRecords(workspace.root.recordsOfSource(BODY)),
        );
        reads.mockClear();
        await act(async () => {
          await new Promise(requestAnimationFrame);
        });
        expect(reads).toHaveBeenCalledWith(home);
      } finally {
        reads.mockRestore();
      }
    } finally {
      view.unmount();
      workspace.dispose();
    }
  });

  it("choosing a page selects its body (Layers row · Canvas page frame)", async () => {
    const { workspace } = await open();
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const bodyOf = (pageId: string) => {
      const page = workspace.runtime.graph.getEntry(pageId);
      return page?.kind === "page" ? page.children[0] : undefined;
    };
    const selected = () =>
      workspace.session.getSnapshot().selection.map((item) => item.identity);
    const pages = () => within(screen.getByRole("treegrid", { name: "Pages" }));

    // A new page opens with its body selected.
    fireEvent.click(screen.getByLabelText("Add page"));
    const added = workspace.session.getSnapshot().pageId!;
    expect(added).not.toBe("project:page:home");
    expect(selected()).toEqual(
      workspace.itemsOfNode(bodyOf(added)!, 1).map((item) => item.identity),
    );

    // Choosing another page in the tree selects that page's body.
    fireEvent.click(pages().getByText("Home"));
    expect(workspace.session.getSnapshot().pageId).toBe("project:page:home");
    expect(selected()).toEqual(
      workspace.itemsOfNode(BODY, 1).map((item) => item.identity),
    );
    expect(selected()).toHaveLength(1);
    workspace.dispose();
  });

  it("opening or adding a layout selects its body", async () => {
    const { workspace, graph, layout } = await open();
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const bodyOf = (id: string) => {
      const entry = graph.getEntry(id);
      return entry?.kind === "definition" ? entry.templateRootId : undefined;
    };
    const selected = () =>
      workspace.session.getSnapshot().selection.map((item) => item.identity);
    fireEvent.click(screen.getByRole("tab", { name: "Layouts" }));
    fireEvent.click(within(screen.getByRole("tabpanel")).getByText("Shell"));
    expect(workspace.session.getSnapshot().definitionView).toBe(layout.id);
    expect(selected()).toEqual(
      workspace.itemsOfNode(bodyOf(layout.id)!, 1).map((item) => item.identity),
    );
    expect(selected()).toHaveLength(1);

    const root = workspace.root;
    const revealed: string[] = [];
    workspace.subscribeReveal((id) => revealed.push(id));
    fireEvent.click(screen.getByLabelText("Add layout"));
    const added = workspace.session.getSnapshot().definitionView!;
    expect(added).not.toBe(layout.id);
    expect(workspace.root === root).toBe(true);
    expect([...root.pageFrameRects().keys()]).toEqual([layout.id, added]);
    expect(revealed.at(-1)).toBe(added);
    expect(selected()).toEqual(
      workspace.itemsOfNode(bodyOf(added)!, 1).map((item) => item.identity),
    );
    const addedBody = selected()[0]!;
    const [shell] = workspace.itemsOfNode(bodyOf(layout.id)!, 1);
    act(() => workspace.selectRecords([shell!.identity]));
    expect(workspace.session.getSnapshot().definitionView).toBe(layout.id);
    expect(selected()).toEqual([shell!.identity]);
    act(() => workspace.selectRecords([addedBody], { additive: true }));
    expect(workspace.session.getSnapshot().definitionView).toBe(added);
    expect(selected()).toEqual([addedBody]);
    fireEvent.click(within(screen.getByRole("tabpanel")).getByText("Shell"));
    expect(revealed.at(-1)).toBe(layout.id);
    expect(workspace.root === root).toBe(true);
    act(() => {
      workspace.execute(deleteLayout({ definitionId: layout.id }));
    });
    expect(workspace.session.getSnapshot().definitionView).toBe(added);
    expect([...workspace.root.pageFrameRects().keys()]).toEqual([added]);
    expect(selected()).toEqual([addedBody]);
    act(() => {
      workspace.undo();
    });
    expect([...workspace.root.pageFrameRects().keys()]).toEqual([
      layout.id,
      added,
    ]);
    workspace.dispose();
  });

  it("the Layouts tab opens the page's layout, else the first, with its body selected", async () => {
    const { workspace, graph, layout } = await open();
    workspace.execute(catalogNewLayoutCommand("Other", workspace.newId));
    const other = catalogDefinitionList(graph, "layout")[1]!;
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const tab = (name: string) => screen.getByRole("tab", { name });
    const view = () => workspace.session.getSnapshot().definitionView;
    fireEvent.click(tab("Layouts"));
    expect(view()).toBe(layout.id);
    expect(tab("Layouts").getAttribute("aria-selected")).toBe("true");
    const entry = graph.getEntry(layout.id);
    const body = entry?.kind === "definition" ? entry.templateRootId! : "";
    expect(
      workspace.session.getSnapshot().selection.map((item) => item.identity),
    ).toEqual(
      workspace.itemsOfNode(body as NodeId, 1).map((item) => item.identity),
    );

    fireEvent.click(tab("Pages"));
    act(() => {
      workspace.execute(
        applyLayout({
          pageId: "project:page:home" as EntryId<"page">,
          definitionId: other.id,
          newId: workspace.newId,
        }),
      );
    });
    fireEvent.click(tab("Layouts"));
    expect(view()).toBe(other.id);
    workspace.dispose();
  });

  it("the Layouts tab with no layout only shows the list", async () => {
    const { workspace, layout } = await open();
    act(() => {
      workspace.execute(deleteLayout({ definitionId: layout.id }));
    });
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Layouts" }));
    expect(workspace.session.getSnapshot().definitionView).toBe(undefined);
    expect(screen.getByText("Select a layout to view elements")).toBeTruthy();
    workspace.dispose();
  });

  it("the Pages tab selects the page's body when nothing is selected", async () => {
    const { workspace } = await open();
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const tab = (name: string) => screen.getByRole("tab", { name });
    const selected = () =>
      workspace.session.getSnapshot().selection.map((item) => item.identity);
    const ids = (node: NodeId) =>
      workspace.itemsOfNode(node, 1).map((item) => item.identity);

    // Back from a layout (leaving its view clears the selection).
    fireEvent.click(tab("Layouts"));
    fireEvent.click(tab("Pages"));
    expect(selected()).toEqual(ids(BODY));

    // A selected element stays (no layout to open: the tab only shows its list).
    const [layout] = catalogDefinitionList(workspace.runtime.graph, "layout");
    act(() => {
      workspace.execute(deleteLayout({ definitionId: layout!.id }));
    });
    const title = "project:node:title" as NodeId;
    act(() => workspace.session.select(workspace.itemsOfNode(title, 1)));
    const kept = selected();
    fireEvent.click(tab("Layouts"));
    fireEvent.click(tab("Pages"));
    expect(selected()).toEqual(kept);
    workspace.dispose();
  });

  it("Layers lists only what the selected tab is about", async () => {
    const { workspace, component } = await open();
    render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogNavigatorPanel />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const tab = (name: string) => screen.getByRole("tab", { name });
    const layers = () => within(screen.getByRole("tabpanel"));
    // Pages: the page's layers.
    expect(layers().getByRole("treegrid", { name: "Layers" })).toBeTruthy();
    // Components opens Library at once, as Pages always shows a page.
    fireEvent.click(tab("Components"));
    expect(layers().getByRole("treegrid", { name: "Layers" })).toBeTruthy();
    // Layouts opens a layout at once, as Pages always shows a page.
    fireEvent.click(tab("Layouts"));
    expect(layers().getByRole("treegrid", { name: "Layers" })).toBeTruthy();
    // An opened component: its template's layers on its tab.
    act(() => workspace.showDefinition(component.id));
    expect(layers().getByRole("treegrid", { name: "Layers" })).toBeTruthy();
    workspace.dispose();
  });
});
