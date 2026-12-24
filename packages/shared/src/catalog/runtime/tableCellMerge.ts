/**
 * ADR-315 Phase 6 — a Table's visual merge (breakdown §5.5): a Column 「Merge same values」 runs its
 * rows' same values together in the order shown. A cell whose value is its row above's draws no
 * value and no line between them — one cell to the eye; the DOM keeps every row's Cell (RAC has no
 * `rowSpan`, and its text stays for a screen reader).
 *
 * The rows say it (`CatalogBoundRow.merge` — over every row shown, sorted · filtered · grouped,
 * before a window · a box height cuts them), the resolver carries it on each Row record
 * (`CATALOG_ROW_MERGE_UP_PROP` · `…DOWN…`) and the column projection on its Cells — by Column key,
 * so it follows a moved · pinned column.
 */
import {
  resolveToken,
  tokenToCSSVar,
  type TokenRef,
} from "@composition/rendering";
import { activeComponentRulesTable } from "../designSystem/active";
import type { CatalogBoundRow } from "../resolution/resolver";
import { catalogRowListMeta } from "./dataBinding";

/** A Row record's Column keys whose value its row above has (its cells there draw no value). */
export const CATALOG_ROW_MERGE_UP_PROP = "_mergeUp";
/** A Row record's Column keys whose value its row below has (no line under its cells there). */
export const CATALOG_ROW_MERGE_DOWN_PROP = "_mergeDown";
/**
 * A body Row of a Table with a merged Column: its line is drawn by its cells (each one's own
 * bottom line — `CATALOG_CELL_LINE_PROP`), not the row's (the Row rule's `cell-lines` block).
 */
export const CATALOG_ROW_CELL_LINES_PROP = "_cellLines";
/**
 * A Gantt's body Row whose 「Grid lines」 draw no row line (2026-12-05): `clear` — the row keeps its
 * 1px line, unseen (the Row rule's `row-line` block), so a row is as tall with lines or without
 * (as ReUI's Gantt).
 */
export const CATALOG_ROW_LINE_PROP = "_rowLine";
/**
 * Such a row's Cell: `bottom` draws the row's line under it, `none` runs into the row below,
 * `clear` keeps the line's pixel unseen (a Gantt without row lines), `gap` keeps it unseen under
 * the cell — outside its box (the Canvas's nested group row: `compositionRoot.ts` lays it out).
 */
export const CATALOG_CELL_LINE_PROP = "_cellLine";
/**
 * A Gantt's list column header (`catalogGanttListHeader`): the bottom line its label draws (the
 * DOM's `[data-gantt-list-header]` span's border) is the theme's thin border width. One token for
 * the DOM's border (its variable), the Canvas line and the room the engine keeps under the label
 * (its px now) — no width of its own.
 */
export const CATALOG_GANTT_LIST_HEADER_LINE: TokenRef = "{border.width.thin}";
/** …its px in the installed theme (the Canvas line, the engine's room). */
export const catalogGanttListHeaderLine = (): number =>
  Number(resolveToken(CATALOG_GANTT_LIST_HEADER_LINE)) || 0;
/** …and the DOM's CSS length (the theme's variable). */
export const catalogGanttListHeaderLineCss = (): string =>
  tokenToCSSVar(CATALOG_GANTT_LIST_HEADER_LINE);

/**
 * A Gantt time axis's own lines — the date grid · the today line · a tier's bottom line and its
 * ticks · a dependency link · the progress edge · an off-screen chip's border: the theme's thin
 * border width. One token for the DOM (its variable — `tableTimelineColumn.components.tsx`) and
 * the Canvas (its px now — `tableTimelineShapes.ts`): both wrote 1 (2026-12-24).
 */
export const CATALOG_GANTT_LINE: TokenRef = "{border.width.thin}";
/** …its px in the installed theme (the Canvas lines). */
export const catalogGanttLine = (): number =>
  Number(resolveToken(CATALOG_GANTT_LINE)) || 0;
/** …and the DOM's CSS length (the theme's variable). */
export const catalogGanttLineCss = (): string =>
  tokenToCSSVar(CATALOG_GANTT_LINE);

/**
 * The weight of a Gantt off-screen chip's glyph (「‹」 · 「›」): the chip is a RAC Button in the DOM
 * and takes the Button sheet's weight — the active Button rule's default size. The Canvas draws
 * the glyph at the same weight (it drew 400: 0.84 of the Preview's ink, 독립 확인 2026-12-24).
 */
export function catalogGanttOffscreenChipWeight(): number | undefined {
  const rule = activeComponentRulesTable().Button as
    | {
        defaultSize?: string;
        sizes?: Readonly<Record<string, { fontWeight?: number }>>;
      }
    | undefined;
  return rule?.sizes?.[rule.defaultSize ?? ""]?.fontWeight;
}

/**
 * The width of the row line a Table's cell carries (`CATALOG_CELL_LINE_PROP`): the Cell rule's
 * `merge-line` block's bottom width, in the active rule set — what the DOM's cell draws by that
 * block. The room a `gap` cell keeps under it and a Gantt body cell's reach into the line are
 * this width.
 */
export function catalogCellLineWidth(): number {
  type Blocks = Readonly<
    Record<
      string,
      Readonly<Record<string, { styles?: Readonly<Record<string, string>> }>>
    >
  >;
  const rule = activeComponentRulesTable().Cell as
    | { containerVariants?: Blocks; structure?: { containerVariants?: Blocks } }
    | undefined;
  const blocks = (rule?.containerVariants ??
    rule?.structure?.containerVariants)?.["merge-line"];
  const width = /^(-?\d+(?:\.\d+)?)px$/.exec(
    blocks?.clear?.styles?.["border-bottom-width"]?.trim() ?? "",
  )?.[1];
  return width === undefined ? 0 : Number(width);
}
/** A Cell its row above runs into: its content is not drawn (the box and the DOM text stay). */
export const CATALOG_CELL_MERGED_PROP = "_cellMerged";
/**
 * ADR-315 Phase 6 — a body Cell of a Table its viewers select cell ranges in: its Column's key
 * (the DOM's `data-column-key` — a range is two (row key, Column key) points, breakdown §5.6).
 */
export const CATALOG_CELL_COLUMN_PROP = "_columnKey";
/**
 * ADR-317 Phase 4 — a Table 「Edit marks」's row edit status (`CatalogBoundRow.edit` — the
 * Preview session's edits not saved yet): `new` · `dirty` on its Row record (the DOM's
 * `data-edit-status`), its changed fields (Column keys) for the column projection to mark the
 * Cells (`CATALOG_CELL_EDITED_PROP` — `data-edited`). The first data Cell says the status
 * (`CATALOG_CELL_ROW_EDIT_PROP` — a text a screen reader reads, never only a color).
 */
export const CATALOG_ROW_EDIT_PROP = "_editStatus";
export const CATALOG_ROW_EDITED_FIELDS_PROP = "_editedFields";
export const CATALOG_CELL_EDITED_PROP = "_edited";
export const CATALOG_CELL_ROW_EDIT_PROP = "_rowEdit";
/**
 * ADR-324 — a 「모아서 저장」 row's save status words (the server's values · the fields' messages):
 * on the Row record and its first data Cell (said with the status).
 */
export const CATALOG_ROW_EDIT_NOTE_PROP = "_editNote";
export const CATALOG_CELL_ROW_EDIT_NOTE_PROP = "_rowEditNote";
/** ADR-324 — the statuses a row's edit mark says (`CatalogRowEditMark`). */
export const CATALOG_ROW_EDIT_STATUSES = [
  "new",
  "dirty",
  "conflict",
  "failed",
  "pending",
  "unlinked",
] as const;
export type CatalogRowEditStatusValue =
  (typeof CATALOG_ROW_EDIT_STATUSES)[number];
export const isCatalogRowEditStatus = (
  value: unknown,
): value is CatalogRowEditStatusValue =>
  (CATALOG_ROW_EDIT_STATUSES as readonly unknown[]).includes(value);

/** A cell value as merging compares it: exact (a grouping's equality), none for an empty one. */
const mergeValue = (value: unknown): string | undefined =>
  value === undefined || value === null || value === ""
    ? undefined
    : JSON.stringify(value);

/**
 * A data row — not a group's, a detail, a placeholder, a pinned one: it runs into its neighbours
 * (a merge) and takes its turn in the stripes (`tableStripes.ts`).
 */
export const catalogDataRow = (row: CatalogBoundRow): boolean =>
  !row.placeholder && !row.group && !row.detail && !row.pinned;

/** A row shown with rows under it (an open group · tree row · detail): it ends a run. */
export const catalogRowOpened = (row: CatalogBoundRow): boolean =>
  !!row.children?.some((child) => !child.placeholder);

const MERGED = new WeakMap<
  object,
  { readonly signature: string; readonly rows: readonly CatalogBoundRow[] }
>();

/**
 * `rows` with each row's merge (`CatalogBoundRow.merge`) for the Columns `keys` name: a row and the
 * sibling after it, both data rows and the first with no rows open under it, run together in a
 * Column where they hold the same value. The list's meta (counts · totals · sort · window) stays.
 */
export function catalogMergedRows(
  rows: readonly CatalogBoundRow[],
  keys: readonly string[],
): readonly CatalogBoundRow[] {
  if (!keys.length) return rows;
  const signature = JSON.stringify(keys);
  const held = MERGED.get(rows);
  if (held?.signature === signature) return held.rows;
  const visit = (list: readonly CatalogBoundRow[]): CatalogBoundRow[] => {
    const up = list.map((): string[] => []);
    const down = list.map((): string[] => []);
    for (let index = 1; index < list.length; index += 1) {
      const above = list[index - 1]!;
      const row = list[index]!;
      if (
        !catalogDataRow(above) ||
        !catalogDataRow(row) ||
        catalogRowOpened(above)
      )
        continue;
      for (const key of keys) {
        const value = mergeValue(above.values[key]);
        if (value !== undefined && value === mergeValue(row.values[key])) {
          up[index]!.push(key);
          down[index - 1]!.push(key);
        }
      }
    }
    return list.map((row, index) => {
      const children = row.children ? visit(row.children) : undefined;
      const merge =
        up[index]!.length || down[index]!.length
          ? {
              ...(up[index]!.length ? { up: up[index]! } : {}),
              ...(down[index]!.length ? { down: down[index]! } : {}),
            }
          : undefined;
      return merge || children
        ? {
            ...row,
            ...(children ? { children } : {}),
            ...(merge ? { merge } : {}),
          }
        : row;
    });
  };
  // (`merging` — the list has merged Columns, whether or not a run is in it now: a kept row beside
  //  a row resolved again is resolved again too — `runRowsOf`.)
  const out = Object.assign(visit(rows), catalogRowListMeta(rows), {
    merging: true as const,
  });
  MERGED.set(rows, { signature, rows: out });
  return out;
}

/**
 * The rows a run draws, their merge cut at its ends (`segment` — a window, a box height or a page
 * of the rows): its first row shows its value and its last draws its line, whatever the rows
 * beyond (breakdown §5.5 — a virtual Table's window shows the value of a run it starts inside).
 * Pinned rows stand apart (no merge).
 */
export function catalogMergeEdges(
  segment: readonly CatalogBoundRow[],
): ReadonlyMap<number, CatalogBoundRow> | undefined {
  if (!segment.some((row) => row.merge)) return undefined;
  const places = segment
    .map((row, place) => (row.pinned ? -1 : place))
    .filter((place) => place >= 0);
  const first = places[0];
  const last = places.at(-1);
  const out = new Map<number, CatalogBoundRow>();
  const cut = (place: number | undefined, side: "up" | "down") => {
    if (place === undefined) return;
    const row = out.get(place) ?? segment[place]!;
    if (!row.merge?.[side]) return;
    const { [side]: _cut, ...rest } = row.merge;
    const { merge: _merge, ...base } = row;
    out.set(place, Object.keys(rest).length ? { ...base, merge: rest } : base);
  };
  cut(first, "up");
  cut(last, "down");
  return out;
}
