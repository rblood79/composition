/**
 * The cell a key goes to in a windowed Table's row that has no cells yet (`catalogWindowRowPending`):
 * from a pinned row to the row after it, from the header to the first row. RAC focuses the row itself
 * (`patches/react-aria`) and scrolls to it, the window moves over it, and once its cells are drawn the
 * focus goes on to the one in the column it came from — as from any cell to the next row's.
 *
 * A focus elsewhere ends the wait; another kind of key or a press forgets the column.
 */
const ALONG_ROWS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown"]);
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

/** Watches the Table while it is mounted; returns the release. */
export function watchCatalogTablePendingCell(table: HTMLElement): () => void {
  /** The column gone from (`aria-colindex`). */
  let column: string | null = null;
  let filling: MutationObserver | undefined;
  const stopFilling = () => {
    filling?.disconnect();
    filling = undefined;
  };
  const end = () => {
    column = null;
    stopFilling();
  };
  const goOn = (row: HTMLElement): boolean => {
    // (Not the row RAC's state has the focus on: a key is on its way to the next one.)
    if (row.tabIndex !== 0) return false;
    const cell = row.querySelector<HTMLElement>(`[aria-colindex="${column}"]`);
    // (The row's own cell — a grouped row holds its rows after them.)
    if (!cell || cell.closest('[role="row"]') !== row) return false;
    stopFilling();
    cell.focus({ preventScroll: true });
    return true;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (MODIFIERS.has(event.key)) return;
    if (!ALONG_ROWS.has(event.key)) return end();
    // (On a row: the keys go on while its cells are not there yet — the column stays. The focused
    //  element, not the event's: RAC sends a cell's arrow again from the cell's parent.)
    const cell = table.ownerDocument.activeElement?.closest("[aria-colindex]");
    if (cell && table.contains(cell))
      column = cell.getAttribute("aria-colindex");
  };
  const onFocusIn = (event: FocusEvent) => {
    // (The column stays: a key pressed before this focus may be on its way to the next row.)
    stopFilling();
    const row = event.target as HTMLElement;
    if (row.getAttribute("role") !== "row") return;
    if (column === null || goOn(row)) return;
    // (Until the focus leaves the element: the `Virtualizer` may draw the next row in it.)
    filling = new MutationObserver(() => {
      if (row.ownerDocument.activeElement === row) goOn(row);
    });
    filling.observe(row, {
      childList: true,
      subtree: true,
      attributeFilter: ["tabindex"],
    });
  };
  table.addEventListener("keydown", onKeyDown, true);
  table.addEventListener("focusin", onFocusIn, true);
  table.addEventListener("pointerdown", end, true);
  return () => {
    end();
    table.removeEventListener("keydown", onKeyDown, true);
    table.removeEventListener("focusin", onFocusIn, true);
    table.removeEventListener("pointerdown", end, true);
  };
}
