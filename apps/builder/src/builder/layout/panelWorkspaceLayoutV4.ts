import { parseStringArray, uniqueId } from "./panelWorkspaceValues";
import {
  fitPanelWorkspaceClustersToRooms,
  type PanelWorkspaceClusterRoom,
} from "./panelWorkspaceClusterRooms";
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
   * (`panelWorkspaceClusterRows`). That column is the window's, not the arrangement's — a higher window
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
  /**
   * What the cluster was when a shown panel was opened, for its closing: the other panels it
   * showed, and what the opening took away. An opening makes panels opened without room
   * (`overflows`) their column's own — ones that stood in this panel's column and went back to
   * theirs, and ones of this panel's column that stood beside with none of its own left: each
   * one's mark, and the places of the hidden panels closed beside them (`closedHere`)
   * (`activatePanelWorkspacePanelV4`). Closed while the cluster shows those and no other, all of
   * it is put back: opened and closed again, the cluster is as it was, and a panel closed before
   * that is opened where it was closed. Closed before a panel opened since, it leaves that one
   * the record. (Not once the user dropped a panel among them: they stand as the user left them.)
   *
   * `short`: how far the window left the cluster's panels short of their own heights already then
   * (kept since 2026-12-26). Closed while they are short of no more than that, the panel left
   * them no room its opening had taken: none of them moves into it — opened and closed is as not
   * opened, also where a boundary moved meanwhile left room beside.
   */
  sentBack?: PanelWorkspaceSentBackV4;
}

export interface PanelWorkspaceSentBackV4 {
  /** (Without a mark: one that had none, and the opening marked it — `closedHere.moved`.) */
  panels: { panelId: PanelId; overflows?: number }[];
  places?: { panelId: PanelId; closedHere: PanelWorkspaceClosedPlaceV4 }[];
  short?: number;
  shown: PanelId[];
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
   * Closing the panel put back what its opening had taken away (`sentBack`): `moved` are the ones
   * marked again so. Opened here again, it takes the same away again — their marks, and the
   * places of the hidden panels closed beside them.
   */
  undid?: true;
  /**
   * The other panels the cluster showed then (kept at every close since 2026-12-26; before, only
   * with `moved`). While it shows those and no other, the panel is opened here as it was closed —
   * closed and opened again, the cluster is as it was. With `moved` and another shown, only where
   * that leaves the panels short of no more than opening it as any other panel does.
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

interface RawPanelWorkspaceClosedPlaceV4 {
  width: number;
  with: string[];
  moved?: { panelId: string; overflows?: number }[];
  undid?: true;
  shown?: string[];
}

interface RawPanelWorkspaceRowV4 {
  panelId: string;
  height: number;
  closedHere?: RawPanelWorkspaceClosedPlaceV4;
  overflowWidth?: number;
  overflows?: number;
  sentBack?: {
    panels: { panelId: string; overflows?: number }[];
    places?: { panelId: string; closedHere: RawPanelWorkspaceClosedPlaceV4 }[];
    short?: number;
    shown: string[];
  };
}

/** A row's `sentBack` as stored, or nothing where it is not one (it is only a preference). */
function sentBackOf(value: unknown): Pick<RawPanelWorkspaceRowV4, "sentBack"> {
  if (
    !isRecord(value) ||
    !Array.isArray(value.panels) ||
    !Array.isArray(value.shown)
  )
    return {};
  const panels = value.panels.flatMap((item) =>
    isRecord(item) && isNonEmptyString(item.panelId)
      ? [{ panelId: item.panelId, ...overflowsOf(item.overflows) }]
      : [],
  );
  const places = (Array.isArray(value.places) ? value.places : []).flatMap(
    (item) => {
      const closedHere = isRecord(item)
        ? closedPlaceOf(item.closedHere)
        : undefined;
      return closedHere && isRecord(item) && isNonEmptyString(item.panelId)
        ? [{ panelId: item.panelId, closedHere }]
        : [];
    },
  );
  const short =
    isFiniteNumber(value.short) && value.short >= 0
      ? { short: value.short }
      : {};
  return panels.length > 0 || short.short !== undefined
    ? {
        sentBack: {
          panels,
          ...(places.length > 0 ? { places } : {}),
          ...short,
          shown: value.shown.filter(isNonEmptyString),
        },
      }
    : {};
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
): RawPanelWorkspaceClosedPlaceV4 | undefined {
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
    : undefined;
  return {
    width: value.width,
    with: [...value.with],
    ...(moved.length > 0 ? { moved } : {}),
    ...(moved.length > 0 && value.undid === true ? { undid: true } : {}),
    ...(shown ? { shown } : {}),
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
          ...sentBackOf(rowValue.sentBack),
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
                closedHere: closedPlaceOf(
                  row.closedHere,
                ) as PanelWorkspaceClosedPlaceV4,
              }
            : {}),
          ...overflowWidthOf(row.overflowWidth),
          ...overflowsOf(row.overflows),
          ...(sentBackOf(row.sentBack) as Pick<
            PanelWorkspaceRowV4,
            "sentBack"
          >),
        })),
      })),
    })),
    clusterFocusOrder: [...raw.clusterFocusOrder],
  };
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
  row: Pick<PanelWorkspaceRowV4, "closedHere">,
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
      ...(moved.length > 0 ? { moved } : {}),
      ...(moved.length > 0 && closed.undid ? { undid: true } : {}),
      ...(closed.shown
        ? {
            shown: closed.shown.filter((id): id is PanelId =>
              entries.has(id as PanelId),
            ),
          }
        : {}),
    },
  };
}

/** What a shown row's opening took away (`sentBack`) — it goes with the panel hidden. */
function sentBack(
  row: PanelWorkspaceRowV4,
  visible: boolean,
  entries: ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>,
): Pick<PanelWorkspaceRowV4, "sentBack"> {
  const sent = visible ? sentBackOf(row.sentBack).sentBack : undefined;
  if (!sent) return {};
  const panels = sent.panels.flatMap((item) =>
    entries.has(item.panelId as PanelId)
      ? [{ ...item, panelId: item.panelId as PanelId }]
      : [],
  );
  const places = (sent.places ?? []).flatMap((item) => {
    const panelId = item.panelId as PanelId;
    const { closedHere } = closedPlace(
      { closedHere: item.closedHere as PanelWorkspaceClosedPlaceV4 },
      false,
      entries,
    );
    return closedHere && entries.has(panelId) ? [{ panelId, closedHere }] : [];
  });
  return panels.length > 0 || sent.short !== undefined
    ? {
        sentBack: {
          panels,
          ...(places.length > 0 ? { places } : {}),
          ...(sent.short !== undefined ? { short: sent.short } : {}),
          shown: sent.shown.filter((id): id is PanelId =>
            entries.has(id as PanelId),
          ),
        },
      }
    : {};
}

function defaultColumnIndex(
  cluster: PanelWorkspaceClusterV4,
  side: PanelWorkspaceRailSide,
): number {
  if (cluster.columns.length === 0) return 0;
  if (side === "left") return cluster.columns.length - 1;
  return 0;
}

/**
 * How far a layout is fitted to the window: all (`true`), not at all (`false` — the arrangement
 * as the user made it, for a larger window than this one), or its columns alone (`"columns"` —
 * the panels in the columns the window shows them in, every height and width as arranged).
 * `"places"` is for a layout fitted already: it is left as it is.
 */
export type PanelWorkspaceFit = boolean | "columns" | "places";

export function normalizePanelWorkspaceLayoutV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  options: { fit?: PanelWorkspaceFit } = {},
): PanelWorkspaceResult<PanelWorkspaceLayoutV4> {
  const normalized = normalizeWithRooms(layout, registry, surfaceRect, options);
  return normalized.ok
    ? { ok: true, value: normalized.value.layout }
    : normalized;
}

/**
 * The layout in its normal form and — fitted — where the window stands each shown cluster
 * (ADR-354: the clusters of a line share its height, `fitPanelWorkspaceClustersToRooms`).
 */
function normalizeWithRooms(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  { fit = true }: { fit?: PanelWorkspaceFit } = {},
): PanelWorkspaceResult<{
  layout: PanelWorkspaceLayoutV4;
  rooms: ReadonlyMap<string, PanelWorkspaceClusterRoom>;
}> {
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
          ...sentBack(sourceRow, visibility[entry.id] === true, entries),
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

  const rooms = fit
    ? fitPanelWorkspaceClustersToRooms(
        clusters,
        entries,
        visibility,
        surface.value,
        usedColumnIds,
        fit,
      )
    : new Map<string, PanelWorkspaceClusterRoom>();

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
      layout: {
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
      rooms,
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

/**
 * The frames the window shows `layout` in. `fitted: true` for a layout fitted to this window
 * already (the runtime's): it is shown as it is — fitting it again gives the same, and what the
 * runtime holds is what is on the screen.
 */
export function solvePanelWorkspaceLayoutV4(
  layout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  { fitted: alreadyFitted = false }: { fitted?: boolean } = {},
): PanelWorkspaceResult<PanelWorkspaceLayoutSolutionV4> {
  const normalized = normalizeWithRooms(layout, registry, surfaceRect, {
    fit: alreadyFitted ? "places" : true,
  });
  if (!normalized.ok) return normalized;
  const { layout: fitted, rooms } = normalized.value;

  const clusterGeometries = new Map<
    string,
    PanelWorkspaceSolvedClusterGeometryV4
  >();
  const frameGeometries = new Map<
    PanelId,
    PanelWorkspaceSolvedFrameGeometryV4
  >();
  const visiblePanelIds = new Set<PanelId>();

  for (const cluster of fitted.clusters) {
    const room = rooms.get(cluster.id);
    if (!room) continue;
    clusterGeometries.set(cluster.id, {
      clusterId: cluster.id,
      placementZone: cluster.placementZone,
      ...room,
    });

    let columnX = room.x;
    for (const column of cluster.columns) {
      const rows = column.rows.filter(
        (row) => fitted.visibility[row.panelId] === true,
      );
      if (rows.length === 0) continue;
      let rowY = room.y;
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
      layout: fitted,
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
