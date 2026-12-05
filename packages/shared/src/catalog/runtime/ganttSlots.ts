import {
  createElement,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from "react";
import { ButtonContext } from "react-aria-components/Button";
import { HeadingContext } from "react-aria-components/Heading";
import { SelectContext } from "react-aria-components/Select";
import { DEFAULT_SLOT } from "react-aria-components";

/**
 * ADR-334 §5.1 — the Gantt root's RAC contexts: its parts take their values by `slot` (Button
 * `today` · `previous` · `next` · `zoomOut` · `zoomIn` · `addTask`, Heading `title`, Select
 * `scale`), wherever they sit in the Gantt outside its Table. Every slot name is there from the
 * first render — RAC throws on a slot its provider lacks — and the default slot keeps a slot-less
 * Button · Heading · Select as it is. The running values come from the lazy controller
 * (`ganttNavigation.components`): until it loads, the slots are empty.
 */
export interface GanttSlotValues {
  readonly button: { readonly slots: Readonly<Record<string, object>> };
  readonly heading: { readonly slots: Readonly<Record<string, object>> };
  readonly select: { readonly slots: Readonly<Record<string, object>> };
}

/** The Gantt's slot names by context — the one list its provider and Properties' lookup read. */
export const GANTT_SLOT_NAMES = {
  Button: ["today", "previous", "next", "zoomOut", "zoomIn", "addTask"],
  Heading: ["title"],
  Select: ["scale"],
} as const;

const emptySlots = (names: readonly string[]) => ({
  slots: Object.fromEntries([
    [DEFAULT_SLOT, {}],
    ...names.map((name) => [name, {}]),
  ]) as Record<string, object>,
});

export const GANTT_SLOT_DEFAULTS: GanttSlotValues = {
  button: emptySlots(GANTT_SLOT_NAMES.Button),
  heading: emptySlots(GANTT_SLOT_NAMES.Heading),
  select: emptySlots(GANTT_SLOT_NAMES.Select),
};

export interface GanttSlotStore {
  get(): GanttSlotValues;
  set(next: GanttSlotValues): void;
  subscribe(listener: () => void): () => void;
}

function createStore(): GanttSlotStore {
  let values = GANTT_SLOT_DEFAULTS;
  const listeners = new Set<() => void>();
  return {
    get: () => values,
    set(next) {
      if (
        next.button === values.button &&
        next.heading === values.heading &&
        next.select === values.select
      )
        return;
      values = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const stores = new WeakMap<object, Map<string, GanttSlotStore>>();

/** The Gantt's store: one per composition root and Gantt record (its parts' wrappers share it). */
export function ganttSlotStore(root: object, ganttId: string): GanttSlotStore {
  let byId = stores.get(root);
  if (!byId) stores.set(root, (byId = new Map()));
  let store = byId.get(ganttId);
  if (!store) byId.set(ganttId, (store = createStore()));
  return store;
}

/**
 * The Gantt's contexts around one of its parts (not its Table — RAC's Table gives its rows their
 * own contexts, and the Table keeps its element when the controller's chunk loads).
 */
export function CatalogGanttSlots({
  store,
  children,
}: {
  store: GanttSlotStore;
  children?: ReactNode;
}): ReactElement {
  const values = useSyncExternalStore(store.subscribe, store.get, store.get);
  return createElement(
    ButtonContext.Provider,
    { value: values.button as never },
    createElement(
      HeadingContext.Provider,
      { value: values.heading as never },
      createElement(
        SelectContext.Provider,
        { value: values.select as never },
        children,
      ),
    ),
  );
}
