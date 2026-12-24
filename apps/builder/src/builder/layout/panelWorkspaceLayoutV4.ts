import { parseStringArray, uniqueId, clamp } from "./panelWorkspaceValues";
import {
  isNonEmptyString,
  isFiniteNumber,
  isRecord,
} from "../utils/valueGuards";
import type { PanelFrameGeometry, PanelId } from "../panels/core/types";
import {
  MAX_PANEL_WORKSPACE_COLUMNS,
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRailSide,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
  type PanelWorkspaceResult,
} from "./panelWorkspaceLayoutV2";

export const PANEL_WORKSPACE_LAYOUT_V4_VERSION = 4 as const;

export const PANEL_WORKSPACE_PLACEMENT_ZONES = [
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const;

export type PanelWorkspacePlacementZone =
  (typeof PANEL_WORKSPACE_PLACEMENT_ZONES)[number];

/** Interactive snap targets. The legacy center placement remains readable. */
export const PANEL_WORKSPACE_SNAP_ZONES = [
  "top-left",
  "top",
  "top-right",
  "left",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const satisfies readonly Exclude<PanelWorkspacePlacementZone, "center">[];

export const PANEL_WORKSPACE_DEFAULT_ZONE_BY_RAIL: Record<
  PanelWorkspaceRailSide,
  PanelWorkspacePlacementZone
> = {
  left: "top-left",
  right: "top-right",
  bottom: "bottom",
};

export interface PanelWorkspaceMigrationSourceV4 {
  version: 3;
  migrationId: string;
}

export interface PanelWorkspaceRowV4 {
  panelId: PanelId;
  height: number;
  /**
   * A hidden panel the user closed at this place: the column's width then, and the panels that were
   * shown in the column with it. Opened again beside those it is shown here as it was — the window
   * fits what does not fit. Beside others, or never opened there, opening goes by the overflow rule
   * (`activatePanelWorkspacePanelV4`).
   */
  closedHere?: PanelWorkspaceClosedPlaceV4;
  /**
   * The width the user gave the column a low window goes on with this panel in
   * (`moveRowsThatCannotFit`). That column is the window's, not the arrangement's — a higher window
   * shows the panel in its own column again, and a low one the next column this wide.
   */
  overflowWidth?: number;
  /**
   * The panel was opened where its column had no room for it and went on beside it
   * (`activatePanelWorkspacePanelV4` — opening a panel does not squeeze the ones that stand,
   * ADR-186). While a window has no room for all the column's panels at their own heights, it
   * stands in the next column. That column is the window's: the arrangement keeps the panel in
   * its own, and a window with room for all shows it there. Decided once, when the panel is
   * opened — a window's height does not move a panel from one side to the other. Absent, the
   * panel is the column's (squeezed with the others in a window too low for them).
   *
   * The number is the order such panels of a cluster were opened in — their order beside.
   */
  overflows?: number;
}

export interface PanelWorkspaceClosedPlaceV4 {
  width: number;
  with: PanelId[];
  /**
   * The panels that took the room it left when it was closed, each with the mark (`overflows`)
   * it had until then (`activatePanelWorkspacePanelV4`). Opened here again, they stand as before.
   */
  moved?: { panelId: PanelId; overflows?: number }[];
  /**
   * With `moved`: the other panels the cluster showed then. While it shows none but those, the
   * panel is opened here as it was closed; with another shown, only where that leaves the panels
   * short of no more than opening it as any other panel does.
   */
  shown?: PanelId[];
}

export interface PanelWorkspaceColumnV4 {
  id: string;
  width: number;
  rows: PanelWorkspaceRowV4[];
}

export interface PanelWorkspaceClusterV4 {
  id: string;
  placementZone: PanelWorkspacePlacementZone;
  /** Resize-preserved displacement from the zone's computed origin. */
  originOffset?: { x: number; y: number };
  columns: PanelWorkspaceColumnV4[];
}

export interface PanelWorkspaceLayoutV4 {
  version: typeof PANEL_WORKSPACE_LAYOUT_V4_VERSION;
  migrationSource?: PanelWorkspaceMigrationSourceV4;
  visibility: Partial<Record<PanelId, boolean>>;
  railOrder: Record<PanelWorkspaceRailSide, PanelId[]>;
  clusters: PanelWorkspaceClusterV4[];
  clusterFocusOrder: string[];
}

export interface PanelWorkspaceSolvedClusterGeometryV4 extends PanelFrameGeometry {
  clusterId: string;
  placementZone: PanelWorkspacePlacementZone;
}

export interface PanelWorkspaceSolvedFrameGeometryV4 extends PanelFrameGeometry {
  clusterId: string;
  placementZone: PanelWorkspacePlacementZone;
}

export interface PanelWorkspaceLayoutSolutionV4 {
  layout: PanelWorkspaceLayoutV4;
  surfaceRect: PanelWorkspaceRect;
  clusterGeometries: ReadonlyMap<string, PanelWorkspaceSolvedClusterGeometryV4>;
  frameGeometries: ReadonlyMap<PanelId, PanelWorkspaceSolvedFrameGeometryV4>;
  visiblePanelIds: ReadonlySet<PanelId>;
}

interface RawPanelWorkspaceRowV4 {
  panelId: string;
  height: number;
  closedHere?: {
    width: number;
    with: string[];
    moved?: { panelId: string; overflows?: number }[];
    shown?: string[];
  };
  overflowWidth?: number;
  overflows?: number;
}

/** A row's `overflowWidth` as stored, or nothing where it is not one (it is only a preference). */
function overflowWidthOf(value: unknown): { overflowWidth?: number } {
  return isFiniteNumber(value) && value > 0 ? { overflowWidth: value } : {};
}

/** A row's `overflows` as stored, or nothing where it is not set. */
function overflowsOf(value: unknown): { overflows?: number } {
  return isFiniteNumber(value) && value > 0 ? { overflows: value } : {};
}

/** A row's `closedHere` as stored, or nothing where it is not one (it is only a preference). */
function closedPlaceOf(
  value: unknown,
): RawPanelWorkspaceRowV4["closedHere"] | undefined {
  if (
    !isRecord(value) ||
    !isFiniteNumber(value.width) ||
    !Array.isArray(value.with) ||
    !value.with.every(isNonEmptyString)
  )
    return undefined;
  const moved = (Array.isArray(value.moved) ? value.moved : []).flatMap(
    (item) =>
      isRecord(item) && isNonEmptyString(item.panelId)
        ? [{ panelId: item.panelId, ...overflowsOf(item.overflows) }]
        : [],
  );
  const shown = Array.isArray(value.shown)
    ? value.shown.filter(isNonEmptyString)
    : [];
  return {
    width: value.width,
    with: [...value.with],
    ...(moved.length > 0 ? { moved, shown } : {}),
  };
}

interface RawPanelWorkspaceColumnV4 {
  id: string;
  width: number;
  rows: RawPanelWorkspaceRowV4[];
}

interface RawPanelWorkspaceClusterV4 {
  id: string;
  placementZone: PanelWorkspacePlacementZone;
  originOffset?: { x: number; y: number };
  columns: RawPanelWorkspaceColumnV4[];
}

interface RawPanelWorkspaceLayoutV4 {
  migrationSource?: PanelWorkspaceMigrationSourceV4;
  visibility: Record<string, boolean>;
  railOrder: Record<PanelWorkspaceRailSide, string[]>;
  clusters: RawPanelWorkspaceClusterV4[];
  clusterFocusOrder: string[];
}

const RAIL_SIDES: readonly PanelWorkspaceRailSide[] = [
  "left",
  "right",
  "bottom",
];

function readOriginOffset(
  value: unknown,
): { x: number; y: number } | undefined {
  if (
    !isRecord(value) ||
    !isFiniteNumber(value.x) ||
    !isFiniteNumber(value.y)
  ) {
    return undefined;
  }
  return { x: value.x, y: value.y };
}

export function panelWorkspaceZoneOrigin(
  placementZone: PanelWorkspacePlacementZone,
  surfaceRect: PanelWorkspaceRect,
  clusterSize: { width: number; height: number },
): { x: number; y: number } {
  const remainingWidth = Math.max(0, surfaceRect.width - clusterSize.width);
  const remainingHeight = Math.max(0, surfaceRect.height - clusterSize.height);
  const x =
    placementZone.endsWith("left") || placementZone === "left"
      ? 0
      : placementZone.endsWith("right") || placementZone === "right"
        ? remainingWidth
        : remainingWidth / 2;
  const y =
    placementZone.startsWith("top") || placementZone === "top"
      ? 0
      : placementZone.startsWith("bottom") || placementZone === "bottom"
        ? remainingHeight
        : remainingHeight / 2;
  return { x, y };
}

export function isPanelWorkspacePlacementZone(
  value: unknown,
): value is PanelWorkspacePlacementZone {
  return (
    typeof value === "string" &&
    PANEL_WORKSPACE_PLACEMENT_ZONES.includes(
      value as PanelWorkspacePlacementZone,
    )
  );
}

export function validatePanelWorkspacePlacementSurface(
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspaceRect> {
  if (
    !isFiniteNumber(surfaceRect.width) ||
    !isFiniteNumber(surfaceRect.height) ||
    surfaceRect.width <= 0 ||
    surfaceRect.height <= 0
  ) {
    return {
      ok: false,
      error: "Panel placement surface must have finite non-zero dimensions",
    };
  }
  return {
    ok: true,
    value: { width: surfaceRect.width, height: surfaceRect.height },
  };
}

function registryMap(
  registry: readonly PanelWorkspaceRegistryEntry[],
): PanelWorkspaceResult<Map<PanelId, PanelWorkspaceRegistryEntry>> {
  const entries = new Map<PanelId, PanelWorkspaceRegistryEntry>();
  for (const entry of registry) {
    if (entries.has(entry.id)) {
      return {
        ok: false,
        error: `Duplicate panel registry id "${entry.id}"`,
      };
    }
    if (
      !RAIL_SIDES.includes(entry.defaultPosition) ||
      !isFiniteNumber(entry.minWidth) ||
      !isFiniteNumber(entry.maxWidth) ||
      !isFiniteNumber(entry.defaultWidth) ||
      !isFiniteNumber(entry.minHeight) ||
      !isFiniteNumber(entry.maxHeight) ||
      !isFiniteNumber(entry.defaultHeight) ||
      entry.minWidth <= 0 ||
      entry.minHeight <= 0 ||
      entry.maxWidth < entry.minWidth ||
      entry.maxHeight < entry.minHeight
    ) {
      return {
        ok: false,
        error: `Invalid panel registry entry "${entry.id}"`,
      };
    }
    entries.set(entry.id, entry);
  }
  return { ok: true, value: entries };
}

function parseRawLayout(
  input: unknown,
): PanelWorkspaceResult<RawPanelWorkspaceLayoutV4> {
  if (!isRecord(input) || input.version !== PANEL_WORKSPACE_LAYOUT_V4_VERSION) {
    return { ok: false, error: "Panel layout is not a v4 record" };
  }
  if (!isRecord(input.visibility) || !isRecord(input.railOrder)) {
    return { ok: false, error: "Invalid v4 visibility or railOrder" };
  }

  const visibility: Record<string, boolean> = {};
  for (const [panelId, visible] of Object.entries(input.visibility)) {
    if (typeof visible !== "boolean") {
      return { ok: false, error: `Invalid visibility for "${panelId}"` };
    }
    visibility[panelId] = visible;
  }

  const railOrder = {
    left: parseStringArray(input.railOrder.left),
    right: parseStringArray(input.railOrder.right),
    bottom: parseStringArray(input.railOrder.bottom),
  };
  if (!railOrder.left || !railOrder.right || !railOrder.bottom) {
    return { ok: false, error: "Invalid v4 rail order" };
  }

  if (!Array.isArray(input.clusters)) {
    return { ok: false, error: "Invalid v4 clusters" };
  }
  const clusters: RawPanelWorkspaceClusterV4[] = [];
  for (const clusterValue of input.clusters) {
    if (
      !isRecord(clusterValue) ||
      !isNonEmptyString(clusterValue.id) ||
      !isPanelWorkspacePlacementZone(clusterValue.placementZone) ||
      !Array.isArray(clusterValue.columns)
    ) {
      return { ok: false, error: "Invalid v4 cluster" };
    }
    const columns: RawPanelWorkspaceColumnV4[] = [];
    for (const columnValue of clusterValue.columns) {
      if (
        !isRecord(columnValue) ||
        !isNonEmptyString(columnValue.id) ||
        !isFiniteNumber(columnValue.width) ||
        !Array.isArray(columnValue.rows)
      ) {
        return { ok: false, error: "Invalid v4 column" };
      }
      const rows: RawPanelWorkspaceRowV4[] = [];
      for (const rowValue of columnValue.rows) {
        if (
          !isRecord(rowValue) ||
          !isNonEmptyString(rowValue.panelId) ||
          !isFiniteNumber(rowValue.height)
        ) {
          return { ok: false, error: "Invalid v4 row" };
        }
        const closedHere = closedPlaceOf(rowValue.closedHere);
        rows.push({
          panelId: rowValue.panelId,
          height: rowValue.height,
          ...(closedHere ? { closedHere } : {}),
          ...overflowWidthOf(rowValue.overflowWidth),
          ...overflowsOf(rowValue.overflows),
        });
      }
      columns.push({ id: columnValue.id, width: columnValue.width, rows });
    }
    clusters.push({
      id: clusterValue.id,
      placementZone: clusterValue.placementZone,
      originOffset: readOriginOffset(clusterValue.originOffset),
      columns,
    });
  }

  const clusterFocusOrder = parseStringArray(input.clusterFocusOrder);
  if (!clusterFocusOrder) {
    return { ok: false, error: "Invalid v4 cluster focus order" };
  }

  let migrationSource: PanelWorkspaceMigrationSourceV4 | undefined;
  if (input.migrationSource !== undefined) {
    if (
      !isRecord(input.migrationSource) ||
      input.migrationSource.version !== 3 ||
      !isNonEmptyString(input.migrationSource.migrationId)
    ) {
      return { ok: false, error: "Invalid v4 migration source" };
    }
    migrationSource = {
      version: 3,
      migrationId: input.migrationSource.migrationId,
    };
  }

  return {
    ok: true,
    value: {
      ...(migrationSource ? { migrationSource } : {}),
      visibility,
      railOrder: {
        left: railOrder.left,
        right: railOrder.right,
        bottom: railOrder.bottom,
      },
      clusters,
      clusterFocusOrder,
    },
  };
}

function rawToTypedLayout(
  raw: RawPanelWorkspaceLayoutV4,
): PanelWorkspaceLayoutV4 {
  return {
    version: PANEL_WORKSPACE_LAYOUT_V4_VERSION,
    ...(raw.migrationSource
      ? { migrationSource: { ...raw.migrationSource } }
      : {}),
    visibility: Object.fromEntries(
      Object.entries(raw.visibility).map(([panelId, visible]) => [
        panelId as PanelId,
        visible,
      ]),
    ),
    railOrder: {
      left: raw.railOrder.left.map((panelId) => panelId as PanelId),
      right: raw.railOrder.right.map((panelId) => panelId as PanelId),
      bottom: raw.railOrder.bottom.map((panelId) => panelId as PanelId),
    },
    clusters: raw.clusters.map((cluster) => ({
      id: cluster.id,
      placementZone: cluster.placementZone,
      ...(cluster.originOffset
        ? { originOffset: { ...cluster.originOffset } }
        : {}),
      columns: cluster.columns.map((column) => ({
        id: column.id,
        width: column.width,
        rows: column.rows.map((row) => ({
          panelId: row.panelId as PanelId,
          height: row.height,
          ...(row.closedHere
            ? {
                closedHere: {
                  width: row.closedHere.width,
                  with: row.closedHere.with as PanelId[],
                  ...(row.closedHere.moved
                    ? {
                        moved: row.closedHere.moved.map((item) => ({
                          ...item,
                          panelId: item.panelId as PanelId,
                        })),
                        shown: (row.closedHere.shown ?? []) as PanelId[],
                      }
                    : {}),
                },
              }
            : {}),
          ...overflowWidthOf(row.overflowWidth),
          ...overflowsOf(row.overflows),
        })),
      })),
    })),
    clusterFocusOrder: [...raw.clusterFocusOrder],
  };
}

function fitTrackSizes(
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
function moveRowsThatCannotFit(
  cluster: PanelWorkspaceClusterV4,
  entries: ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>,
  visibility: Partial<Record<PanelId, boolean>>,
  surfaceRect: PanelWorkspaceRect,
  usedColumnIds: Set<string>,
): void {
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
        ]) <= surfaceRect.width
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
  ): void => {
    if (ownHeight(rows) <= surfaceRect.height + FIT_ROUNDING) return;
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
  // Each column in the order of its rows, the panels it took under its own in the order of the
  // column they left — the order a higher window shows them in (2026-12-25, user decision;
  // before, in the order opened: two panels changed places with the window's height, or when
  // the panels of their column were closed).
  for (const column of cluster.columns) {
    const taken = (row: PanelWorkspaceRowV4) =>
      arranged.get(row)?.column !== column;
    column.rows = column.rows.toSorted(
      (a, b) =>
        Number(taken(a)) - Number(taken(b)) ||
        (arranged.get(a)?.index ?? 0) - (arranged.get(b)?.index ?? 0),
    );
  }
}

function fitClusterToSurface(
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

function railSideByPanel(
  railOrder: Record<PanelWorkspaceRailSide, PanelId[]>,
): Map<PanelId, PanelWorkspaceRailSide> {
  const result = new Map<PanelId, PanelWorkspaceRailSide>();
  for (const side of RAIL_SIDES) {
    for (const panelId of railOrder[side]) result.set(panelId, side);
  }
  return result;
}

/** The place a hidden row was closed at (`closedHere`) — it goes with the panel shown again. */
function closedPlace(
  row: PanelWorkspaceRowV4,
  visible: boolean,
  entries: ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>,
): Pick<PanelWorkspaceRowV4, "closedHere"> {
  const closed = visible ? undefined : closedPlaceOf(row.closedHere);
  if (!closed) return {};
  const moved = (closed.moved ?? []).flatMap((item) =>
    entries.has(item.panelId as PanelId)
      ? [{ ...item, panelId: item.panelId as PanelId }]
      : [],
  );
  return {
    closedHere: {
      width: closed.width,
      with: closed.with.filter((id): id is PanelId =>
        entries.has(id as PanelId),
      ),
      ...(moved.length > 0
        ? {
            moved,
            shown: (closed.shown ?? []).filter((id): id is PanelId =>
              entries.has(id as PanelId),
            ),
          }
        : {}),
    },
  };
}

function defaultColumnIndex(
  cluster: PanelWorkspaceClusterV4,
  side: PanelWorkspaceRailSide,
): number {
  if (cluster.columns.length === 0) return 0;
  if (side === "left") return cluster.columns.length - 1;
  return 0;
}

/** `fit: false` keeps the arrangement as the user made it, for a larger window than this one. */
export function normalizePanelWorkspaceLayoutV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  { fit = true }: { fit?: boolean } = {},
): PanelWorkspaceResult<PanelWorkspaceLayoutV4> {
  const surface = validatePanelWorkspacePlacementSurface(surfaceRect);
  if (!surface.ok) return surface;
  const entriesResult = registryMap(registry);
  if (!entriesResult.ok) return entriesResult;
  const entries = entriesResult.value;

  const railOrder: Record<PanelWorkspaceRailSide, PanelId[]> = {
    left: [],
    right: [],
    bottom: [],
  };
  const railSeen = new Set<PanelId>();
  for (const side of RAIL_SIDES) {
    const source = Array.isArray(layout.railOrder?.[side])
      ? layout.railOrder[side]
      : [];
    for (const panelId of source) {
      if (!entries.has(panelId) || railSeen.has(panelId)) continue;
      railSeen.add(panelId);
      railOrder[side].push(panelId);
    }
  }
  for (const entry of registry) {
    if (railSeen.has(entry.id)) continue;
    railSeen.add(entry.id);
    railOrder[entry.defaultPosition].push(entry.id);
  }

  const visibility: Partial<Record<PanelId, boolean>> = {};
  for (const entry of registry) {
    visibility[entry.id] = layout.visibility?.[entry.id] === true;
  }

  const clusters: PanelWorkspaceClusterV4[] = [];
  const clusterByZone = new Map<
    PanelWorkspacePlacementZone,
    PanelWorkspaceClusterV4
  >();
  const usedClusterIds = new Set<string>();
  const usedColumnIds = new Set<string>();
  const placedPanelIds = new Set<PanelId>();

  for (const sourceCluster of Array.isArray(layout.clusters)
    ? layout.clusters
    : []) {
    if (
      !sourceCluster ||
      !isNonEmptyString(sourceCluster.id) ||
      !isPanelWorkspacePlacementZone(sourceCluster.placementZone) ||
      !Array.isArray(sourceCluster.columns)
    ) {
      continue;
    }
    let targetCluster = clusterByZone.get(sourceCluster.placementZone);
    if (!targetCluster) {
      targetCluster = {
        id: uniqueId(sourceCluster.id, usedClusterIds),
        placementZone: sourceCluster.placementZone,
        ...(sourceCluster.originOffset
          ? { originOffset: { ...sourceCluster.originOffset } }
          : {}),
        columns: [],
      };
      clusterByZone.set(sourceCluster.placementZone, targetCluster);
      clusters.push(targetCluster);
    }

    sourceCluster.columns.forEach((sourceColumn, sourceColumnIndex) => {
      if (!sourceColumn || !Array.isArray(sourceColumn.rows)) return;
      const targetColumnIndex = Math.min(
        sourceColumnIndex,
        MAX_PANEL_WORKSPACE_COLUMNS - 1,
      );
      let targetColumn = targetCluster?.columns[targetColumnIndex];
      if (!targetColumn && targetCluster) {
        targetColumn = {
          id: uniqueId(
            isNonEmptyString(sourceColumn.id)
              ? sourceColumn.id
              : `${targetCluster.id}:column:${targetColumnIndex}`,
            usedColumnIds,
          ),
          width: isFiniteNumber(sourceColumn.width) ? sourceColumn.width : 1,
          rows: [],
        };
        targetCluster.columns[targetColumnIndex] = targetColumn;
      }
      if (!targetColumn) return;
      for (const sourceRow of sourceColumn.rows) {
        const entry = entries.get(sourceRow?.panelId);
        if (!entry || placedPanelIds.has(entry.id)) continue;
        placedPanelIds.add(entry.id);
        targetColumn.rows.push({
          panelId: entry.id,
          height: isFiniteNumber(sourceRow.height)
            ? sourceRow.height
            : entry.defaultHeight,
          ...closedPlace(sourceRow, visibility[entry.id] === true, entries),
          ...overflowWidthOf(sourceRow.overflowWidth),
          ...overflowsOf(sourceRow.overflows),
        });
      }
    });
  }

  for (const cluster of clusters) {
    cluster.columns = cluster.columns.filter(
      (column) => column.rows.length > 0,
    );
  }
  for (let index = clusters.length - 1; index >= 0; index -= 1) {
    const cluster = clusters[index];
    if (!cluster || cluster.columns.length > 0) continue;
    clusters.splice(index, 1);
    clusterByZone.delete(cluster.placementZone);
  }

  const sideByPanel = railSideByPanel(railOrder);
  for (const entry of registry) {
    if (placedPanelIds.has(entry.id)) continue;
    const side = sideByPanel.get(entry.id) ?? entry.defaultPosition;
    const placementZone = PANEL_WORKSPACE_DEFAULT_ZONE_BY_RAIL[side];
    let cluster = clusterByZone.get(placementZone);
    if (!cluster) {
      cluster = {
        id: uniqueId(`zone:${placementZone}`, usedClusterIds),
        placementZone,
        columns: [],
      };
      clusterByZone.set(placementZone, cluster);
      clusters.push(cluster);
    }
    const columnIndex = defaultColumnIndex(cluster, side);
    let column = cluster.columns[columnIndex];
    if (!column) {
      column = {
        id: uniqueId(`${cluster.id}:column:${columnIndex}`, usedColumnIds),
        width: entry.defaultWidth,
        rows: [],
      };
      cluster.columns[columnIndex] = column;
    }
    // (Placed hidden: the column keeps its width — the panel's own is taken when it is opened,
    //  `activatePanelWorkspacePanelV4`.)
    column.rows.push({ panelId: entry.id, height: entry.defaultHeight });
    visibility[entry.id] = false;
    placedPanelIds.add(entry.id);
  }

  if (fit)
    for (const cluster of clusters) {
      moveRowsThatCannotFit(
        cluster,
        entries,
        visibility,
        surface.value,
        usedColumnIds,
      );
      fitClusterToSurface(cluster, entries, visibility, surface.value);
    }

  const clusterIds = clusters.map((cluster) => cluster.id);
  const clusterIdSet = new Set(clusterIds);
  const validFocusOrder: string[] = [];
  for (const clusterId of Array.isArray(layout.clusterFocusOrder)
    ? layout.clusterFocusOrder
    : []) {
    if (!clusterIdSet.has(clusterId) || validFocusOrder.includes(clusterId)) {
      continue;
    }
    validFocusOrder.push(clusterId);
  }
  const missingFocusIds = clusterIds.filter(
    (clusterId) => !validFocusOrder.includes(clusterId),
  );

  return {
    ok: true,
    value: {
      version: PANEL_WORKSPACE_LAYOUT_V4_VERSION,
      ...(layout.migrationSource?.version === 3 &&
      isNonEmptyString(layout.migrationSource.migrationId)
        ? { migrationSource: { ...layout.migrationSource } }
        : {}),
      visibility,
      railOrder,
      clusters,
      clusterFocusOrder: [...missingFocusIds, ...validFocusOrder],
    },
  };
}

export function parsePanelWorkspaceLayoutV4(
  input: unknown,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  options?: { fit?: boolean },
): PanelWorkspaceResult<PanelWorkspaceLayoutV4> {
  const raw = parseRawLayout(input);
  if (!raw.ok) return raw;
  return normalizePanelWorkspaceLayoutV4(
    rawToTypedLayout(raw.value),
    registry,
    surfaceRect,
    options,
  );
}

export function solvePanelWorkspaceLayoutV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspaceLayoutSolutionV4> {
  const normalized = normalizePanelWorkspaceLayoutV4(
    layout,
    registry,
    surfaceRect,
  );
  if (!normalized.ok) return normalized;

  const clusterGeometries = new Map<
    string,
    PanelWorkspaceSolvedClusterGeometryV4
  >();
  const frameGeometries = new Map<
    PanelId,
    PanelWorkspaceSolvedFrameGeometryV4
  >();
  const visiblePanelIds = new Set<PanelId>();

  for (const cluster of normalized.value.clusters) {
    const visibleColumns = cluster.columns.flatMap((column) => {
      const rows = column.rows.filter(
        (row) => normalized.value.visibility[row.panelId] === true,
      );
      return rows.length > 0 ? [{ column, rows }] : [];
    });
    if (visibleColumns.length === 0) continue;

    const width =
      visibleColumns.reduce((sum, { column }) => sum + column.width, 0) +
      PANEL_WORKSPACE_GAP * Math.max(0, visibleColumns.length - 1);
    const height = Math.max(
      0,
      ...visibleColumns.map(
        ({ rows }) =>
          rows.reduce((sum, row) => sum + row.height, 0) +
          PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1),
      ),
    );
    const origin = panelWorkspaceZoneOrigin(
      cluster.placementZone,
      surfaceRect,
      { width, height },
    );
    const originOffset = cluster.originOffset ?? { x: 0, y: 0 };
    const resolvedOrigin = {
      x: origin.x + originOffset.x,
      y: origin.y + originOffset.y,
    };
    clusterGeometries.set(cluster.id, {
      clusterId: cluster.id,
      placementZone: cluster.placementZone,
      x: resolvedOrigin.x,
      y: resolvedOrigin.y,
      width,
      height,
    });

    let columnX = resolvedOrigin.x;
    for (const { column, rows } of visibleColumns) {
      let rowY = resolvedOrigin.y;
      for (const row of rows) {
        visiblePanelIds.add(row.panelId);
        frameGeometries.set(row.panelId, {
          clusterId: cluster.id,
          placementZone: cluster.placementZone,
          x: columnX,
          y: rowY,
          width: column.width,
          height: row.height,
        });
        rowY += row.height + PANEL_WORKSPACE_GAP;
      }
      columnX += column.width + PANEL_WORKSPACE_GAP;
    }
  }

  return {
    ok: true,
    value: {
      layout: normalized.value,
      surfaceRect: { ...surfaceRect },
      clusterGeometries,
      frameGeometries,
      visiblePanelIds,
    },
  };
}

export function createDefaultPanelWorkspaceLayoutV4(
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  initialVisibility: Partial<Record<PanelId, boolean>> = {},
  options?: { fit?: boolean },
): PanelWorkspaceResult<PanelWorkspaceLayoutV4> {
  const railOrder: Record<PanelWorkspaceRailSide, PanelId[]> = {
    left: [],
    right: [],
    bottom: [],
  };
  for (const entry of registry) railOrder[entry.defaultPosition].push(entry.id);

  const clusters: PanelWorkspaceClusterV4[] = [];
  for (const side of RAIL_SIDES) {
    const sideEntries = registry.filter(
      (entry) => entry.defaultPosition === side,
    );
    if (sideEntries.length === 0) continue;
    const placementZone = PANEL_WORKSPACE_DEFAULT_ZONE_BY_RAIL[side];
    // A column is as wide as the panel that opens it asks for: the first one shown in it. The
    // others stack at that width, as when they are opened one by one (`activatePanelWorkspacePanelV4`
    // — a panel's own width is taken when it opens a column). The widest of them all, hidden ones
    // too, made every reset layout as wide as the one panel that opens at the whole surface (Data).
    const opener =
      sideEntries.find((entry) => initialVisibility[entry.id] === true) ??
      sideEntries[0]!;
    clusters.push({
      id: `zone:${placementZone}`,
      placementZone,
      columns: [
        {
          id: `zone:${placementZone}:column:0`,
          width: opener.defaultWidth,
          rows: sideEntries.map((entry) => ({
            panelId: entry.id,
            height: entry.defaultHeight,
          })),
        },
      ],
    });
  }

  return normalizePanelWorkspaceLayoutV4(
    {
      version: PANEL_WORKSPACE_LAYOUT_V4_VERSION,
      visibility: Object.fromEntries(
        registry.map((entry) => [
          entry.id,
          initialVisibility[entry.id] === true,
        ]),
      ),
      railOrder,
      clusters,
      clusterFocusOrder: clusters.map((cluster) => cluster.id),
    },
    registry,
    surfaceRect,
    options,
  );
}
