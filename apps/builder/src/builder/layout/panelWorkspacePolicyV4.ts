import { railSideForPanel, failure } from "./panelWorkspaceRail";
import { clamp } from "./panelWorkspaceValues";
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
  createDefaultPanelWorkspaceLayoutV4,
  normalizePanelWorkspaceLayoutV4,
  ownPanelWorkspaceRows,
  PANEL_WORKSPACE_DEFAULT_ZONE_BY_RAIL,
  type PanelWorkspaceClosedPlaceV4,
  type PanelWorkspaceClusterV4,
  type PanelWorkspaceColumnV4,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspaceRowV4,
} from "./panelWorkspaceLayoutV4";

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
 * room for all (`moveRowsThatCannotFit`). The arrangement keeps it in its own column — the window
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
  // rest beside it (`moveRowsThatCannotFit` — where no other column shows a panel).
  const settled =
    noneOwn && height(joined) > surfaceRect.height && besideColumns.length === 0
      ? ownPanelWorkspaceRows(joined)
      : noneOwn ||
          (height(joined) <= surfaceRect.height &&
            height([...joined, row]) > surfaceRect.height)
        ? joined
        : [];
  if (settled.length > 0) {
    const stoodBeside = new Set(
      settled
        .filter((candidate) => candidate.overflows !== undefined)
        .map((candidate) => candidate.panelId),
    );
    for (const candidate of settled) delete candidate.overflows;
    // (A hidden panel's place — `closedHere` — is with these as they stood, beside it. They are
    //  the column's own now: opened at that place again it would be squeezed in with them, the
    //  next column empty. It is opened as any other panel.)
    for (const hidden of sourceColumn.rows)
      if (
        hidden !== row &&
        layout.visibility[hidden.panelId] !== true &&
        hidden.closedHere?.with.some((panelId) => stoodBeside.has(panelId))
      )
        delete hidden.closedHere;
  }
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
    // The panels that took the room it left stand as before it was closed.
    for (const item of closed.moved ?? []) {
      const row = cluster.columns
        .flatMap((candidate) => candidate.rows)
        .find((candidate) => candidate.panelId === item.panelId);
      if (!row) continue;
      if (item.overflows === undefined) delete row.overflows;
      else row.overflows = item.overflows;
    }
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
    // (The mark goes with the panel shown — `normalizePanelWorkspaceLayoutV4`.)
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
    if (
      !snapped &&
      (side === "left" || side === "right") &&
      cluster.placementZone === PANEL_WORKSPACE_DEFAULT_ZONE_BY_RAIL[side]
    ) {
      markOverflowRow(next, registry, cluster, placement, surfaceRect);
    }
  }
  next.clusterFocusOrder = [
    ...next.clusterFocusOrder.filter((clusterId) => clusterId !== cluster.id),
    cluster.id,
  ];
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
  const column = cluster.columns[placement.columnIndex];
  const ownRow = column?.rows[placement.rowIndex];

  const beside = (column?.rows ?? []).filter(
    (row) => row !== ownRow && next.visibility[row.panelId] === true,
  );
  if (next.visibility[panelId] === true) {
    const shownBefore = shownColumnsOf(next, registry, cluster.id, surfaceRect);
    next.visibility[panelId] = false;
    if (ownRow && column) {
      ownRow.closedHere = {
        width: column.width,
        with: beside.map((row) => row.panelId),
      };
      const moved = fillRoomLeftByClosing(
        next,
        registry,
        cluster,
        panelId,
        shownBefore,
        surfaceRect,
      );
      if (moved.length > 0) {
        ownRow.closedHere.moved = moved;
        ownRow.closedHere.shown = cluster.columns.flatMap((candidate) =>
          candidate.rows
            .filter((row) => next.visibility[row.panelId] === true)
            .map((row) => row.panelId),
        );
      }
    }
    return normalizeResult(next, registry, surfaceRect, options);
  }

  const entry = registryEntry(registry, panelId);
  const closed = ownRow?.closedHere;
  if (
    !closed ||
    entry?.snapTo ||
    !beside.every((row) => closed.with.includes(row.panelId))
  ) {
    showPanelWorkspacePanel(next, registry, placement, surfaceRect, false);
    return normalizeResult(next, registry, surfaceRect, options);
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
      );
      return trial;
    };
    const short = (given: PanelWorkspaceLayoutV4) =>
      shortOfOwnHeights(given, registry, cluster.id, surfaceRect);
    const [there, other] = [opened(true), opened(false)];
    return normalizeResult(
      short(there) <= short(other) ? there : other,
      registry,
      surfaceRect,
      options,
    );
  }
  showPanelWorkspacePanel(next, registry, placement, surfaceRect, true);
  return normalizeResult(next, registry, surfaceRect, options);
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

function rowBounds(
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  surfaceRect: PanelWorkspaceRect,
): { min: number; max: number } | null {
  const entry = registryEntry(registry, panelId);
  if (!entry) return null;
  const min = Math.min(entry.minHeight, surfaceRect.height);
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

export function resizePanelWorkspaceBoundaryV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
  edge: PanelResizeEdge,
  deltaX: number,
  deltaY: number,
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspacePolicyResultV4> {
  const normalized = normalizePanelWorkspaceLayoutV4(
    layout,
    registry,
    surfaceRect,
  );
  if (!normalized.ok) return normalized;
  const next = clonePanelWorkspaceLayoutV4(normalized.value);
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
    const sourceBounds = rowBounds(registry, panelId, surfaceRect);
    if (!sourceBounds) return failure(`Unknown panel "${panelId}"`);
    if (neighbor) {
      const neighborBounds = rowBounds(registry, neighbor.panelId, surfaceRect);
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
        const topOffset = Math.max(0, cluster.originOffset?.y ?? 0);
        const freeHeight = Math.max(
          0,
          surfaceRect.height - occupiedHeight - topOffset,
        );
        const unconsumedDelta = deltaY - delta;
        const beforeHeadroom = Math.max(0, beforeBounds.max - before.height);
        before.height += Math.min(unconsumedDelta, freeHeight, beforeHeadroom);
      }
    } else {
      const visibleOthers = column.rows.filter(
        (candidate) =>
          candidate !== row && next.visibility[candidate.panelId] === true,
      );
      const available =
        surfaceRect.height -
        visibleOthers.reduce((sum, candidate) => sum + candidate.height, 0) -
        PANEL_WORKSPACE_GAP * visibleOthers.length;
      const maximum = Math.max(
        sourceBounds.min,
        Math.min(sourceBounds.max, available),
      );
      const beforeHeight = row.height;
      const signedDelta = edge === "top" ? -deltaY : deltaY;
      row.height = clamp(row.height + signedDelta, sourceBounds.min, maximum);
      if (isVerticallyCenteredZone(cluster.placementZone)) {
        const heightDelta = row.height - beforeHeight;
        const originOffset = cluster.originOffset ?? { x: 0, y: 0 };
        cluster.originOffset = {
          ...originOffset,
          y:
            originOffset.y +
            (edge === "top" ? -heightDelta / 2 : heightDelta / 2),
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
    const sourceBounds = columnBounds(
      registry,
      column,
      next.visibility,
      surfaceRect,
    );
    if (!sourceBounds) {
      return failure(`Column for "${panelId}" has no panels`);
    }
    if (neighbor) {
      const neighborBounds = columnBounds(
        registry,
        neighbor,
        next.visibility,
        surfaceRect,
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
            Math.min(drag, widenedBounds.max - widened.width),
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
        surfaceRect.width -
        visibleOthers.reduce((sum, candidate) => sum + candidate.width, 0) -
        PANEL_WORKSPACE_GAP * visibleOthers.length;
      const maximum = Math.max(
        sourceBounds.min,
        Math.min(sourceBounds.max, available),
      );
      const horizontallyCentered = isHorizontallyCenteredZone(
        cluster.placementZone,
      );
      // Centered zones keep their horizontal anchor fixed. The grabbed edge must
      // still follow the pointer, so the column grows by the pointer displacement
      // on both sides instead of translating originOffset to pin the opposite edge.
      const signedDelta =
        (edge === "left" ? -deltaX : deltaX) * (horizontallyCentered ? 2 : 1);
      column.width = clamp(
        column.width + signedDelta,
        sourceBounds.min,
        maximum,
      );
    }
  }

  return normalizeResult(next, registry, surfaceRect);
}
