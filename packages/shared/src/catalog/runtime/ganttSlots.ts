import type { GanttView, GanttViewSource } from "../../components/Gantt";

/**
 * ADR-334 §5.1 · ADR-335 Phase 3 — a running Gantt's view (its scale, its period's name and the
 * toolbar's action): the lazy controller (`ganttNavigation.components`) writes it from the Gantt's
 * Table scene; the Gantt component (`components/Gantt.tsx`) follows it as its `viewSource` and
 * fills its parts' RAC slots from it. `null` until the controller has loaded — the slots are empty.
 */
export interface GanttViewStore extends GanttViewSource {
  set(next: GanttView | null): void;
}

function createStore(): GanttViewStore {
  let value: GanttView | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      if (
        next === value ||
        (next &&
          value &&
          next.scale === value.scale &&
          next.periodLabel === value.periodLabel &&
          next.onAction === value.onAction)
      )
        return;
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const stores = new WeakMap<object, Map<string, GanttViewStore>>();

/** The Gantt's store: one per composition root and Gantt record. */
export function ganttViewStore(root: object, ganttId: string): GanttViewStore {
  let byId = stores.get(root);
  if (!byId) stores.set(root, (byId = new Map()));
  let store = byId.get(ganttId);
  if (!store) byId.set(ganttId, (store = createStore()));
  return store;
}
