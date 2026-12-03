import { useCallback, useSyncExternalStore } from "react";
import type { CatalogCompositionRoot } from "./compositionRoot";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import { ganttEdits } from "./tableTimelineEditing";
import { tableTimelineScene } from "./tableTimelineScene";

const none = () => () => {};

/**
 * A running Gantt's scene: the Table record's source, its schedule edits, and the axis view its
 * table state holds now — a pan · zoom redraws the cells that read this, not the Table. `live`
 * false = the record's view only (a part that draws nothing of the axis position).
 */
export function useGanttScene(
  root: CatalogCompositionRoot,
  owner: string,
  runtime?: CatalogDomRuntime,
  live = true,
) {
  const table = useCatalogDomInput(root, owner);
  const subscribe = useCallback(
    (cb: () => void) => runtime?.subscribe(owner, cb) ?? (() => {}),
    [runtime, owner],
  );
  const read = useCallback(() => ganttEdits(runtime, owner), [runtime, owner]);
  const edits = useSyncExternalStore(subscribe, read, read);
  const tables = live ? runtime?.schedule?.tables : undefined;
  const subscribeView = useCallback(
    (cb: () => void) => tables?.subscribeTimelineView?.(owner, cb) ?? none(),
    [tables, owner],
  );
  const readView = useCallback(
    () => tables?.tableState(owner).timeline,
    [tables, owner],
  );
  const view = useSyncExternalStore(subscribeView, readView, readView);
  return (
    table &&
    tableTimelineScene(
      table.props,
      root.environmentLocale,
      Date.now(),
      edits,
      view,
    )
  );
}
