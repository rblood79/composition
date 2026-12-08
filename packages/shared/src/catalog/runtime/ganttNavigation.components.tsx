import { useLayoutEffect, useMemo, useRef } from "react";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useGanttScene } from "./useGanttScene";
import { changeGanttView } from "./ganttNavigationState";
import type { GanttCommand } from "./scheduleHeaderCommand";
import { writeGanttView } from "./ganttViewChange";
import type { TableTimelineState } from "./tableState";
import type { GanttViewStore } from "./ganttSlots";

/**
 * ADR-334 §5.1 · ADR-335 Phase 3 — the Gantt root's controller: writes the Gantt's running view
 * (`ganttSlots` — its scale, period name and toolbar action) from the Gantt's scene; the Gantt
 * component fills its parts' slots from it. The presses and the scale's change read the scene drawn
 * last (`latest`), so the action keeps its identity across a pan · zoom and a row window move; only
 * the period name follows the live view.
 */
export default function GanttSlotsController({
  root,
  owner,
  runtime,
  store,
}: {
  root: CatalogCompositionRoot;
  /** The Gantt's Table record (its timeline source). */
  owner: string;
  runtime: CatalogDomRuntime;
  store: GanttViewStore;
}) {
  const live = useGanttScene(root, owner, runtime, true, "none");
  const recorded = useGanttScene(root, owner, runtime, false, "none");
  const tables = runtime.schedule?.tables;
  const latest = useRef(live ?? recorded);
  useLayoutEffect(() => {
    latest.current = live ?? recorded;
  });
  const onAction = useMemo(() => {
    if (!tables) return undefined;
    return (command: GanttCommand) => {
      const now = latest.current;
      if (now)
        changeGanttView(now, command, (timeline: TableTimelineState) =>
          writeGanttView(root, runtime, owner, now, timeline),
        );
    };
  }, [tables, root, runtime, owner]);
  const scale = recorded?.scale;
  const periodLabel = live?.periodLabel;
  useLayoutEffect(() => {
    store.set({ scale, periodLabel, onAction });
  }, [store, scale, periodLabel, onAction]);
  useLayoutEffect(() => () => store.set(null), [store]);
  return null;
}

/** The add-task part (332's dialog opener): its DialogTrigger with the dialog the scene lists. */
export { GanttAddTaskOrigin as GanttAddTaskPart } from "./ganttAddTaskOrigin.components";
