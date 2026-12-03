import type { CatalogReader } from "../../../../../packages/shared/src/catalog/document/types";
import {
  applyActionBarPolicy,
  type ActionBarModel,
} from "../components/overlay/actionBar/actionBarPolicy";
import { catalogCanvasMenuItems, type CatalogMenuHost } from "./canvasMenu";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogSelectionItem } from "./session";

const PAGE_GRID = "catalog:root";

export interface CatalogActionBarState {
  selectedIds: readonly string[];
  pageSelection: boolean;
  selectedPageId: string | null;
  resolved: boolean;
}

/** The page (or definition) whose frame a record is drawn in: its root record's source. */
function frameOf(
  graph: CatalogReader,
  records: ReadonlyMap<string, CatalogConsumerNode>,
  record: string,
): string | null {
  let cursor = records.get(record);
  for (let depth = 0; cursor && cursor.parentId !== PAGE_GRID; depth += 1) {
    if (depth > 256) return null;
    cursor = records.get(cursor.parentId);
  }
  if (!cursor) return null;
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") return null;
  for (const pageId of project.pageIds) {
    const page = graph.getEntry(pageId);
    if (page?.kind === "page" && page.children[0] === cursor.sourceId)
      return pageId;
  }
  for (const definitionId of project.definitionIds) {
    const definition = graph.getEntry(definitionId);
    if (
      definition?.kind === "definition" &&
      definition.templateRootId === cursor.sourceId
    )
      return definitionId;
  }
  return null;
}

/**
 * ADR-248 Phase 4e: the Contextual Action Bar (ADR-192) over the catalog selection — what it
 * anchors to (the selection's page frame, the open page first) and whether a page body alone is
 * selected (page chrome only). The old bar read these from the element store.
 */
export function catalogActionBarState(
  graph: CatalogReader,
  records: ReadonlyMap<string, CatalogConsumerNode>,
  selection: readonly CatalogSelectionItem[],
  openPage: string | undefined,
): CatalogActionBarState {
  const selectedIds = selection.map((item) => item.identity);
  const resolved = selectedIds.every((id) => records.has(id));
  const pageSelection =
    selectedIds.length === 1 &&
    records.get(selectedIds[0])?.parentId === PAGE_GRID;
  let selectedPageId: string | null = null;
  for (const id of selectedIds) {
    const frame = frameOf(graph, records, id);
    if (frame && frame === openPage) {
      selectedPageId = frame;
      break;
    }
    selectedPageId ??= frame;
  }
  return { selectedIds, pageSelection, selectedPageId, resolved };
}

/**
 * The bar's items: the catalog context menu's (`canvas-element`) under the bar's policy —
 * allowlist, order and the five-item cap. An empty or page-body selection has no menu items (so
 * no bar items); a selection an undo took out of the document shows none either (the menu would
 * still list commands for the stale ids).
 */
export function catalogActionBarModel(
  host: CatalogMenuHost,
  state: CatalogActionBarState,
): ActionBarModel | null {
  if (!state.resolved) return null;
  // Two or more elements (page bodies aside) are the multi context, align or not.
  const elements = state.selectedIds.filter(
    (id) => host.records.get(id)?.parentId !== PAGE_GRID,
  );
  return applyActionBarPolicy(
    catalogCanvasMenuItems(host, "action-bar", state.selectedIds[0]),
    { multi: elements.length >= 2 },
  );
}

type BarItem = ActionBarModel["items"][number];

function sameParams(
  a: Readonly<Record<string, unknown>> | undefined,
  b: Readonly<Record<string, unknown>> | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key] === b[key])
  );
}

/** Two items draw the same button: everything but `run` (read at press time) is equal. */
function sameButton(a: BarItem, b: BarItem): boolean {
  if (a.kind !== b.kind || a.id !== b.id) return false;
  if (a.kind === "separator" || b.kind === "separator") return true;
  if (
    a.labelKey !== b.labelKey ||
    a.icon !== b.icon ||
    !sameParams(a.labelParams, b.labelParams)
  )
    return false;
  if (a.kind === "submenu" || b.kind === "submenu")
    return (
      a.kind === "submenu" &&
      b.kind === "submenu" &&
      sameButtons(a.items, b.items)
    );
  if (a.shortcutId !== b.shortcutId) return false;
  if (a.kind === "toggle" || b.kind === "toggle")
    return (
      a.kind === "toggle" && b.kind === "toggle" && a.checked === b.checked
    );
  return a.destructive === b.destructive;
}

function sameButtons(a: readonly BarItem[], b: readonly BarItem[]): boolean {
  return a.length === b.length && a.every((item, i) => sameButton(item, b[i]));
}

/** The item at `path` (submenu ids, then its own) in a model's items. */
function itemAt(
  items: readonly BarItem[] | undefined,
  path: readonly string[],
): BarItem | undefined {
  let found: BarItem | undefined;
  let level = items;
  for (const id of path) {
    found = level?.find((item) => item.id === id);
    level = found?.kind === "submenu" ? found.items : undefined;
  }
  return found;
}

/** The item as a button whose press runs the live model's item at the same place. */
function liveItem(
  item: BarItem,
  path: readonly string[],
  live: () => ActionBarModel | null,
): BarItem {
  if (item.kind === "separator") return item;
  const at = [...path, item.id];
  if (item.kind === "submenu")
    return {
      ...item,
      items: item.items.map((child) => liveItem(child, at, live)),
    };
  return {
    ...item,
    run: () => {
      const current = itemAt(live()?.items, at);
      if (current?.kind === "action" || current?.kind === "toggle")
        return current.run();
    },
  };
}

const liveSources = new WeakMap<ActionBarModel, () => ActionBarModel | null>();

/**
 * ADR-330 Phase 2: the bar's model across selection changes. While the next model draws the same
 * buttons as the shown one, the shown one stays (same item objects, so the memoized buttons do not
 * render again). Its buttons do not run the commands captured when they were drawn: a press builds
 * the bar's items over the selection at that moment (`live`) and runs the item at the same place —
 * nothing when the live bar no longer offers it.
 */
export function stableActionBarModel(
  shown: ActionBarModel | null,
  next: ActionBarModel | null,
  live: () => ActionBarModel | null,
): ActionBarModel | null {
  if (!next) return null;
  if (
    shown &&
    liveSources.get(shown) === live &&
    shown.context === next.context &&
    sameButtons(shown.items, next.items)
  )
    return shown;
  const stable: ActionBarModel = {
    context: next.context,
    items: next.items.map((item) => liveItem(item, [], live)),
  };
  liveSources.set(stable, live);
  return stable;
}
