import type { RenderCommandStream } from "../workspace/canvas/skia/renderCommands";
import {
  isComponentPageNode,
  isComponentsViewRoot,
  holdsLibraryOrigin,
  isPageCard,
  isPageInstance,
  isProjectComponentOriginCell,
  isThemeSample,
  originOfSample,
} from "./originViewNode";
import type { CatalogSelectionItem, CatalogSession } from "./session";
import { isNestedLibrarySample } from "./nestedLibraryOrigins";

/** The record fields picking reads (a composition root record). */
export interface CatalogPickRecord {
  readonly id: string;
  readonly sourceId: string;
  readonly parentId: string;
  /** (ADR-276) The record's binding and children — a Button's double click edits its label child. */
  readonly bindingId?: string;
  readonly children?: readonly string[];
  readonly props?: object;
}
export type CatalogPickRecords = ReadonlyMap<string, CatalogPickRecord>;

/** The page grid's synthetic root: a record under it is a page root (the page body). */
const PAGE_GRID = "catalog:root";
const isNodeSource = (sourceId: string) => sourceId.startsWith("project:node:");

/**
 * The editing context a drawn record opens: its document node, or — a template position inside an
 * instance (a ListBox's item, a Card's Content: one template id names that position in every
 * instance) — its own record identity (2026-10-13 사용자 「listboxitem 은 group … 더블클릭으로
 * child 에 접근」). `undefined` = not a container the Canvas can enter.
 */
export function catalogContextOf(
  record: CatalogPickRecord,
): string | undefined {
  if (isNodeSource(record.sourceId)) return record.sourceId;
  return record.sourceId.startsWith("lib:template:") ? record.id : undefined;
}
/** Whether a record is the editing context (by its document node or its identity). */
const isContext = (record: CatalogPickRecord | undefined, context: string) =>
  !!record && (record.sourceId === context || record.id === context);

/**
 * ADR-248 Phase 4e-3: the drawn record under a scene point. `candidates` are the spatial index hits
 * (clip-aware boxes); the stream's hit box confirms each, and the one drawn last (its subtree
 * starts later in the stream — every drawn record has one, painted or not) is on top.
 */
export function pickTopmostRecord(
  stream: Pick<RenderCommandStream, "hitBoundsMap" | "subtreeSpans">,
  x: number,
  y: number,
  candidates: Iterable<string>,
): string | undefined {
  let top: string | undefined;
  let topStart = -1;
  for (const id of candidates) {
    const box = stream.hitBoundsMap.get(id);
    if (
      !box ||
      x < box.x ||
      y < box.y ||
      x > box.x + box.width ||
      y > box.y + box.height
    )
      continue;
    const start = stream.subtreeSpans.get(id)?.start ?? -1;
    if (start > topStart || top === undefined) {
      top = id;
      topStart = start;
    }
  }
  return top;
}

/**
 * Hierarchical click target of a picked record (the old Builder's rule over record parents): with
 * no editing context the element directly under the page body; inside a context the element
 * directly under the context node. The page body itself selects the body. `undefined` = the pick
 * is outside the context (the caller leaves the context).
 */
export function resolveCatalogClickRecord(
  records: CatalogPickRecords,
  pickedId: string,
  editingContext: string | undefined,
): string | undefined {
  for (
    let record = records.get(pickedId);
    record;
    record = records.get(record.parentId)
  ) {
    const parent = records.get(record.parentId);
    if (editingContext === undefined) {
      // The Components page: what a card holds (an origin's sample, a part, an instance, a theme value), else the
      // card, else the page (its
      // card, line and cell frames are layout only).
      if (
        originOfSample(record.sourceId) ||
        isNestedLibrarySample(record, records) ||
        isPageInstance(record.sourceId) ||
        isThemeSample(record.sourceId) ||
        // The project components page: a component's origin node.
        isProjectComponentOriginCell(parent?.sourceId) ||
        // The Library page: an unlocked origin's copy root in its ◆ cell (ADR-282).
        (!isComponentPageNode(record.sourceId) &&
          holdsLibraryOrigin(parent?.sourceId)) ||
        isPageCard(record.sourceId)
      )
        return record.id;
      if (record.parentId === PAGE_GRID) return record.id;
      if (parent?.parentId === PAGE_GRID)
        return isComponentsViewRoot(parent.sourceId) ? parent.id : record.id;
    } else if (
      isContext(parent, editingContext) ||
      isContext(record, editingContext)
    )
      return record.id;
  }
  return undefined;
}

/**
 * Double click: enter the current container and select the child under the pointer. On its own
 * padding, keep the container selected inside that context. A leaf has nothing to enter.
 */
export function resolveCatalogContextEntry(
  records: CatalogPickRecords,
  pickedId: string,
  editingContext: string | undefined,
): { context: string; target: string } | undefined {
  const current = resolveCatalogClickRecord(records, pickedId, editingContext);
  if (!current) return undefined;
  const record = records.get(current)!;
  const context = catalogContextOf(record);
  if (record.parentId === PAGE_GRID || !context) return undefined;
  if (current === pickedId)
    return record.children?.length ? { context, target: current } : undefined;
  const target = resolveCatalogClickRecord(records, pickedId, context);
  return target ? { context, target } : undefined;
}

/** The Text of a Table cell that holds only an empty one. */
export function catalogEmptyCellText(
  records: CatalogPickRecords,
  cell: CatalogPickRecord | undefined,
): string | undefined {
  if (cell?.bindingId !== "cell" || cell.children?.length !== 1)
    return undefined;
  const [id] = cell.children;
  const text = records.get(id!);
  return text?.bindingId === "text" &&
    (text.props as { children?: unknown } | undefined)?.children === ""
    ? id
    : undefined;
}

/**
 * Boxes whose words are one text child (ADR-276 — a Button · ToggleButton's Text{label}; a crumb's, a Tab's): a
 * double click on the box edits that child, without entering the box.
 */
const LABELLED_BOX_BINDINGS: ReadonlySet<string> = new Set([
  "button",
  "togglebutton",
  "breadcrumb",
  "tab",
]);
export const catalogEditsLabelInPlace = (
  record: { readonly bindingId?: string } | undefined,
): boolean => LABELLED_BOX_BINDINGS.has(record?.bindingId ?? "");

/**
 * The record a double click edits the text of, when it enters nothing (`resolveCatalogContextEntry`
 * is `undefined`): the click target when it has its own text, else the text drawn under the
 * pointer inside it (a container the double click cannot enter). `undefined` = no text to edit.
 */
export function resolveCatalogTextEditRecord(
  records: CatalogPickRecords,
  pickedId: string,
  targetId: string,
  hasText: (id: string) => boolean,
): string | undefined {
  if (hasText(targetId)) return targetId;
  if (pickedId === targetId) {
    const target = records.get(targetId);
    if (catalogEditsLabelInPlace(target))
      return target?.children?.find((id) => hasText(id));
    // An empty Table cell's Text has no width to double click: the cell's box stands for it.
    return catalogEmptyCellText(records, target);
  }
  if (!hasText(pickedId)) return undefined;
  for (
    let record = records.get(pickedId);
    record;
    record = records.get(record.parentId)
  )
    if (record.parentId === targetId) return pickedId;
  return undefined;
}

/**
 * Escape inside a context: the context's record on the selected record's parent chain (it becomes
 * the selection) and the context one level up (`undefined` = back to the page level).
 */
export function resolveCatalogContextExit(
  records: CatalogPickRecords,
  selectedId: string | undefined,
  editingContext: string,
): { select: string | undefined; context: string | undefined } {
  let contextRecord: CatalogPickRecord | undefined;
  for (
    let record = selectedId ? records.get(selectedId) : undefined;
    record;
    record = records.get(record.parentId)
  )
    if (isContext(record, editingContext)) {
      contextRecord = record;
      break;
    }
  if (!contextRecord) return { select: undefined, context: undefined };
  const parent = records.get(contextRecord.parentId);
  return {
    select: contextRecord.id,
    context:
      parent && parent.parentId !== PAGE_GRID
        ? catalogContextOf(parent)
        : undefined,
  };
}

/**
 * The editing context a Layers selection enters (the old Builder's tree rule): the selected
 * record's parent element, unless the parent is the page body (page level).
 */
export function resolveCatalogTreeContext(
  records: CatalogPickRecords,
  selectedId: string,
): string | undefined {
  const record = records.get(selectedId);
  const parent = record && records.get(record.parentId);
  return parent && parent.parentId !== PAGE_GRID
    ? catalogContextOf(parent)
    : undefined;
}

/** What pointer picking reads from the open project (`CatalogWorkspace` + the Canvas scene). */
export interface CatalogCanvasPickHost {
  readonly records: CatalogPickRecords;
  readonly session: CatalogSession;
  readonly stream: Pick<RenderCommandStream, "hitBoundsMap" | "subtreeSpans">;
  /** Candidate records under a scene point (the spatial index). */
  query(x: number, y: number): Iterable<string>;
  /** Select drawn records (their Layers rows' targets). */
  selectRecords(ids: readonly string[], options?: { additive?: boolean }): void;
  /** The selection item of one drawn record (`undefined` = not an element row). */
  itemOf(id: string): CatalogSelectionItem | undefined;
}

/**
 * ADR-248 Phase 4e-3: Canvas pointer picking over the session — click (hierarchical; shift toggles,
 * ⌘/Ctrl selects the picked element itself), hover (what a click would select), double click
 * (enter the container) and Escape (one level up, then clear). Points are scene coordinates.
 */
export class CatalogCanvasPicking {
  constructor(private readonly host: CatalogCanvasPickHost) {}

  pick(x: number, y: number): string | undefined {
    return pickTopmostRecord(this.host.stream, x, y, this.host.query(x, y));
  }

  /** The record a click at the point selects in the current context (and the context it needs). */
  target(
    x: number,
    y: number,
    deep: boolean,
  ): { id: string; leaveContext: boolean } | undefined {
    const picked = this.pick(x, y);
    if (!picked) return undefined;
    const { records } = this.host;
    if (deep && records.get(picked)?.parentId !== PAGE_GRID)
      return { id: picked, leaveContext: false };
    const context = this.host.session.getSnapshot().editingContext;
    const inside = resolveCatalogClickRecord(records, picked, context);
    if (inside) return { id: inside, leaveContext: false };
    const outside = resolveCatalogClickRecord(records, picked, undefined);
    return outside ? { id: outside, leaveContext: true } : undefined;
  }

  /** Keep a selected descendant under the pointer for a new press or context menu. */
  targetKeepingSelection(
    x: number,
    y: number,
    deep: boolean,
  ): { id: string; leaveContext: boolean } | undefined {
    if (deep) return this.target(x, y, true);
    const picked = this.pick(x, y);
    const { selection, editingContext } = this.host.session.getSnapshot();
    const selected = new Set(selection.map((item) => item.identity));
    for (
      let record = picked && this.host.records.get(picked);
      record;
      record = this.host.records.get(record.parentId)
    ) {
      if (
        record.parentId !== PAGE_GRID &&
        !(editingContext && isContext(record, editingContext)) &&
        selected.has(record.id)
      )
        return { id: record.id, leaveContext: false };
    }
    return this.target(x, y, false);
  }

  click(
    x: number,
    y: number,
    modifiers: { additive?: boolean; deep?: boolean } = {},
  ): string | undefined {
    const target = this.target(x, y, !!modifiers.deep);
    const { session } = this.host;
    if (!target) {
      if (!modifiers.additive) {
        session.exitContext();
        session.clearSelection();
      }
      return undefined;
    }
    if (target.leaveContext) session.exitContext();
    this.host.selectRecords([target.id], { additive: modifiers.additive });
    return target.id;
  }

  hover(x: number, y: number): void {
    const target = this.target(x, y, false);
    this.host.session.setHover(target && this.host.itemOf(target.id));
  }
  leave(): void {
    this.host.session.setHover(undefined);
  }

  /** Selects the target or enters its child; `false` lets the caller try inline text editing. */
  doubleClick(x: number, y: number): boolean {
    const picked = this.pick(x, y);
    if (!picked) return false;
    const { records, session } = this.host;
    const entry = resolveCatalogContextEntry(
      records,
      picked,
      session.getSnapshot().editingContext,
    );
    if (!entry) {
      // A leaf still becomes selected before the caller attempts inline text editing.
      this.click(x, y);
      return false;
    }
    session.enterContext(entry.context);
    this.host.selectRecords([entry.target]);
    return true;
  }

  /** After an edit (a drag out of the context): leave the context the selection is no longer in. */
  fitContext(): void {
    const { records, session } = this.host;
    const state = session.getSnapshot();
    const first = state.selection[0];
    if (!state.editingContext || !first) return;
    for (
      let record = records.get(first.identity);
      record;
      record = records.get(record.parentId)
    )
      if (records.get(record.parentId)?.sourceId === state.editingContext)
        return;
    session.exitContext();
  }

  escape(): void {
    const { records, session } = this.host;
    const state = session.getSnapshot();
    if (!state.editingContext) {
      session.clearSelection();
      return;
    }
    const exit = resolveCatalogContextExit(
      records,
      state.selection[0]?.identity,
      state.editingContext,
    );
    if (exit.context) session.enterContext(exit.context);
    else session.exitContext();
    if (exit.select) this.host.selectRecords([exit.select]);
  }
}
