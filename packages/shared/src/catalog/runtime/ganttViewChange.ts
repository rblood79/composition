import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type { TableTimelineState } from "./tableState";
import {
  ganttEdits,
  ganttEventOwner,
  type GanttScene,
} from "./tableTimelineEditing";
import { GANTT_VIEW_ONLY, tableTimelineScene } from "./tableTimelineScene";

/**
 * ADR-334 Phase 4 — a user's view change on a running Gantt (its toolbar, its axis wheel): written
 * on its Table's state, then its root told — 「척도가 바뀔 때」 when the scale moved, 「기간이 바뀔
 * 때」 when the day the period is around did (a pan within the period is not one). A rule's Do
 * writes through the root's named state (`CatalogTableController.setGanttView`) and tells no one,
 * as RAC fires no change for a value it is given.
 */
export function writeGanttView(
  root: CatalogCompositionRoot,
  runtime: CatalogDomRuntime | undefined,
  owner: string,
  before: GanttScene | undefined,
  view: TableTimelineState,
): void {
  const tables = runtime?.schedule?.tables;
  if (!tables) return;
  tables.setTableState(owner, { timeline: view });
  const gantt = ganttEventOwner(root, owner);
  const table = root.domInputs.get(owner);
  if (!before || gantt === owner || !table) return;
  const after = tableTimelineScene(
    table.props,
    root.environmentLocale,
    Date.now(),
    ganttEdits(runtime, owner),
    tables.tableState(owner).timeline,
    GANTT_VIEW_ONLY,
  );
  if (!after) return;
  const handlers = runtime!.handlersOf(gantt) as {
    onScaleChange?: (scale: string) => void;
    onPeriodChange?: (date: string, start: string, end: string) => void;
  };
  if (after.view.scale !== before.view.scale)
    handlers.onScaleChange?.(after.view.scale);
  if (after.navigationDate !== before.navigationDate)
    handlers.onPeriodChange?.(
      after.navigationDate,
      after.view.start,
      after.view.end,
    );
}
