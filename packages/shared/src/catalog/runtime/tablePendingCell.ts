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
  /** The cell focused last: its row's key, its column, and whether the window left it. */
  let last:
    | { row: string | undefined; column: string | null; left?: boolean }
    | undefined;
  let filling: MutationObserver | undefined;
  const stopFilling = () => {
    filling?.disconnect();
    filling = undefined;
  };
  const end = () => {
    column = null;
    stopFilling();
  };
  const goOn = (row: HTMLElement) => {
    // (Not a row left since, nor one RAC's state has the focus on no more: a key is on its way to
    //  the next one.)
    if (row.ownerDocument.activeElement !== row || row.tabIndex !== 0) return;
    const cell = row.querySelector<HTMLElement>(`[aria-colindex="${column}"]`);
    // (The row's own cell — a grouped row holds its rows after them.)
    if (!cell || cell.closest('[role="row"]') !== row) return;
    stopFilling();
    cell.focus({ preventScroll: true });
  };
  /** Goes on once the focused row has the cell — until the focus leaves its element. */
  const waitIn = (row: HTMLElement) => {
    stopFilling();
    if (column === null) return;
    const watch = new MutationObserver(() => goOn(row));
    filling = watch;
    watch.observe(row, {
      childList: true,
      subtree: true,
      attributeFilter: ["tabindex"],
    });
    // (It may have it already. Not inside the row's focus event: RAC takes the focused key from it
    //  further up — after the cell's.)
    queueMicrotask(() => {
      if (filling === watch) goOn(row);
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (MODIFIERS.has(event.key)) return;
    if (!ALONG_ROWS.has(event.key)) return end();
    // (On a row: the keys go on while its cells are not there yet — the column stays. The focused
    //  element, not the event's: RAC sends a cell's arrow again from the cell's parent.)
    const at = table.ownerDocument.activeElement as HTMLElement | null;
    if (!at || !table.contains(at)) return;
    const cell = at.closest("[aria-colindex]");
    if (cell) column = cell.getAttribute("aria-colindex");
    // (The `Virtualizer` may draw the next row in this one's element: no focus event comes.)
    else if (at.getAttribute("role") === "row") {
      last = undefined;
      waitIn(at);
    }
  };
  const onFocusIn = (event: FocusEvent) => {
    // (The column stays: a key pressed before this focus may be on its way to the next row.)
    stopFilling();
    const row = event.target as HTMLElement;
    if (row.getAttribute("role") !== "row") {
      const cell = row.closest("[aria-colindex]");
      last = cell
        ? {
            row: cell.closest<HTMLElement>('[role="row"]')?.dataset.key,
            column: cell.getAttribute("aria-colindex"),
          }
        : undefined;
      return;
    }
    // (The same row: scrolled away, the window left it and RAC moved the focus from its cell to it.
    //  The next key goes on from the column — the row's own cells coming back do not take the focus.)
    if (last?.row !== undefined && last.row === row.dataset.key) {
      // (Its cell is still there: a key went from it to the row — the rows are what it goes along.)
      last.left ||= !row.querySelector(`[aria-colindex="${last.column}"]`);
      if (last.left) {
        column = last.column;
        return;
      }
    }
    last = undefined;
    waitIn(row);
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
