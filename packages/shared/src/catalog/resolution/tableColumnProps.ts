/**
 * The prop names the column projection reads — apart from `tableColumns.ts` (ADR-353 Phase 4: the
 * first load asks whether an edit touches them, the projection arrives with the data unit).
 */
/**
 * The Column props the projection reads: an edit of one changes the Table's header and rows, not
 * the Column's own record alone (`compositionRoot.touchesTableRows` — the structure path).
 */
export const CATALOG_COLUMN_PROJECTION_PROPS: ReadonlySet<string> = new Set([
  "columnKind",
  "defaultHidden",
  "defaultPinned",
  "isRowHeader",
  // (ADR-315 Phase 5 — the grouping stands its Columns first · a group row's aggregate cells.)
  "defaultGrouped",
  "aggregate",
  // (ADR-342 Decision 1 — the rows of a hierarchy its totals · aggregates read.)
  "treeTotals",
]);

/**
 * The Table switches that give each of its data Columns a menu item (breakdown §6 「Columns」 —
 * 「Reorder columns」: move left · right). An edit of one resolves its Columns again
 * (`compositionRoot`).
 */
export const CATALOG_TABLE_COLUMN_MENU_SWITCHES: readonly string[] = [
  "allowsColumnReordering",
];
