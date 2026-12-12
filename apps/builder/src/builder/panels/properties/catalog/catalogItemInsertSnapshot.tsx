import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import {
  catalogItemInsertChoices,
  type CatalogItemInsertChoice,
} from "../../../catalogRuntime/itemInsert";
import { useCatalogWorkspace } from "../../../catalogRuntime/react";

interface CatalogItemInsertSnapshot {
  readonly identity: string;
  readonly choices: readonly CatalogItemInsertChoice[];
}

const ItemInsertSnapshot = createContext<CatalogItemInsertSnapshot | undefined>(
  undefined,
);

/** Header and body are two views of one selected position and one row subscription. */
export function CatalogItemInsertSnapshotProvider({
  identity,
  enabled = true,
  children,
}: {
  identity: string;
  enabled?: boolean;
  children: ReactNode;
}) {
  const empty = useMemo(() => ({ identity, choices: [] }), [identity]);
  return enabled ? (
    <CatalogItemInsertSnapshotReader identity={identity}>
      {children}
    </CatalogItemInsertSnapshotReader>
  ) : (
    <ItemInsertSnapshot.Provider value={empty}>
      {children}
    </ItemInsertSnapshot.Provider>
  );
}

function CatalogItemInsertSnapshotReader({
  identity,
  children,
}: {
  identity: string;
  children: ReactNode;
}) {
  const workspace = useCatalogWorkspace();
  const position = useMemo(
    () => workspace.positionOfRecord(identity),
    [identity, workspace],
  );
  const [revision, refresh] = useReducer((value: number) => value + 1, 0);
  useEffect(
    () =>
      position
        ? workspace.readModel.subscribeRows({ position }, refresh)
        : undefined,
    [position, workspace],
  );
  const choices = useMemo(
    () =>
      position
        ? catalogItemInsertChoices(
            {
              graph: workspace.runtime.graph,
              readModel: workspace.readModel,
              newId: workspace.newId,
            },
            position,
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- row changes refresh the shared choices
    [position, revision, workspace],
  );
  const snapshot = useMemo(() => ({ identity, choices }), [identity, choices]);
  return (
    <ItemInsertSnapshot.Provider value={snapshot}>
      {children}
    </ItemInsertSnapshot.Provider>
  );
}

export function useCatalogItemInsertSnapshot(identity: string) {
  const snapshot = useContext(ItemInsertSnapshot);
  return snapshot?.identity === identity ? snapshot : undefined;
}
