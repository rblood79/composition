/**
 * What stands over a Table's rows while it scrolls — the sticky header, the pinned rows, the pinned
 * columns — written on the Table as `--table-cover-top` · `-bottom` · `-start` · `-end`. `Table.css`
 * gives them to the body's own rows and cells as `scroll-margin`: RAC scrolls a focused row or cell
 * to the scroll box's edge (`scrollIntoView` nearest), which is under the header (ArrowUp · Home).
 *
 * Measured when a focus comes into or moves in the Table — before RAC scrolls (the next frame) —
 * so a Table nobody moves in measures nothing.
 */
const COVERS = ["top", "bottom", "start", "end"] as const;

export function catalogTableCover(
  table: HTMLElement,
): Record<(typeof COVERS)[number], number> {
  // (A resizable Table scrolls in RAC's `ResizableTableContainer`.)
  const box =
    table.closest<HTMLElement>("[data-node-table-container]") ?? table;
  const { top, left } = box.getBoundingClientRect();
  const port = {
    top: top + box.clientTop,
    bottom: top + box.clientTop + box.clientHeight,
    left: left + box.clientLeft,
    right: left + box.clientLeft + box.clientWidth,
  };
  const cover = { top: 0, bottom: 0, start: 0, end: 0 };
  const grow = (side: keyof typeof cover, size: number) => {
    if (size > cover[side]) cover[side] = size;
  };
  // (The header's cells: in the `Virtualizer` the header's own box has no height.)
  for (const header of table.querySelectorAll<HTMLElement>(
    '[role="columnheader"]',
  )) {
    const rect = header.getBoundingClientRect();
    grow("top", rect.bottom - port.top);
    if (header.dataset.pinned === "start")
      grow("start", rect.right - port.left);
    if (header.dataset.pinned === "end") grow("end", port.right - rect.left);
  }
  for (const row of table.querySelectorAll<HTMLElement>(
    '[role="row"][data-pinned-row]',
  )) {
    const rect = row.getBoundingClientRect();
    if (row.dataset.pinnedRow === "top") grow("top", rect.bottom - port.top);
    else grow("bottom", port.bottom - rect.top);
  }
  return cover;
}

/** Keeps the Table's covers written while it is mounted; returns the release. */
export function watchCatalogTableCover(table: HTMLElement): () => void {
  const write = () => {
    const cover = catalogTableCover(table);
    for (const side of COVERS) {
      const name = `--table-cover-${side}`;
      const value = `${cover[side]}px`;
      if (table.style.getPropertyValue(name) !== value)
        table.style.setProperty(name, value);
    }
  };
  table.addEventListener("focusin", write, true);
  return () => table.removeEventListener("focusin", write, true);
}
