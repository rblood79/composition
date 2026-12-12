import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { EditTarget } from "../../../../../../../packages/shared/src/catalog/document/types";
import { useCatalogWorkspace } from "../../../catalogRuntime/react";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";

interface SelectedTarget {
  readonly workspace: CatalogWorkspace;
  readonly identity: string;
  readonly target: EditTarget;
  readonly root: CatalogWorkspace["root"];
}

const SelectedTargetContext = createContext<SelectedTarget | undefined>(
  undefined,
);

/** The selection already supplies the edit target used by the contract and command writer. */
export function CatalogSelectedTargetProvider({
  identity,
  target,
  children,
}: {
  identity: string;
  target: EditTarget;
  children: ReactNode;
}) {
  const workspace = useCatalogWorkspace();
  const subscribe = useCallback(
    (notify: () => void) => workspace.subscribeRoot(notify),
    [workspace],
  );
  // A root replacement can change a picker's selection owner without changing the selection.
  const root = useSyncExternalStore(subscribe, () => workspace.root);
  const selected = useMemo(
    () => ({ workspace, identity, target, root }),
    [workspace, identity, target, root],
  );
  return (
    <SelectedTargetContext.Provider value={selected}>
      {children}
    </SelectedTargetContext.Provider>
  );
}

export function useCatalogSelectedTarget(
  workspace: CatalogWorkspace,
  identity: string | null | undefined,
) {
  const selected = useContext(SelectedTargetContext);
  return selected?.workspace === workspace && selected.identity === identity
    ? selected
    : undefined;
}
