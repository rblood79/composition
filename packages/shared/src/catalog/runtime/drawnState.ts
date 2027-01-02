/**
 * ADR-359 §4.2 — the Canvas's view of a record: the states that are on of it, and its values with
 * the authored state rows laid over. The DOM reads neither: RAC marks its elements and the state
 * sheet matches them (`stateStyles.ts`), so `record.visual` stays the rest value the DOM writes
 * inline and the panels edit.
 */
import {
  stateKeysOf,
  stateVisualOver,
  stateWritesOf,
  type EffectiveState,
  type StateKey,
} from "../document/stateTable";
import type { StateName } from "../document/types";
import { catalogNodeState } from "../resolution/resolver";
import type { CatalogConsumerNode } from "./compositionRoot";
import {
  catalogStateValue,
  type CatalogRecordLookup,
  type CatalogTypeOf,
} from "./presence";

export function catalogEffectiveState(
  record: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
  /** The state the whole root is read in (`CatalogCompositionRoot.state`). */
  forced: StateName | undefined,
): EffectiveState {
  // A display state holds the interaction it shows; selected and disabled are judged below, where
  // a group's selection is over the display state an item carried (a detached Tab).
  const state = new Set<StateKey>(
    stateKeysOf(catalogNodeState(record.displayState)).filter(
      (key) => key !== "selected" && key !== "disabled",
    ),
  );
  for (const key of stateKeysOf(forced)) state.add(key);
  const derived = (record.derivedProps ?? {}) as Record<string, unknown>;
  const on = (key: "isSelected" | "isDisabled", own: unknown): boolean =>
    typeof own === "boolean"
      ? own
      : catalogStateValue(record, key, get, typeOf);
  if (on("isSelected", derived._isSelected)) state.add("selected");
  if (on("isDisabled", derived.isDisabled)) state.add("disabled");
  return state;
}

const DRAWN = new WeakMap<
  CatalogConsumerNode,
  { readonly key: string; readonly drawn: CatalogConsumerNode }
>();

/** `record` as the Canvas draws it in `state` — itself when no row it wrote applies. */
export function catalogDrawnRecord(
  record: CatalogConsumerNode,
  state: () => EffectiveState,
): CatalogConsumerNode {
  if (!record.stateVisual) return record;
  const on = state();
  const key = [...on].sort().join(" ");
  const held = DRAWN.get(record);
  if (held?.key === key) return held.drawn;
  const written = stateWritesOf(record.stateVisual, on);
  const drawn = written
    ? {
        ...record,
        visual: stateVisualOver(record.visual, written),
        stateWrites: written as CatalogConsumerNode["stateWrites"],
      }
    : record;
  DRAWN.set(record, { key, drawn });
  return drawn;
}

/** A read-only view of the records as drawn. */
export function catalogDrawnRecords(
  records: ReadonlyMap<string, CatalogConsumerNode>,
  drawn: (record: CatalogConsumerNode) => CatalogConsumerNode,
): ReadonlyMap<string, CatalogConsumerNode> {
  const read = (record: CatalogConsumerNode | undefined) =>
    record && drawn(record);
  function* entries(): Generator<[string, CatalogConsumerNode]> {
    for (const [id, record] of records) yield [id, drawn(record)];
  }
  function* values(): Generator<CatalogConsumerNode> {
    for (const record of records.values()) yield drawn(record);
  }
  const view: ReadonlyMap<string, CatalogConsumerNode> = {
    get: (id) => read(records.get(id)),
    has: (id) => records.has(id),
    get size() {
      return records.size;
    },
    keys: () => records.keys(),
    values: values as () => MapIterator<CatalogConsumerNode>,
    entries: entries as () => MapIterator<[string, CatalogConsumerNode]>,
    [Symbol.iterator]: entries as () => MapIterator<
      [string, CatalogConsumerNode]
    >,
    forEach(each) {
      for (const [id, record] of records) each(drawn(record), id, view);
    },
  };
  return view;
}
