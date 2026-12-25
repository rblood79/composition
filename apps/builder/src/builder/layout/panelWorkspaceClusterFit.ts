import { uniqueId, clamp } from "./panelWorkspaceValues";
import type { PanelId } from "../panels/core/types";
import {
  MAX_PANEL_WORKSPACE_COLUMNS,
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import type {
  PanelWorkspaceClusterV4,
  PanelWorkspaceColumnV4,
  PanelWorkspaceRowV4,
} from "./panelWorkspaceLayoutV4";

/**
 * Fitting one cluster to a window: which of its panels go on in the next column
 * (`panelWorkspaceClusterRows`), and the heights and widths the window leaves them
 * (`fitClusterToSurface`). Clusters that share a line are given their rooms by
 * `panelWorkspaceClusterRooms.ts` (ADR-354).
 */

export function fitTrackSizes(
  preferred: readonly number[],
  minimums: readonly number[],
  available: number,
): number[] {
  if (preferred.length === 0) return [];
  const fitted = preferred.map((value, index) =>
    Math.max(minimums[index] ?? 1, value),
  );
  let overflow = fitted.reduce((sum, value) => sum + value, 0) - available;
  if (overflow <= 0) return fitted;

  for (let index = fitted.length - 1; index >= 0 && overflow > 0; index -= 1) {
    const minimum = minimums[index] ?? 1;
    const reducible = Math.max(0, (fitted[index] ?? 0) - minimum);
    const reduction = Math.min(reducible, overflow);
    fitted[index] = (fitted[index] ?? 0) - reduction;
    overflow -= reduction;
  }
  if (overflow <= 0) return fitted;
  // Not even the minimums fit (and no other column could take a row): every track gives up the same
  // share, so none is squeezed to nothing.
  const total = fitted.reduce((sum, value) => sum + value, 0);
  return fitted.map((value) => Math.floor((value * available) / total));
}

/** What a sum of fitted heights may be over the window's height by (floating point). */
const FIT_ROUNDING = 0.5;

/**
 * The panels of `shown` (a column's shown rows) that are the column's own: the ones not opened
 * without room (`overflows`) — or, with none of those shown, the one of the others opened first.
 * The column is theirs then, and one of them stands as its own: the rest go on beside it as they
 * did beside the panels closed (2026-12-25; before, all of them stood in it, squeezed, the next
 * column empty).
 */
export function ownPanelWorkspaceRows(
  shown: readonly PanelWorkspaceRowV4[],
): PanelWorkspaceRowV4[] {
  const own = shown.filter((row) => row.overflows === undefined);
  if (own.length > 0 || shown.length === 0) return own;
  return [
    shown.reduce((first, row) =>
      (row.overflows ?? 0) < (first.overflows ?? 0) ? row : first,
    ),
  ];
}

/** The steps of fitting a cluster's columns, and what a cluster that shares its line needs more. */
export interface PanelWorkspaceClusterRows {
  /** The two measures, by the window's own height. */
  settle(): void;
  /**
   * ADR-354 — the first measure again, by the height the cluster's line has for it: a column
   * whose panels' own heights do not fit `room` goes on with the ones opened without room in
   * the next (they stand beside before a cluster above or under it is squeezed for them).
   */
  settleWithin(room: number): void;
  /** The height the cluster's shown panels have at the heights set, as its columns stand. */
  ownHeight(): number;
  /**
   * ADR-354 — one more panel goes on in the next column: the lowest of the column whose minimums
   * stand highest, of the panels that are that column's in the arrangement, where the cluster's
   * minimum height gets lower by it. A cluster that shares the window's height with others on its
   * line may have no room for its minimums where the window alone has. Returns whether one moved.
   */
  relieve(): boolean;
  /**
   * What `relieve` would do (nothing — it has no move): how much lower the cluster's minimum
   * height gets, and whether the panels that go are ones opened without room.
   */
  relief(): { gain: number; opened: boolean } | null;
  /** The rows of each column in their order (after `settle` and every `relieve`). */
  order(): void;
  /** The height the cluster's shown panels need at their minimums, as its columns stand. */
  minimumHeight(): number;
}

/**
 * ADR-186 — a column too low for its panels continues in the next one. Two measures:
 *
 * - A column with no room for all its panels at their own heights: the ones opened without room
 *   (`overflows`) stand in the next column — all but the column's own (`ownPanelWorkspaceRows`),
 *   in the order of their rows.
 *   Which panel that is was decided when it was opened; here only whether all fit.
 * - Else rows move only when the column cannot hold even the panels' minimums (the window got
 *   lower, or both columns were taken) — the lowest that fits elsewhere first — until it can.
 *
 * Both are this window's: the arrangement keeps every panel in its own column.
 */
export function panelWorkspaceClusterRows(
  cluster: PanelWorkspaceClusterV4,
  entries: ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>,
  visibility: Partial<Record<PanelId, boolean>>,
  surfaceRect: PanelWorkspaceRect,
  usedColumnIds: Set<string>,
  // (ADR-354: the width the cluster's columns have at their minimums — the window's, less what
  //  the clusters beside it across the window need. Asked each time: those change too.)
  { widthRoom = () => surfaceRect.width }: { widthRoom?: () => number } = {},
): PanelWorkspaceClusterRows {
  const shown = (column: PanelWorkspaceColumnV4) =>
    column.rows.filter((row) => visibility[row.panelId] === true);
  /** Where each panel stands in the arrangement: its column, and its row in it. */
  const arranged = new Map<
    PanelWorkspaceRowV4,
    { column: PanelWorkspaceColumnV4; index: number }
  >();
  for (const column of cluster.columns)
    column.rows.forEach((row, index) => arranged.set(row, { column, index }));
  const minimumHeight = (rows: readonly PanelWorkspaceRowV4[]) =>
    rows.reduce(
      (sum, row) => sum + (entries.get(row.panelId)?.minHeight ?? 0),
      PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1),
    );
  const minimumWidth = (columns: readonly PanelWorkspaceRowV4[][]) => {
    const used = columns.filter((rows) => rows.length > 0);
    return used.reduce(
      (sum, rows) =>
        sum +
        Math.max(...rows.map((row) => entries.get(row.panelId)?.minWidth ?? 0)),
      PANEL_WORKSPACE_GAP * Math.max(0, used.length - 1),
    );
  };
  /** A column for `row` beside `source` — the second column opens toward the workspace's middle. */
  const beside = (
    source: PanelWorkspaceColumnV4,
    row: PanelWorkspaceRowV4,
  ): PanelWorkspaceColumnV4 => {
    const column: PanelWorkspaceColumnV4 = {
      id: uniqueId(`${cluster.id}:column:${row.panelId}`, usedColumnIds),
      width: source.width,
      rows: [],
    };
    if (cluster.placementZone.endsWith("right"))
      cluster.columns.unshift(column);
    else cluster.columns.push(column);
    return column;
  };
  const place = (
    source: PanelWorkspaceColumnV4,
    target: PanelWorkspaceColumnV4,
    row: PanelWorkspaceRowV4,
  ): void => {
    // (A column this panel is the first shown in: the width the user gave it the last time the
    //  window made it, else the one the panel is shown at — the window does not change a width,
    //  and the panel's own default is for a column it opens alone.)
    if (shown(target).length === 0)
      target.width = row.overflowWidth ?? source.width;
    source.rows.splice(source.rows.indexOf(row), 1);
    target.rows.push(row);
  };
  /** The column that takes `row` out of `source` — one whose panels with it `fit` — or none. */
  const columnFor = (
    source: PanelWorkspaceColumnV4,
    row: PanelWorkspaceRowV4,
    fit: (rows: readonly PanelWorkspaceRowV4[]) => boolean,
  ): PanelWorkspaceColumnV4 | undefined => {
    const rest = shown(source).filter((candidate) => candidate !== row);
    const others = cluster.columns.filter((column) => column !== source);
    const takes = (target: PanelWorkspaceColumnV4 | null) => {
      const rows = [...(target ? shown(target) : []), row];
      return (
        fit(rows) &&
        minimumWidth([
          rest,
          rows,
          ...others.filter((column) => column !== target).map(shown),
        ]) <= widthRoom()
      );
    };
    return (
      others.find(takes) ??
      (cluster.columns.length < MAX_PANEL_WORKSPACE_COLUMNS && takes(null)
        ? beside(source, row)
        : undefined)
    );
  };
  const move = (source: PanelWorkspaceColumnV4): boolean => {
    for (const row of shown(source).toReversed()) {
      const target = columnFor(
        source,
        row,
        (rows) => minimumHeight(rows) <= surfaceRect.height,
      );
      if (!target) continue;
      place(source, target, row);
      return true;
    }
    return false;
  };
  /** The panels' heights as the window can show them (one alone is never higher than it). */
  const ownHeight = (rows: readonly PanelWorkspaceRowV4[]) =>
    rows.reduce(
      (sum, row) =>
        sum +
        Math.min(
          Math.max(row.height, entries.get(row.panelId)?.minHeight ?? 0),
          surfaceRect.height,
        ),
      PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1),
    );
  /**
   * The panels opened without room leave a column their own heights do not all fit. (Heights the
   * window divided add up to its height but for the rounding of a sum: fitted again, such a
   * column is no higher than the window.)
   */
  const moveOpenedWithoutRoom = (
    source: PanelWorkspaceColumnV4,
    rows: readonly PanelWorkspaceRowV4[],
    high = ownHeight(rows),
    room = surfaceRect.height,
  ): void => {
    if (high <= room + FIT_ROUNDING) return;
    const own = ownPanelWorkspaceRows(rows);
    // With none of its own shown, the first opened stands as its own, the rest beside it — where
    // the column stands alone. Beside another column's panels it is as it stands: the window made
    // that column, or the arrangement was saved as shown, and its panels are not sent across (they
    // would change sides with the window's height, and a second fit would send them back).
    if (
      own.some((candidate) => candidate.overflows !== undefined) &&
      cluster.columns.some(
        (column) => column !== source && shown(column).length > 0,
      )
    )
      return;
    for (const row of rows
      .filter((candidate) => !own.includes(candidate))
      .toSorted((a, b) => (a.overflows ?? 0) - (b.overflows ?? 0))) {
      // (Where the next column has no width to stand in, the panel stays.)
      const target = columnFor(source, row, () => true);
      if (target) place(source, target, row);
    }
  };
  const settle = (): void => {
    // (Each column by the panels that stood in it: one that came from the column before is not
    //  this column's to send back — it would stand in its own again, crowded, and change sides
    //  with the window's height.)
    for (const [column, rows] of cluster.columns.map(
      (column) => [column, shown(column)] as const,
    ))
      moveOpenedWithoutRoom(column, rows);
    for (const column of [...cluster.columns])
      while (
        shown(column).length > 1 &&
        minimumHeight(shown(column)) > surfaceRect.height &&
        move(column)
      );
  };
  const settleWithin = (room: number): void => {
    // (Each column by the panels that are its own in the arrangement: one it took is not this
    //  column's to send back.)
    for (const [column, rows] of cluster.columns.map(
      (column) =>
        [
          column,
          shown(column).filter((row) => arranged.get(row)?.column === column),
        ] as const,
    ))
      if (rows.length === shown(column).length)
        moveOpenedWithoutRoom(column, rows, heightAsSet(rows), room);
  };
  /**
   * The rows' heights as they are set (one alone no higher than the window) — not raised to
   * their minimums: a line fitted already (its panels under their minimums, where not even
   * those fit) is as high as its room, and is not sent on again.
   */
  const heightAsSet = (rows: readonly PanelWorkspaceRowV4[]) =>
    rows.reduce(
      (sum, row) => sum + Math.min(row.height, surfaceRect.height),
      PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1),
    );
  const clusterOwnHeight = (): number =>
    Math.min(
      surfaceRect.height,
      Math.max(
        0,
        ...cluster.columns.map((column) => heightAsSet(shown(column))),
      ),
    );
  const clusterMinimumHeight = (): number =>
    Math.max(
      0,
      ...cluster.columns.map((column) => minimumHeight(shown(column))),
    );
  /** The next panel to go on beside (`relieve`), and how much lower the cluster's minimums get. */
  const relief = () => {
    const before = clusterMinimumHeight();
    const highest = cluster.columns.find(
      (column) => minimumHeight(shown(column)) === before,
    );
    if (!highest || shown(highest).length < 2) return null;
    const others = cluster.columns.filter((column) => column !== highest);
    const targets: (PanelWorkspaceColumnV4 | null)[] = [
      ...others,
      ...(cluster.columns.length < MAX_PANEL_WORKSPACE_COLUMNS ? [null] : []),
    ];
    // (As a lower window sends them — a panel does not change sides between the two: the
    //  column's own panels opened without room, where that window would send them
    //  (`moveOpenedWithoutRoom`) — all of them, or the first opened of them; else the lowest
    //  (`move` — a panel the column took stands under its own).)
    const arrangedHere = shown(highest).filter(
      (candidate) => arranged.get(candidate)?.column === highest,
    );
    const own = ownPanelWorkspaceRows(arrangedHere);
    const asItStands =
      own.some((candidate) => candidate.overflows !== undefined) &&
      others.some((column) => shown(column).length > 0);
    const opened = asItStands
      ? []
      : arrangedHere
          .filter((candidate) => !own.includes(candidate))
          .toSorted((a, b) => (a.overflows ?? 0) - (b.overflows ?? 0));
    for (const sent of [
      ...(opened.length > 1 ? [opened] : []),
      ...opened.map((row) => [row]),
      ...shown(highest)
        .filter((candidate) => !opened.includes(candidate))
        .toReversed()
        .map((row) => [row]),
    ]) {
      const rest = shown(highest).filter(
        (candidate) => !sent.includes(candidate),
      );
      if (rest.length === 0) continue;
      for (const target of targets) {
        const rows = [...(target ? shown(target) : []), ...sent];
        const beside = others.filter((column) => column !== target).map(shown);
        const after = Math.max(
          minimumHeight(rest),
          minimumHeight(rows),
          ...beside.map(minimumHeight),
        );
        // (Into a column the window can hold at its minimums, as `move`: one it cannot is
        //  sent on again the next time the cluster is fitted.)
        if (
          after < before &&
          minimumHeight(rows) <= surfaceRect.height &&
          minimumWidth([rest, rows, ...beside]) <= widthRoom()
        )
          return {
            sent,
            source: highest,
            target,
            gain: before - after,
            opened: opened.includes(sent[0]!),
          };
      }
    }
    return null;
  };
  const relieve = (): boolean => {
    const found = relief();
    if (!found) return false;
    const target = found.target ?? beside(found.source, found.sent[0]!);
    for (const row of found.sent) place(found.source, target, row);
    return true;
  };
  // Each column in the order of its rows, the panels it took under its own in the order of the
  // column they left — the order a higher window shows them in (2026-12-25, user decision;
  // before, in the order opened: two panels changed places with the window's height, or when
  // the panels of their column were closed).
  const order = (): void => {
    for (const column of cluster.columns) {
      const taken = (row: PanelWorkspaceRowV4) =>
        arranged.get(row)?.column !== column;
      column.rows = column.rows.toSorted(
        (a, b) =>
          Number(taken(a)) - Number(taken(b)) ||
          (arranged.get(a)?.index ?? 0) - (arranged.get(b)?.index ?? 0),
      );
    }
  };
  return {
    settle,
    settleWithin,
    ownHeight: clusterOwnHeight,
    relief: () => {
      const found = relief();
      return found ? { gain: found.gain, opened: found.opened } : null;
    },
    relieve,
    order,
    minimumHeight: clusterMinimumHeight,
  };
}

export function fitClusterToSurface(
  cluster: PanelWorkspaceClusterV4,
  entries: ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>,
  visibility: Partial<Record<PanelId, boolean>>,
  surfaceRect: PanelWorkspaceRect,
): void {
  const visibleColumnIndexes = cluster.columns.flatMap((column, columnIndex) =>
    column.rows.some((row) => visibility[row.panelId] === true)
      ? [columnIndex]
      : [],
  );
  const horizontalGap =
    PANEL_WORKSPACE_GAP * Math.max(0, visibleColumnIndexes.length - 1);
  const availableWidth = Math.max(0, surfaceRect.width - horizontalGap);
  const columnMinimums = cluster.columns.map((column) => {
    const visibleRows = column.rows.filter(
      (row) => visibility[row.panelId] === true,
    );
    const constrainingRows =
      visibleRows.length > 0 ? visibleRows : column.rows.slice(0, 1);
    const minimum = Math.max(
      0,
      ...constrainingRows.map((row) => entries.get(row.panelId)?.minWidth ?? 0),
    );
    return Math.min(minimum, surfaceRect.width);
  });
  const columnPreferred = cluster.columns.map((column, columnIndex) => {
    const visibleRows = column.rows.filter(
      (row) => visibility[row.panelId] === true,
    );
    const constrainingRows =
      visibleRows.length > 0 ? visibleRows : column.rows.slice(0, 1);
    const maximum = Math.max(
      columnMinimums[columnIndex] ?? 0,
      Math.min(
        surfaceRect.width,
        ...constrainingRows.map(
          (row) => entries.get(row.panelId)?.maxWidth ?? surfaceRect.width,
        ),
      ),
    );
    return clamp(column.width, columnMinimums[columnIndex] ?? 0, maximum);
  });
  const fittedVisibleWidths = fitTrackSizes(
    visibleColumnIndexes.map((index) => columnPreferred[index] ?? 0),
    visibleColumnIndexes.map((index) => columnMinimums[index] ?? 0),
    availableWidth,
  );

  cluster.columns.forEach((column, columnIndex) => {
    const visibleColumnIndex = visibleColumnIndexes.indexOf(columnIndex);
    column.width =
      visibleColumnIndex >= 0
        ? (fittedVisibleWidths[visibleColumnIndex] ?? 0)
        : (columnPreferred[columnIndex] ?? 0);
    const visibleRowIndexes = column.rows.flatMap((row, rowIndex) =>
      visibility[row.panelId] === true ? [rowIndex] : [],
    );
    const verticalGap =
      PANEL_WORKSPACE_GAP * Math.max(0, visibleRowIndexes.length - 1);
    const availableHeight = Math.max(0, surfaceRect.height - verticalGap);
    const minimums = column.rows.map((row) =>
      Math.min(entries.get(row.panelId)?.minHeight ?? 0, surfaceRect.height),
    );
    const preferred = column.rows.map((row, rowIndex) => {
      const minimum = minimums[rowIndex] ?? 0;
      const maximum = Math.max(minimum, surfaceRect.height);
      return clamp(row.height, minimum, maximum);
    });
    const fittedVisibleHeights = fitTrackSizes(
      visibleRowIndexes.map((index) => preferred[index] ?? 0),
      visibleRowIndexes.map((index) => minimums[index] ?? 0),
      availableHeight,
    );
    column.rows.forEach((row, rowIndex) => {
      const visibleRowIndex = visibleRowIndexes.indexOf(rowIndex);
      row.height =
        visibleRowIndex >= 0
          ? (fittedVisibleHeights[visibleRowIndex] ?? 0)
          : (preferred[rowIndex] ?? 0);
    });
  });
}
