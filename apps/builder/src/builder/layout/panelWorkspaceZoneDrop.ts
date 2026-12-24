import { railSideForPanel, failure } from "./panelWorkspaceRail";
import { clonePanelWorkspaceLayoutV4 } from "./clonePanelWorkspaceLayoutV4";
import type {
  PanelFrameGeometry,
  PanelId,
  PanelSnapEdge,
} from "../panels/core/types";
import {
  MAX_PANEL_WORKSPACE_COLUMNS,
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
  type PanelWorkspaceResult,
} from "./panelWorkspaceLayoutV2";
import {
  normalizePanelWorkspaceLayoutV4,
  PANEL_WORKSPACE_PLACEMENT_ZONES,
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceColumnV4,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspacePlacementZone,
  type PanelWorkspaceSolvedFrameGeometryV4,
} from "./panelWorkspaceLayoutV4";
import { PANEL_SNAP_THRESHOLD } from "./panelSnap";

export type PanelDropCandidate =
  | { kind: "panel-edge"; panelId: PanelId; edge: PanelSnapEdge }
  | { kind: "zone"; zone: PanelWorkspacePlacementZone }
  | null;

export interface PanelWorkspacePointerPosition {
  x: number;
  y: number;
}

export interface PanelWorkspaceDragSession {
  panelId: PanelId;
  baseLayout: PanelWorkspaceLayoutV4;
  previewGeometry: PanelFrameGeometry;
  candidate: PanelDropCandidate;
  candidateLayout: PanelWorkspaceLayoutV4;
  snapTargetFrameGeometries: ReadonlyMap<
    PanelId,
    PanelWorkspaceSolvedFrameGeometryV4
  >;
}

export interface PanelWorkspaceDragCommitResult {
  layout: PanelWorkspaceLayoutV4;
  committed: boolean;
  commitCount: 0 | 1;
  candidate: PanelDropCandidate;
}

interface PanelPlacementV4 {
  clusterIndex: number;
  columnIndex: number;
  rowIndex: number;
}

interface DetachedPanelV4 {
  layout: PanelWorkspaceLayoutV4;
  width: number;
  height: number;
  /** The column the panel left — where panels are left in it — and its row there. */
  left: { column: PanelWorkspaceColumnV4; rowIndex: number } | null;
}

interface ScoredPanelCandidate {
  candidate: Exclude<PanelDropCandidate, null | { kind: "zone" }>;
  distance: number;
}

const PANEL_DROP_HYSTERESIS = 6;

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
      const column = cluster.columns[columnIndex];
      const rowIndex =
        column?.rows.findIndex((row) => row.panelId === panelId) ?? -1;
      if (rowIndex >= 0) return { clusterIndex, columnIndex, rowIndex };
    }
  }
  return null;
}

const registryLookupCache = new WeakMap<
  readonly PanelWorkspaceRegistryEntry[],
  ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>
>();

function registryEntry(
  registry: readonly PanelWorkspaceRegistryEntry[],
  panelId: PanelId,
): PanelWorkspaceRegistryEntry | null {
  let lookup = registryLookupCache.get(registry);
  if (!lookup) {
    lookup = new Map(registry.map((entry) => [entry.id, entry]));
    registryLookupCache.set(registry, lookup);
  }
  return lookup.get(panelId) ?? null;
}

function visibleColumnIndexes(
  layout: PanelWorkspaceLayoutV4,
  clusterIndex: number,
): number[] {
  const cluster = layout.clusters[clusterIndex];
  if (!cluster) return [];
  return cluster.columns.flatMap((column, columnIndex) =>
    column.rows.some((row) => layout.visibility[row.panelId] === true)
      ? [columnIndex]
      : [],
  );
}

function rowEdgeFits(
  session: PanelWorkspaceDragSession,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  placement: PanelPlacementV4,
): boolean {
  const sourceEntry = registryEntry(registry, session.panelId);
  const column =
    session.candidateLayout.clusters[placement.clusterIndex]?.columns[
      placement.columnIndex
    ];
  if (!sourceEntry || !column) return false;
  const visibleRows = column.rows.filter(
    (row) => session.candidateLayout.visibility[row.panelId] === true,
  );
  const minimumHeight =
    visibleRows.reduce(
      (sum, row) =>
        sum + (registryEntry(registry, row.panelId)?.minHeight ?? 0),
      sourceEntry.minHeight,
    ) +
    PANEL_WORKSPACE_GAP * visibleRows.length;
  return minimumHeight <= surfaceRect.height;
}

function columnEdgeFits(
  session: PanelWorkspaceDragSession,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  placement: PanelPlacementV4,
): boolean {
  const sourceEntry = registryEntry(registry, session.panelId);
  const cluster = session.candidateLayout.clusters[placement.clusterIndex];
  if (!sourceEntry || !cluster) return false;
  const visibleColumns = visibleColumnIndexes(
    session.candidateLayout,
    placement.clusterIndex,
  );
  if (visibleColumns.length >= MAX_PANEL_WORKSPACE_COLUMNS) return false;
  const minimumWidth =
    visibleColumns.reduce((sum, columnIndex) => {
      const column = cluster.columns[columnIndex];
      const minimum = Math.max(
        0,
        ...(column?.rows
          .filter(
            (row) => session.candidateLayout.visibility[row.panelId] === true,
          )
          .map((row) => registryEntry(registry, row.panelId)?.minWidth ?? 0) ??
          []),
      );
      return sum + minimum;
    }, sourceEntry.minWidth) +
    PANEL_WORKSPACE_GAP * visibleColumns.length;
  return minimumWidth <= surfaceRect.width;
}

function availableEdges(
  session: PanelWorkspaceDragSession,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  targetPanelId: PanelId,
): PanelSnapEdge[] {
  const placement = findPlacement(session.candidateLayout, targetPanelId);
  if (!placement) return [];
  const edges: PanelSnapEdge[] = rowEdgeFits(
    session,
    registry,
    surfaceRect,
    placement,
  )
    ? ["top", "bottom"]
    : [];
  if (columnEdgeFits(session, registry, surfaceRect, placement)) {
    edges.push("left", "right");
  }
  return edges;
}

function pointerEdgeDistance(
  pointer: PanelWorkspacePointerPosition,
  target: PanelFrameGeometry,
  edge: PanelSnapEdge,
): number {
  const horizontal = edge === "top" || edge === "bottom";
  const axisDistance = horizontal
    ? Math.abs(
        pointer.y - (edge === "top" ? target.y : target.y + target.height),
      )
    : Math.abs(
        pointer.x - (edge === "left" ? target.x : target.x + target.width),
      );
  const crossStart = horizontal ? target.x : target.y;
  const crossEnd = horizontal
    ? target.x + target.width
    : target.y + target.height;
  const crossPoint = horizontal ? pointer.x : pointer.y;
  const crossAxisDistance = Math.max(
    0,
    crossStart - crossPoint,
    crossPoint - crossEnd,
  );
  return Math.hypot(axisDistance, crossAxisDistance);
}

function resolvePanelEdgeCandidate(
  session: PanelWorkspaceDragSession,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  pointer: PanelWorkspacePointerPosition,
): ScoredPanelCandidate | null {
  let closest: ScoredPanelCandidate | null = null;
  for (const [panelId, target] of session.snapTargetFrameGeometries) {
    if (panelId === session.panelId) continue;
    for (const edge of availableEdges(
      session,
      registry,
      surfaceRect,
      panelId,
    )) {
      const isCurrent =
        session.candidate?.kind === "panel-edge" &&
        session.candidate.panelId === panelId &&
        session.candidate.edge === edge;
      const limit =
        PANEL_SNAP_THRESHOLD + (isCurrent ? PANEL_DROP_HYSTERESIS : 0);
      const distance = pointerEdgeDistance(pointer, target, edge);
      if (distance <= limit && (!closest || closest.distance > distance)) {
        closest = {
          candidate: { kind: "panel-edge", panelId, edge },
          distance,
        };
      }
    }
  }
  return closest;
}

function zoneForPoint(
  surfaceRect: PanelWorkspaceRect,
  pointer: PanelWorkspacePointerPosition,
): PanelWorkspacePlacementZone | null {
  if (
    !Number.isFinite(pointer.x) ||
    !Number.isFinite(pointer.y) ||
    pointer.x < 0 ||
    pointer.y < 0 ||
    pointer.x > surfaceRect.width ||
    pointer.y > surfaceRect.height
  ) {
    return null;
  }
  const column = Math.min(2, Math.floor((pointer.x * 3) / surfaceRect.width));
  const row = Math.min(2, Math.floor((pointer.y * 3) / surfaceRect.height));
  const zone = PANEL_WORKSPACE_PLACEMENT_ZONES[row * 3 + column] ?? null;
  return zone === "center" ? null : zone;
}

function zoneIsAvailable(
  layout: PanelWorkspaceLayoutV4,
  zone: PanelWorkspacePlacementZone,
): boolean {
  const cluster = layout.clusters.find(
    (candidate) => candidate.placementZone === zone,
  );
  return (
    !cluster ||
    !cluster.columns.some((column) =>
      column.rows.some((row) => layout.visibility[row.panelId] === true),
    )
  );
}

function pointInsideExpandedZone(
  surfaceRect: PanelWorkspaceRect,
  pointer: PanelWorkspacePointerPosition,
  zone: PanelWorkspacePlacementZone,
): boolean {
  const zoneIndex = PANEL_WORKSPACE_PLACEMENT_ZONES.indexOf(zone);
  const column = zoneIndex % 3;
  const row = Math.floor(zoneIndex / 3);
  const left = (surfaceRect.width * column) / 3 - PANEL_DROP_HYSTERESIS;
  const right = (surfaceRect.width * (column + 1)) / 3 + PANEL_DROP_HYSTERESIS;
  const top = (surfaceRect.height * row) / 3 - PANEL_DROP_HYSTERESIS;
  const bottom = (surfaceRect.height * (row + 1)) / 3 + PANEL_DROP_HYSTERESIS;
  return (
    pointer.x >= left &&
    pointer.x <= right &&
    pointer.y >= top &&
    pointer.y <= bottom
  );
}

function resolveZoneCandidate(
  session: PanelWorkspaceDragSession,
  surfaceRect: PanelWorkspaceRect,
  pointer: PanelWorkspacePointerPosition,
): PanelDropCandidate {
  if (
    session.candidate?.kind === "zone" &&
    zoneIsAvailable(session.candidateLayout, session.candidate.zone) &&
    pointInsideExpandedZone(surfaceRect, pointer, session.candidate.zone)
  ) {
    return session.candidate;
  }
  const zone = zoneForPoint(surfaceRect, pointer);
  return zone && zoneIsAvailable(session.candidateLayout, zone)
    ? { kind: "zone", zone }
    : null;
}

function detachPanel(
  layout: PanelWorkspaceLayoutV4,
  panelId: PanelId,
): PanelWorkspaceResult<DetachedPanelV4> {
  const next = clonePanelWorkspaceLayoutV4(layout);
  const placement = findPlacement(next, panelId);
  if (!placement) return failure(`Panel "${panelId}" has no placement`);
  const cluster = next.clusters[placement.clusterIndex];
  const column = cluster?.columns[placement.columnIndex];
  const row = column?.rows[placement.rowIndex];
  if (!cluster || !column || !row) {
    return failure(`Panel "${panelId}" placement is invalid`);
  }
  const width = column.width;
  const height = row.height;
  column.rows.splice(placement.rowIndex, 1);
  if (column.rows.length === 0)
    cluster.columns.splice(placement.columnIndex, 1);
  if (cluster.columns.length === 0) {
    next.clusters.splice(placement.clusterIndex, 1);
    next.clusterFocusOrder = next.clusterFocusOrder.filter(
      (clusterId) => clusterId !== cluster.id,
    );
  }
  return {
    ok: true,
    value: {
      layout: next,
      width,
      height,
      left:
        column.rows.length > 0
          ? { column, rowIndex: placement.rowIndex }
          : null,
    },
  };
}

function uniqueClusterId(layout: PanelWorkspaceLayoutV4, base: string): string {
  const used = new Set(layout.clusters.map((cluster) => cluster.id));
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}#${suffix}`)) suffix += 1;
  return `${base}#${suffix}`;
}

function insertPanelEdge(
  detached: DetachedPanelV4,
  session: PanelWorkspaceDragSession,
  candidate: Exclude<PanelDropCandidate, null | { kind: "zone" }>,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<void> {
  const targetPlacement = findPlacement(detached.layout, candidate.panelId);
  if (!targetPlacement) return failure("Panel edge target is unavailable");
  const targetCluster = detached.layout.clusters[targetPlacement.clusterIndex];
  const targetColumn = targetCluster?.columns[targetPlacement.columnIndex];
  if (!targetCluster || !targetColumn) {
    return failure("Panel edge target placement is invalid");
  }
  const allowed = availableEdges(
    session,
    registry,
    surfaceRect,
    candidate.panelId,
  );
  if (!allowed.includes(candidate.edge)) {
    return failure("Panel edge target is no longer available");
  }
  if (candidate.edge === "top" || candidate.edge === "bottom") {
    const insertIndex =
      targetPlacement.rowIndex + (candidate.edge === "bottom" ? 1 : 0);
    targetColumn.rows.splice(insertIndex, 0, {
      panelId: session.panelId,
      height: detached.height,
    });
    // The user stacked the panel on the ones shown here: they are this column's now — one that
    // was opened without room (`overflows`) does not leave it for the next column again.
    for (const row of targetColumn.rows)
      if (detached.layout.visibility[row.panelId] === true)
        delete row.overflows;
  } else {
    const dropped = { panelId: session.panelId, height: detached.height };
    const column: PanelWorkspaceColumnV4 = {
      id: `${targetCluster.id}:column:${session.panelId}`,
      width: detached.width,
      rows: [dropped],
    };
    targetCluster.columns.splice(
      targetPlacement.columnIndex + (candidate.edge === "right" ? 1 : 0),
      0,
      column,
    );
    // A column with none of its panels shown is none the window shows, but one of the two a
    // cluster holds: with it the two the user made would be three, and the last two be folded
    // into one — the panel stacked on the one it was dropped beside, or the two changing sides
    // (2026-12-25). Its (hidden) panels go on in the column that stands at its place, under the
    // ones shown there.
    const isShown = (row: { panelId: PanelId }) =>
      detached.layout.visibility[row.panelId] === true;
    while (targetCluster.columns.length > MAX_PANEL_WORKSPACE_COLUMNS) {
      const index = targetCluster.columns.findIndex(
        (candidate) => !candidate.rows.some(isShown),
      );
      if (index < 0) break;
      const [hidden] = targetCluster.columns.splice(index, 1);
      const into = targetCluster.columns[index] ?? targetCluster.columns.at(-1);
      if (!hidden || !into) break;
      // (The column the panel itself left, and the panel stands at its place: its row among
      //  them again — dropped where it stood, the arrangement is as it was.)
      if (into === column && hidden === detached.left?.column)
        into.rows = hidden.rows.toSpliced(detached.left.rowIndex, 0, dropped);
      else into.rows.push(...hidden.rows);
    }
    // The user stood the panel beside these: they are their column's now — one that was opened
    // without room (`overflows`) does not go on to the next column again, across to the panel
    // dropped beside it. (A hidden panel's place — `closedHere` — is with them as they stood:
    // opened there again it would send them across. It is opened as any other panel.)
    const settled = new Set<PanelId>();
    for (const row of targetCluster.columns.flatMap((given) => given.rows))
      if (isShown(row) && row.overflows !== undefined) {
        delete row.overflows;
        settled.add(row.panelId);
      }
    for (const row of targetCluster.columns.flatMap((given) => given.rows))
      if (
        !isShown(row) &&
        row.closedHere?.with.some((panelId) => settled.has(panelId))
      )
        delete row.closedHere;
  }
  return { ok: true, value: undefined };
}

function insertPanelInZone(
  detached: DetachedPanelV4,
  session: PanelWorkspaceDragSession,
  zone: PanelWorkspacePlacementZone,
): void {
  const layout = detached.layout;
  let cluster = layout.clusters.find(
    (candidate) => candidate.placementZone === zone,
  );
  if (!cluster) {
    const clusterId = uniqueClusterId(layout, `zone:${zone}`);
    cluster = {
      id: clusterId,
      placementZone: zone,
      columns: [
        {
          id: `${clusterId}:column:0`,
          width: detached.width,
          rows: [{ panelId: session.panelId, height: detached.height }],
        },
      ],
    };
    layout.clusters.push(cluster);
  } else {
    // A zone drop establishes the zone's canonical origin; do not inherit a
    // previous resize displacement from a hidden/empty cluster.
    delete cluster.originOffset;
    const side = railSideForPanel(layout, session.panelId);
    const columnIndex =
      side === "left" ? Math.max(0, cluster.columns.length - 1) : 0;
    let column = cluster.columns[columnIndex];
    if (!column) {
      column = {
        id: `${cluster.id}:column:${columnIndex}`,
        width: detached.width,
        rows: [],
      };
      cluster.columns[columnIndex] = column;
    }
    column.width = Math.max(column.width, detached.width);
    column.rows.unshift({
      panelId: session.panelId,
      height: detached.height,
    });
  }
  layout.clusterFocusOrder = [
    ...layout.clusterFocusOrder.filter((clusterId) => clusterId !== cluster.id),
    cluster.id,
  ];
}

export function beginPanelWorkspaceDragSession(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  panelId: PanelId,
): PanelWorkspaceResult<PanelWorkspaceDragSession> {
  const baseSolved = solvePanelWorkspaceLayoutV4(layout, registry, surfaceRect);
  if (!baseSolved.ok) return baseSolved;
  const previewGeometry = baseSolved.value.frameGeometries.get(panelId);
  if (!previewGeometry) return failure(`Panel "${panelId}" is not visible`);

  const candidateInput = clonePanelWorkspaceLayoutV4(baseSolved.value.layout);
  candidateInput.visibility[panelId] = false;
  const candidateSolved = solvePanelWorkspaceLayoutV4(
    candidateInput,
    registry,
    surfaceRect,
  );
  if (!candidateSolved.ok) return candidateSolved;
  return {
    ok: true,
    value: {
      panelId,
      baseLayout: clonePanelWorkspaceLayoutV4(baseSolved.value.layout),
      previewGeometry: {
        x: previewGeometry.x,
        y: previewGeometry.y,
        width: previewGeometry.width,
        height: previewGeometry.height,
      },
      candidate: null,
      candidateLayout: candidateSolved.value.layout,
      snapTargetFrameGeometries: baseSolved.value.frameGeometries,
    },
  };
}

export function updatePanelWorkspaceDragSession(
  session: PanelWorkspaceDragSession,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  previewGeometry: PanelFrameGeometry,
  pointer: PanelWorkspacePointerPosition,
): PanelWorkspaceResult<PanelWorkspaceDragSession> {
  if (
    !Number.isFinite(previewGeometry.x) ||
    !Number.isFinite(previewGeometry.y) ||
    !Number.isFinite(previewGeometry.width) ||
    !Number.isFinite(previewGeometry.height) ||
    previewGeometry.width <= 0 ||
    previewGeometry.height <= 0
  ) {
    return failure("Panel drag preview geometry is invalid");
  }
  const next = { ...session, previewGeometry: { ...previewGeometry } };
  const panelCandidate = resolvePanelEdgeCandidate(
    next,
    registry,
    surfaceRect,
    pointer,
  );
  return {
    ok: true,
    value: {
      ...next,
      candidate:
        panelCandidate?.candidate ??
        resolveZoneCandidate(next, surfaceRect, pointer),
    },
  };
}

export function commitPanelWorkspaceDragSession(
  session: PanelWorkspaceDragSession,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspaceDragCommitResult> {
  if (session.candidate === null) {
    return {
      ok: true,
      value: {
        layout: session.baseLayout,
        committed: false,
        commitCount: 0,
        candidate: null,
      },
    };
  }
  const detached = detachPanel(session.baseLayout, session.panelId);
  if (!detached.ok) return detached;
  if (session.candidate.kind === "panel-edge") {
    const inserted = insertPanelEdge(
      detached.value,
      session,
      session.candidate,
      registry,
      surfaceRect,
    );
    if (!inserted.ok) {
      return {
        ok: true,
        value: {
          layout: session.baseLayout,
          committed: false,
          commitCount: 0,
          candidate: null,
        },
      };
    }
  } else {
    if (!zoneIsAvailable(session.candidateLayout, session.candidate.zone)) {
      return {
        ok: true,
        value: {
          layout: session.baseLayout,
          committed: false,
          commitCount: 0,
          candidate: null,
        },
      };
    }
    insertPanelInZone(detached.value, session, session.candidate.zone);
  }
  detached.value.layout.visibility[session.panelId] = true;
  const normalized = normalizePanelWorkspaceLayoutV4(
    detached.value.layout,
    registry,
    surfaceRect,
  );
  if (!normalized.ok) return normalized;
  return {
    ok: true,
    value: {
      layout: normalized.value,
      committed: true,
      commitCount: 1,
      candidate: session.candidate,
    },
  };
}
