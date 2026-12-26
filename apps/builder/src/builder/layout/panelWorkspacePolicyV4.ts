import { railSideForPanel, failure } from "./panelWorkspaceRail";
import {
  boundaryReach,
  clamp,
  farthestShare,
  PANEL_WORKSPACE_ROUNDING,
} from "./panelWorkspaceValues";
import { clonePanelWorkspaceLayoutV4 } from "./clonePanelWorkspaceLayoutV4";
import type { PanelId, PanelResizeEdge } from "../panels/core/types";
import {
  MAX_PANEL_WORKSPACE_COLUMNS,
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
  type PanelWorkspaceResult,
} from "./panelWorkspaceLayoutV2";
import {
  isHeldOffMiddle,
  keepsPlaceDown,
  panelWorkspaceClusterHolds,
  panelWorkspaceLineOf as lineOfZone,
  panelWorkspaceLineRoom,
  panelWorkspaceMeets,
  panelWorkspaceOuterEdgeReach,
  shownHeightOf,
  shownWidthOf,
  panelWorkspaceWidthRoom,
  releasePlaceDown,
  savedPlace,
} from "./panelWorkspaceClusterRooms";
import {
  createDefaultPanelWorkspaceLayoutV4,
  normalizePanelWorkspaceLayoutV4,
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceClosedPlaceV4,
  type PanelWorkspaceSentBackV4,
  type PanelWorkspaceClusterV4,
  type PanelWorkspaceColumnV4,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspaceRowV4,
} from "./panelWorkspaceLayoutV4";
import { ownPanelWorkspaceRows } from "./panelWorkspaceClusterFit";

export interface PanelWorkspacePolicyResultV4 {
  layout: PanelWorkspaceLayoutV4;
}

/**
 * `fit: false` for a policy applied to the arrangement the user made (what is saved): the result
 * is that arrangement changed, not what this window shows of it.
 */
export interface PanelWorkspacePolicyOptionsV4 {
  fit?: boolean;
}

interface PanelPlacementV4 {
  clusterIndex: number;
  columnIndex: number;
  rowIndex: number;
}

function findPlacement(
  layout: PanelWorkspaceLayoutV4,
  panelId: PanelId,
): PanelPlacementV4 | null {
  for (
    let clusterIndex = 0;
    clusterIndex < layout.clusters.length;
    clusterIndex += 1
  ) {
    const cluster = layout.clusters[clusterIndex];
    if (!cluster) continue;
    for (
      let columnIndex = 0;
      columnIndex < cluster.columns.length;
      columnIndex += 1
    ) {
      const rowIndex =
        cluster.columns[columnIndex]?.rows.findIndex(
          (row) => row.panelId === panelId,
        ) ?? -1;
      if (rowIndex >= 0) return { clusterIndex, columnIndex, rowIndex };
    }
  }
  return null;
}

function rowOfPanel(
  layout: PanelWorkspaceLayoutV4,
  panelId: PanelId,
): PanelWorkspaceRowV4 | undefined {
  return layout.clusters
    .flatMap((cluster) => cluster.columns.flatMap((column) => column.rows))
    .find((row) => row.panelId === panelId);
}

function registryEntry(
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
): PanelWorkspaceRegistryEntry | null {
  return registry.find((entry) => entry.id === panelId) ?? null;
}

function visibleColumnHeight(
  layout: PanelWorkspaceLayoutV4,
  column: PanelWorkspaceColumnV4,
): number {
  const rows = column.rows.filter(
    (row) => layout.visibility[row.panelId] === true,
  );
  return (
    rows.reduce((sum, row) => sum + row.height, 0) +
    PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1)
  );
}

function normalizeResult(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  options?: PanelWorkspacePolicyOptionsV4,
): PanelWorkspaceResult<PanelWorkspacePolicyResultV4> {
  const normalized = normalizePanelWorkspaceLayoutV4(
    layout,
    registry,
    surfaceRect,
    options,
  );
  if (!normalized.ok) return normalized;
  return {
    ok: true,
    value: { layout: normalized.value },
  };
}

function isHorizontallyCenteredZone(
  placementZone: PanelWorkspaceClusterV4["placementZone"],
): boolean {
  return (
    placementZone === "top" ||
    placementZone === "center" ||
    placementZone === "bottom"
  );
}

function isVerticallyCenteredZone(
  placementZone: PanelWorkspaceClusterV4["placementZone"],
): boolean {
  return (
    placementZone === "left" ||
    placementZone === "center" ||
    placementZone === "right"
  );
}

function isRightAnchoredZone(
  placementZone: PanelWorkspaceClusterV4["placementZone"],
): boolean {
  return placementZone === "right" || placementZone.endsWith("-right");
}

function isTopAnchoredZone(
  placementZone: PanelWorkspaceClusterV4["placementZone"],
): boolean {
  return placementZone === "top" || placementZone.startsWith("top-");
}

/**
 * ADR-186 — a panel opened where its column has no room for it (at the panels' own heights) goes
 * on in the next column where that one stands lower than its own: the window squeezes the panels
 * of a column into it, and the lower column is squeezed less (2026-12-23; before, the next column
 * took it only at its own height, else it was left in its own — crowded at its minimum beside a
 * column with room). It is marked so (`overflows`), and the window shows it there while it has no
 * room for all (`panelWorkspaceClusterRows`). The arrangement keeps it in its own column — the window
 * a panel was opened in does not decide what a higher one shows (2026-12-23; before, the second
 * column was written into the arrangement, at the panel's own default width).
 *
 * The two columns are the panels of the column not marked (its own) and the ones marked (beside,
 * with the panels of the arrangement's other column) — what the arrangement's columns were.
 */
function markOverflowRow(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  cluster: PanelWorkspaceClusterV4,
  placement: PanelPlacementV4,
  surfaceRect: PanelWorkspaceRect,
): void {
  const sourceColumn = cluster.columns[placement.columnIndex];
  const row = sourceColumn?.rows[placement.rowIndex];
  if (!sourceColumn || !row) return;
  delete row.overflows;
  const isShown = (candidate: PanelWorkspaceRowV4) =>
    candidate !== row && layout.visibility[candidate.panelId] === true;
  const height = (rows: readonly PanelWorkspaceRowV4[]) =>
    rows.reduce((sum, candidate) => sum + candidate.height, 0) +
    PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1);
  // The panels the opened one joins (it is shown already). Alone, it has nothing to overflow from,
  // however low the window.
  const joined = sourceColumn.rows.filter(isShown);
  if (joined.length === 0) return;
  const besideColumns = cluster.columns
    .filter((column) => column !== sourceColumn)
    .flatMap((column) => column.rows.filter(isShown));
  const noneOwn = joined.every(
    (candidate) => candidate.overflows !== undefined,
  );
  // A window with room for all of them shows them as one column — that is the column the panel
  // is opened in: one that stood beside in a lower window is this column's now, and does not
  // leave it because another is opened. So with none of the column's own left shown: the ones
  // that stood beside are shown in it — all of them, or (no room for all) the first opened, the
  // rest beside it (`panelWorkspaceClusterRows` — where no other column shows a panel).
  const settled =
    noneOwn && height(joined) > surfaceRect.height && besideColumns.length === 0
      ? ownPanelWorkspaceRows(joined)
      : noneOwn ||
          (height(joined) <= surfaceRect.height &&
            height([...joined, row]) > surfaceRect.height)
        ? joined
        : [];
  // (Closed again, it leaves them as they stood: `putBackSentBack`.)
  const taken = makeOwn(layout, sourceColumn, settled);
  if (taken.panels.length > 0)
    row.sentBack = {
      ...taken,
      shown: shownPanelIds(layout, cluster).filter((id) => id !== row.panelId),
    };
  const own = joined.filter((candidate) => candidate.overflows === undefined);
  const beside = [
    ...besideColumns,
    ...joined.filter((candidate) => candidate.overflows !== undefined),
  ];
  if (height([...own, row]) <= surfaceRect.height) return;
  // No room: with it, the lower of the two columns is short of less — its own when they stand as
  // high. (Decided here, once: which column that is does not follow the window's height.)
  if (height(beside) >= height(own)) return;
  // (Where the next column cannot hold the minimums with it, the window would move a panel back
  //  at once, and show this one beside in a higher window only.)
  const minimums = [...beside, row].reduce(
    (sum, candidate) =>
      sum + (registryEntry(registry, candidate.panelId)?.minHeight ?? 0),
    PANEL_WORKSPACE_GAP * beside.length,
  );
  if (minimums > surfaceRect.height) return;
  // (After every panel of the cluster opened so before it — `PanelWorkspaceRowV4.overflows`.)
  row.overflows =
    1 +
    Math.max(
      0,
      ...cluster.columns.flatMap((column) =>
        column.rows.map((candidate) => candidate.overflows ?? 0),
      ),
    );
}

/**
 * ADR-212 HC2 — `snapTo` 패널을 anchor 옆 열에 붙인다. anchor 가 같은 cluster 에 보일 때만
 * 동작하고 (아니면 호출자가 일반 overflow 경로), 세로 자리가 남아 있어도 anchor 아래가 아니라
 * **옆 column** 이 우선이다 (목록 | 격자 | 필드 3열 — Widths 아트보드). column 상한이면 anchor
 * 바로 아래 행. 반환값은 "옮겼는가".
 */
function placeSnappedRow(
  layout: PanelWorkspaceLayoutV4,
  cluster: PanelWorkspaceClusterV4,
  placement: PanelPlacementV4,
  entry: PanelWorkspaceRegistryEntry,
  side: "left" | "right",
): boolean {
  if (!entry.snapTo) return false;
  const anchorPlacement = findPlacement(layout, entry.snapTo);
  if (
    !anchorPlacement ||
    layout.visibility[entry.snapTo] !== true ||
    layout.clusters[anchorPlacement.clusterIndex] !== cluster
  ) {
    return false;
  }
  const sourceColumn = cluster.columns[placement.columnIndex];
  const row = sourceColumn?.rows[placement.rowIndex];
  const anchorColumn = cluster.columns[anchorPlacement.columnIndex];
  if (!sourceColumn || !row || !anchorColumn) return false;

  // 이미 anchor 옆 column 에 혼자 있으면 (닫았다 다시 연 경우) 그대로 둔다.
  const outward = side === "left" ? 1 : -1;
  const neighbourIndex = anchorPlacement.columnIndex + outward;
  const neighbour = cluster.columns[neighbourIndex];
  if (
    neighbour === sourceColumn &&
    sourceColumn.rows.every(
      (candidate) =>
        candidate === row || layout.visibility[candidate.panelId] !== true,
    )
  ) {
    sourceColumn.width = Math.max(sourceColumn.width, entry.defaultWidth);
    return true;
  }

  sourceColumn.rows.splice(placement.rowIndex, 1);
  const anchorIndex = cluster.columns.indexOf(anchorColumn);
  const insertAt = side === "left" ? anchorIndex + 1 : anchorIndex;
  if (cluster.columns.length < MAX_PANEL_WORKSPACE_COLUMNS) {
    cluster.columns.splice(insertAt, 0, {
      id: `${cluster.id}:column:${row.panelId}`,
      width: entry.defaultWidth,
      rows: [row],
    });
    return true;
  }
  const anchorRowIndex = anchorColumn.rows.findIndex(
    (candidate) => candidate.panelId === entry.snapTo,
  );
  anchorColumn.rows.splice(anchorRowIndex + 1, 0, row);
  return true;
}

/** A column as the window shows it: its fitted width, the shown panels at their fitted heights. */
interface ShownColumn {
  width: number;
  rows: PanelWorkspaceRowV4[];
}

/** A cluster's columns as the window shows them. */
function shownColumnsOf(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  clusterId: string,
  surfaceRect: PanelWorkspaceRect,
): ShownColumn[] {
  const fitted = normalizePanelWorkspaceLayoutV4(layout, registry, surfaceRect);
  if (!fitted.ok) return [];
  const { visibility, clusters } = fitted.value;
  return (clusters.find((cluster) => cluster.id === clusterId)?.columns ?? [])
    .map((column) => ({
      width: column.width,
      rows: column.rows.filter((row) => visibility[row.panelId]),
    }))
    .filter((column) => column.rows.length > 0);
}

/**
 * A panel closed left room in a column (or a column, where it stood alone) while the panels of
 * the other one are squeezed: those of them that fit the room at their own heights stand there
 * (2026-12-25, user decision; before, the panels left never changed columns — one column
 * squeezed beside room for its panels). Decided here, once, like the column a panel is opened
 * in: by its mark (`overflows`), set or taken away. Only a move the window then shows so is
 * made, and one that changes nothing else — the panel at its own height in that column, every
 * other panel in the column it stands in, as wide as it was (a column is no wider than its
 * narrowest panel allows), none squeezed more. Returns the panels moved, each with the mark it
 * had (`closedHere.moved`).
 */
function fillRoomLeftByClosing(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  cluster: PanelWorkspaceClusterV4,
  closedPanelId: PanelId,
  shownBefore: readonly ShownColumn[],
  surfaceRect: PanelWorkspaceRect,
): NonNullable<PanelWorkspaceClosedPlaceV4["moved"]> {
  const moved: NonNullable<PanelWorkspaceClosedPlaceV4["moved"]> = [];
  const rowsBy = (given: PanelWorkspaceLayoutV4) =>
    given.clusters
      .find((candidate) => candidate.id === cluster.id)
      ?.columns.map((column) => column.rows) ?? [];
  const rowsOf = (given: PanelWorkspaceLayoutV4) => rowsBy(given).flat();
  const toggle = (given: PanelWorkspaceLayoutV4, panelId: PanelId) => {
    const rows = rowsOf(given);
    const row = rows.find((candidate) => candidate.panelId === panelId);
    if (!row) return;
    if (row.overflows !== undefined) delete row.overflows;
    else
      row.overflows =
        1 + Math.max(0, ...rows.map((candidate) => candidate.overflows ?? 0));
  };
  const ownHeight = (panelId: PanelId) =>
    Math.min(
      rowsOf(layout).find((row) => row.panelId === panelId)?.height ?? 0,
      surfaceRect.height,
    );
  const ids = (column: ShownColumn) =>
    JSON.stringify(column.rows.map((row) => row.panelId).toSorted());
  const squeezed = (column: ShownColumn) =>
    column.rows.filter((row) => row.height < ownHeight(row.panelId) - 0.5);
  // (It stood alone in a column: that column is the room it left.)
  const leftColumn = shownBefore.some(
    ({ rows }) => rows.length === 1 && rows[0]!.panelId === closedPanelId,
  );
  for (let count = rowsOf(layout).length; count > 0; count--) {
    const shown = shownColumnsOf(layout, registry, cluster.id, surfaceRect);
    const crowded = shown.filter((column) => squeezed(column).length > 0);
    if (crowded.length !== 1) break;
    const from = crowded[0]!;
    const into =
      shown.find((column) => column !== from) ??
      (shown.length === 1 && leftColumn && moved.length === 0
        ? { width: 0, rows: [] }
        : null);
    if (!into) break;
    const room =
      surfaceRect.height -
      into.rows.reduce((sum, row) => sum + row.height, 0) -
      PANEL_WORKSPACE_GAP * into.rows.length;
    // (The squeezed ones first: they are the ones the room is for.)
    const taken = [
      ...squeezed(from),
      ...from.rows.filter((row) => !squeezed(from).includes(row)),
    ].find(({ panelId }) => {
      if (ownHeight(panelId) > room + 0.5) return false;
      const trial = clonePanelWorkspaceLayoutV4(layout);
      toggle(trial, panelId);
      const after = shownColumnsOf(trial, registry, cluster.id, surfaceRect);
      const there = after.find((column) =>
        column.rows.some((row) => row.panelId === panelId),
      );
      const rest = after.find((column) => column !== there);
      if (after.length !== 2 || !there || !rest) return false;
      // (Not one that leaves panels of both of the arrangement's columns marked: each marked
      //  towards the other, the window's height would decide the sides they stand on.)
      const marked = rowsBy(trial).filter((rows) =>
        rows.some(
          (row) =>
            trial.visibility[row.panelId] === true &&
            row.overflows !== undefined,
        ),
      );
      if (marked.length > 1) return false;
      const heightIn = (column: ShownColumn, id: PanelId) =>
        column.rows.find((row) => row.panelId === id)?.height ?? 0;
      return (
        ids(there) ===
          ids({ width: 0, rows: [...into.rows, { panelId, height: 0 }] }) &&
        ids(rest) ===
          ids({
            width: 0,
            rows: from.rows.filter((row) => row.panelId !== panelId),
          }) &&
        heightIn(there, panelId) >= ownHeight(panelId) - 0.5 &&
        into.rows.every(
          (row) => heightIn(there, row.panelId) >= row.height - 0.5,
        ) &&
        (into.rows.length === 0 || Math.abs(there.width - into.width) <= 0.5) &&
        Math.abs(rest.width - from.width) <= 0.5
      );
    });
    if (!taken) break;
    const row = rowsOf(layout).find(
      (candidate) => candidate.panelId === taken.panelId,
    );
    moved.push({
      panelId: taken.panelId,
      ...(row?.overflows !== undefined ? { overflows: row.overflows } : {}),
    });
    toggle(layout, taken.panelId);
    // (Another hidden panel's place is with it as it stood — `markOverflowRow`.)
    for (const hidden of rowsOf(layout))
      if (
        hidden.panelId !== closedPanelId &&
        layout.visibility[hidden.panelId] !== true &&
        hidden.closedHere?.with.includes(taken.panelId)
      )
        delete hidden.closedHere;
  }
  return moved;
}

/** How far the window leaves a cluster's shown panels short of their own heights, in all. */
function shortOfOwnHeights(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  clusterId: string,
  surfaceRect: PanelWorkspaceRect,
): number {
  const own = new Map(
    (
      layout.clusters.find((cluster) => cluster.id === clusterId)?.columns ?? []
    ).flatMap((column) =>
      column.rows.map(
        (row) =>
          [row.panelId, Math.min(row.height, surfaceRect.height)] as const,
      ),
    ),
  );
  return shownColumnsOf(layout, registry, clusterId, surfaceRect)
    .flatMap((column) => column.rows)
    .reduce(
      (sum, row) => sum + Math.max(0, (own.get(row.panelId) ?? 0) - row.height),
      0,
    );
}

/**
 * `layout` with the place let go that a cluster in the middle of `cluster`'s line keeps
 * (`originOffset`, down the line) — `null` where none keeps one.
 */
function withoutPlaceOnLine(
  layout: PanelWorkspaceLayoutV4,
  cluster: PanelWorkspaceClusterV4,
): PanelWorkspaceLayoutV4 | null {
  const released = clonePanelWorkspaceLayoutV4(layout);
  const kept = released.clusters.find(
    (other) =>
      lineOfZone(other.placementZone) === lineOfZone(cluster.placementZone) &&
      keepsPlaceDown(other),
  );
  if (!kept) return null;
  releasePlaceDown(kept);
  return released;
}

/** How far the window leaves the panels of `cluster`'s line short of their own heights. */
function shortOnLine(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  cluster: PanelWorkspaceClusterV4,
  surfaceRect: PanelWorkspaceRect,
): number {
  return layout.clusters
    .filter(
      (other) =>
        lineOfZone(other.placementZone) === lineOfZone(cluster.placementZone),
    )
    .reduce(
      (sum, other) =>
        sum + shortOfOwnHeights(layout, registry, other.id, surfaceRect),
      0,
    );
}

/**
 * Shows a hidden panel: at the place it was closed at (`closedHere` — same row, alone the column's
 * width of then, the panels that took its room where they stood), or as any other panel is opened
 * — under the shown ones of its rail's zone, or in the next column when the column has no room
 * (ADR-186).
 */
function showPanelWorkspacePanel(
  next: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  placement: PanelPlacementV4,
  surfaceRect: PanelWorkspaceRect,
  atItsPlace: boolean,
  room: number,
): void {
  const cluster = next.clusters[placement.clusterIndex];
  const column = cluster?.columns[placement.columnIndex];
  const ownRow = column?.rows[placement.rowIndex];
  if (!cluster || !column || !ownRow) return;
  const panelId = ownRow.panelId;
  const entry = registryEntry(registry, panelId);
  const closed = ownRow.closedHere;
  if (atItsPlace && closed) {
    const beside = column.rows.some(
      (row) => row !== ownRow && next.visibility[row.panelId] === true,
    );
    if (!beside) column.width = closed.width;
    // The panels that took the room it left stand as before it was closed — ones closed since
    // too, when they are opened. (Closed again, it leaves them as they are now:
    // `putBackSentBack`.)
    delete ownRow.closedHere;
    const taken: TakenAwayV4 = { panels: [], places: [] };
    for (const item of closed.moved ?? []) {
      const stands = cluster.columns.find((candidate) =>
        candidate.rows.some((row) => row.panelId === item.panelId),
      );
      const row = stands?.rows.find(
        (candidate) => candidate.panelId === item.panelId,
      );
      if (!stands || !row) continue;
      if (item.overflows !== undefined) {
        if (row.overflows === undefined)
          taken.panels.push({ panelId: row.panelId });
        row.overflows = item.overflows;
        continue;
      }
      // (It is back as it stood with this panel: so are the places of the panels closed since
      //  that stood with both — its own too, closed since beside those alone. Where it left its
      //  column to take the room this one left, every place is of the time it stood here.)
      const stood = (id: PanelId) => closed.shown?.includes(id) === true;
      const { panels, places } = makeOwn(
        next,
        stands,
        [row],
        (hidden, place) =>
          !closed.undid ||
          (stood(hidden) &&
            (hidden !== row.panelId || place.with.every(stood))),
      );
      taken.panels.push(...panels);
      taken.places.push(...places);
    }
    if (taken.panels.length > 0)
      ownRow.sentBack = { ...taken, shown: shownPanelIds(next, cluster) };
    // The hidden panels it stood with stand with it again when they are opened.
    for (const row of column.rows) {
      if (
        row.closedHere &&
        closed.with.includes(row.panelId) &&
        !row.closedHere.with.includes(panelId)
      )
        row.closedHere = {
          ...row.closedHere,
          with: [...row.closedHere.with, panelId],
        };
    }
    next.visibility[panelId] = true;
  } else {
    const columnHasVisiblePanel = column.rows.some(
      (row) => next.visibility[row.panelId] === true,
    );
    if (entry && !columnHasVisiblePanel) column.width = entry.defaultWidth;
    next.visibility[panelId] = true;
    const side = railSideForPanel(next, panelId);
    const snapped =
      entry !== null &&
      (side === "left" || side === "right") &&
      placeSnappedRow(next, cluster, placement, entry, side);
    if (!snapped) {
      // In whatever zone its cluster stands (2026-12-26; before, only in its rail's own zone —
      // a hidden panel that a drop left in another zone's cluster was opened squeezed into the
      // column, beside room). ADR-354 — "no room" is by the height the cluster's line has for
      // it: a panel opened stands beside before the clusters above or under its own are
      // squeezed for it.
      markOverflowRow(next, registry, cluster, placement, {
        width: surfaceRect.width,
        height: room,
      });
    }
  }
  next.clusterFocusOrder = [
    ...next.clusterFocusOrder.filter((clusterId) => clusterId !== cluster.id),
    cluster.id,
  ];
}

/**
 * Closes a shown panel in `next` (which is changed). `keepsRecords`: the panels opened since are
 * left what they need for their own closing (`passSentBackOn`).
 */
function closePanelWorkspacePanel(
  next: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  surfaceRect: PanelWorkspaceRect,
  keepsRecords = true,
): void {
  const placement = findPlacement(next, panelId);
  const cluster = placement && next.clusters[placement.clusterIndex];
  const column = cluster?.columns[placement!.columnIndex];
  const ownRow = column?.rows[placement!.rowIndex];
  if (!cluster || !column || !ownRow) return;
  const beside = column.rows.filter(
    (row) => row !== ownRow && next.visibility[row.panelId] === true,
  );
  const shownBefore = shownColumnsOf(next, registry, cluster.id, surfaceRect);
  const opened = ownRow.sentBack;
  const since = opened ? openedSince(next, cluster, panelId, opened) : [];
  const open = keepsRecords ? clonePanelWorkspaceLayoutV4(next) : null;
  next.visibility[panelId] = false;
  ownRow.closedHere = {
    width: column.width,
    with: beside.map((row) => row.panelId),
  };
  // (The panels its opening sent back stand beside again — closing it undoes that; else
  //  the ones the room it leaves is for: not where they stand as short as before it was
  //  opened — the user left them so, and opened and closed again it moves none of them.)
  const back = putBackSentBack(next, cluster, ownRow);
  const asBefore =
    opened?.short !== undefined &&
    sameIds(
      [...opened.shown, ...since.map((row) => row.panelId)],
      shownPanelIds(next, cluster),
    ) &&
    shortOfOwnHeights(next, registry, cluster.id, surfaceRect) <=
      opened.short + PANEL_WORKSPACE_ROUNDING;
  const moved =
    back.length > 0
      ? back
      : asBefore
        ? []
        : fillRoomLeftByClosing(
            next,
            registry,
            cluster,
            panelId,
            shownBefore,
            surfaceRect,
          );
  if (opened && open)
    passSentBackOn(opened, panelId, moved, since, (later) =>
      shortWithoutOpening(open, registry, panelId, later, surfaceRect),
    );
  // (The ones moved into its room stood otherwise when a panel was opened before it, too.)
  if (open && back.length === 0 && moved.length > 0)
    for (const row of cluster.columns.flatMap((given) => given.rows))
      if (
        row.sentBack &&
        next.visibility[row.panelId] === true &&
        !since.includes(row) &&
        !row.sentBack.shown.includes(panelId)
      )
        row.sentBack.panels = firstOf(row.sentBack.panels, moved).filter(
          (item) => item.panelId !== row.panelId,
        );
  if (moved.length > 0) ownRow.closedHere.moved = moved;
  if (back.length > 0) ownRow.closedHere.undid = true;
  ownRow.closedHere.shown = shownPanelIds(next, cluster);
}

/** `earlier` and the ones of `later` for other panels. */
const firstOf = <Item extends { panelId: PanelId }>(
  earlier: readonly Item[] = [],
  later: readonly Item[] = [],
): Item[] => [
  ...earlier,
  ...later.filter(
    (item) => !earlier.some((other) => other.panelId === item.panelId),
  ),
];

/**
 * How short of their heights the cluster's panels would stand with `panelId` closed in `open`
 * had `later` — and what was opened since — not been: those closed first, the last opened
 * before the others.
 */
function shortWithoutOpening(
  open: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  later: PanelWorkspaceSentBackV4,
  surfaceRect: PanelWorkspaceRect,
): number {
  const given = clonePanelWorkspaceLayoutV4(open);
  const cluster = given.clusters[findPlacement(given, panelId)!.clusterIndex]!;
  const close = (id: PanelId) =>
    closePanelWorkspacePanel(given, registry, id, surfaceRect, false);
  let rows = cluster.columns
    .flatMap((column) => column.rows)
    .filter(
      (row) =>
        given.visibility[row.panelId] === true &&
        row.panelId !== panelId &&
        !later.shown.includes(row.panelId),
    );
  while (rows.length > 0) {
    const last =
      rows.find(
        (row) =>
          !rows.some((other) => other.sentBack?.shown.includes(row.panelId)),
      ) ?? rows[0]!;
    close(last.panelId);
    rows = rows.filter((row) => row !== last);
  }
  close(panelId);
  return shortOfOwnHeights(given, registry, cluster.id, surfaceRect);
}

/**
 * Toggles a panel. Closed, it keeps its place (`closedHere`), and opened again beside the panels it
 * stood with it is shown there — same row, and alone the column's width of then. Any other opening
 * (a panel never opened at its place, or one that now meets others) stacks it under the shown ones
 * of its rail's zone, or in the next column when the column has no room (ADR-186).
 */
export function activatePanelWorkspacePanelV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  surfaceRect: PanelWorkspaceRect,
  options?: PanelWorkspacePolicyOptionsV4,
): PanelWorkspaceResult<PanelWorkspacePolicyResultV4> {
  if (!registryEntry(registry, panelId)) {
    return failure(`Unknown panel "${panelId}"`);
  }
  const normalized = normalizePanelWorkspaceLayoutV4(
    layout,
    registry,
    surfaceRect,
    options,
  );
  if (!normalized.ok) return normalized;
  const next = clonePanelWorkspaceLayoutV4(normalized.value);
  const placement = findPlacement(next, panelId);
  if (!placement) return failure(`Panel "${panelId}" has no placement`);
  const cluster = next.clusters[placement.clusterIndex];
  if (!cluster) return failure(`Panel "${panelId}" placement is invalid`);

  if (next.visibility[panelId] === true) {
    closePanelWorkspacePanel(next, registry, panelId, surfaceRect);
    return normalizeResult(next, registry, surfaceRect, options);
  }

  // (ADR-354, user decision 2026-12-25: a place kept on the line is let go — as a zone drop lets
  //  one go — where opening the panel leaves the line's panels shorter of their heights, and
  //  less so without the place. Judged by opening it both ways.)
  const open = (given: PanelWorkspaceLayoutV4) =>
    openPanelWorkspacePanel(given, registry, panelId, placement, surfaceRect);
  const short = (given: PanelWorkspaceLayoutV4) =>
    shortOnLine(given, registry, cluster, surfaceRect);
  const shownThen = shownPanelIds(next, cluster);
  const shortThen = shortOfOwnHeights(next, registry, cluster.id, surfaceRect);
  const released = withoutPlaceOnLine(next, cluster);
  const shortBefore = released ? short(next) : 0;
  let opened = open(next);
  // (Short before the panel was opened is not the panel's doing: the place stays.)
  if (released && short(opened) > shortBefore + PANEL_WORKSPACE_ROUNDING) {
    const other = open(released);
    if (short(other) < short(opened) - PANEL_WORKSPACE_ROUNDING) opened = other;
  }
  // (What the cluster was before: closed again, the panel leaves it so.)
  const row = rowOfPanel(opened, panelId);
  if (row)
    row.sentBack = {
      panels: [],
      ...row.sentBack,
      short: shortThen,
      shown: shownThen,
    };
  return normalizeResult(opened, registry, surfaceRect, options);
}

/**
 * `layout` with the panels shown in the column at `placement` for want of room in their own (the
 * ones marked in the cluster's other columns) back in their own (`makeOwn`). Nothing where there
 * are none.
 */
function withVisitorsHome(
  layout: PanelWorkspaceLayoutV4,
  placement: PanelPlacementV4,
): {
  home: PanelWorkspaceLayoutV4;
  taken: TakenAwayV4;
} | null {
  const home = clonePanelWorkspaceLayoutV4(layout);
  const cluster = home.clusters[placement.clusterIndex];
  const column = cluster?.columns[placement.columnIndex];
  if (!cluster || !column) return null;
  const all = cluster.columns
    .filter((other) => other !== column)
    .map((other) =>
      makeOwn(
        home,
        other,
        other.rows.filter((row) => home.visibility[row.panelId] === true),
      ),
    );
  const taken = {
    panels: all.flatMap(({ panels }) => panels),
    places: all.flatMap(({ places }) => places),
  };
  return taken.panels.length > 0 ? { home, taken } : null;
}

/** What an opening takes away, making marked panels their column's own (`sentBack`). */
type TakenAwayV4 = Required<
  Pick<PanelWorkspaceSentBackV4, "panels" | "places">
>;

/**
 * Makes `rows` of `column` its own: their marks (`overflows`) taken away, and the places of the
 * hidden panels closed beside them (`closedHere`) but the ones it `keeps`. Such a place is with
 * them as they stood, beside it: opened there again the panel would be squeezed in with them, the
 * next column empty. It is opened as any other panel.
 */
function makeOwn(
  layout: PanelWorkspaceLayoutV4,
  column: PanelWorkspaceColumnV4,
  rows: readonly PanelWorkspaceRowV4[],
  keeps: (
    hidden: PanelId,
    place: PanelWorkspaceClosedPlaceV4,
  ) => boolean = () => false,
): TakenAwayV4 {
  const panels = rows.flatMap((row) => {
    const { panelId, overflows } = row;
    if (overflows === undefined) return [];
    delete row.overflows;
    return [{ panelId, overflows }];
  });
  const places = column.rows.flatMap((hidden) => {
    const { panelId, closedHere } = hidden;
    if (
      !closedHere ||
      keeps(panelId, closedHere) ||
      layout.visibility[panelId] === true ||
      !panels.some(
        (item) =>
          item.panelId === panelId || closedHere.with.includes(item.panelId),
      )
    )
      return [];
    delete hidden.closedHere;
    return [{ panelId, closedHere }];
  });
  return { panels, places };
}

/**
 * What the opening of `row` (now closed) took away is put back (`sentBack`), where the cluster
 * shows what it showed then: the panels it made their column's own are marked as they were, and
 * the hidden panels closed beside them have their places again — and the ones it marked are not.
 * Returns the panels as `fillRoomLeftByClosing` does the ones it moves — each as it was while
 * the panel was shown: opened here again, they stand so once more.
 */
function putBackSentBack(
  layout: PanelWorkspaceLayoutV4,
  cluster: PanelWorkspaceClusterV4,
  row: PanelWorkspaceRowV4,
): NonNullable<PanelWorkspaceClosedPlaceV4["moved"]> {
  const sent = row.sentBack;
  delete row.sentBack;
  if (!sent || !sameIds(sent.shown, shownPanelIds(layout, cluster))) return [];
  const rows = cluster.columns.flatMap((column) => column.rows);
  const back: { row: PanelWorkspaceRowV4; overflows?: number }[] = [];
  const mark = (given: PanelWorkspaceRowV4, overflows?: number) => {
    if (overflows === undefined) delete given.overflows;
    else given.overflows = overflows;
  };
  for (const item of sent.panels) {
    const other = rows.find((candidate) => candidate.panelId === item.panelId);
    // (One closed while `row` was shown was opened since: it is as it was closed then.)
    if (
      !other ||
      (other.overflows === undefined) === (item.overflows === undefined) ||
      other.closedHere?.shown?.includes(row.panelId)
    )
      continue;
    back.push({ row: other, overflows: other.overflows });
    mark(other, item.overflows);
  }
  // (Not where two columns would then send panels into each other.)
  if (sendsAcrossBothWays(layout, cluster)) {
    for (const other of back) mark(other.row, other.overflows);
    return [];
  }
  // (One opened and closed since has a place of its own.)
  if (back.length > 0)
    for (const { panelId, closedHere } of sent.places ?? []) {
      const hidden = rows.find((candidate) => candidate.panelId === panelId);
      if (hidden && layout.visibility[panelId] !== true)
        hidden.closedHere ??= closedHere;
    }
  return back.map(({ row: { panelId }, overflows }) => ({
    panelId,
    ...(overflows !== undefined ? { overflows } : {}),
  }));
}

/**
 * The panels `cluster` shows that were opened since `panelId` was: while the cluster showed it
 * (their `sentBack`), and not shown yet when it was opened (`sent` — its own).
 */
function openedSince(
  layout: PanelWorkspaceLayoutV4,
  cluster: PanelWorkspaceClusterV4,
  panelId: PanelId,
  sent: PanelWorkspaceSentBackV4,
): PanelWorkspaceRowV4[] {
  return cluster.columns.flatMap((column) =>
    column.rows.filter(
      (row) =>
        layout.visibility[row.panelId] === true &&
        row.sentBack?.shown.includes(panelId) === true &&
        !sent.shown.includes(row.panelId),
    ),
  );
}

/**
 * `panelId` is closed before the panels opened `since` it: what its opening took away (`sent`),
 * and what its closing moved into the room it left (`moved`), is theirs to put back — the next
 * one's, opened where the cluster showed `panelId` and what it showed before. Opened one after the other, the panels may be closed in any order: with the
 * last of them the cluster is as it was before the first (2026-12-26; before, only the last
 * opened closed first left it so).
 */
function passSentBackOn(
  sent: PanelWorkspaceSentBackV4,
  panelId: PanelId,
  moved: NonNullable<PanelWorkspaceClosedPlaceV4["moved"]>,
  since: readonly PanelWorkspaceRowV4[],
  shortWithout: (later: PanelWorkspaceSentBackV4) => number,
): void {
  for (const row of since) {
    const own = row.sentBack!;
    const shown = own.shown.filter((id) => id !== panelId);
    if (!sameIds(shown, sent.shown)) {
      // (How short they were then was with `panelId` shown: now it is as with it closed and this
      //  one not opened — the room `panelId` leaves is filled at the latest when this one is
      //  closed.)
      if (sent.shown.every((id) => shown.includes(id)))
        row.sentBack = { ...own, short: shortWithout(own), shown };
      continue;
    }
    // (Of a panel both took something from, what it had before the first.)
    row.sentBack = {
      // (Not of the panel itself: closed, it keeps the mark it stood with.)
      panels: firstOf(firstOf(sent.panels, own.panels), moved).filter(
        (item) => item.panelId !== row.panelId,
      ),
      places: firstOf(sent.places, own.places),
      ...(sent.short !== undefined ? { short: sent.short } : {}),
      shown,
    };
  }
}

/**
 * Opens the hidden panel at `placement` in `next` (which may be changed), and returns the
 * arrangement it is opened as.
 *
 * Its column may show panels of the cluster's other column (marked — they stand in it while
 * their own has no room, and a panel closed left this one room for them). They go back to their
 * own where the panel opened is sent on beside itself and both columns would send panels into
 * each other — the sides following the window's height — or where the cluster's panels are
 * then short of less (2026-12-26; before,
 * the owner of the column came back to it squeezed in with them, beside room in the other).
 * The panel keeps which they were (`sentBack`): closed again, it leaves them the room.
 * Not where the cluster shows what it showed when the panel was closed: it is opened as it was.
 *
 * A hidden panel keeps its mark (`overflows`). Where panels of another column were marked since,
 * opening it marked may leave two columns sending panels into each other: its mark is of an
 * arrangement that is gone then, and so is the place it was closed at — it is opened as any
 * other panel (2026-12-26; before, it stood marked towards the column whose panels were marked
 * towards its own, the sides following the window's height).
 */
function openPanelWorkspacePanel(
  next: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  placement: PanelPlacementV4,
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceLayoutV4 {
  const closedAt = next.clusters[placement.clusterIndex];
  const closed =
    closedAt?.columns[placement.columnIndex]?.rows[placement.rowIndex]
      ?.closedHere;
  // (The cluster shows what it showed when the panel was closed: it is opened as it was closed —
  //  closed and opened again, nothing else moves. User decision 2026-12-25.)
  const asClosed =
    closedAt !== undefined &&
    closed?.shown !== undefined &&
    sameIds(closed.shown, shownPanelIds(next, closedAt));
  const rowIn = (given: PanelWorkspaceLayoutV4) =>
    given.clusters[placement.clusterIndex]?.columns
      .flatMap((column) => column.rows)
      .find((row) => row.panelId === panelId);
  /** Opened so, the panel is sent on beside and two columns send panels into each other. */
  const crosses = (given: PanelWorkspaceLayoutV4) => {
    const shownIn = given.clusters[placement.clusterIndex];
    return (
      shownIn !== undefined &&
      rowIn(given)?.overflows !== undefined &&
      sendsAcrossBothWays(given, shownIn)
    );
  };
  // (The mark a hidden panel kept: with a panel of another column marked since, it may be of an
  //  arrangement that is gone — judged below, by opening it.)
  const unmarked =
    !asClosed && rowIn(next)?.overflows !== undefined
      ? clonePanelWorkspaceLayoutV4(next)
      : null;
  const visitors = asClosed ? null : withVisitorsHome(next, placement);
  const others = closedAt ? shownPanelIds(next, closedAt) : [];
  const stay = openPanelWhereItStands(
    next,
    registry,
    panelId,
    placement,
    surfaceRect,
  );
  if (unmarked && crosses(stay)) {
    // Each would stand in the other's column: the hidden panel's mark is no longer so, nor the
    // place it was closed at — it is opened as any other panel.
    const row = rowIn(unmarked)!;
    delete row.overflows;
    delete row.closedHere;
    return openPanelWorkspacePanel(
      unmarked,
      registry,
      panelId,
      placement,
      surfaceRect,
    );
  }
  if (!visitors) return stay;
  const back = openPanelWhereItStands(
    visitors.home,
    registry,
    panelId,
    placement,
    surfaceRect,
  );
  const cluster = stay.clusters[placement.clusterIndex]!;
  const short = (given: PanelWorkspaceLayoutV4) =>
    shortOfOwnHeights(given, registry, cluster.id, surfaceRect);
  if (!crosses(stay) && !(short(back) < short(stay) - PANEL_WORKSPACE_ROUNDING))
    return stay;
  // (Closed again, it leaves them the room: `putBackSentBack`.)
  const opened = rowIn(back);
  if (opened)
    opened.sentBack = {
      panels: [...visitors.taken.panels, ...(opened.sentBack?.panels ?? [])],
      places: [...visitors.taken.places, ...(opened.sentBack?.places ?? [])],
      shown: others,
    };
  return back;
}

/** The panels `cluster` shows, in the arrangement's order. */
function shownPanelIds(
  layout: PanelWorkspaceLayoutV4,
  cluster: PanelWorkspaceClusterV4,
): PanelId[] {
  return cluster.columns.flatMap((column) =>
    column.rows
      .filter((row) => layout.visibility[row.panelId] === true)
      .map((row) => row.panelId),
  );
}

function sameIds(a: readonly PanelId[], b: readonly PanelId[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

/**
 * Whether two of `cluster`'s columns each send panels on beside: a column does while it shows
 * panels of its own and ones opened without room (`overflows` — `panelWorkspaceClusterRows`).
 * Two such columns send theirs into each other, by the window's height.
 */
function sendsAcrossBothWays(
  layout: PanelWorkspaceLayoutV4,
  cluster: PanelWorkspaceClusterV4,
): boolean {
  const sending = cluster.columns.filter((column) => {
    const shown = column.rows.filter(
      (row) => layout.visibility[row.panelId] === true,
    );
    return (
      shown.some((row) => row.overflows !== undefined) &&
      shown.some((row) => row.overflows === undefined)
    );
  });
  return sending.length > 1;
}

function openPanelWhereItStands(
  next: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  placement: PanelPlacementV4,
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceLayoutV4 {
  const cluster = next.clusters[placement.clusterIndex]!;
  const column = cluster.columns[placement.columnIndex];
  const ownRow = column?.rows[placement.rowIndex];
  const beside = (column?.rows ?? []).filter(
    (row) => row !== ownRow && next.visibility[row.panelId] === true,
  );
  const entry = registryEntry(registry, panelId);
  const closed = ownRow?.closedHere;
  // (What the window has for the cluster as it shows the layout now — before the panel is.)
  const shownNow = normalizePanelWorkspaceLayoutV4(next, registry, surfaceRect);
  const room = shownNow.ok
    ? panelWorkspaceLineRoom(shownNow.value, cluster.id, surfaceRect)
    : surfaceRect.height;
  if (
    !closed ||
    entry?.snapTo ||
    !beside.every((row) => closed.with.includes(row.panelId))
  ) {
    showPanelWorkspacePanel(
      next,
      registry,
      placement,
      surfaceRect,
      false,
      room,
    );
    return next;
  }
  // Panels took the room it left (`closedHere.moved`), and the cluster shows one it did not show
  // then: put back, they may be squeezed in with it beside room — the arrangement they stood in
  // is not this one. It is opened whichever way leaves the panels short of less, at its place
  // or as any other panel (2026-12-25; before, always at its place).
  const metAnother =
    closed.moved !== undefined &&
    cluster.columns.some((candidate) =>
      candidate.rows.some(
        (row) =>
          row !== ownRow &&
          next.visibility[row.panelId] === true &&
          !closed.shown?.includes(row.panelId),
      ),
    );
  if (metAnother) {
    const opened = (atItsPlace: boolean) => {
      const trial = clonePanelWorkspaceLayoutV4(next);
      showPanelWorkspacePanel(
        trial,
        registry,
        placement,
        surfaceRect,
        atItsPlace,
        room,
      );
      return trial;
    };
    const short = (given: PanelWorkspaceLayoutV4) =>
      shortOfOwnHeights(given, registry, cluster.id, surfaceRect);
    const [there, other] = [opened(true), opened(false)];
    return short(there) <= short(other) ? there : other;
  }
  showPanelWorkspacePanel(next, registry, placement, surfaceRect, true, room);
  return next;
}

export function resetPanelWorkspaceLayoutV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  options?: PanelWorkspacePolicyOptionsV4,
): PanelWorkspaceResult<PanelWorkspacePolicyResultV4> {
  const reset = createDefaultPanelWorkspaceLayoutV4(
    registry,
    surfaceRect,
    layout.visibility,
    options,
  );
  if (!reset.ok) return reset;
  return {
    ok: true,
    value: { layout: reset.value },
  };
}

function visibleRowNeighbor(
  column: PanelWorkspaceColumnV4,
  rowIndex: number,
  direction: -1 | 1,
  visibility: Partial<Record<PanelId, boolean>>,
): PanelWorkspaceRowV4 | undefined {
  for (
    let index = rowIndex + direction;
    index >= 0 && index < column.rows.length;
    index += direction
  ) {
    const candidate = column.rows[index];
    if (candidate && visibility[candidate.panelId] === true) return candidate;
  }
  return undefined;
}

function visibleColumnNeighbor(
  cluster: PanelWorkspaceClusterV4,
  columnIndex: number,
  direction: -1 | 1,
  visibility: Partial<Record<PanelId, boolean>>,
): PanelWorkspaceColumnV4 | undefined {
  for (
    let index = columnIndex + direction;
    index >= 0 && index < cluster.columns.length;
    index += direction
  ) {
    const candidate = cluster.columns[index];
    if (candidate?.rows.some((row) => visibility[row.panelId] === true)) {
      return candidate;
    }
  }
  return undefined;
}

/**
 * The heights a boundary may give a row. (One the window left under its minimum is not raised to
 * it by taking hold of a boundary: the column would be higher than the window, which then fits it
 * anew and may send a panel across, 2026-12-26.)
 */
function rowBounds(
  registry: readonly PanelWorkspaceRegistryEntry[],
  row: PanelWorkspaceRowV4,
  surfaceRect: PanelWorkspaceRect,
): { min: number; max: number } | null {
  const entry = registryEntry(registry, row.panelId);
  if (!entry) return null;
  const min = Math.min(entry.minHeight, surfaceRect.height, row.height);
  return {
    min,
    // 패널 height는 surface가 허용하는 브라우저 높이까지 확장 가능해야 한다.
    // PanelConfig.maxHeight는 콘텐츠 기본 크기 메타데이터이며 workspace resize 상한이 아니다.
    max: surfaceRect.height,
  };
}

function columnBounds(
  registry: readonly PanelWorkspaceRegistryEntry[],
  column: PanelWorkspaceColumnV4,
  visibility: Partial<Record<PanelId, boolean>>,
  surfaceRect: PanelWorkspaceRect,
): { min: number; max: number } | null {
  const visibleRows = column.rows.filter(
    (row) => visibility[row.panelId] === true,
  );
  const rows = visibleRows.length > 0 ? visibleRows : column.rows.slice(0, 1);
  const entries = rows.flatMap((row) => {
    const entry = registryEntry(registry, row.panelId);
    return entry ? [entry] : [];
  });
  if (entries.length === 0) return null;
  const min = Math.min(
    Math.max(...entries.map((entry) => entry.minWidth)),
    surfaceRect.width,
  );
  return {
    min,
    max: Math.max(
      min,
      Math.min(surfaceRect.width, ...entries.map((entry) => entry.maxWidth)),
    ),
  };
}

function pairedDelta(
  requested: number,
  beforeSize: number,
  beforeBounds: { min: number; max: number },
  afterSize: number,
  afterBounds: { min: number; max: number },
): number {
  const minimum = Math.max(
    beforeBounds.min - beforeSize,
    afterSize - afterBounds.max,
  );
  const maximum = Math.min(
    beforeBounds.max - beforeSize,
    afterSize - afterBounds.min,
  );
  return clamp(requested, minimum, maximum);
}

/**
 * Moves a boundary of a panel by the pointer's displacement. The panel's cluster takes room that
 * is free: it does not press the clusters beside it (ADR-354 — the ones on its line, and the
 * ones of other lines it comes to stand beside by growing). Where the whole displacement would,
 * the boundary goes as far as it presses none.
 */
export function resizePanelWorkspaceBoundaryV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  edge: PanelResizeEdge,
  deltaX: number,
  deltaY: number,
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspacePolicyResultV4> {
  const reach = boundaryReach(surfaceRect);
  const [x, y] = [deltaX, deltaY].map((delta) => clamp(delta, -reach, reach));
  const shown = normalizePanelWorkspaceLayoutV4(layout, registry, surfaceRect);
  if (!shown.ok) return shown;
  const moved = (share: number) =>
    moveBoundary(
      shown.value,
      registry,
      panelId,
      edge,
      x! * share,
      y! * share,
      surfaceRect,
    );
  const whole = moved(1);
  if (!whole.ok) return whole;
  /** The sizes of the panels shown outside the panel's own cluster. */
  const others = (given: PanelWorkspaceLayoutV4) =>
    given.clusters
      .filter((cluster) => !panelWorkspaceClusterHolds(cluster, panelId))
      .flatMap((cluster) =>
        cluster.columns.flatMap((column) =>
          column.rows
            .filter((row) => given.visibility[row.panelId] === true)
            .map((row) => [row.panelId, column.width, row.height] as const),
        ),
      );
  const before = new Map(
    others(shown.value).map(([id, width, height]) => [id, { width, height }]),
  );
  const presses = (given: PanelWorkspaceLayoutV4) =>
    others(given).some(([id, width, height]) => {
      const was = before.get(id);
      return (
        was !== undefined &&
        (width < was.width - PANEL_WORKSPACE_ROUNDING ||
          height < was.height - PANEL_WORKSPACE_ROUNDING)
      );
    });
  if (!presses(whole.value.layout)) return whole;
  return (
    farthestShare(reach, (share) => {
      const tried = moved(share);
      return tried.ok && !presses(tried.value.layout) ? tried : null;
    }) ?? moved(0)
  );
}

/**
 * Where the fitted `next` shows the cluster, and the others it shows — nothing where it shows the
 * cluster nowhere.
 */
function standingClusters(
  next: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  clusterId: string,
  surfaceRect: PanelWorkspaceRect,
) {
  const solved = solvePanelWorkspaceLayoutV4(next, registry, surfaceRect, {
    fitted: true,
  });
  const geometries = solved.ok ? solved.value.clusterGeometries : undefined;
  const stands = geometries?.get(clusterId);
  if (!geometries || !stands) return null;
  return {
    stands,
    others: [...geometries.values()].filter(
      (other) => other.clusterId !== clusterId,
    ),
  };
}

/**
 * The room free before and after `stands` along an axis: up to the nearest of `blockers` on each
 * side, or to the window's edge (0 · `limit`).
 */
function freeAround(
  stands: PanelWorkspaceRect & { x: number; y: number },
  blockers: readonly (PanelWorkspaceRect & { x: number; y: number })[],
  axis: "x" | "y",
  limit: number,
): [before: number, after: number] {
  const size = axis === "x" ? "width" : "height";
  return [
    stands[axis] -
      Math.max(
        0,
        ...blockers
          .filter((other) => other[axis] < stands[axis])
          .map((other) => other[axis] + other[size] + PANEL_WORKSPACE_GAP),
      ),
    Math.min(
      limit,
      ...blockers
        .filter((other) => other[axis] > stands[axis])
        .map((other) => other[axis] - PANEL_WORKSPACE_GAP),
    ) -
      (stands[axis] + stands[size]),
  ];
}

function moveBoundary(
  /** What the window shows (a layout fitted to it): the boundary is moved in that. */
  shown: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  edge: PanelResizeEdge,
  deltaX: number,
  deltaY: number,
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspacePolicyResultV4> {
  const next = clonePanelWorkspaceLayoutV4(shown);
  const placement = findPlacement(next, panelId);
  if (!placement) return failure(`Panel "${panelId}" has no placement`);
  const cluster = next.clusters[placement.clusterIndex];
  const column = cluster?.columns[placement.columnIndex];
  const row = column?.rows[placement.rowIndex];
  if (!cluster || !column || !row) {
    return failure(`Panel "${panelId}" placement is invalid`);
  }

  if (edge === "top" || edge === "bottom") {
    const neighbor = visibleRowNeighbor(
      column,
      placement.rowIndex,
      edge === "top" ? -1 : 1,
      next.visibility,
    );
    // ADR-354 — where the cluster stands among the ones on its line, and the room free above
    // and under it. A boundary takes the room on its own side: it does not push the cluster
    // there, and the edge across does not move for it.
    const shownNow = standingClusters(next, registry, cluster.id, surfaceRect);
    if (!shownNow) return failure(`Panel "${panelId}" is not shown`);
    const { stands } = shownNow;
    const [freeAbove, freeUnder] = freeAround(
      stands,
      shownNow.others.filter(
        (other) =>
          lineOfZone(other.placementZone) === lineOfZone(cluster.placementZone),
      ),
      "y",
      surfaceRect.height,
    );
    const clusterHeight = () => shownHeightOf(next, cluster);
    /** The height the cluster may have, growing on that side. */
    const roomToward = (side: "top" | "bottom"): PanelWorkspaceRect => ({
      width: surfaceRect.width,
      height:
        clusterHeight() + Math.max(0, side === "top" ? freeAbove : freeUnder),
    });
    // (A cluster at the top of its line grows downward whichever boundary is moved, one at the
    //  bottom upward — its zone's edge stays; one in the middle on the side of the boundary.)
    const room = roomToward(
      isTopAnchoredZone(cluster.placementZone)
        ? "bottom"
        : isVerticallyCenteredZone(cluster.placementZone)
          ? edge
          : "top",
    );
    const sourceBounds = rowBounds(registry, row, room);
    if (!sourceBounds) return failure(`Unknown panel "${panelId}"`);
    if (neighbor) {
      const neighborBounds = rowBounds(registry, neighbor, room);
      if (!neighborBounds) {
        return failure(`Unknown panel "${neighbor.panelId}"`);
      }
      const before = edge === "top" ? neighbor : row;
      const beforeBounds = edge === "top" ? neighborBounds : sourceBounds;
      const after = edge === "top" ? row : neighbor;
      const afterBounds = edge === "top" ? sourceBounds : neighborBounds;
      const delta = pairedDelta(
        deltaY,
        before.height,
        beforeBounds,
        after.height,
        afterBounds,
      );
      before.height += delta;
      after.height -= delta;

      if (isTopAnchoredZone(cluster.placementZone) && deltaY > delta) {
        const occupiedHeight = visibleColumnHeight(next, column);
        const freeHeight = Math.max(0, room.height - occupiedHeight);
        const unconsumedDelta = deltaY - delta;
        const beforeHeadroom = Math.max(0, beforeBounds.max - before.height);
        before.height += Math.min(unconsumedDelta, freeHeight, beforeHeadroom);
      }
    } else {
      // The column's outer edge: moved as far as it is the column's own — the top while the
      // column is the cluster's highest, the bottom down to the window's edge under the cluster.
      const reach = panelWorkspaceOuterEdgeReach(
        cluster.placementZone,
        edge,
        visibleColumnHeight(next, column),
        Math.max(
          0,
          ...cluster.columns
            .filter(
              (other) =>
                other !== column &&
                other.rows.some(
                  (candidate) => next.visibility[candidate.panelId] === true,
                ),
            )
            .map((other) => visibleColumnHeight(next, other)),
        ),
      );
      if (!reach) return normalizeResult(next, registry, surfaceRect);
      const visibleOthers = column.rows.filter(
        (candidate) =>
          candidate !== row && next.visibility[candidate.panelId] === true,
      );
      const available =
        room.height -
        visibleOthers.reduce((sum, candidate) => sum + candidate.height, 0) -
        PANEL_WORKSPACE_GAP * visibleOthers.length;
      const maximum = Math.max(
        sourceBounds.min,
        Math.min(sourceBounds.max, available, row.height + reach.grow),
      );
      const signedDelta = edge === "top" ? -deltaY : deltaY;
      row.height = clamp(
        row.height + signedDelta,
        Math.max(sourceBounds.min, row.height - reach.shrink),
        maximum,
      );
      const grown = clusterHeight() - stands.height;
      if (isVerticallyCenteredZone(cluster.placementZone) && grown !== 0) {
        // The edge across stays where the window shows it: the displacement is counted from
        // there — not from the one saved, which a low window or a cluster on the line may
        // hold the cluster away from (the edge dragged would stand still, the other move).
        const y = edge === "top" ? stands.y - grown : stands.y;
        cluster.originOffset = {
          x: cluster.originOffset?.x ?? 0,
          y: savedPlace(y - (surfaceRect.height - clusterHeight()) / 2),
        };
      }
    }
  } else {
    const neighbor = visibleColumnNeighbor(
      cluster,
      placement.columnIndex,
      edge === "left" ? -1 : 1,
      next.visibility,
    );
    // ADR-354 — the width the cluster may have: the window's, less what the clusters it meets
    // across the window take. A boundary does not push them.
    const room: PanelWorkspaceRect = {
      width: panelWorkspaceWidthRoom(next, cluster.id, surfaceRect),
      height: surfaceRect.height,
    };
    const clusterWidth = () => shownWidthOf(next, cluster);
    const sourceBounds = columnBounds(registry, column, next.visibility, room);
    if (!sourceBounds) {
      return failure(`Column for "${panelId}" has no panels`);
    }
    if (neighbor) {
      const neighborBounds = columnBounds(
        registry,
        neighbor,
        next.visibility,
        room,
      );
      if (!neighborBounds) return failure("Neighbor column has no panels");
      const before = edge === "left" ? neighbor : column;
      const beforeBounds = edge === "left" ? neighborBounds : sourceBounds;
      const after = edge === "left" ? column : neighbor;
      const afterBounds = edge === "left" ? sourceBounds : neighborBounds;
      const delta = pairedDelta(
        deltaX,
        before.width,
        beforeBounds,
        after.width,
        afterBounds,
      );
      before.width += delta;
      after.width -= delta;
      // The neighbour gave (or took) what it could. The rest of the drag is one column's alone:
      // it grows into the workspace's free width, the neighbour moved along — or narrows, the
      // neighbour following (2026-12-25; before, two columns at their minimums could not be
      // resized at all, whatever their maximums — a row grows into the free height so). The
      // window bounds the cluster's width (`normalizeResult`).
      const rest = deltaX - delta;
      if (rest !== 0) {
        const centered = isHorizontallyCenteredZone(cluster.placementZone);
        // (In the middle the cluster grows on both sides: the boundary moves half of it.)
        const drag = Math.abs(rest) * (centered ? 2 : 1);
        const [widened, widenedBounds, narrowed, narrowedBounds] =
          rest > 0
            ? [before, beforeBounds, after, afterBounds]
            : [after, afterBounds, before, beforeBounds];
        // The boundary stands where the column toward the cluster's anchored side ends: only
        // that column's width moves it (in the middle, either's).
        const placing = centered
          ? undefined
          : isRightAnchoredZone(cluster.placementZone)
            ? after
            : before;
        if (!placing || placing === widened)
          widened.width += Math.max(
            0,
            Math.min(
              drag,
              widenedBounds.max - widened.width,
              room.width - clusterWidth(),
            ),
          );
        if (!placing || placing === narrowed)
          narrowed.width -= Math.max(
            0,
            Math.min(drag, narrowed.width - narrowedBounds.min),
          );
      }
    } else {
      const visibleOthers = cluster.columns.filter(
        (candidate) =>
          candidate !== column &&
          candidate.rows.some(
            (candidateRow) => next.visibility[candidateRow.panelId] === true,
          ),
      );
      const available =
        room.width -
        visibleOthers.reduce((sum, candidate) => sum + candidate.width, 0) -
        PANEL_WORKSPACE_GAP * visibleOthers.length;
      const maximum = Math.max(
        sourceBounds.min,
        Math.min(sourceBounds.max, available),
      );
      const signedDelta = edge === "left" ? -deltaX : deltaX;
      if (!isHorizontallyCenteredZone(cluster.placementZone)) {
        column.width = clamp(
          column.width + signedDelta,
          sourceBounds.min,
          maximum,
        );
      } else {
        // A cluster of the middle. ADR-354 — where it stands, and the room free on each side of
        // it: up to the clusters it meets there, or the window. The edge dragged follows the
        // pointer as far as that room; it does not push, and the cluster is not moved for it.
        const shownNow = standingClusters(
          next,
          registry,
          cluster.id,
          surfaceRect,
        );
        if (!shownNow) return failure(`Panel "${panelId}" is not shown`);
        const { stands } = shownNow;
        const beside = shownNow.others.filter((other) =>
          panelWorkspaceMeets(stands, other),
        );
        const [freeLeft, freeRight] = freeAround(
          stands,
          beside,
          "x",
          surfaceRect.width,
        );
        const [freeHere, freeAcross] = (
          edge === "left" ? [freeLeft, freeRight] : [freeRight, freeLeft]
        ).map((free) => Math.max(0, free)) as [number, number];
        // At the middle of the window the cluster grows on both sides, as it always has: its
        // anchor stays. Held away from there — by a cluster beside it, or by an earlier resize
        // (`originOffset`) — it has no middle to keep: the edge across stays where it is.
        const centered =
          !isHeldOffMiddle(cluster, "x") &&
          Math.abs(stands.x - (surfaceRect.width - stands.width) / 2) <=
            PANEL_WORKSPACE_ROUNDING;
        let here: number;
        let across: number;
        if (signedDelta >= 0) {
          const wider = Math.max(0, maximum - column.width);
          const beyond = centered ? freeAcross : 0;
          // (The other side grows along until it meets something; the rest is this side's.)
          here = Math.min(
            signedDelta,
            freeHere,
            wider <= 2 * beyond ? wider / 2 : wider - beyond,
          );
          across = Math.min(here, beyond);
        } else {
          const narrower = Math.max(0, column.width - sourceBounds.min);
          here = -Math.min(-signedDelta, centered ? narrower / 2 : narrower);
          across = centered ? here : 0;
        }
        if (here + across !== 0) {
          column.width += here + across;
          // Its place is saved, held on the side not dragged, as a row's resizing saves it —
          // wherever the window would put it now: the clusters squeezed beside it take room
          // back once the arrangement is fitted again. (One alone across the window that grows
          // on both sides of the middle has no place to keep: it stays as it is.)
          if (beside.length > 0 || !centered || here !== across) {
            const x = stands.x - (edge === "left" ? here : across);
            cluster.originOffset = {
              x: savedPlace(
                x - (surfaceRect.width - (stands.width + here + across)) / 2,
              ),
              y: cluster.originOffset?.y ?? 0,
            };
          }
        }
      }
    }
  }

  return normalizeResult(next, registry, surfaceRect);
}
