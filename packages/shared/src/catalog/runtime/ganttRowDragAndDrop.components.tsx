import { cloneElement, useEffect, useRef, type ReactElement } from "react";
import type { Key } from "react-aria-components";
import { setInteractionModality } from "react-aria/useFocusVisible";
import {
  useDragAndDrop,
  type DragAndDropOptions,
} from "react-aria-components/useDragAndDrop";
import { catalogDragAndDropOptions } from "./catalogDragAndDrop.components";
import { catalogItemKey } from "./groupSelection";
import {
  GANTT_ROW_DRAG_TYPE,
  GanttDragColumnContext,
  ganttDropMove,
  ganttRowTask,
} from "./ganttRowMove";
import { tableTimelineScene } from "./tableTimelineScene";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";

/**
 * The Gantt's row reorder (2026-12-03 — 사용자 「navigator 의 page, layers 처럼 react-aria 유틸을
 * 사용해서」): RAC `useDragAndDrop` on its Table, as the Navigator's Layers tree. RAC owns the
 * pointer drag of a row, the keyboard drag from the row's `slot="drag"` Button (the grip in the
 * task cell), the drop indicator between rows and the tree drop positions (`TreeDropTargetDelegate`
 * — before · after a row, `on` a group). A drop writes the Table state's row moves
 * (`timeline.moves` — `ganttDropMove`), as the grip's own pointer drag did. A rule's drag and drop
 * handlers (`catalogDragAndDropOptions`) keep running beside it.
 */
export default function GanttRowDragAndDrop({
  root,
  record,
  runtime,
  element,
  typeOf,
  ruleDrags,
}: {
  root: CatalogCompositionRoot;
  record: CatalogConsumerNode;
  runtime: CatalogDomRuntime;
  element: ReactElement;
  typeOf: (node: CatalogConsumerNode) => string;
  /** The rules' drag and drop (`withDragAndDrop`), when the Table has any. */
  ruleDrags?: Parameters<typeof catalogDragAndDropOptions>;
}): ReactElement {
  const rules = ruleDrags && catalogDragAndDropOptions(...ruleDrags);
  const table = useCatalogDomInput(root, record.id);
  const scene =
    table && tableTimelineScene(table.props, root.environmentLocale);
  const tables = runtime.schedule?.tables;
  const enabled =
    !!tables && !!scene && !scene.readOnly && !scene.hidden.has("reorder");
  const dragged = useRef<string | undefined>(undefined);
  /** RAC row key → task key for this drag (`ganttRowTask` — RAC asks per row and position). */
  const tasks = useRef<Map<string, string> | undefined>(undefined);
  /** A RAC row key's task: the key its task cell carries (`catalogGanttTreeRow`). */
  const taskOf = (key: Key): string | undefined =>
    ganttRowTask((tasks.current ??= new Map()), String(key), (add) => {
      const get = (id: string) => root.domInputs.get(id);
      const visit = (id: string): void => {
        const node = get(id);
        if (!node) return;
        const type = typeOf(node);
        if (type === "Row") {
          for (const child of node.children) {
            const task = get(child)?.props.catalogGanttTreeRow;
            if (typeof task === "string") {
              add(String(catalogItemKey(node, typeOf)), task);
              break;
            }
          }
        } else if (type !== "Table" && type !== "TableBody") return;
        for (const child of node.children) visit(child);
      };
      visit(record.id);
    });
  // (One shape at every render — RAC's Table calls the hooks this object holds, so a Gantt turned
  //  read-only keeps them, disabled: 「Should have a queue」 when they went away.)
  const options: DragAndDropOptions = {
    ...rules,
    isDisabled: !enabled && !rules,
    getItems: (keys, values) => {
      // (A drag's first call — a map an outside drag built over this table is not this drag's.)
      tasks.current = undefined;
      return [...keys].map((key) => ({
        ...(rules?.getItems?.(new Set([key]), values)[0] ?? {}),
        [GANTT_ROW_DRAG_TYPE]: taskOf(key) ?? "",
        "text/plain": scene?.trackOf.get(taskOf(key) ?? "")?.title ?? "",
      }));
    },
    // (What follows the pointer is the task, not its row: S2 TableView's default drag preview —
    //  `DragPreview.tsx`, a 200 px card with the first item's label — not the browser's picture of
    //  the whole row with its timeline. 사용자 요청 2026-12-03.)
    renderDragPreview:
      rules?.renderDragPreview ??
      ((items) => (
        <div className="gantt-row-drag-preview">
          <span>{items[0]?.["text/plain"] ?? ""}</span>
        </div>
      )),
    acceptedDragTypes: [
      GANTT_ROW_DRAG_TYPE,
      ...(Array.isArray(rules?.acceptedDragTypes)
        ? rules.acceptedDragTypes
        : []),
    ],
    onDragStart(e) {
      tasks.current = undefined;
      dragged.current = taskOf([...e.keys][0]!);
      rules?.onDragStart?.(e);
    },
    onDragEnd(e) {
      dragged.current = undefined;
      tasks.current = undefined;
      rules?.onDragEnd?.(e);
    },
    getDropOperation(target, types, allowed) {
      if (types.has(GANTT_ROW_DRAG_TYPE) && target.type === "item") {
        const key = dragged.current;
        const to = taskOf(target.key);
        if (
          enabled &&
          key &&
          to &&
          ganttDropMove(scene.trackOf, key, to, target.dropPosition)
        )
          return "move";
        // (Not a row move — a drop a rule may still take, as `on` a task row for `onItemDrop`.)
        const ruleTakes =
          target.dropPosition === "on"
            ? !!(rules?.onItemDrop || rules?.onMove)
            : !!(rules?.onReorder || rules?.onMove || rules?.onInsert);
        if (!ruleTakes) return "cancel";
      }
      return rules?.getDropOperation?.(target, types, allowed) ?? "cancel";
    },
    onMove(e) {
      const key = taskOf([...e.keys][0]!);
      const to = e.target.type === "item" ? taskOf(e.target.key) : "";
      const move =
        enabled && key && to
          ? ganttDropMove(scene.trackOf, key, to, e.target.dropPosition)
          : undefined;
      if (move && tables && scene) {
        const latest = tables.tableState(record.id).timeline ?? scene.view;
        tables.setTableState(record.id, {
          timeline: { ...latest, moves: [...(latest.moves ?? []), move] },
        });
      }
      rules?.onMove?.(e);
    },
  };
  // (A row drags by pointer from anywhere in it — RAC's native row drag. Not from its timeline
  //  track: there a press drags the bar · its ends · progress or draws a new task (`useMove` —
  //  ADR-323 §4.2 2), so a row drag that starts there is cancelled before RAC's row sees it.
  //  And while a pointer is down on a row its grip sits out of RAC's focus walk
  //  (`data-react-aria-prevent-focus`): RAC moves a pressed cell's focus to its first focusable
  //  child a frame later (`useGridCell`, focusMode "child"), and that focus move cost Chrome the
  //  press's native drag — the first drag of a row did not start. Keys still reach the grip.
  //  After a pointer drop the focus ring stays off: RAC turns keyboard modality on within 50 ms
  //  of a drop (`useDroppableCollection` — the ring as drop feedback), and on a Gantt row the
  //  pinned task cell and the timeline cover that ring but its bottom edge — a stray line after
  //  the drop (사용자 보고 2026-12-04). A keyboard drag keeps it — there it is the focus.)
  useEffect(() => {
    if (!enabled) return;
    let fromTrack = false;
    let held: Element | undefined;
    let pointerDrag = false;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const release = () => {
      held?.removeAttribute("data-react-aria-prevent-focus");
      held = undefined;
    };
    const down = (e: PointerEvent) => {
      release();
      const target = e.target instanceof Element ? e.target : undefined;
      fromTrack = !!target?.closest("[data-gantt-track]");
      const grip = fromTrack
        ? undefined
        : target
            ?.closest('[role="row"]')
            ?.querySelector("[data-gantt-row-key] > .catalog-row-drag-handle");
      if (grip) {
        grip.setAttribute("data-react-aria-prevent-focus", "");
        held = grip;
      }
    };
    const start = (e: DragEvent) => {
      if (
        fromTrack &&
        e.target instanceof Element &&
        e.target.closest('[role="row"]')?.querySelector("[data-gantt-track]")
      ) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      pointerDrag =
        e.target instanceof Element &&
        !!e.target
          .closest('[role="row"]')
          ?.querySelector("[data-gantt-row-key]");
    };
    const end = () => {
      release();
      if (!pointerDrag) return;
      pointerDrag = false;
      clearTimeout(settle);
      // (After RAC's — unless a key came first: then the ring is the keyboard's.)
      let keyed = false;
      const key = () => (keyed = true);
      document.addEventListener("keydown", key, { capture: true, once: true });
      settle = setTimeout(() => {
        document.removeEventListener("keydown", key, true);
        if (!keyed) setInteractionModality("pointer");
      }, 100);
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("dragstart", start, true);
    document.addEventListener("dragend", end, true);
    for (const type of ["pointerup", "pointercancel"])
      document.addEventListener(type, release, true);
    return () => {
      release();
      clearTimeout(settle);
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("dragstart", start, true);
      document.removeEventListener("dragend", end, true);
      for (const type of ["pointerup", "pointercancel"])
        document.removeEventListener(type, release, true);
    };
  }, [enabled]);
  const { dragAndDropHooks } = useDragAndDrop(options);
  // (A rule that drags the Table draws S2's drag column — its Button is the rows' drag slot.)
  return (
    <GanttDragColumnContext.Provider
      value={!!ruleDrags && ruleDrags[4] !== false}
    >
      {cloneElement(element, { dragAndDropHooks } as object)}
    </GanttDragColumnContext.Provider>
  );
}
