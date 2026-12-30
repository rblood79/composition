import { getFocusableTreeWalker } from "@react-aria/focus";

/**
 * The cell a key goes to in a windowed Table's row that has no cells yet (`catalogWindowRowPending`):
 * from a pinned row to the row after it, from the header to the first row. RAC focuses the row itself
 * (`patches/react-aria`) and scrolls to it, the window moves over it, and once its cells are drawn the
 * focus goes on to the one in the column it came from — as from any cell to the next row's.
 *
 * A key along the row (Home · End · ArrowLeft · ArrowRight) while the row stands for its cell — the
 * window left the cell, or has not reached it — waits: the row scrolls back into view, the cell takes
 * the focus and the key goes to RAC from it. RAC reads such a key on a row as the Table's first or
 * last row. Ctrl + Home · End go to that row at once, and again from its cell once it has them.
 *
 * A focus elsewhere ends the wait; another kind of key or a press forgets the column.
 */
const ALONG_ROWS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown"]);
const ALONG_ROW = new Set(["Home", "End", "ArrowLeft", "ArrowRight"]);
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);

/** Watches the Table while it is mounted; returns the release. */
export function watchCatalogTablePendingCell(table: HTMLElement): () => void {
  /** The column gone from (`aria-colindex`). */
  let column: string | null = null;
  /** The cell focused last: its row's key, its column, and whether the window left it. */
  let last:
    | { row: string | undefined; column: string | null; left?: boolean }
    | undefined;
  /** The keys that wait for the cell, in their order. */
  let held: KeyboardEvent[] = [];
  let filling: MutationObserver | undefined;
  const stopFilling = () => {
    filling?.disconnect();
    filling = undefined;
  };
  const end = () => {
    column = null;
    held = [];
    stopFilling();
  };
  /** The row's own cell in the column — a grouped row holds its rows after them. */
  const cellIn = (row: HTMLElement) => {
    const own = [
      ...row.querySelectorAll<HTMLElement>("[aria-colindex]"),
    ].filter((cell) => cell.closest('[role="row"]') === row);
    const away = (cell: HTMLElement) =>
      Math.abs(Number(cell.getAttribute("aria-colindex")) - Number(column));
    const [near] = own.sort((a, b) => away(a) - away(b));
    // (Scrolled sideways, the `Virtualizer` does not draw the column: a waiting key goes from the
    //  nearest cell.)
    return near && (held.length > 0 || away(near) === 0) ? near : undefined;
  };
  const goOn = (row: HTMLElement) => {
    // (Not a row left since, nor one RAC's state has the focus on no more: a key is on its way to
    //  the next one.)
    if (row.ownerDocument.activeElement !== row || row.tabIndex !== 0) return;
    const cell = cellIn(row);
    if (!cell) return;
    stopFilling();
    const keys = held;
    held = [];
    cell.focus({ preventScroll: true });
    if (keys.length === 0) return;
    // (RAC goes on to the cell's first control a frame later — the keys go from there.)
    (getFocusableTreeWalker(cell).nextNode() as HTMLElement | null)?.focus({
      preventScroll: true,
    });
    for (const key of keys)
      row.ownerDocument.activeElement?.dispatchEvent(
        new KeyboardEvent(key.type, key),
      );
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
    const alongRow = ALONG_ROW.has(event.key);
    if (!alongRow && !ALONG_ROWS.has(event.key)) return end();
    // (On a row: the keys go on while its cells are not there yet — the column stays. The focused
    //  element, not the event's: RAC sends a cell's arrow again from the cell's parent.)
    const at = table.ownerDocument.activeElement as HTMLElement | null;
    if (!at || !table.contains(at)) return;
    const cell = at.closest("[aria-colindex]");
    const onRow = !cell && at.getAttribute("role") === "row";
    const toEdge =
      (event.key === "Home" || event.key === "End") &&
      (event.ctrlKey || event.metaKey);
    if (
      onRow &&
      column !== null &&
      (held.length > 0 || (alongRow && !toEdge))
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      held.push(event);
      at.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      return waitIn(at);
    }
    held = [];
    if (alongRow && !toEdge) return end();
    if (cell) column = cell.getAttribute("aria-colindex");
    if (toEdge && column !== null) held = [event];
    if (cell) return;
    // (The `Virtualizer` may draw the next row in this one's element: no focus event comes.)
    if (onRow) {
      last = undefined;
      waitIn(at);
    }
  };
  const onFocusIn = (event: FocusEvent) => {
    // (The column stays: a key pressed before this focus may be on its way to the next row.)
    stopFilling();
    const row = event.target as HTMLElement;
    if (row.getAttribute("role") !== "row") {
      held = [];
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
        // (Drawn anew on its way back into view.)
        if (held.length > 0) waitIn(row);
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
