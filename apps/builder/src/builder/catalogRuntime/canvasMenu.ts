import { isNodeSource } from "./canvasRecord";
import { CATALOG_ROW_ITEM_TYPES } from "../../../../../packages/shared/src/catalog/document/collectionItems";
import { docCounters } from "../../../../../packages/shared/src/catalog/docCounters";
import { catalogInSelectValue } from "../../../../../packages/shared/src/catalog/document/selectValueShape";
import { LayoutPanelTop, Maximize, Percent, Repeat } from "lucide-react";
import {
  componentOriginOf,
  copyNodes,
  duplicateNodes,
  groupNodes,
  moveNodes,
  pasteNodes,
  removeTargets,
  reorderReadsIndex,
  type CatalogClipboard,
  setRowTemplate,
  ungroupNodes,
} from "../../../../../packages/shared/src/catalog/commands";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import {
  definitionTypeName,
  fail,
} from "../../../../../packages/shared/src/catalog/commands/context";
import { tableBodyPosition } from "../../../../../packages/shared/src/catalog/commands/collections";
import { authoredGanttTableOf } from "../../../../../packages/shared/src/catalog/document/ganttIdentity";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  DefinitionId,
  NodeId,
  NodeParent,
} from "../../../../../packages/shared/src/catalog/document/types";
import type {
  ContextMenuIcon,
  ContextMenuItem,
} from "../components/overlay/contextMenu/types";
import { dropEmptySeparators } from "../components/overlay/contextMenu/buildContextMenuItems";
import {
  ACTION_ICONS,
  ALIGNMENT_ICONS,
  DISTRIBUTION_ICONS,
} from "../config/actionIcons";
import type { ShortcutId } from "../config/keyboardShortcuts";
import {
  getAlignmentLabelKey,
  type AlignmentType,
} from "../stores/utils/elementAlignment";
import {
  getDistributionLabelKey,
  type DistributionType,
} from "../stores/utils/elementDistribution";
import {
  catalogComponentCommands,
  catalogComponentState,
  catalogIsBody,
} from "./componentActions";
import {
  confirmCatalogDetach,
  confirmCatalogDissolve,
  confirmCatalogPush,
  promptCatalogComponentName,
} from "./componentConfirm";
import type { CatalogConsumerNode } from "./compositionRoot";
import { CATALOG_GROUP_FRAME_NAME } from "./frameName";
import {
  catalogListPlace,
  catalogParentOfNode,
  catalogReorderPlaces,
  type CatalogReorderStep,
} from "./insertParent";
import {
  catalogMoveToSlotItems,
  catalogPageContentTarget,
} from "./pageSettings";
import type { CatalogDefinitionViewId, CatalogSelectionItem } from "./session";

const PAGE_GRID = "catalog:root";

/** What the Canvas context menu reads and runs (the open `CatalogWorkspace`). */
export interface CatalogMenuHost {
  readonly graph: CatalogReader;
  readonly records: ReadonlyMap<string, CatalogConsumerNode>;
  /**
   * The node an edit of a drawn record writes to (`undefined` = a position of an instance's
   * template). Absent = the record's source node.
   */
  nodeOf?(identity: string): NodeId | undefined;
  selection(): readonly CatalogSelectionItem[];
  /** Read selection and active definition atomically for one menu build. */
  context?(): {
    selection: readonly CatalogSelectionItem[];
    definitionView?: CatalogDefinitionViewId;
  };
  execute(command: CatalogCommand): void;
  newId: NewId;
  /** The in-app clipboard of this project (copied subtrees). */
  clipboard: {
    get(): CatalogClipboard | undefined;
    set(value: CatalogClipboard): void;
  };
  /** Align / distribute the selection (`undefined` = nothing would move). */
  arrange?(id: CatalogArrangeItem): CatalogCommand | undefined;
  /** Prepare the menu from one geometry snapshot; refreshed on every menu build. */
  arrangeItems?(): Partial<
    Record<CatalogArrangeItem, CatalogCommand | undefined>
  >;
  /**
   * An item left out because its command would be refused: the refusal (a shortcut tells the
   * user why nothing happened, as the old `notifyOperationRejected` did).
   */
  noteRefusal?(itemId: string, error: unknown): void;
  /**
   * A paste the selected element refused went to `parent` instead: the old relocation notice
   * (with undo) when the refusal is a nesting rule.
   */
  notePasteRelocated?(refusal: unknown, parent: NodeParent): void;
  /** A scene point as a placement inside a record (its padding-box origin) — "Paste here". */
  pointIn?(
    identity: string,
    point: { x: number; y: number },
  ): { x: number; y: number } | undefined;
  /** ADR-261: open Swap instance for an instance (the Design panel's component list). */
  swapInstance?(id: NodeId): void;
  /** Open a project component's definition edit view (go to origin). */
  showDefinition?(id: CatalogDefinitionViewId): void;
  /** The definition edit view open now (its root is that component's origin). */
  definitionView?(): string | undefined;
  /** The empty-area view items: fit, 100 %, rulers and snapping (Builder view settings). */
  view?: {
    zoomToFit(): void;
    zoom100(): void;
    rulers: boolean;
    toggleRulers(): void;
    snap: boolean;
    toggleSnap(): void;
  };
}

/** The align / distribute shortcut each menu item runs. */
export type CatalogArrangeItem =
  | "alignLeft"
  | "alignHCenter"
  | "alignRight"
  | "alignTop"
  | "alignVCenter"
  | "alignBottom"
  | "distributeH"
  | "distributeV";
const ALIGN_ITEMS: readonly [AlignmentType, CatalogArrangeItem][] = [
  ["left", "alignLeft"],
  ["center", "alignHCenter"],
  ["right", "alignRight"],
  ["top", "alignTop"],
  ["middle", "alignVCenter"],
  ["bottom", "alignBottom"],
];
/** The old duplicate / paste offset for absolutely placed copies. */
const COPY_OFFSET = { offset: { x: 10, y: 10 } } as const;

const DISTRIBUTE_ITEMS: readonly [DistributionType, CatalogArrangeItem][] = [
  ["horizontal", "distributeH"],
  ["vertical", "distributeV"],
];

/** The document node a record draws. */
function nodeOfRecord(
  host: CatalogMenuHost,
  identity: string,
): NodeId | undefined {
  if (host.nodeOf) return host.nodeOf(identity);
  const source = host.records.get(identity)?.sourceId;
  return source && isNodeSource(source) ? (source as NodeId) : undefined;
}

/**
 * Where copied Table rows go for a selection in a Table: after the row it is in — a Row in a Row is
 * that row's detail row (ADR-315), which its own switch adds — else after the Table's rows. (An
 * authored Gantt's Row holds its child tasks: its paste goes into it, as any other's.)
 */
function rowPastePlace(
  host: CatalogMenuHost,
  clipboard: CatalogClipboard | undefined,
  selected: string,
): { parent: NodeParent; index?: number } | undefined {
  const { graph, records } = host;
  if (!clipboard?.rootIds.length) return undefined;
  const typeName = (definitionId: () => DefinitionId): string => {
    try {
      return definitionTypeName(graph, definitionId());
    } catch {
      return "";
    }
  };
  const rows = clipboard.rootIds.every((rootId) => {
    const entry = clipboard.entries.find((item) => item.id === rootId);
    return (
      entry?.kind === "node" && typeName(() => entry.definitionId) === "Row"
    );
  });
  if (!rows) return undefined;
  for (
    let record = records.get(selected);
    record;
    record = records.get(record.parentId)
  ) {
    const id = nodeOfRecord(host, record.id);
    const entry = id && graph.getEntry(id);
    if (!id || entry?.kind !== "node") continue;
    const type = typeName(() => entry.definitionId);
    if (type === "Row") {
      if (authoredGanttTableOf(graph, { kind: "node", id })) return undefined;
      const place = catalogListPlace(graph, id);
      return place && { parent: place.parent, index: place.index + 1 };
    }
    if (type === "Table") {
      const parent = tableBodyPosition(graph, id);
      return parent && { parent };
    }
  }
  return undefined;
}

/**
 * ADR-248 Phase 4e-3b: the Canvas context menu of the open project — copy · paste · duplicate,
 * z-order (front, forward, backward, back), group · ungroup and delete over the selection, or paste
 * into the page body under the pointer on the page background. Every item is the new command; an
 * item whose command would be refused (nesting, a composite, another parent) is left out.
 */
export function catalogCanvasMenuItems(
  host: CatalogMenuHost,
  surface: "canvas-element" | "canvas-empty" | "action-bar",
  /** The record under the pointer (the page body on the page background, if any). */
  pickedRecord: string | undefined,
  /** The pointer's scene point (a context menu): "Paste here" puts absolute copies there. */
  point?: { x: number; y: number },
): ContextMenuItem[] {
  const allowed = (id: string, command: CatalogCommand) => {
    const counting = process.env.NODE_ENV === "development";
    if (counting) docCounters.menuDryRuns += 1;
    try {
      command(host.graph);
      return true;
    } catch (error) {
      if (counting) docCounters.menuRefusals += 1;
      host.noteRefusal?.(id, error);
      return false;
    }
  };
  const action = (
    id: string,
    labelKey: string,
    command: CatalogCommand,
    shortcutId: ShortcutId | undefined,
    icon: ContextMenuIcon | undefined,
    destructive = false,
    /** Runs the step after a confirmation (detach · dissolve); absent = at once. */
    confirmThen?: (execute: () => void) => void,
    /**
     * `true`: the command is not planned here to see whether it would be refused — for one that
     * cannot be (Create component on an owned node), the dry-run per menu build was the cost
     * (ADR-246 ratchet: the action bar builds the menu on every selection).
     */
    trusted = false,
  ): ContextMenuItem[] =>
    trusted || allowed(id, command)
      ? [
          {
            kind: "action",
            id,
            labelKey,
            ...(icon ? { icon } : {}),
            ...(shortcutId ? { shortcutId } : {}),
            ...(destructive ? { destructive } : {}),
            run: () =>
              confirmThen
                ? confirmThen(() => host.execute(command))
                : host.execute(command),
          },
        ]
      : [];
  const clipboard = host.clipboard.get();
  // Absolute copies land 10 px from their source (the old paste), so they are not hidden under it.
  const pasteInto = (parent: NodeParent, index?: number) =>
    clipboard &&
    pasteNodes({
      clipboard,
      parent,
      ...(index !== undefined ? { index } : {}),
      newId: host.newId,
      placement: COPY_OFFSET,
    });

  if (surface === "canvas-empty") {
    const page = pickedRecord ? host.records.get(pickedRecord) : undefined;
    // Into the page body, or the slot its content fills when a layout is applied.
    const content =
      page && isNodeSource(page.sourceId)
        ? catalogPageContentTarget(host.graph, page.sourceId as NodeId)
        : undefined;
    // "Paste here": absolute copies go to the pointer (the page body's padding-box point).
    const at =
      point && pickedRecord && content?.kind === "node"
        ? host.pointIn?.(pickedRecord, point)
        : undefined;
    const paste =
      clipboard && content
        ? pasteNodes({
            clipboard,
            parent:
              content.kind === "node"
                ? { kind: "node", id: content.id }
                : {
                    kind: "descendant",
                    ownerId: content.ownerId,
                    address: content.address,
                  },
            newId: host.newId,
            placement: at ? { at } : COPY_OFFSET,
          })
        : undefined;
    const items: ContextMenuItem[] = paste
      ? action(
          "paste",
          "contextMenu.pasteHere",
          paste,
          "paste",
          ACTION_ICONS.paste,
        )
      : [];
    const view = host.view;
    if (view)
      items.push(
        { kind: "separator", id: "viewport-separator" },
        {
          kind: "action",
          id: "zoom-to-fit",
          labelKey: "contextMenu.zoomToFit",
          icon: Maximize,
          shortcutId: "zoomToFit",
          run: view.zoomToFit,
        },
        {
          kind: "action",
          id: "zoom-100",
          labelKey: "100%",
          icon: Percent,
          shortcutId: "zoom100",
          run: view.zoom100,
        },
        { kind: "separator", id: "settings-separator" },
        {
          kind: "toggle",
          id: "show-rulers",
          labelKey: view.rulers
            ? "contextMenu.hideRulers"
            : "contextMenu.showRulers",
          icon: ACTION_ICONS.toggleRulers,
          checked: view.rulers,
          shortcutId: "toggleRulers",
          run: view.toggleRulers,
        },
        {
          kind: "toggle",
          id: "snap-to-objects",
          labelKey: "contextMenu.snapToObjects",
          icon: ACTION_ICONS.toggleSnap,
          checked: view.snap,
          run: view.toggleSnap,
        },
      );
    // 「붙여넣기」 가 빠지면 (클립보드 비어 있음) 뒤 구분선이 맨 앞에 남는다 — Canvas 는 이 목록을
    //   바로 그리므로 (`buildContextMenuItems` 를 거치지 않는다) 여기서 정리한다 (사용자 보고 2026-11-11).
    return dropEmptySeparators(items);
  }

  const context = host.context?.();
  const selection = context?.selection ?? host.selection();
  // Deletion takes every selected target: a node inside an instance is a `descendant` target that
  // `removeTargets` turns off in its owner (the Layers panel's delete does the same — ADR-256 후속 17).
  const removable = selection.filter(
    (item) => host.records.get(item.identity)?.parentId !== PAGE_GRID,
  );
  const deletion = (): ContextMenuItem[] =>
    surface === "action-bar"
      ? []
      : [
          { kind: "separator", id: "delete-separator" },
          ...action(
            "delete",
            "contextMenu.delete",
            removeTargets({
              targets: removable.map((item) => item.target),
              newId: host.newId,
            }),
            "delete",
            ACTION_ICONS.delete,
            true,
          ),
        ];
  const elements = removable.filter((item) => item.target.kind === "node");
  const ids = elements.map(
    (item) => item.target.kind === "node" && item.target.id,
  ) as NodeId[];
  // (Copied rows go into the Table the selection is in, whatever part of it is selected.)
  const lastSelected = removable.at(-1);
  const rowPlace =
    lastSelected && rowPastePlace(host, clipboard, lastSelected.identity);
  const rowPaste = rowPlace && pasteInto(rowPlace.parent, rowPlace.index);
  const pasteItem = (command: CatalogCommand) =>
    action("paste", "contextMenu.paste", command, "paste", ACTION_ICONS.paste);
  // (Only descendants: copy · component actions take owned nodes. A paste goes into the last one — a
  //  Menu in its MenuTrigger, a TagList — where it holds the copy, as the palette's insert does.)
  if (!ids.length) {
    const paste = rowPaste ?? (lastSelected && pasteInto(lastSelected.target));
    return removable.length
      ? dropEmptySeparators([...(paste ? pasteItem(paste) : []), ...deletion()])
      : [];
  }
  const items: ContextMenuItem[] = [];
  const copy: ContextMenuItem = {
    kind: "action",
    id: "copy",
    labelKey: "contextMenu.copy",
    icon: ACTION_ICONS.copy,
    shortcutId: "copy",
    run: () => host.clipboard.set(copyNodes(host.graph, ids)),
  };
  items.push(copy);
  // Paste into the last selected element, at its end (the old paste — the palette's rule); one that
  // cannot hold the copy passes it to its parent, after itself, with the old relocation notice.
  const last = host.records.get(elements[elements.length - 1].identity)!;
  const parent = host.records.get(last.parentId);
  // ADR-261: where the node lives — inside an instance, its slot (`fillSlot`), never the origin's
  // or the layout's template node the parent record was projected from.
  const into = catalogParentOfNode(host.graph, ids[ids.length - 1]);
  const lastId = ids[ids.length - 1]!;
  const inside = rowPaste ? undefined : pasteInto({ kind: "node", id: lastId });
  let refusedInside: unknown;
  if (inside)
    try {
      if (process.env.NODE_ENV === "development") docCounters.menuDryRuns += 1;
      inside(host.graph);
    } catch (error) {
      if (process.env.NODE_ENV === "development") docCounters.menuRefusals += 1;
      refusedInside = error;
    }
  if (rowPaste) items.push(...pasteItem(rowPaste));
  else if (inside && refusedInside === undefined)
    items.push(...pasteItem(inside));
  else if (parent && into) {
    // (Its place in the document's list: a bound list draws its row template once per row.)
    const at =
      (catalogListPlace(host.graph, lastId)?.index ??
        parent.children.indexOf(last.id)) + 1;
    const paste = pasteInto(into, at);
    if (paste)
      items.push(
        ...pasteItem(paste).map((item) =>
          item.kind === "action" && refusedInside !== undefined
            ? {
                ...item,
                run: () => {
                  void item.run();
                  host.notePasteRelocated?.(refusedInside, into);
                },
              }
            : item,
        ),
      );
  }
  // ADR-279 Decision 7: ⌘D on a component's origin (the Local page's ◆) makes a new component.
  const duplicatedOrigin =
    ids.length === 1 ? componentOriginOf(host.graph, ids[0]!) : undefined;
  items.push(
    ...action(
      "duplicate",
      "contextMenu.duplicate",
      duplicatedOrigin
        ? catalogComponentCommands.duplicate(duplicatedOrigin, host.newId)
        : duplicateNodes({ ids, newId: host.newId, placement: COPY_OFFSET }),
      "duplicate",
      ACTION_ICONS.duplicate,
    ),
  );

  // Z-order: one element among its siblings.
  if (ids.length === 1 && parent && into) {
    // ADR-265 (C7): a reorder among the same siblings is refused or not whatever the index — no
    // check of `moveNodes` reads it (into itself, nesting, required parts, state owners, aligned
    // tables) — so one plan decides all four items (each plan copied the 5k sibling list). A RAC
    // Table column takes its cells along by index: its items are each planned.
    const column = reorderReadsIndex(host.graph, ids[0]!);
    let verdict: { allowed: true } | { allowed: false; error: unknown } | null =
      null;
    const shared = (itemId: string, command: CatalogCommand) => {
      if (column) return allowed(itemId, command);
      if (!verdict) {
        if (process.env.NODE_ENV === "development")
          docCounters.menuDryRuns += 1;
        try {
          // (No index is read, so none is looked up.)
          reorder({ parent: into, index: 0 })(host.graph);
          verdict = { allowed: true };
        } catch (error) {
          if (process.env.NODE_ENV === "development")
            docCounters.menuRefusals += 1;
          verdict = { allowed: false, error };
        }
      }
      if (!verdict.allowed) host.noteRefusal?.(itemId, verdict.error);
      return verdict.allowed;
    };
    const reorder = (place: { parent: NodeParent; index: number }) =>
      moveNodes({ ids, ...place, newId: host.newId, label: "Reorder" });
    const placeOf = catalogReorderPlaces(
      host.graph,
      host.records,
      ids[0]!,
      last.id,
      (identity) => nodeOfRecord(host, identity),
    );
    const reorderItem = (
      itemId: string,
      labelKey: string,
      step: CatalogReorderStep,
      shortcutId: ShortcutId,
    ): ContextMenuItem[] => {
      const place = placeOf(step);
      if (!place) return [];
      const command: CatalogCommand = (reader) =>
        reorder(place() ?? fail("REORDER_PLACE_GONE", ids[0]!))(reader);
      return shared(itemId, command)
        ? action(
            itemId,
            labelKey,
            command,
            shortcutId,
            undefined,
            false,
            undefined,
            true,
          )
        : [];
    };
    const order = [
      ...reorderItem(
        "bring-to-front",
        "contextMenu.bringToFront",
        "front",
        "bringToFront",
      ),
      ...reorderItem(
        "bring-forward",
        "contextMenu.bringForward",
        "forward",
        "bringForward",
      ),
      ...reorderItem(
        "send-backward",
        "contextMenu.sendBackward",
        "backward",
        "sendBackward",
      ),
      ...reorderItem(
        "send-to-back",
        "contextMenu.sendToBack",
        "back",
        "sendToBack",
      ),
    ];
    if (order.length)
      items.push({ kind: "separator", id: "order-separator" }, ...order);
  }

  const structure: ContextMenuItem[] = [
    ...action(
      "group",
      "contextMenu.group",
      groupNodes({
        ids,
        group: {
          kind: "node",
          id: host.newId("node"),
          definitionId: "lib:definition:type-frame",
          // 사용자 결정 2026-11-24 — a group is a frame the Layers tree calls 「Group」 (its own name:
          //   renamed or cleared like any node's, no element or role of its own — ADR-130). An HTML
          //   element set on it shows instead (`catalogFrameShownName`).
          name: CATALOG_GROUP_FRAME_NAME,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
        newId: host.newId,
      }),
      "group",
      ACTION_ICONS.group,
    ),
    ...(ids.every((id) => {
      const entry = host.graph.getEntry(id);
      return entry?.kind === "node" && entry.children.length > 0;
    })
      ? action(
          "ungroup",
          "contextMenu.ungroup",
          ungroupNodes({ ids, newId: host.newId }),
          "ungroup",
          ACTION_ICONS.ungroup,
        )
      : []),
  ];
  // ADR-310 §4.4 「템플릿 바꾸기」: an item of a bound list becomes its rows' template (shown only
  // where the command plans — the item sits in a bound list and is not its template already).
  if (ids.length === 1) {
    const entry = host.graph.getEntry(ids[0]!);
    let type: string;
    try {
      type =
        entry?.kind === "node"
          ? definitionTypeName(host.graph, entry.definitionId)
          : "";
    } catch {
      type = "";
    }
    // (S2 체크리스트 §9.3: a node of a Select's value shape repeats per item of the Select.)
    const inValue =
      entry?.kind === "node" &&
      catalogInSelectValue(
        entry.id,
        (id) => host.graph.getEntry(id),
        (id) => host.graph.ownerOf(id),
        (definitionId) => {
          try {
            return definitionTypeName(host.graph, definitionId);
          } catch {
            return "";
          }
        },
        (templateId) =>
          templateId.startsWith("lib:")
            ? host.graph.library.templates.get(templateId as never)
                ?.definitionId
            : (
                host.graph.getEntry(templateId) as
                  { definitionId?: DefinitionId } | undefined
              )?.definitionId,
      );
    if (
      entry?.kind === "node" &&
      !entry.repeat &&
      (CATALOG_ROW_ITEM_TYPES.has(type) || inValue)
    )
      structure.push(
        ...action(
          "use-as-row-template",
          "contextMenu.useAsRowTemplate",
          setRowTemplate({ itemId: ids[0]! as NodeId }),
          undefined,
          Repeat,
        ),
      );
  }
  // "Move to slot ▸": a page with a layout — the slots the selection is not in (the old Target Slot).
  const slots =
    surface === "action-bar"
      ? []
      : catalogMoveToSlotItems(host.graph, ids, host.newId).flatMap((slot) =>
          action(
            `move-to-slot:${slot.path}`,
            slot.name,
            slot.command,
            undefined,
            undefined,
          ),
        );
  if (slots.length)
    structure.push({
      kind: "submenu",
      id: "move-to-slot",
      labelKey: "contextMenu.moveToSlot",
      icon: LayoutPanelTop,
      items: slots,
    });
  if (structure.length)
    items.push({ kind: "separator", id: "structure-separator" }, ...structure);

  // Align / distribute (the old menu's submenu): each item only when it would move something.
  const arrange = host.arrange;
  if (arrange) {
    const prepared = host.arrangeItems?.();
    const arrangeItem = (
      id: string,
      labelKey: string,
      shortcut: CatalogArrangeItem,
      icon: ContextMenuIcon,
    ): ContextMenuItem[] => {
      const command = prepared ? prepared[shortcut] : arrange(shortcut);
      return command ? action(id, labelKey, command, undefined, icon) : [];
    };
    const align = ALIGN_ITEMS.flatMap(([type, shortcut]) =>
      arrangeItem(
        `align-${type}`,
        getAlignmentLabelKey(type),
        shortcut,
        ALIGNMENT_ICONS[type],
      ),
    );
    const distribute = DISTRIBUTE_ITEMS.flatMap(([type, shortcut]) =>
      arrangeItem(
        `distribute-${type}`,
        getDistributionLabelKey(type),
        shortcut,
        DISTRIBUTION_ICONS[type],
      ),
    );
    if (align.length || distribute.length)
      items.push({
        kind: "submenu",
        id: "align",
        labelKey: "contextMenu.align",
        icon: ACTION_ICONS.align,
        items: [
          ...align,
          ...(align.length && distribute.length
            ? [{ kind: "separator" as const, id: "align-distribute-separator" }]
            : []),
          ...distribute,
        ],
      });
  }

  // Component items (the old registry's order: go to origin, detach, create / dissolve) — the
  // Properties Component section's commands over one selected element; detach takes the first
  // instance of a multi-selection, as the old menu did.
  const component: ContextMenuItem[] = [];
  const view = context ? context.definitionView : host.definitionView?.();
  const states = ids.map((id) => catalogComponentState(host.graph, id, view));
  const single = ids.length === 1 ? states[0] : undefined;
  const origin = single?.instanceOf;
  // Dissolving is the origin's; an instance detaches itself (user 2026-10-14 — the Component
  // section's rule).
  const ownOrigin = single?.originOf;
  // Go to component: a project component's template, or a built-in origin's view.
  if (origin && host.showDefinition) {
    const showDefinition = host.showDefinition;
    component.push({
      kind: "action",
      id: "go-to-origin",
      labelKey: "componentAction.goToOrigin",
      icon: ACTION_ICONS.goToOrigin,
      run: () => showDefinition(origin.definitionId as CatalogDefinitionViewId),
    });
  }
  // ADR-261 Decision 2: Swap instance (Figma's right-click item) — the component list opens.
  if (origin && single && host.swapInstance && !ownOrigin) {
    const swap = host.swapInstance;
    component.push({
      kind: "action",
      id: "swap-instance",
      labelKey: "componentAction.swapInstance",
      icon: ACTION_ICONS.swapInstance,
      run: () => swap(ids[0]),
    });
  }
  // ADR-262: the instance's override clean-up — push onto the origin (asks when other instances
  // take it), reset all (toast + undo). The instance itself only, as the Component section.
  if (origin && single && !ownOrigin) {
    const instanceId = ids[0];
    // (Trusted: an owned instance is never refused, and planning the push per menu build —
    // the action bar builds it on every selection — reads the origin's nodes: ADR-246 ratchet.)
    component.push(
      ...action(
        "push-changes",
        "componentAction.pushChanges",
        catalogComponentCommands.push(instanceId, host.newId),
        undefined,
        ACTION_ICONS.pushChanges,
        false,
        (execute) => void confirmCatalogPush(host.graph, instanceId, execute),
        true,
      ),
      ...action(
        "reset-all-changes",
        "componentAction.resetAllChanges",
        catalogComponentCommands.resetAll(instanceId),
        undefined,
        ACTION_ICONS.reset,
        false,
        undefined,
        true,
      ),
    );
  }
  const detachable = ids.find((_, index) => states[index].instanceOf);
  if (detachable)
    component.push(
      ...action(
        "detach-instance",
        "componentAction.detachInstance",
        catalogComponentCommands.detach(detachable, host.newId),
        "detachInstance",
        ACTION_ICONS.detach,
        false,
        (execute) => void confirmCatalogDetach(host.graph, detachable, execute),
      ),
    );
  if (ownOrigin?.project)
    component.push(
      ...action(
        "toggle-component-origin",
        "componentAction.deleteComponent",
        catalogComponentCommands.dissolve(ownOrigin.definitionId, host.newId),
        "toggleComponentOrigin",
        ACTION_ICONS.detach,
        false,
        (execute) =>
          void confirmCatalogDissolve(
            host.graph,
            ownOrigin.definitionId,
            execute,
          ),
      ),
    );
  // (Trusted below, so the command's BODY_FIXED is asked here.)
  else if (single && !ownOrigin && !catalogIsBody(host.graph, ids[0]!)) {
    const node = host.graph.getEntry(ids[0]);
    const name =
      (node?.kind === "node" &&
        (node.name ||
          definitionTypeName(host.graph, node.definitionId as DefinitionId))) ||
      "Component";
    // ADR-279 Decision 3a: the name is asked first (the dialog; none = this default).
    const nodeId = ids[0]!;
    component.push(
      ...action(
        "toggle-component-origin",
        "componentAction.createComponent",
        catalogComponentCommands.create(nodeId, name, host.newId),
        "toggleComponentOrigin",
        ACTION_ICONS.createComponent,
        false,
        () =>
          void promptCatalogComponentName(name, (typed) =>
            host.execute(
              catalogComponentCommands.create(nodeId, typed, host.newId),
            ),
          ),
        true,
      ),
    );
  }
  if (component.some((item) => item.id !== "detach-instance"))
    items.push({ kind: "separator", id: "component-separator" });
  items.push(...component);
  // The bar policy excludes deletion. Planning it here would repeatedly copy each selected
  // node's sibling list, only to discard the result. Overflow still builds the full menu.
  items.push(...deletion());
  return dropEmptySeparators(items);
}
