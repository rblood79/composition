import {
  moveNodes,
  pasteNodes,
  setFields,
} from "../../../../../packages/shared/src/catalog/commands";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import type {
  NodeId,
  NodeParent,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogViewBodyRecord } from "./openView";
import { catalogBoxModel } from "./boxModel";
import { catalogIsAuthoredAbsolute } from "../../../../../packages/shared/src/catalog/runtime/positioning";
import {
  catalogPositionLayoutWrites,
  catalogReadPositionConstraint,
} from "./positionConstraint";
import { catalogPairedTabPanels } from "../../../../../packages/shared/src/catalog/commands/collections";
import {
  CommandDraft,
  definitionTypeName,
  parentAncestorTypes,
} from "../../../../../packages/shared/src/catalog/commands/context";
import {
  RAC_COLLECTION_CHILD_TYPES,
  RAC_SUBPART_OWNER_TYPES,
} from "../../../../../packages/shared/src/catalog/nesting/nestingRules";
import {
  notifyBodyLocked,
  notifyInsertRelocated,
  notifyOperationRefused,
} from "./operationNotice";
import {
  readCatalogClipboardFromSystem,
  writeCatalogClipboardToSystem,
} from "./clipboardText";
import type { ShortcutId } from "../config/keyboardShortcuts";
import {
  alignElements,
  type AlignmentType,
} from "../stores/utils/elementAlignment";
import {
  distributeElements,
  type DistributionType,
} from "../stores/utils/elementDistribution";
import {
  catalogCanvasMenuItems,
  catalogListPlace,
  type CatalogMenuHost,
} from "./canvasMenu";
import { catalogParentOfNode } from "./insertParent";
import { catalogGridCellPasteCommand } from "./gridCellPaste";
import { useGridTrackSelection } from "../stores/gridTrackSelection";
import { requestCatalogSwap } from "./swapInstance";
import { openDesignPanel } from "../panels/design/designPanelView";
import { catalogPageDropCommand } from "./canvasPage";
import { confirmCatalogDetach } from "./componentConfirm";
import { catalogComponentCommands } from "./componentActions";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogCutPlace, CatalogWorkspace } from "./workspace";

const PAGE_GRID = "catalog:root";

/** The Canvas menu host over the open workspace (a refused command reports, never throws). */
export function catalogMenuHost(
  workspace: CatalogWorkspace,
  onError: (error: unknown) => void = () => {},
  view?: CatalogMenuHost["view"],
): CatalogMenuHost {
  // One root read per host (the action bar builds a host per selection — ADR-246 ratchet).
  const root = workspace.root;
  return {
    arrange: (id) => catalogArrangeCommand(workspace, id),
    arrangeItems: () => {
      const prepare = prepareCatalogArrange(workspace);
      return Object.fromEntries(
        CATALOG_ARRANGE_SHORTCUTS.map((id) => [id, prepare(id)]),
      );
    },
    showDefinition: (id) => workspace.showDefinition(id),
    swapInstance: (id) => {
      openDesignPanel("property");
      requestCatalogSwap(id);
    },
    context: workspace.session.getSnapshot,
    pointIn: (identity, point) => {
      const record = workspace.root.domInputs.get(identity);
      const rect = workspace.root.getGeometry([identity]).get(identity);
      if (!record || !rect) return undefined;
      const border = Number(catalogBoxModel(record).borderWidth ?? 0) || 0;
      return {
        x: Math.round(point.x - rect.x - border),
        y: Math.round(point.y - rect.y - border),
      };
    },
    ...(view ? { view } : {}),
    graph: workspace.runtime.graph,
    records: root.domInputs,
    nodeOf: (identity) => {
      const target = workspace.itemOfRecord(identity)?.target;
      return target?.kind === "node" ? target.id : undefined;
    },
    selection: () => workspace.session.getSnapshot().selection,
    execute: (command: CatalogCommand) => {
      try {
        workspace.execute(command);
      } catch (error) {
        onError(error);
      }
    },
    notePasteRelocated: (refusal, parent) => {
      const graph = workspace.runtime.graph;
      const entry =
        parent.kind === "node" ? graph.getEntry(parent.id) : undefined;
      notifyInsertRelocated(
        refusal,
        entry?.kind === "node"
          ? definitionTypeName(graph, entry.definitionId)
          : "",
        () => workspace.undo(),
      );
    },
    newId: workspace.newId,
    clipboard: {
      get: () => workspace.clipboard,
      // The copy also goes to the system clipboard (paste in another tab · project · after a reload).
      set: (value) => {
        workspace.clipboard = value;
        // (A copy is no cut: the same rows cut before, back by an Undo, have the same ids.)
        workspace.cutPlace = undefined;
        writeCatalogClipboardToSystem(value);
      },
    },
  };
}

/** The shortcuts the catalog Builder runs over the document (the global keyboard + header menu). */
export type CatalogShortcutId = Extract<
  ShortcutId,
  | "undo"
  | "redo"
  | "copy"
  | "cut"
  | "paste"
  | "duplicate"
  | "delete"
  | "deleteAlt"
  | "group"
  | "ungroup"
  | "bringToFront"
  | "bringForward"
  | "sendBackward"
  | "sendToBack"
  | "arrowUp"
  | "arrowDown"
  | "arrowLeft"
  | "arrowRight"
  | "nextElement"
  | "prevElement"
  | "selectAll"
  | "detachInstance"
  | "toggleComponentOrigin"
  | CatalogArrangeShortcutId
  | "arrowUpShift"
  | "arrowDownShift"
  | "arrowLeftShift"
  | "arrowRightShift"
>;

type CatalogArrangeShortcutId = Extract<
  ShortcutId,
  | "alignLeft"
  | "alignHCenter"
  | "alignRight"
  | "alignTop"
  | "alignVCenter"
  | "alignBottom"
  | "distributeH"
  | "distributeV"
>;
const ARRANGE: Record<
  CatalogArrangeShortcutId,
  { align: AlignmentType } | { distribute: DistributionType }
> = {
  alignLeft: { align: "left" },
  alignHCenter: { align: "center" },
  alignRight: { align: "right" },
  alignTop: { align: "top" },
  alignVCenter: { align: "middle" },
  alignBottom: { align: "bottom" },
  distributeH: { distribute: "horizontal" },
  distributeV: { distribute: "vertical" },
};
/** The arrange shortcuts as a list (the palette registration gate reads it from source). */
export const CATALOG_ARRANGE_SHORTCUTS: readonly CatalogArrangeShortcutId[] = [
  "alignLeft",
  "alignHCenter",
  "alignRight",
  "alignTop",
  "alignVCenter",
  "alignBottom",
  "distributeH",
  "distributeV",
];

/**
 * Align / distribute (the old Canvas's rule, ADR-155): the selected elements placed absolutely
 * (their `placement` offsets — the old `left`/`top` px) with their drawn sizes, through the old
 * alignment / distribution math (align ≥ 2, distribute ≥ 3; the page body and flow elements take
 * no part). One step for the selection; `undefined` = nothing moves.
 */
export function catalogArrangeCommand(
  workspace: CatalogWorkspace,
  id: CatalogArrangeShortcutId,
): CatalogCommand | undefined {
  return prepareCatalogArrange(workspace, "align" in ARRANGE[id] ? 2 : 3)(id);
}

/** One menu snapshot: share geometry and id lookup across all eight arrange actions. */
function prepareCatalogArrange(workspace: CatalogWorkspace, minimum = 2) {
  // ADR-275: authored absolute boxes (layout `position: absolute`), each kept on its constraint.
  const placed = workspace.session.getSnapshot().selection.flatMap((item) => {
    if (item.target.kind !== "node") return [];
    const record = workspace.root.domInputs.get(item.identity);
    return record && catalogIsAuthoredAbsolute(record)
      ? [{ id: item.target.id, identity: item.identity, record }]
      : [];
  });
  if (placed.length < minimum) return () => undefined;
  const geometry = workspace.root.getGeometry(placed.map((p) => p.identity));
  const nodes = new Map(
    placed.flatMap(({ id, identity }) => {
      const rect = geometry.get(identity);
      return rect
        ? [
            [
              id,
              {
                id,
                props: {
                  style: {
                    left: `${rect.x}px`,
                    top: `${rect.y}px`,
                    width: `${rect.width}px`,
                    height: `${rect.height}px`,
                  },
                },
              },
            ] as const,
          ]
        : [];
    }),
  );
  const ids = [...nodes.keys()];
  const byId = new Map(placed.map((p) => [p.id, p]));
  // A containing block's size matters only to a box pinned to an end, centred or in `%` — read
  // once, and only then (a Left · Top px box needs no parent geometry).
  let parents: ReturnType<typeof workspace.root.getGeometry> | undefined;
  const containingSize = (record: CatalogConsumerNode) => {
    const constraint = catalogReadPositionConstraint(record.layout);
    const percent = Object.values(record.layout).some((v) => v.endsWith("%"));
    if (constraint.x === "start" && constraint.y === "start" && !percent)
      return { width: 0, height: 0 };
    parents ??= workspace.root.getGeometry([
      ...new Set(placed.map((p) => p.record.parentId)),
    ]);
    const parent = workspace.root.domInputs.get(record.parentId);
    const rect = parents.get(record.parentId);
    const border = parent ? catalogBoxModel(parent).borderWidth : undefined;
    const inset = typeof border === "number" ? border : 0;
    return rect
      ? { width: rect.width - 2 * inset, height: rect.height - 2 * inset }
      : { width: 0, height: 0 };
  };
  return (id: CatalogArrangeShortcutId): CatalogCommand | undefined => {
    const rule = ARRANGE[id];
    if (placed.length < ("align" in rule ? 2 : 3)) return undefined;
    const updates =
      "align" in rule
        ? alignElements(ids, nodes, rule.align)
        : distributeElements(ids, nodes, rule.distribute);
    const px = (value: string | undefined, fallback: number) =>
      value === undefined ? fallback : Math.round(parseFloat(value));
    const breakpoint = workspace.session.getSnapshot().breakpoint;
    const commands = updates.flatMap((update) => {
      const item = byId.get(update.id as NodeId)!;
      const rect = geometry.get(item.identity)!;
      const parent = workspace.root.domInputs.get(item.record.parentId);
      if (!parent) return [];
      const x = px(update.style.left, rect.x);
      const y = px(update.style.top, rect.y);
      if (x === Math.round(rect.x) && y === Math.round(rect.y)) return [];
      const border = catalogBoxModel(parent).borderWidth;
      const inset = typeof border === "number" ? border : 0;
      return [
        setFields({
          targets: [{ kind: "node", id: item.id }],
          breakpoint,
          layout: catalogPositionLayoutWrites({
            layout: item.record.layout,
            constraint: catalogReadPositionConstraint(item.record.layout),
            box: {
              x: x - inset,
              y: y - inset,
              width: rect.width,
              height: rect.height,
            },
            cb: containingSize(item.record),
            breakpoint,
          }),
        }),
      ];
    });
    if (!commands.length) return undefined;
    const label = "align" in rule ? "Align" : "Distribute";
    return (reader) => ({
      label,
      ops: commands.flatMap((command) => command(reader).ops),
    });
  };
}

/** The page body record of the open page (where a paste without a selection goes). */
function pageBodyRecord(workspace: CatalogWorkspace): string | undefined {
  return catalogViewBodyRecord(
    workspace,
    workspace.session.getSnapshot().pageId,
  );
}

/** The record whose children the current selection level is (the context, else the page body). */
function levelRecord(workspace: CatalogWorkspace): string | undefined {
  const { editingContext } = workspace.session.getSnapshot();
  return editingContext
    ? (workspace.recordsOfNode(editingContext)[0] ??
        (workspace.root.canvasInputs.has(editingContext)
          ? editingContext
          : undefined))
    : pageBodyRecord(workspace);
}

/** The one selected element record (not a page body), if exactly one. */
function singleElement(workspace: CatalogWorkspace) {
  const selection = workspace.session.getSnapshot().selection;
  if (selection.length !== 1) return undefined;
  const record = workspace.root.domInputs.get(selection[0].identity);
  return record && record.parentId !== PAGE_GRID ? record : undefined;
}

/**
 * Where the items about to be cut sit, when they are a list's own items (a Table's row, a Tag, a
 * CardView's card): the cut leaves nothing selected, and a paste then puts them back in their list
 * — a page is no place for one. `undefined` = other elements, items of more than one list, or one
 * with a panel of its own (a Tab: the copy holds no TabPanel, so it would come back empty).
 */
function catalogCutPlace(
  workspace: CatalogWorkspace,
): CatalogCutPlace | undefined {
  const { clipboard } = workspace;
  const { graph } = workspace.runtime;
  if (!clipboard?.rootIds.length) return undefined;
  const places = clipboard.rootIds.map((id) => catalogListPlace(graph, id));
  const [first] = places;
  if (
    !first ||
    places.some(
      (place) => JSON.stringify(place?.parent) !== JSON.stringify(first.parent),
    )
  )
    return undefined;
  const draft = new CommandDraft(graph);
  const [listType = ""] = parentAncestorTypes(draft, first.parent);
  const items = clipboard.rootIds.every((id) => {
    const entry = graph.getEntry(id);
    if (
      entry?.kind !== "node" ||
      catalogPairedTabPanels(draft, { kind: "node", id }).length
    )
      return false;
    const type = definitionTypeName(graph, entry.definitionId);
    return (
      !!RAC_SUBPART_OWNER_TYPES[type] ||
      !!RAC_COLLECTION_CHILD_TYPES[listType]?.includes(type)
    );
  });
  return items
    ? {
        rootIds: clipboard.rootIds,
        parent: first.parent,
        index: Math.min(...places.map((place) => place!.index)),
      }
    : undefined;
}

/** Whether a list is drawn on the open page. */
function onOpenPage(workspace: CatalogWorkspace, list: NodeParent): boolean {
  if (list.kind === "page") return false;
  const body = pageBodyRecord(workspace);
  const { domInputs } = workspace.root;
  let id: string | undefined = workspace.recordsOfNode(
    list.kind === "node" ? list.id : list.ownerId,
  )[0];
  while (id && id !== body) id = domInputs.get(id)?.parentId;
  return !!id;
}

const NUDGE: Record<string, readonly [number, number]> = {
  arrowUp: [0, -1],
  arrowDown: [0, 1],
  arrowLeft: [-1, 0],
  arrowRight: [1, 0],
  arrowUpShift: [0, -10],
  arrowDownShift: [0, 10],
  arrowLeftShift: [-10, 0],
  arrowRightShift: [10, 0],
};

/**
 * The arrow on a selected page (its body alone): the page frame moved by the key's offset through
 * the page drop rule (`catalogPageDropCommand` — grid cell, swap or free; the home page stays, as
 * the old nudge did). `null` = not a page selection (the arrow is the element's); `undefined` =
 * a page that does not move.
 */
function catalogPageNudgeCommand(
  workspace: CatalogWorkspace,
  id: string,
): CatalogCommand | undefined | null {
  const selection = workspace.session.getSnapshot().selection;
  if (selection.length !== 1) return null;
  const record = workspace.root.domInputs.get(selection[0].identity);
  if (!record || record.parentId !== PAGE_GRID) return null;
  const pageId = workspace.runtime.graph.ownerOf(record.sourceId);
  const frame = pageId && workspace.root.pageFrameRects().get(pageId);
  const offset = NUDGE[id];
  if (!pageId || !frame || !offset) return undefined;
  return catalogPageDropCommand(
    workspace.root,
    pageId as Parameters<typeof catalogPageDropCommand>[1],
    { x: frame.x + offset[0], y: frame.y + offset[1] },
  );
}

/** A shortcut that can run now (the command is planned; running it is one step or a selection). */
export type CatalogShortcutPlan = () => void;

/**
 * ADR-248 Phase 4e-5: what a document shortcut does in the open project — undo/redo, the selection
 * commands the Canvas context menu plans (copy · cut · paste · duplicate · delete · group ·
 * ungroup · z-order; a refused command is not planned), sibling reorder by arrow (one element),
 * sibling selection by Tab, select all of the current level, detach an instance. `undefined` =
 * nothing to do now (the keyboard, the agent executor and the header menu read the same answer).
 */
export function planCatalogShortcut(
  workspace: CatalogWorkspace,
  id: CatalogShortcutId,
  onError: (error: unknown) => void = () => {},
  /**
   * The caller already asked the user (the agent executor's confirmation for `confirm: true`
   * commands, ADR-196): detach runs without its own dialog, as the old adapter did.
   */
  options: { confirmed?: boolean } = {},
): CatalogShortcutPlan | undefined {
  // A command the menu left out: the shortcut reports the refusal instead of doing nothing (the
  // old `notifyOperationRejected`); a selection of page bodies only is the old body-locked notice.
  const refusals = new Map<string, unknown>();
  const host = {
    ...catalogMenuHost(workspace, onError),
    noteRefusal: (itemId: string, error: unknown) =>
      refusals.set(itemId, error),
  };
  const menuItem = (itemId: string) => {
    const items = catalogCanvasMenuItems(host, "canvas-element", undefined);
    const found = items.find(
      (item) => item.kind === "action" && item.id === itemId,
    );
    return found?.kind === "action" ? found : undefined;
  };
  const refusedPlan = (itemId: string): CatalogShortcutPlan | undefined => {
    const selection = workspace.session.getSnapshot().selection;
    if (!selection.length) return undefined;
    if (refusals.has(itemId)) {
      const error = refusals.get(itemId);
      return () => notifyOperationRefused(error);
    }
    const bodiesOnly = selection.every(
      (item) =>
        workspace.root.domInputs.get(item.identity)?.parentId === PAGE_GRID,
    );
    return bodiesOnly && itemId !== "copy" ? notifyBodyLocked : undefined;
  };
  const planMenu = (itemId: string): CatalogShortcutPlan | undefined => {
    const item = menuItem(itemId);
    return item && (() => void item.run());
  };
  /** A structural edit: the menu's plan, else the refusal notice. */
  const planEdit = (itemId: string): CatalogShortcutPlan | undefined =>
    planMenu(itemId) ?? refusedPlan(itemId);

  /** A paste into the selected grid cell (Figma — the selected grid's empty cell). */
  const gridCellPaste = (): CatalogShortcutPlan | undefined => {
    const cell = useGridTrackSelection.getState().cell;
    const selection = workspace.session.getSnapshot().selection;
    if (
      !cell ||
      !workspace.clipboard ||
      selection.length !== 1 ||
      selection[0]!.identity !== cell.identity
    )
      return undefined;
    const target = workspace.itemOfRecord(cell.identity)?.target;
    const command =
      target &&
      catalogGridCellPasteCommand({
        graph: workspace.runtime.graph,
        target,
        clipboard: workspace.clipboard,
        newId: host.newId,
        breakpoint: workspace.session.getSnapshot().breakpoint,
        cell,
      });
    return command ? () => host.execute(command) : undefined;
  };

  /** Cut list items pasted with nothing selected: back where they were (`catalogCutPlace`). */
  const pasteBackIntoList = (): CatalogShortcutPlan | undefined => {
    const { clipboard, cutPlace } = workspace;
    if (
      !clipboard ||
      !cutPlace ||
      clipboard.sourceProjectId !== workspace.projectId ||
      clipboard.rootIds.join() !== cutPlace.rootIds.join() ||
      singleElement(workspace) ||
      workspace.session.getSnapshot().selection.length > 1 ||
      !onOpenPage(workspace, cutPlace.parent)
    )
      return undefined;
    const { graph } = workspace.runtime;
    // (After an Undo the items are there again: beside them.)
    const last = catalogListPlace(graph, clipboard.rootIds.at(-1)!);
    const command = pasteNodes({
      clipboard,
      parent: last?.parent ?? cutPlace.parent,
      index: last ? last.index + 1 : cutPlace.index,
      newId: host.newId,
    });
    try {
      command(graph);
      return () => host.execute(command);
    } catch {
      // (Its list changed since: the page answers below.)
      return undefined;
    }
  };

  switch (id) {
    case "undo":
      return workspace.runtime.historyDepth.undo > 0
        ? () => void workspace.undo()
        : undefined;
    case "redo":
      return workspace.runtime.historyDepth.redo > 0
        ? () => void workspace.redo()
        : undefined;
    case "copy":
      return planMenu("copy");
    case "cut": {
      const copy = menuItem("copy");
      const remove = menuItem("delete");
      return copy && remove
        ? () => {
            void copy.run();
            // (Read before the delete: nothing says where the copy was once it is gone.)
            const place = catalogCutPlace(workspace);
            void remove.run();
            workspace.cutPlace = place;
          }
        : refusedPlan("delete");
    }
    case "paste": {
      // The in-app copy's paste: after the selection, else into the page body.
      const pasteNow = (): CatalogShortcutPlan | undefined => {
        const intoCell = gridCellPaste();
        if (intoCell) return intoCell;
        const paste = planMenu("paste");
        if (paste) return paste;
        if (!workspace.clipboard) return undefined;
        // (Why the place aimed at refused it — the page's own refusal comes after.)
        const aimed = refusals.get("paste");
        const back = pasteBackIntoList();
        if (back) return back;
        const body = pageBodyRecord(workspace);
        const item = catalogCanvasMenuItems(host, "canvas-empty", body).find(
          (entry) => entry.kind === "action" && entry.id === "paste",
        );
        if (item?.kind === "action") return () => void item.run();
        const refusal = aimed ?? refusals.get("paste");
        return refusal ? () => notifyOperationRefused(refusal) : undefined;
      };
      // The system clipboard first (another tab · project · after a reload — the old paste): a
      // readable copy of ours replaces the in-app one; other text pastes nothing; no API or a
      // denied read falls back to the in-app copy.
      if (!globalThis.navigator?.clipboard?.readText) return pasteNow();
      return () =>
        void readCatalogClipboardFromSystem().then((external) => {
          if (external === null) return;
          if (external) workspace.clipboard = external;
          pasteNow()?.();
        });
    }
    case "duplicate":
      return planEdit("duplicate");
    case "delete":
    case "deleteAlt":
      return planEdit("delete");
    case "group":
      return planEdit("group");
    case "ungroup":
      return planEdit("ungroup");
    case "bringToFront":
      return planMenu("bring-to-front");
    case "bringForward":
      return planMenu("bring-forward");
    case "sendBackward":
      return planMenu("send-backward");
    case "sendToBack":
      return planMenu("send-to-back");
    case "arrowUp":
    case "arrowLeft":
    case "arrowDown":
    case "arrowRight":
    case "arrowUpShift":
    case "arrowLeftShift":
    case "arrowDownShift":
    case "arrowRightShift": {
      // A selected page moves on the Canvas (1px / Shift 10px, ADR-177) by the page drop rule.
      const nudge = catalogPageNudgeCommand(workspace, id);
      if (nudge !== null) return nudge && (() => host.execute(nudge));
      if (id.endsWith("Shift")) return undefined;
      // One step among the siblings (the flow order is the children order, ADR-118).
      // ADR-261: the moved node is an owned one (not a position projected from an origin — pen.dev),
      // and its parent where it lives (an instance's slot = its `fillSlot`, not the template node).
      const record = singleElement(workspace);
      const parent = record && workspace.root.domInputs.get(record.parentId);
      const moved = record && workspace.itemOfRecord(record.id)?.target;
      const into =
        moved?.kind === "node"
          ? catalogParentOfNode(workspace.runtime.graph, moved.id)
          : undefined;
      if (!record || !parent || moved?.kind !== "node" || !into)
        return undefined;
      const index = parent.children.indexOf(record.id);
      const to = index + (id === "arrowUp" || id === "arrowLeft" ? -1 : 1);
      if (to < 0 || to > parent.children.length - 1) return undefined;
      const command = moveNodes({
        ids: [moved.id],
        parent: into,
        index: to,
        newId: workspace.newId,
        label: "Reorder",
      });
      return () => host.execute(command);
    }
    case "nextElement":
    case "prevElement": {
      // A multi-selection: Tab cycles its primary element (the one the panels edit) — the old
      // selection shortcuts; the set stays, its order rotates.
      const selection = workspace.session.getSnapshot().selection;
      if (selection.length > 1) {
        const ids = selection.map((item) => item.identity);
        const rotated =
          id === "nextElement"
            ? [...ids.slice(1), ids[0]!]
            : [ids[ids.length - 1]!, ...ids.slice(0, -1)];
        return () => workspace.selectRecords(rotated);
      }
      const record = singleElement(workspace);
      const parent = record && workspace.root.domInputs.get(record.parentId);
      if (!record || !parent || parent.children.length < 2) return undefined;
      const index = parent.children.indexOf(record.id);
      const step = id === "nextElement" ? 1 : -1;
      const next =
        parent.children[
          (index + step + parent.children.length) % parent.children.length
        ];
      return () => workspace.selectRecords([next]);
    }
    case "selectAll": {
      const level = levelRecord(workspace);
      const children = level
        ? (workspace.root.domInputs.get(level)?.children ?? [])
        : [];
      return children.length
        ? () => workspace.selectRecords(children)
        : undefined;
    }
    case "alignLeft":
    case "alignHCenter":
    case "alignRight":
    case "alignTop":
    case "alignVCenter":
    case "alignBottom":
    case "distributeH":
    case "distributeV": {
      const command = catalogArrangeCommand(workspace, id);
      return command && (() => host.execute(command));
    }
    case "toggleComponentOrigin":
      // ⌘⌥K: create a component from the one selected element, or dissolve the component whose
      // origin it is — the context menu's item (same precondition).
      return planMenu("toggle-component-origin");
    case "detachInstance": {
      const record = singleElement(workspace);
      const selected = workspace.session.getSnapshot().selection[0];
      if (!record || selected?.target.kind !== "node") return undefined;
      const command = catalogComponentCommands.detach(
        selected.target.id,
        workspace.newId,
      );
      try {
        command(workspace.runtime.graph);
      } catch {
        return undefined;
      }
      const id = selected.target.id;
      if (options.confirmed) return () => host.execute(command);
      // The old "Detach instance" confirmation first.
      return () =>
        void confirmCatalogDetach(workspace.runtime.graph, id, () =>
          host.execute(command),
        );
    }
  }
}

/**
 * The label of a shortcut that follows the selection: ⌘⌥K is "Create component" or "Detach
 * component" as the context menu's item says (`undefined` = not applicable now / another command).
 */
export function catalogShortcutLabelKey(
  workspace: CatalogWorkspace,
  id: ShortcutId,
): string | undefined {
  if (id !== "toggleComponentOrigin") return undefined;
  const item = catalogCanvasMenuItems(
    catalogMenuHost(workspace, () => {}),
    "canvas-element",
    undefined,
  ).find(
    (entry) =>
      entry.kind === "action" && entry.id === "toggle-component-origin",
  );
  return item?.kind === "action" ? item.labelKey : undefined;
}

/** Run a document shortcut now; false = nothing to do. */
export function runCatalogShortcut(
  workspace: CatalogWorkspace,
  id: CatalogShortcutId,
  onError: (error: unknown) => void = () => {},
): boolean {
  const plan = planCatalogShortcut(workspace, id, onError);
  plan?.();
  return !!plan;
}
