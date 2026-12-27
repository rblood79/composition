/**
 * ADR-352 Phase 3 — a Table in a 「Sync Group」: the row pointed at is told to the group's Charts, and the rows a Chart
 * points at are marked. A lazy chunk — read by a Table that names a group.
 *
 * One delegated listener on the RAC table (as `tableCellSelection.ts`), rows found by RAC's own `data-key` — never by
 * their place: a sort, a filter or a virtual row reused for another record says another key. No role · ARIA · key is
 * written. A row the Table does not show is not brought in (no page turn, no scroll).
 */
import {
  chartSyncKey,
  joinChartSync,
  sendChartSync,
  type ChartSyncActive,
  type ChartSyncScope,
} from "../../components/chart/chartSync";

const ROW = '[role="row"][data-key]';
const MARK = "data-sync-active";

export function attachCatalogTableSync(
  table: HTMLElement,
  id: string,
  scope: ChartSyncScope,
): () => void {
  if (!scope.source || !scope.keyField) return () => {};
  const source = `${scope.source}\n${scope.keyField}`;
  const key = chartSyncKey(scope, id);
  const self = {};
  let shown: ReadonlySet<string> = new Set();
  const mark = () => {
    for (const row of table.querySelectorAll<HTMLElement>(ROW)) {
      const on = shown.has(row.dataset.key ?? "");
      if (on !== row.hasAttribute(MARK)) row.toggleAttribute(MARK, on);
    }
  };
  // Virtual rows come and go (and take another record's key) while the mark stands.
  const rows = new MutationObserver(mark);
  const show = (value: ChartSyncActive | null) => {
    const next = new Set(value?.rows?.source === source ? value.rows.keys : []);
    if (next.size === 0 && shown.size === 0) return;
    shown = next;
    rows.disconnect();
    if (next.size > 0)
      rows.observe(table, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["data-key"],
      });
    mark();
  };
  const leave = joinChartSync(key, self, scope.item, (message, { item }) => {
    if (message.kind === "active")
      show(item === scope.item ? message.value : null);
  });
  let pointed: string | null = null;
  const say = (row: string | null) => {
    if (row === pointed) return;
    pointed = row;
    sendChartSync(key, self, {
      kind: "active",
      value:
        row === null ? null : { label: null, rows: { source, keys: [row] } },
    });
  };
  const rowOf = (target: EventTarget | null) =>
    target instanceof Element
      ? (target.closest<HTMLElement>(ROW)?.dataset.key ?? null)
      : null;
  const onOver = (event: PointerEvent) => {
    if (event.pointerType !== "touch") say(rowOf(event.target));
  };
  const onLeave = () => say(null);
  // (The keyboard's row — RAC moves the focus; leaving the Table clears it.)
  const onFocus = (event: FocusEvent) => say(rowOf(event.target));
  const onBlur = (event: FocusEvent) => {
    if (!table.contains(event.relatedTarget as Node | null)) say(null);
  };
  table.addEventListener("pointerover", onOver);
  table.addEventListener("pointerleave", onLeave);
  table.addEventListener("focusin", onFocus);
  table.addEventListener("focusout", onBlur);
  return () => {
    table.removeEventListener("pointerover", onOver);
    table.removeEventListener("pointerleave", onLeave);
    table.removeEventListener("focusin", onFocus);
    table.removeEventListener("focusout", onBlur);
    leave();
    show(null);
  };
}
