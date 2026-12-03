import { createContext } from "react";
import type { GanttRowMove } from "./tableState";

/** The drag type of a Gantt row: its task key (RAC `useDragAndDrop` items). */
export const GANTT_ROW_DRAG_TYPE = "application/x-composition-gantt-row";

interface Track {
  readonly parentKey?: string;
  readonly summary?: boolean;
}

/**
 * The row move a drop makes (2026-12-03 — RAC `useDragAndDrop` on the Gantt's Table, as the
 * Navigator's Layers): `before` · `after` a row puts the dragged row (with its subtree) beside it,
 * `on` a group row puts it last among the group's rows. None when it moves nothing — onto itself,
 * into its own subtree, `on` a row that is not a group — so RAC draws no drop target there.
 */
export function ganttDropMove(
  trackOf: ReadonlyMap<string, Track>,
  key: string,
  target: string,
  position: "before" | "after" | "on",
): GanttRowMove | undefined {
  if (key === target || !trackOf.has(key) || !trackOf.has(target)) return;
  for (
    let at: string | undefined = target;
    at !== undefined;
    at = trackOf.get(at)?.parentKey
  )
    if (at === key) return;
  if (position === "on")
    return trackOf.get(target)?.summary === true
      ? { key, before: target, into: true }
      : undefined;
  return {
    key,
    before: target,
    ...(position === "after" ? { after: true } : {}),
  };
}

/**
 * Whether the Gantt's rows draw S2's drag column (a drag rule makes its Table drag — ADR-295 후속
 * `_allowsDragging`). Its Cell's Button is then the Row's drag slot, and the task cell draws no
 * grip of its own: one `slot="drag"` Button a row (`ganttTreeRow.components.tsx`).
 */
export const GanttDragColumnContext = createContext(false);

/**
 * A RAC row key's task key, from the drag's map (`known`). A key the map has not seen walks the
 * rows again and merges them in — a virtual Gantt's row window moves while a drag scrolls it, and
 * the dragged row may have left the window, so the map is never replaced.
 */
export function ganttRowTask(
  known: Map<string, string>,
  key: string,
  walk: (add: (rowKey: string, task: string) => void) => void,
): string | undefined {
  const found = known.get(key);
  if (found !== undefined) return found;
  walk((rowKey, task) => known.set(rowKey, task));
  return known.get(key);
}
