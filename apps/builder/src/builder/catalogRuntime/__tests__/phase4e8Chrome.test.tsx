import "fake-indexeddb/auto";
import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  moveNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogLeafRecords,
  catalogSlotMarks,
} from "../../workspace/canvas/catalog/catalogChrome";
import { CatalogCanvasScene } from "../canvasScene";
import {
  catalogComponentCommands,
  catalogComponentRole,
} from "../componentActions";
import { CatalogComponentSection } from "../../panels/properties/catalog/CatalogComponentSection";
import { I18nProvider } from "../../../i18n";
import { useToastStore } from "../../stores/toast";
import { useSectionCollapse } from "../../components/panel/useSectionCollapse";
import { CatalogWorkspaceProvider } from "../react";
import { catalogDefinitionList, catalogNewLayoutCommand } from "../layouts";
import { catalogPageCommands, catalogPageContentTarget } from "../pageSettings";
import { COMPONENTS_VIEW } from "../originView";
import { catalogSlotCommands } from "../slots";
import {
  catalogPaletteDefinitionId,
  catalogPaletteInsertCommand,
} from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-248 4e-8 Canvas chrome: the editing role colors (an instance of a component, the origin the
 * definition view shows), the group hover's leaves, and the slot marks — every declared slot in
 * the definition view, an empty one on the pages.
 */
const BODY = "project:node:home-body" as NodeId;
const node = (
  id: string,
  definitionId: string,
  children: string[] = [],
): NodeEntry => ({
  kind: "node",
  id: id as NodeId,
  definitionId: definitionId as NodeEntry["definitionId"],
  children: children as NodeId[],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
});

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:chrome" as EntryId<"project">,
        name: "Chrome",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr248-4e8-chrome-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  return workspace;
}

describe("ADR-248 4e-8 Canvas chrome", () => {
  it("roles: a component instance, none for a primitive, the origin in the definition view", async () => {
    const workspace = await open();
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node(
            "project:node:btn",
            catalogPaletteDefinitionId(
              workspace.runtime.graph.library,
              "Button",
            ),
          ),
          node("project:node:txt", "lib:definition:text"),
        ],
        rootIds: ["project:node:btn", "project:node:txt"] as NodeId[],
        newId: workspace.newId,
      }),
    );
    const graph = workspace.runtime.graph;
    expect(catalogComponentRole(graph, "project:node:btn" as NodeId)).toBe(
      "instance",
    );
    expect(
      catalogComponentRole(graph, "project:node:txt" as NodeId),
    ).toBeUndefined();
    workspace.execute(catalogNewLayoutCommand("Shell", workspace.newId));
    const [layout] = catalogDefinitionList(graph, "layout");
    const root = (graph.getEntry(layout!.id) as { templateRootId: NodeId })
      .templateRootId;
    // A layout is not a component: its root is no origin.
    expect(catalogComponentRole(graph, root, layout!.id)).toBeUndefined();
  });

  it("group hover leaves: the leaf records under a record; a leaf is its own", () => {
    const records = new Map([
      ["a", { children: ["b", "c"] }],
      ["b", { children: ["d", "e"] }],
      ["c", { children: [] }],
      ["d", { children: [] }],
      ["e", { children: [] }],
    ]);
    expect(catalogLeafRecords(records, "a")).toEqual(["d", "e", "c"]);
    expect(catalogLeafRecords(records, "c")).toEqual(["c"]);
  });

  it("slot marks: the empty slot of a layout on a page (instance color), gone once it holds content; the definition view marks every slot (origin)", async () => {
    const workspace = await open();
    workspace.execute(catalogNewLayoutCommand("Shell", workspace.newId));
    const graph = workspace.runtime.graph;
    const [layout] = catalogDefinitionList(graph, "layout");
    const pageId = workspace.session.getSnapshot().pageId!;
    workspace.execute(
      catalogPageCommands.layout(pageId, layout!.id, workspace.newId),
    );
    const scene = new CatalogCanvasScene(workspace.root);
    const marks = () => {
      scene.sync();
      return catalogSlotMarks(
        workspace,
        scene.stream.boundsMap,
        scene.stream.hitBoundsMap,
      );
    };
    expect(marks()).toEqual([
      expect.objectContaining({ empty: true, role: "instance" }),
    ]);
    // Page content in the slot: no mark.
    workspace.execute(
      catalogPaletteInsertCommand(
        {
          graph,
          records: workspace.root.domInputs,
          selection: () => [],
          itemOfRecord: (identity) => workspace.itemOfRecord(identity),
          pageContent: () => catalogPageContentTarget(graph, BODY),
          newId: workspace.newId,
        },
        "Button",
      )!,
    );
    expect(marks()).toEqual([]);
    workspace.showDefinition(layout!.id as never);
    const viewScene = new CatalogCanvasScene(workspace.root);
    viewScene.sync();
    expect(
      catalogSlotMarks(
        workspace,
        viewScene.stream.boundsMap,
        viewScene.stream.hitBoundsMap,
      ),
    ).toEqual([expect.objectContaining({ empty: true, role: "origin" })]);
  });
});

describe("slot marks read the record (CANVAS_PERF_SCALING_2026-11 edit)", () => {
  /** Every drawn record whose document node declares a slot carries that slot. */
  const ownSlots = (workspace: CatalogWorkspace) => {
    const graph = workspace.runtime.graph;
    let seen = 0;
    for (const record of workspace.root.domInputs.values()) {
      const own = graph.getEntry(record.sourceId);
      if (own?.kind !== "node" || !own.slot) continue;
      seen += 1;
      expect(record.slot).toEqual(own.slot);
    }
    return seen;
  };

  it("a record's slot is its node's — declared after the build, removed, on an instance, in a layout, on the Components page", async () => {
    const workspace = await open();
    const SHELL = "project:node:shell" as NodeId;
    const HOLE = "project:node:hole" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node(SHELL, "lib:definition:type-frame", [HOLE]),
          node(HOLE, "lib:definition:type-frame"),
        ],
        rootIds: [SHELL],
        newId: workspace.newId,
      }),
    );
    workspace.execute(
      catalogComponentCommands.create(SHELL, "Shell", workspace.newId),
    );
    const graph = workspace.runtime.graph;
    expect(ownSlots(workspace)).toBe(0);
    // Declared by a step (the record is patched, not built).
    workspace.execute(
      catalogSlotCommands.declare(HOLE, { name: "content", required: false }),
    );
    expect(ownSlots(workspace)).toBe(1);
    const holeRecord = () =>
      [...workspace.root.domInputs.values()].find(
        (record) => record.sourceId === HOLE,
      )!;
    expect(holeRecord().slot?.name).toBe("content");
    workspace.execute(catalogSlotCommands.declare(HOLE, undefined));
    expect(holeRecord().slot).toBeUndefined();
    workspace.undo();
    expect(holeRecord().slot?.name).toBe("content");
    // An instance of the component: its slot position's record carries the template node's slot.
    const definitionId = graph.definitionOfTemplateRoot(SHELL)!;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [node("project:node:placed", definitionId)],
        rootIds: ["project:node:placed" as NodeId],
        newId: workspace.newId,
      }),
    );
    expect(ownSlots(workspace)).toBeGreaterThanOrEqual(2);
    // A layout's slot on the page, then its definition view.
    workspace.execute(catalogNewLayoutCommand("Frame", workspace.newId));
    const [layout] = catalogDefinitionList(graph, "layout");
    workspace.execute(
      catalogPageCommands.layout(
        workspace.session.getSnapshot().pageId!,
        layout!.id,
        workspace.newId,
      ),
    );
    expect(ownSlots(workspace)).toBeGreaterThanOrEqual(1);
    workspace.showDefinition(layout!.id as never);
    expect(ownSlots(workspace)).toBeGreaterThanOrEqual(1);
    // The Components page: every built-in origin's sample and the instances beside them.
    workspace.showDefinition(COMPONENTS_VIEW);
    ownSlots(workspace);
    expect(
      [...workspace.root.domInputs.values()].filter((record) => record.slot)
        .length,
    ).toBeGreaterThan(0);
  });

  it("the marks read no document entry per record", async () => {
    const workspace = await open();
    workspace.execute(catalogNewLayoutCommand("Shell", workspace.newId));
    const graph = workspace.runtime.graph;
    const [layout] = catalogDefinitionList(graph, "layout");
    workspace.execute(
      catalogPageCommands.layout(
        workspace.session.getSnapshot().pageId!,
        layout!.id,
        workspace.newId,
      ),
    );
    const scene = new CatalogCanvasScene(workspace.root);
    scene.sync();
    const reads = vi.spyOn(graph, "getEntry");
    const marks = catalogSlotMarks(
      workspace,
      scene.stream.boundsMap,
      scene.stream.hitBoundsMap,
    );
    const count = reads.mock.calls.length;
    reads.mockRestore();
    expect(marks).toEqual([
      expect.objectContaining({ empty: true, role: "instance" }),
    ]);
    expect(count).toBe(0);
  });
});

describe("ADR-248 4e-8 History subjects", () => {
  it("each entry names the element it acted on: created, edited, moved, removed (the snapshot name)", async () => {
    const workspace = await open();
    const subjects = () => workspace.history.getSnapshot().subjects;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            ...node("project:node:box", "lib:definition:type-frame", [
              "project:node:hello",
            ]),
            name: "Card box",
          },
          node("project:node:hello", "lib:definition:text"),
          node("project:node:other", "lib:definition:type-frame"),
        ],
        rootIds: ["project:node:box", "project:node:other"] as NodeId[],
        newId: workspace.newId,
      }),
    );
    // Two roots: the first one names the entry.
    expect(subjects()).toEqual(["Card box"]);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: "project:node:hello" as NodeId }],
        visual: { color: { kind: "set", value: "#f00" } },
      }),
    );
    expect(subjects().at(-1)).toBe("Text");
    workspace.execute(
      moveNodes({
        ids: ["project:node:hello" as NodeId],
        parent: { kind: "node", id: "project:node:other" as NodeId },
        index: 0,
        newId: workspace.newId,
      }),
    );
    expect(subjects().at(-1)).toBe("Text");
    workspace.execute(
      removeTargets({
        targets: [{ kind: "node", id: "project:node:box" as NodeId }],
      }),
    );
    expect(subjects().at(-1)).toBe("Card box");
    expect(subjects()).toHaveLength(4);
  });
});

describe("ADR-248 4e-8 instance override rows", () => {
  it("lists the instance's writes at its template positions; a reset is one step with an undo toast", async () => {
    const workspace = await open();
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node("project:node:tile", "lib:definition:type-frame", [
            "project:node:caption",
          ]),
          node("project:node:caption", "lib:definition:text"),
        ],
        rootIds: ["project:node:tile"] as NodeId[],
        newId: workspace.newId,
      }),
    );
    // ADR-279: the definition owns the tile; the instance in its place is the element.
    const instance = workspace.execute(
      catalogComponentCommands.create(
        "project:node:tile" as NodeId,
        "Tile",
        workspace.newId,
      ),
    ).plan.selectAfter![0]!;
    const graph = workspace.runtime.graph;
    const record = workspace.root.recordsOfSource(instance)[0]!;
    const child = workspace.root.domInputs.get(record)!.children[0]!;
    const target = workspace.itemOfRecord(child)!.target;
    expect(target.kind).toBe("descendant");
    workspace.execute(
      setFields({
        targets: [target],
        visual: { color: { kind: "set", value: "#ff0000" } },
      }),
    );
    useToastStore.setState({ toasts: [] } as never);
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogComponentSection
            target={{ kind: "node", id: instance as NodeId }}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    // The section shows the count; the rows are the Overrides menu's (2026-12-03).
    const trigger = view.getByRole("button", { name: /Overrides, 1 changed/ });
    // Closed: no row is drawn (nor read — the menu body mounts with the popover).
    expect(view.queryAllByRole("menuitem")).toHaveLength(0);
    fireEvent.click(trigger);
    const row = view.getByRole("menuitem", { name: /Text\.color/ });
    const depth = workspace.runtime.historyDepth.undo;
    fireEvent.click(row);
    expect(workspace.runtime.historyDepth.undo).toBe(depth + 1);
    const patch = (graph.getEntry(instance) as NodeEntry)
      .descendantOverrides[0];
    expect(
      patch?.kind === "patch" ? patch.visual?.color : undefined,
    ).toBeUndefined();
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
      type: "info",
    });
    expect(view.queryByRole("menuitem", { name: /Text\.color/ })).toBeNull();
    // No change left: no Overrides field.
    expect(view.queryByRole("button", { name: /Overrides/ })).toBeNull();
    // An instance has no instances to pick (the old app showed the count on the origin only).
    expect(view.queryByRole("button", { name: /Select instances/ })).toBeNull();
    // … nor its component's dissolve: one detach, its own (user 2026-10-14).
    expect(view.queryByRole("button", { name: "Detach component" })).toBeNull();
    expect(
      view.getAllByRole("button", { name: "Detach instance" }),
    ).toHaveLength(1);
    view.unmount();

    const definitionId = (graph.getEntry(instance) as NodeEntry).definitionId;
    workspace.showDefinition(definitionId as never);
    const originRoot = (
      graph.getEntry(definitionId) as unknown as { templateRootId: NodeId }
    ).templateRootId;
    const origin = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogComponentSection target={{ kind: "node", id: originRoot }} />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    expect(
      origin.getByRole("button", { name: "Select instances (1)" }),
    ).toBeTruthy();
    // Dissolving is the origin's (user 2026-10-14) — the instance above has no such button.
    expect(
      origin.getByRole("button", { name: "Delete component" }),
    ).toBeTruthy();
    origin.unmount();
  });

  it("keeps the Component section collapsed across selections (2026-12-03 — persisted id)", async () => {
    const workspace = await open();
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node("project:node:a", "lib:definition:text"),
          node("project:node:b", "lib:definition:text"),
        ],
        rootIds: ["project:node:a", "project:node:b"] as NodeId[],
        newId: workspace.newId,
      }),
    );
    const before = useSectionCollapse.getState().collapsedSections;
    useSectionCollapse.setState({ collapsedSections: new Set(before) });
    const section = (id: string) => (
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogComponentSection
            key={id}
            target={{ kind: "node", id: id as NodeId }}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>
    );
    const view = render(section("project:node:a"));
    const heading = () => view.getByRole("button", { name: "Component" });
    expect(heading().getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(heading());
    expect(heading().getAttribute("aria-expanded")).toBe("false");
    // Another element: the section remounts (the panel keys it by selection) — still collapsed.
    view.rerender(section("project:node:b"));
    expect(heading().getAttribute("aria-expanded")).toBe("false");
    view.unmount();
    useSectionCollapse.setState({ collapsedSections: new Set(before) });
  });

  // ADR-262 review Round 3 m2 — a position's breakpoint sizing · layout is its override (only the
  // root's are placement): rows, the push · reset buttons, and one reset per row.
  it("lists a position's breakpoint sizing and layout writes; each row resets its key", async () => {
    const workspace = await open();
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node("project:node:tile", "lib:definition:type-frame", [
            "project:node:caption",
          ]),
          node("project:node:caption", "lib:definition:text"),
        ],
        rootIds: ["project:node:tile"] as NodeId[],
        newId: workspace.newId,
      }),
    );
    // ADR-279: the definition owns the tile; the instance in its place is the element.
    const instance = workspace.execute(
      catalogComponentCommands.create(
        "project:node:tile" as NodeId,
        "Tile",
        workspace.newId,
      ),
    ).plan.selectAfter![0]!;
    const graph = workspace.runtime.graph;
    const record = workspace.root.recordsOfSource(instance)[0]!;
    const child = workspace.root.domInputs.get(record)!.children[0]!;
    const target = workspace.itemOfRecord(child)!.target;
    workspace.execute(
      setFields({
        targets: [target],
        breakpoint: "tablet",
        sizing: { width: { kind: "set", value: 240 } },
        layout: { display: { kind: "set", value: "flex" } },
      }),
    );
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogComponentSection
            target={{ kind: "node", id: instance as NodeId }}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    const openMenu = () =>
      fireEvent.click(
        view.getByRole("button", { name: /Overrides, \d+ changed/ }),
      );
    expect(
      view.getByRole("button", { name: /Overrides, 2 changed/ }),
    ).toBeTruthy();
    openMenu();
    expect(
      view.getByRole("menuitem", { name: /Text\.tablet\.width/ }),
    ).toBeTruthy();
    expect(
      view.getByRole("menuitem", { name: /Text\.tablet\.display/ }),
    ).toBeTruthy();
    expect(view.getByRole("menuitem", { name: /Push changes/ })).toBeTruthy();
    expect(
      view.getByRole("menuitem", { name: /Reset all changes/ }),
    ).toBeTruthy();
    // The trigger's count is the change rows (the two whole-list actions aside).
    expect(
      view
        .getAllByRole("menuitem")
        .filter((item) =>
          /override$/.test(item.getAttribute("aria-label") ?? ""),
        ),
    ).toHaveLength(2);
    // Rows group under their position's header.
    expect(view.getByText("Text", { selector: "header" })).toBeTruthy();
    fireEvent.click(
      view.getByRole("menuitem", { name: /Text\.tablet\.width/ }),
    );
    const layer = () => {
      const patch = (graph.getEntry(instance) as NodeEntry)
        .descendantOverrides[0];
      return patch?.kind === "patch" ? patch.responsive?.tablet : undefined;
    };
    expect(layer()).toEqual({
      layout: { display: { kind: "set", value: "flex" } },
    });
    openMenu();
    fireEvent.click(
      view.getByRole("menuitem", { name: /Text\.tablet\.display/ }),
    );
    expect((graph.getEntry(instance) as NodeEntry).descendantOverrides).toEqual(
      [],
    );
    view.unmount();
  });

  // 2026-10-05 감사 LOW — 이름이 같은 template 위치 둘 (Text · Text) 의 write 는 행 key 가 갈린다.
  it("two template positions with the same label list as distinct rows (no key collision)", async () => {
    const workspace = await open();
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node("project:node:pair", "lib:definition:type-frame", [
            "project:node:first",
            "project:node:second",
          ]),
          node("project:node:first", "lib:definition:text"),
          node("project:node:second", "lib:definition:text"),
        ],
        rootIds: ["project:node:pair"] as NodeId[],
        newId: workspace.newId,
      }),
    );
    // ADR-279: the definition owns the pair; the instance in its place is the element.
    const instance = workspace.execute(
      catalogComponentCommands.create(
        "project:node:pair" as NodeId,
        "Pair",
        workspace.newId,
      ),
    ).plan.selectAfter![0]!;
    const record = workspace.root.recordsOfSource(instance)[0]!;
    const targets = workspace.root.domInputs
      .get(record)!
      .children.map((child) => workspace.itemOfRecord(child)!.target);
    expect(targets).toHaveLength(2);
    workspace.execute(
      setFields({
        targets,
        visual: { color: { kind: "set", value: "#ff0000" } },
      }),
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const view = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={workspace}>
          <CatalogComponentSection
            target={{ kind: "node", id: instance as NodeId }}
          />
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    fireEvent.click(view.getByRole("button", { name: /Overrides, 2 changed/ }));
    expect(view.getAllByRole("menuitem", { name: /Text\.color/ })).toHaveLength(
      2,
    );
    expect(
      error.mock.calls.some((call) => String(call[0]).includes("same key")),
    ).toBe(false);
    error.mockRestore();
    view.unmount();
  });
});
