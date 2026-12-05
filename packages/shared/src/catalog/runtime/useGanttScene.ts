import { useCallback, useSyncExternalStore } from "react";
import type { CatalogCompositionRoot } from "./compositionRoot";
import {
  useCatalogDomInput,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import { ganttEdits } from "./tableTimelineEditing";
import { GANTT_VIEW_ONLY, tableTimelineScene } from "./tableTimelineScene";
import type { CatalogConsumerNode } from "./compositionRoot";

const none = () => () => {};

/** The drawn rows are laid out in blocks of this many: a window move within one redraws nothing. */
const DRAWN_BLOCK = 100;
const DRAWN = new WeakMap<readonly string[], Map<string, readonly string[]>>();
/** Block ranges kept per window keys: a scroll back to one of the last few reuses its list. */
const DRAWN_KEPT = 4;
// (By body record: every timeline cell of the window reads the same list — one scan per move.)
const DRAWN_BY_BODY = new WeakMap<
  CatalogConsumerNode,
  readonly string[] | undefined
>();
/**
 * ADR-334 Phase 4 — the rows a virtual Table draws now (its body's row window), widened to whole
 * blocks of `DRAWN_BLOCK` rows of the window's keys, with its pinned rows. None = not windowed
 * (every row is drawn). One block range is one list (the same array), so a window move within it
 * leaves the scene as it is.
 */
function drawnRows(
  root: CatalogCompositionRoot,
  body: CatalogConsumerNode | undefined,
): readonly string[] | undefined {
  const window = body?.rowWindow;
  if (!body || !window) return undefined;
  if (DRAWN_BY_BODY.has(body)) return DRAWN_BY_BODY.get(body);
  const top = window.pinned?.top ?? 0;
  const bottom = window.keys.length - (window.pinned?.bottom ?? 0);
  let low = Infinity,
    high = -Infinity;
  for (const id of body.children ?? []) {
    const index = root.domInputs.get(id)?.rowIndex;
    if (index === undefined || index < top || index >= bottom) continue;
    low = Math.min(low, index);
    high = Math.max(high, index);
  }
  const from =
    low === Infinity
      ? top
      : Math.max(
          top,
          top + Math.floor((low - top) / DRAWN_BLOCK) * DRAWN_BLOCK,
        );
  const to =
    high === -Infinity
      ? top
      : Math.min(
          bottom,
          top + Math.ceil((high + 1 - top) / DRAWN_BLOCK) * DRAWN_BLOCK,
        );
  let byRange = DRAWN.get(window.keys);
  if (!byRange) DRAWN.set(window.keys, (byRange = new Map()));
  const range = `${top}:${from}:${to}:${bottom}`;
  let keys = byRange.get(range);
  if (!keys) {
    keys = [
      ...window.keys.slice(0, top),
      ...window.keys.slice(from, to),
      ...window.keys.slice(bottom),
    ];
    byRange.set(range, keys);
    if (byRange.size > DRAWN_KEPT) byRange.delete(byRange.keys().next().value!);
  }
  DRAWN_BY_BODY.set(body, keys);
  return keys;
}

/**
 * A running Gantt's scene: the Table record's source, its schedule edits, and the axis view its
 * table state holds now — a pan · zoom redraws the cells that read this, not the Table. `live`
 * false = the record's view only (a part that draws nothing of the axis position). `tracks`
 * "none" = the view without its bars (the toolbar — its period and scale); "drawn" = the rows the
 * Table draws now (a window move redraws them); "all" = every row (the record's view, laid out once
 * a source — the add-task dialog's parent choices).
 */
export function useGanttScene(
  root: CatalogCompositionRoot,
  owner: string,
  runtime?: CatalogDomRuntime,
  live = true,
  tracks: "drawn" | "none" | "all" = "drawn",
) {
  const table = useCatalogDomInput(root, owner);
  const bodyId =
    tracks === "drawn"
      ? table?.children?.find((id) => !!root.domInputs.get(id)?.rowWindow)
      : undefined;
  // (The drawn block, not the body record: a window move within a block re-renders no cell.)
  const subscribeBody = useCallback(
    (cb: () => void) => (bodyId ? root.subscribeDom(bodyId, cb) : () => {}),
    [root, bodyId],
  );
  const readDrawn = useCallback(
    () => drawnRows(root, bodyId ? root.domInputs.get(bodyId) : undefined),
    [root, bodyId],
  );
  const drawn = useSyncExternalStore(subscribeBody, readDrawn, readDrawn);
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
      tracks === "none"
        ? GANTT_VIEW_ONLY
        : tracks === "drawn"
          ? drawn
          : undefined,
    )
  );
}
