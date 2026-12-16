import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogDocument,
  EntryId,
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
  ProjectEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { createPage } from "../../../../../../packages/shared/src/catalog/commands/project";
import { resolveCatalogNode } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { resolveCatalogClickRecord } from "../canvasPick";
import { CatalogLayerTreeStore } from "../layerTree";
import { catalogComponentState } from "../componentActions";
import { catalogNamedAt } from "../frameName";
import {
  catalogEditContract,
  catalogPropertiesPatchCommand,
} from "../editContract";
import {
  CatalogOriginEditError,
  componentPageNodeId,
  COMPONENTS_VIEW,
  originCardId,
  originSampleId,
} from "../originView";
import {
  catalogOriginResetRequest,
  catalogOverriddenOrigins,
  confirmCatalogOriginReset,
} from "../originUnlock";
import { notifyEditRefusal, notifyOperationRefused } from "../operationNotice";
import {
  LIBRARY_COMPONENT_PAGE,
  LOCAL_COMPONENT_PAGE,
  projectInstancesOf,
  withoutComponentPages,
} from "../../../../../../packages/shared/src/catalog/document/componentPages";
import { newCatalogProjectDocument } from "../project";
import { catalogDirtyStyleProps, catalogResetStyleWrites } from "../styleDirty";
import { LAYOUT_PROPS } from "../../panels/styles/sections/styleSectionProps";
import { ORIGIN_VIEW_NODE } from "../../../../../../packages/shared/src/catalog/runtime/originViewNode";
import { useToastStore } from "../../stores/toast";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-282 Phase 2 — the Library page's lock (user 2026-10-24 「Library 전체 해제」): the row toggle
 * unlocks the whole Library — every card's ◆ is its origin's copy root (an owned node — every edit
 * command works on it, Decision 3), the instances on the page and in other origins' parts follow
 * (결정 3-a) — and locks it again (copies nobody edited go back to the library; a locked copy takes
 * no edit). The row's reset (결정 2-a) asks first and takes the origins back to the library default.
 */
const BODY = "project:node:home-body" as NodeId;
const PLACED = "project:node:placed" as NodeId;
const PICK = "project:node:pick" as NodeId;
const BUTTON = "lib:definition:origin-component-button" as LibraryDefinitionId;
const SELECT = "lib:definition:origin-component-select" as LibraryDefinitionId;
const MENU_ITEM =
  "lib:definition:origin-component-menu-item-default" as LibraryDefinitionId;

const PROJECT = "project:project:adr282" as EntryId<"project">;

async function open() {
  const library = await buildCodeCatalogLibrary();
  const storage = new CatalogStorage(indexedDB, `adr282-${Math.random()}`);
  const workspaceOptions = {
    engine: await nodeLayoutEngine(),
    viewport: { width: 1920, height: 1080 },
    autosaveSchedule: () => {},
  };
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "ADR-282" }),
      library,
    ),
    storage,
    workspaceOptions,
  );
  // (The storage holds the project from its first revision — a round trip saves the steps.)
  await storage.create(workspace.runtime.graph.exportDocument(), library);
  for (const [id, definitionId] of [
    [PLACED, BUTTON],
    [PICK, SELECT],
  ] as const)
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id,
            definitionId,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
  /** The project opened again from the storage (a reload). */
  const reopen = async () =>
    new CatalogWorkspace(
      new CatalogGraph(await storage.load(PROJECT, library), library),
      storage,
      workspaceOptions,
    );
  return { workspace, reopen, storage, library };
}
const texts = (workspace: CatalogWorkspace, id: NodeId): string[] => {
  const out: string[] = [];
  const walk = (record: ReturnType<typeof resolveCatalogNode>) => {
    if (typeof record.props.children === "string")
      out.push(record.props.children);
    record.children.forEach(walk);
  };
  walk(resolveCatalogNode(workspace.runtime.graph, id));
  return out;
};

// ADR-306 — the Library page stores its Chart type cards once the families are loaded.
beforeAll(preloadChartFamilies);

describe("ADR-282 Phase 2 — the Library page's lock", () => {
  it("Property Label edits the unlocked origin's bound label and only instances following it", async () => {
    const { workspace, reopen } = await open();
    const graph = workspace.runtime.graph;
    const definitionId = "lib:definition:origin-component-labeledvalue";
    const ids: NodeId[] = ["project:node:following", "project:node:custom"];
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: ids.map((id): NodeEntry => ({
          kind: "node",
          id,
          definitionId,
          children: [],
          props:
            id === ids[1] ? { label: { kind: "set", value: "Custom" } } : {},
          sizing: {},
          visual: {},
          descendantOverrides: [],
        })),
        rootIds: ids,
        newId: workspace.newId,
      }),
    );
    workspace.showDefinition(definitionId);
    workspace.setLibraryUnlocked(true);
    const id = graph.getDefinitionOverride(definitionId)!.templateRootId!;
    const target = { kind: "node", id } as const;
    const field = () =>
      catalogEditContract(graph, workspace.readModel, target).fields.find(
        (f) => f.key === "label",
      )!;
    const patch = (label: string | undefined) =>
      workspace.execute(
        catalogPropertiesPatchCommand(
          graph,
          [target],
          { label },
          (key) => workspace.readModel.propSource(target, key).value,
          new Set(),
          workspace.newId,
        )!,
      );
    const check = (label: string) => {
      expect(texts(workspace, id)).toContain(label);
      expect(texts(workspace, ids[0]!)).toContain(label);
      expect(texts(workspace, ids[1]!)).toContain("Custom");
      expect(field().currentValue).toBe(label);
      const { root } = workspace;
      const record = root.canvasInputs.get(
        workspace.libraryOriginItems(id)[0]!.identity,
      )!;
      const row = root.canvasInputs.get(record.children[0]!)!;
      expect(record.props.label).toBe(label);
      expect(root.canvasInputs.get(row.children[0]!)!.props.children).toBe(
        label,
      );
    };
    patch("Total");
    check("Total");
    workspace.undo();
    check("Label");
    workspace.redo();
    check("Total");
    patch(undefined);
    check("Label");
    expect(field().isOverridden).toBe(false);
    patch("Amount");
    workspace.setLibraryUnlocked(false);
    await workspace.runtime.save();
    workspace.dispose();
    const again = await reopen();
    expect(texts(again, ids[0]!)).toContain("Amount");
    expect(texts(again, ids[1]!)).toContain("Custom");
    again.dispose();
  }, 30000);

  it("opens and edits the first StepList and Disclosure as origins inside their parent cards", async () => {
    const { workspace, reopen } = await open();
    const origin = (name: string): LibraryDefinitionId =>
      `lib:definition:origin-component-${name}`;
    const pairs = [
      ["stepper", "steplist"],
      ["accordion", "disclosure"],
    ] as const;
    const check = (ws: CatalogWorkspace, forked: boolean) => {
      const graph = ws.runtime.graph;
      const drawn = (name: string) =>
        forked
          ? graph.getDefinitionOverride(origin(name))!.templateRootId!
          : originSampleId(origin(name));
      for (const [parent, child] of pairs) {
        const revealed: string[] = [];
        const stop = ws.subscribeRevealRecord((id) => revealed.push(id));
        ws.showDefinition(origin(child));
        stop();
        const card = componentPageNodeId(originCardId(origin(parent)));
        expect(revealed).toEqual([ws.itemsOfNode(card)[0]!.identity]);
        expect(
          graph.storedEntry(componentPageNodeId(originCardId(origin(child)))),
        ).toBeUndefined();
        const parentRecord = ws.itemsOfNode(drawn(parent))[0]!.identity;
        const records = ws.root.canvasInputs;
        const children = records.get(parentRecord)!.children;
        const first = records.get(children[0]!)!;
        expect(first.sourceId).toBe(drawn(child));
        expect(catalogNamedAt(graph, ws.itemOfRecord(first.id)!.target)).toBe(
          child === "steplist" ? "StepList" : "Disclosure",
        );
        expect(ws.session.getSnapshot().selection).toEqual([
          ws.itemOfRecord(first.id),
        ]);
        expect(
          catalogComponentState(
            graph,
            ws.itemOfRecord(first.id)!.target,
            COMPONENTS_VIEW,
          ).originOf?.definitionId,
        ).toBe(origin(child));
        expect(
          resolveCatalogClickRecord(ws.root.domInputs, first.id, undefined),
        ).toBe(first.id);
        if (child === "disclosure") {
          expect(children).toHaveLength(2);
          const next = ws.itemOfRecord(children[1]!)!;
          expect(
            catalogComponentState(graph, next.target, COMPONENTS_VIEW)
              .instanceOf?.definitionId,
          ).toBe(origin(child));
        } else {
          expect(first.children).toHaveLength(3);
          expect(children).toHaveLength(4);
        }
      }
    };
    check(workspace, false);
    workspace.setLibraryUnlocked(true);
    check(workspace, true);
    const graph = workspace.runtime.graph;
    for (const [, child] of pairs) {
      const id = graph.getDefinitionOverride(origin(child))!.templateRootId!;
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          visual: { paddingLeft: { kind: "set", value: 7 } },
        }),
      );
      expect(
        (graph.storedEntry(id) as NodeEntry).visual.paddingLeft,
      ).toMatchObject({ value: 7 });
    }
    workspace.setLibraryUnlocked(false);
    await workspace.runtime.save();
    workspace.dispose();
    const again = await reopen();
    check(again, false);
    for (const [, child] of pairs) {
      const record = again.itemsOfNode(originSampleId(origin(child)))[0]!;
      expect(
        again.root.canvasInputs.get(record.identity)?.visual.paddingLeft,
      ).toBe(7);
    }
    again.dispose();
  }, 60000);

  it("RED-1 · G3: locked, a ◆ refuses a child; unlocked, every ◆ is its copy root and a child reaches the instances; locked again, the edited copy stays and takes no edit", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    workspace.showDefinition(BUTTON);
    const sample = originSampleId(BUTTON);
    const text = (id: string) => ({
      kind: "node" as const,
      id: `project:node:${id}` as NodeId,
      definitionId: "lib:definition:text" as never,
      children: [],
      props: { children: { kind: "set" as const, value: "NEW" } },
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    // Locked (the default): the ◆ is a view sample — a child is refused (root props · styles only).
    expect(workspace.isLibraryUnlocked).toBe(false);
    expect(() =>
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: sample },
          entries: [text("locked")],
          rootIds: [text("locked").id],
          newId: workspace.newId,
        }),
      ),
    ).toThrow(new CatalogOriginEditError("LIBRARY_LOCKED"));
    // The ◆ cell's rows are read (a click on the sample) before the unlock …
    expect(
      workspace.itemOfRecord(workspace.itemsOfNode(sample, 1)[0]!.identity),
    ).toBeDefined();
    // The row toggle: the whole Library, nothing to select first (user 2026-10-24).
    workspace.setLibraryUnlocked(true);
    expect(workspace.isLibraryUnlocked).toBe(true);
    expect(workspace.history.getSnapshot().labels.at(-1)).toBe(
      "Unlock library",
    );
    const root = graph.getDefinitionOverride(BUTTON)!.templateRootId!;
    expect(graph.getDefinitionOverride(SELECT)?.templateRootId).toBeTruthy();
    // The page was laid out again: the card's origin cell draws the copy root (its own record).
    expect(workspace.libraryOriginItems(root)).toHaveLength(1);
    expect(workspace.itemsOfNode(sample, 1)).toHaveLength(0);
    // 「Go to origin」 selects the copy root.
    workspace.showDefinition(undefined);
    workspace.showDefinition(BUTTON);
    expect(workspace.session.getSnapshot().selection).toEqual(
      workspace.libraryOriginItems(root),
    );
    // The card's ◆ draws the copy root with the origin's defaults bound (not 「{label}」).
    expect(texts(workspace, root)).toEqual(["Button"]);
    // The editable MenuItem keeps the text of the first row in the open Menu.
    const itemRoot = graph.getDefinitionOverride(MENU_ITEM)!.templateRootId!;
    expect(workspace.libraryOriginItems(itemRoot)).toHaveLength(1);
    // (`{shortcut}` · `{description}` are empty — `presentWhen: nonEmptyText` drops them.)
    expect(texts(workspace, itemRoot).filter(Boolean)).toEqual(["Menu Item 1"]);
    // A Canvas click on the ◆ (its label text) picks the copy root, as it picked the sample.
    const records = workspace.root.domInputs;
    const rootRecord = workspace.libraryOriginItems(root)[0]!.identity;
    const label = [...records.values()].find(
      (record) => record.parentId === rootRecord,
    )!;
    expect(resolveCatalogClickRecord(records, label.id, undefined)).toBe(
      rootRecord,
    );
    // … and the click selects it: the cell's cached rows follow the copy root (not the sample).
    workspace.selectRecords([rootRecord]);
    expect(workspace.session.getSnapshot().selection).toEqual(
      workspace.libraryOriginItems(root),
    );
    // Component section: the ◆ is the origin, unlocked (its defaults are its override's).
    expect(catalogComponentState(graph, root, COMPONENTS_VIEW)).toMatchObject({
      originOf: { definitionId: BUTTON, project: false },
      unlocked: true,
    });
    // Layers (ADR-282 Phase 3 — the stored Library is a page): body > card > Origin line > ◆, the
    // copy root's row is the origin, without a delete button.
    const store = new CatalogLayerTreeStore(
      {
        readModel: workspace.readModel,
        graph,
        subscribeSteps: (listener) =>
          workspace.runtime.subscribeSteps(listener),
      },
      COMPONENTS_VIEW,
    );
    store.connect();
    const path = rootRecord.split("::")[0]!.split("/");
    store.setExpanded(
      new Set(
        path.map((id, at) => `${path.slice(0, at + 1).join("/")}::${id}`),
      ),
    );
    const rowOf = (
      rows: ReturnType<typeof store.getSnapshot>,
    ): (typeof rows)[number] | undefined => {
      for (const row of rows) {
        if (row.id === rootRecord) return row;
        const found = rowOf(row.children ?? []);
        if (found) return found;
      }
      return undefined;
    };
    const originRow = rowOf(store.getSnapshot())!;
    expect(originRow.role).toBe("origin");
    expect(originRow.keptOrigin).toBe(true);
    // A child on the ◆ reaches the placed Button and the Select's Button part.
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: root },
        entries: [text("new")],
        rootIds: [text("new").id],
        newId: workspace.newId,
      }),
    );
    expect(texts(workspace, PLACED)).toContain("NEW");
    expect(texts(workspace, PICK)).toContain("NEW");
    // The copy root itself is not deleted (its reset is the row's) — the notice says it is the
    // origin (not a list's item template).
    let fixed: unknown;
    try {
      workspace.execute(
        removeTargets({
          targets: [{ kind: "node", id: root }],
          newId: workspace.newId,
        }),
      );
    } catch (error) {
      fixed = error;
    }
    expect(fixed).toMatchObject({ code: "TEMPLATE_ROOT_FIXED" });
    notifyOperationRefused(fixed);
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
      messageKey: "operation.originRootFixed",
    });
    // Lock: the copies nobody edited go back to the library; the Button's stays (edited).
    workspace.setLibraryUnlocked(false);
    expect(workspace.isLibraryUnlocked).toBe(false);
    expect(workspace.history.getSnapshot().labels.at(-1)).toBe("Lock library");
    expect(graph.getDefinitionOverride(BUTTON)?.templateRootId).toBe(root);
    expect(graph.getDefinitionOverride(SELECT)).toBeUndefined();
    expect(texts(workspace, PICK)).toContain("NEW");
    // Locked, the copy takes no edit — a refusal the user is told about (an info toast, not a
    // console error: the edit met the lock, nothing failed).
    let refusal: unknown;
    try {
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: root },
          entries: [text("again")],
          rootIds: [text("again").id],
          newId: workspace.newId,
        }),
      );
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(CatalogOriginEditError);
    expect((refusal as CatalogOriginEditError).code).toBe("LIBRARY_LOCKED");
    expect(notifyEditRefusal(refusal)).toBe(true);
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({
      type: "info",
      messageKey: "operation.libraryLocked",
    });
    expect(notifyEditRefusal(new Error("other"))).toBe(false);
    workspace.dispose();
  });

  it("the row's reset asks first (origins · instances · contents that go), takes the origins back and locks", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    workspace.showDefinition(BUTTON);
    workspace.setLibraryUnlocked(true);
    expect(catalogOverriddenOrigins(graph).length).toBeGreaterThan(50);
    expect(catalogOriginResetRequest(graph, [BUTTON])).toEqual({
      originCount: 1,
      // (The project's own instances — not the Library page's showcase ◇.)
      instanceCount: projectInstancesOf(graph, BUTTON).length,
      lostInstanceCount: 0,
      lostNodeCount: 0,
    });
    const run = (command: Parameters<typeof workspace.execute>[0]) =>
      workspace.execute(command);
    // Cancel: nothing runs.
    expect(
      await confirmCatalogOriginReset(graph, run, undefined, async () => false),
    ).toBe(false);
    expect(graph.getDefinitionOverride(BUTTON)?.templateRootId).toBeTruthy();
    expect(
      await confirmCatalogOriginReset(graph, run, undefined, async () => true),
    ).toBe(true);
    expect(catalogOverriddenOrigins(graph)).toEqual([]);
    expect(workspace.history.getSnapshot().labels.at(-1)).toBe("Reset origins");
    expect(workspace.isLibraryUnlocked).toBe(false);
    // The card's ◆ is the library sample again.
    expect(workspace.itemsOfNode(originSampleId(BUTTON), 1)).toHaveLength(1);
    // ⌘Z: the copies back, drawn on the cards.
    workspace.undo();
    const root = graph.getDefinitionOverride(BUTTON)!.templateRootId!;
    expect(workspace.libraryOriginItems(root)).toHaveLength(1);
    workspace.dispose();
  });

  it("the Library opens locked: the copies a session left unlocked and nobody edited go back (saved, no history entry)", async () => {
    const { workspace, reopen, storage, library } = await open();
    workspace.showDefinition(BUTTON);
    workspace.setLibraryUnlocked(true);
    const root =
      workspace.runtime.graph.getDefinitionOverride(BUTTON)!.templateRootId!;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: root },
        entries: [
          {
            kind: "node",
            id: "project:node:kept" as NodeId,
            definitionId: "lib:definition:text" as never,
            children: [],
            props: { children: { kind: "set", value: "KEPT" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:kept" as NodeId],
        newId: workspace.newId,
      }),
    );
    // A reload while unlocked: every copy is in the storage.
    await workspace.runtime.save();
    workspace.dispose();
    expect(
      catalogOverriddenOrigins(
        new CatalogGraph(await storage.load(PROJECT, library), library),
      ).length,
    ).toBeGreaterThan(50);
    const reopened = await reopen();
    expect(reopened.isLibraryUnlocked).toBe(false);
    expect(catalogOverriddenOrigins(reopened.runtime.graph)).toEqual([BUTTON]);
    expect(texts(reopened, PLACED)).toContain("KEPT");
    expect(reopened.history.getSnapshot().labels).toEqual([]);
    // The prune is saved: the next open finds only the edited copy.
    await reopened.runtime.save();
    reopened.dispose();
    expect(
      catalogOverriddenOrigins(
        new CatalogGraph(await storage.load(PROJECT, library), library),
      ),
    ).toEqual([BUTTON]);
  });

  it("Phase 3 · G6: the Library is the project's page — made on the first open (no history entry), its ◆ cells draw the origin but never store it, Preview never sees the page, a reopen keeps it", async () => {
    const { workspace, reopen, storage, library } = await open();
    const graph = workspace.runtime.graph;
    const posts: {
      type: string;
      document?: CatalogDocument;
      changed?: { id: string }[];
    }[] = [];
    const preview = workspace.attachPreview({
      post: (message) => posts.push(message as (typeof posts)[number]),
    });
    preview.onReady();
    workspace.showDefinition(BUTTON);
    // Made on the first open: a component page, not a route; no history entry.
    const project = graph.getEntry(graph.projectId) as ProjectEntry;
    expect(project.componentPageIds).toEqual([
      LIBRARY_COMPONENT_PAGE,
      LOCAL_COMPONENT_PAGE,
    ]);
    expect(project.pageIds).not.toContain(LIBRARY_COMPONENT_PAGE);
    expect(project.pageIds).not.toContain(LOCAL_COMPONENT_PAGE);
    expect(workspace.history.getSnapshot().labels).toEqual([
      "Insert",
      "Insert",
    ]);
    // The card draws the origin's sample right after its title (no Origin line — user
    // 2026-10-25); the document keeps its other children.
    const cell = componentPageNodeId(
      `${originCardId(BUTTON).slice(0, -"/card".length)}/origin/stage` as NodeId,
    );
    const sample = originSampleId(BUTTON);
    expect((graph.getEntry(cell) as NodeEntry).children[0]).toBe(sample);
    expect((graph.storedEntry(cell) as NodeEntry).children).not.toContain(
      sample,
    );
    expect((graph.storedEntry(cell) as NodeEntry).originOf).toBe(BUTTON);
    // Locked, the page takes no edit (user 2026-10-25 「잠금해제 하지 않아도 수정 가능하다」).
    expect(() =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: cell }],
          visual: { paddingTop: { kind: "set", value: 8 } },
        }),
      ),
    ).toThrow(CatalogOriginEditError);
    // Unlocked, the cell is a page frame: a layout edit, its undo while the view is closed, its
    // redo — none of them stores the drawn origin (the copy root, once unlocked).
    workspace.setLibraryUnlocked(true);
    const copyRoot = graph.getDefinitionOverride(BUTTON)!.templateRootId!;
    expect((graph.getEntry(cell) as NodeEntry).children[0]).toBe(copyRoot);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: cell }],
        visual: { paddingTop: { kind: "set", value: 8 } },
      }),
    );
    expect((graph.storedEntry(cell) as NodeEntry).children).not.toContain(
      copyRoot,
    );
    workspace.showDefinition(undefined);
    workspace.undo();
    workspace.redo();
    expect((graph.storedEntry(cell) as NodeEntry).visual.paddingTop).toEqual({
      kind: "set",
      value: 8,
    });
    expect((graph.storedEntry(cell) as NodeEntry).children).not.toContain(
      copyRoot,
    );
    // Preview: no component page in the snapshot or in a delta (nor the project's list of them).
    preview.onReady(); // (a new Preview document after the page was made)
    const snapshots = posts.filter((post) => post.type === "CATALOG_SNAPSHOT");
    expect(snapshots.length).toBeGreaterThan(0);
    for (const post of snapshots) {
      expect(post.document!.entries[LIBRARY_COMPONENT_PAGE]).toBeUndefined();
      expect(post.document!.entries[LOCAL_COMPONENT_PAGE]).toBeUndefined();
      expect(post.document!.entries[cell]).toBeUndefined();
    }
    const deltas = posts.filter((post) => post.type === "CATALOG_DELTA");
    for (const post of deltas)
      for (const entry of post.changed!) {
        expect(entry.id).not.toBe(cell);
        expect(entry.id).not.toBe(LIBRARY_COMPONENT_PAGE);
        expect(entry.id).not.toBe(LOCAL_COMPONENT_PAGE);
        if (entry.id === graph.projectId)
          expect(
            (entry as unknown as ProjectEntry).componentPageIds,
          ).toBeUndefined();
      }
    // An edit of the cell while the page is drawn saves the cell as stored — not with the origin
    // it draws (user 2026-10-25: saved with it, the project no longer opened —
    // `entry.children[0]`).
    workspace.showDefinition(BUTTON);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: cell }],
        visual: { paddingBottom: { kind: "set", value: 4 } },
      }),
    );
    // Saved and opened again: the page as it was (its edit kept), drawn from the document.
    await workspace.runtime.save();
    workspace.dispose();
    const loaded = new CatalogGraph(
      await storage.load(PROJECT, library),
      library,
    );
    expect((loaded.storedEntry(cell) as NodeEntry).children).not.toContain(
      copyRoot,
    );
    expect((loaded.storedEntry(cell) as NodeEntry).visual.paddingTop).toEqual({
      kind: "set",
      value: 8,
    });
    const reopened = await reopen();
    reopened.showDefinition(BUTTON);
    expect(reopened.history.getSnapshot().labels).toEqual([]);
    expect(reopened.itemsOfNode(sample, 1)).toHaveLength(1);
    reopened.dispose();
  });
  it("the Library body's grid · gap · padding are the page's defaults: not modified, a reset of an edit goes back to them (user 2026-10-25)", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    workspace.showDefinition(BUTTON);
    const body = {
      kind: "node" as const,
      id: componentPageNodeId(ORIGIN_VIEW_NODE),
    };
    const own = () => workspace.readModel.ownFields(body);
    const baseline = workspace.componentPageBaseline(body);
    expect(baseline).toBeDefined();
    for (const breakpoint of ["desktop", "tablet", "mobile"] as const)
      expect([
        breakpoint,
        catalogDirtyStyleProps(own(), breakpoint, LAYOUT_PROPS, baseline),
      ]).toEqual([breakpoint, []]);
    // (Without the baseline every page value read as the user's.)
    expect(catalogDirtyStyleProps(own(), "desktop", LAYOUT_PROPS)).toContain(
      "display",
    );
    workspace.setLibraryUnlocked(true);
    workspace.execute(
      setFields({
        targets: [body],
        visual: { gap: { kind: "set", value: 40 } },
        layout: { display: { kind: "remove" } },
      }),
    );
    expect(
      catalogDirtyStyleProps(own(), "desktop", LAYOUT_PROPS, baseline),
    ).toEqual(expect.arrayContaining(["display", "gap"]));
    const reset = catalogResetStyleWrites(
      own(),
      "desktop",
      LAYOUT_PROPS,
      workspace.componentPageBaseline(body),
    )!;
    workspace.execute(setFields({ targets: [body], ...reset.writes }));
    const entry = graph.getEntry(body.id) as NodeEntry;
    expect(entry.visual.gap).toEqual(baseline!.visual.gap);
    expect(entry.layout?.display).toEqual({ kind: "set", value: "grid" });
    expect(
      catalogDirtyStyleProps(own(), "desktop", LAYOUT_PROPS, baseline),
    ).toEqual([]);
    workspace.dispose();
  });
});

/**
 * The component pages are made by a `load` step (no history entry). A recorded step from before
 * that changed the project entry keeps the project's old copy as its inverse — undoing it put the
 * project back without `componentPageIds`, leaving the Library page in the document unlisted:
 * the Builder kept it (a step validates only what it changes), and Publish — which validates the
 * whole document — refused it (`UNOWNED_ENTRY`, ADR-283 live 2026-10-26).
 */
describe("ADR-282 Phase 3 — the component pages outlive an undo", () => {
  it("undo / redo of a page made before the Library's first open keeps the Library page listed", async () => {
    const { workspace, library } = await open();
    const graph = workspace.runtime.graph;
    const DETAIL = "project:page:detail" as EntryId<"page">;
    const DETAIL_BODY = "project:node:detail-body" as NodeId;
    workspace.execute(
      createPage({
        page: {
          kind: "page",
          id: DETAIL,
          route: "/detail",
          name: "Detail",
          children: [DETAIL_BODY],
        },
        entries: [
          {
            kind: "node",
            id: DETAIL_BODY,
            definitionId:
              "lib:definition:type-body" as NodeEntry["definitionId"],
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
      }),
    );
    workspace.showDefinition(BUTTON);
    const listed = () =>
      (graph.getEntry(graph.projectId) as ProjectEntry).componentPageIds;
    expect(listed()).toEqual([LIBRARY_COMPONENT_PAGE, LOCAL_COMPONENT_PAGE]);
    // (The whole document validates — what a reopen and Publish do.)
    const whole = () => {
      const document = graph.exportDocument();
      new CatalogGraph(document, library);
      new CatalogGraph(withoutComponentPages(document), library);
    };
    workspace.undo();
    expect(graph.getEntry(DETAIL)).toBeUndefined();
    expect(listed()).toEqual([LIBRARY_COMPONENT_PAGE, LOCAL_COMPONENT_PAGE]);
    expect(whole).not.toThrow();
    workspace.redo();
    expect(graph.getEntry(DETAIL)).toBeDefined();
    expect(listed()).toEqual([LIBRARY_COMPONENT_PAGE, LOCAL_COMPONENT_PAGE]);
    expect(whole).not.toThrow();
  });

  it("a step that drops a page the project still holds from its list is refused (not saved unowned)", async () => {
    const { workspace } = await open();
    const graph = workspace.runtime.graph;
    workspace.showDefinition(BUTTON);
    const project = graph.getEntry(graph.projectId) as ProjectEntry;
    const { componentPageIds: _, ...unlisted } = project;
    let refused: unknown;
    try {
      workspace.execute(() => ({
        label: "Drop the list",
        ops: [{ kind: "put", entry: unlisted }],
      }));
    } catch (error) {
      refused = error;
    }
    expect(refused).toMatchObject({
      code: "UNOWNED_ENTRY",
      message: LIBRARY_COMPONENT_PAGE,
    });
    expect(
      (graph.getEntry(graph.projectId) as ProjectEntry).componentPageIds,
    ).toEqual([LIBRARY_COMPONENT_PAGE, LOCAL_COMPONENT_PAGE]);
  });
});
