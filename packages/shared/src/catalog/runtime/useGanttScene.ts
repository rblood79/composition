import { useCallback, useSyncExternalStore } from "react";
import type { CatalogCompositionRoot } from "./compositionRoot";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import { ganttEdits } from "./tableTimelineEditing";
import { tableTimelineScene } from "./tableTimelineScene";

export function useGanttScene(
  root: CatalogCompositionRoot,
  owner: string,
  runtime?: CatalogDomRuntime,
) {
  const table = useCatalogDomInput(root, owner);
  const subscribe = useCallback(
    (cb: () => void) => runtime?.subscribe(owner, cb) ?? (() => {}),
    [runtime, owner],
  );
  const read = useCallback(() => ganttEdits(runtime, owner), [runtime, owner]);
  const edits = useSyncExternalStore(subscribe, read, read);
  return (
    table &&
    tableTimelineScene(table.props, root.environmentLocale, Date.now(), edits)
  );
}
