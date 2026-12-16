import { useCallback, useSyncExternalStore } from "react";
import type { CatalogWorkspace } from "./workspace";

/** Navigator layout rows share the workspace's dependency-tracked read. */
export function useCatalogLayouts({ readModel }: CatalogWorkspace) {
  const subscribe = useCallback(
    (notify: () => void) => readModel.subscribeLayouts(notify),
    [readModel],
  );
  return useSyncExternalStore(subscribe, () => readModel.layouts());
}
