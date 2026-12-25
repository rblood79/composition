import type {
  PanelConfig,
  PanelFrameGeometry,
  PanelId,
  PanelResizeEdge,
} from "../panels/core/types";
import {
  createPanelWorkspaceRegistryEntry,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import { clonePanelWorkspaceLayoutV4 } from "./clonePanelWorkspaceLayoutV4";
import {
  fitPanelWorkspaceClustersToRooms,
  type PanelWorkspaceClusterRoom,
} from "./panelWorkspaceClusterRooms";
import { createPanelWorkspaceRuntime } from "./panelWorkspaceRuntime";
import type { PanelDropCandidate } from "./panelWorkspaceZoneDrop";
import {
  normalizePanelWorkspaceLayoutV4,
  PANEL_WORKSPACE_PLACEMENT_ZONES,
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspacePlacementZone,
  type PanelWorkspaceRowV4,
} from "./panelWorkspaceLayoutV4";

/**
 * ADR-354 — the registered panels' sizes, as `panels/core/panelConfigs.ts` gives them (that module
 * imports the panels themselves; `panelWorkspaceClusterRooms.static.test.ts` holds these to it).
 * The test registries of this folder give every panel much the same size, which hides what a panel
 * as wide as the workspace (Data) or as high as 600 (Code) does.
 */
export type RegisteredPanelSizes = Pick<
  PanelConfig,
  | "id"
  | "defaultPosition"
  | "minWidth"
  | "maxWidth"
  | "defaultWidth"
  | "minHeight"
  | "defaultHeight"
  | "hiddenFromRail"
>;

export const REGISTERED_PANEL_SIZES: readonly RegisteredPanelSizes[] = [
  {
    id: "navigator",
    defaultPosition: "left",
    minWidth: 228,
    maxWidth: 640,
    defaultHeight: 320,
  },
  {
    id: "components",
    defaultPosition: "left",
    minWidth: 228,
    maxWidth: 640,
    defaultHeight: 520,
  },
  {
    id: "datatable",
    defaultPosition: "left",
    minWidth: 228,
    maxWidth: "100%",
    defaultWidth: "100%",
    minHeight: 320,
    defaultHeight: 520,
  },
  {
    id: "theme",
    defaultPosition: "left",
    minWidth: 228,
    maxWidth: 640,
    defaultHeight: 520,
    hiddenFromRail: true,
  },
  {
    id: "settings",
    defaultPosition: "left",
    minWidth: 228,
    maxWidth: 1000,
    defaultWidth: 228,
    defaultHeight: 500,
    hiddenFromRail: true,
  },
  {
    id: "site",
    defaultPosition: "left",
    minWidth: 228,
    maxWidth: "100%",
    defaultWidth: 280,
    defaultHeight: 560,
    hiddenFromRail: true,
  },
  {
    id: "ai",
    defaultPosition: "right",
    minWidth: 228,
    maxWidth: 800,
    defaultWidth: 360,
    defaultHeight: 500,
  },
  {
    id: "properties",
    defaultPosition: "right",
    minWidth: 228,
    maxWidth: 640,
    defaultHeight: 520,
  },
  {
    id: "events",
    defaultPosition: "right",
    minWidth: 228,
    maxWidth: 800,
    defaultHeight: 520,
  },
  {
    id: "history",
    defaultPosition: "right",
    minWidth: 228,
    maxWidth: 640,
    defaultWidth: 320,
    defaultHeight: 450,
    hiddenFromRail: true,
  },
  {
    id: "codeView",
    defaultPosition: "right",
    minWidth: 320,
    maxWidth: "100%",
    defaultWidth: 480,
    defaultHeight: 600,
    hiddenFromRail: true,
  },
];

/** Workspace = window − rails 96 × window − 52 (the Builder's chrome). */
export const WORKSPACE_SIZES = [
  { name: "1280x720", width: 1184, height: 668 },
  { name: "1440x900", width: 1344, height: 848 },
  { name: "1700x1052", width: 1604, height: 1000 },
  { name: "1920x1080", width: 1824, height: 1028 },
  { name: "2560x1440", width: 2464, height: 1388 },
] as const;

export function registeredPanels(
  surface: PanelWorkspaceRect,
): PanelWorkspaceRegistryEntry[] {
  return REGISTERED_PANEL_SIZES.map((sizes) =>
    createPanelWorkspaceRegistryEntry(sizes as PanelConfig, surface),
  );
}

export const panelsOfRail = (
  side: "left" | "right",
  { onRail = false }: { onRail?: boolean } = {},
): PanelId[] =>
  REGISTERED_PANEL_SIZES.filter(
    (sizes) =>
      sizes.defaultPosition === side && !(onRail && sizes.hiddenFromRail),
  ).map((sizes) => sizes.id);

/** A cluster to arrange: its zone, its columns (each its width and rows), its displacement. */
export interface ArrangedCluster {
  zone: PanelWorkspacePlacementZone;
  columns: {
    width?: number;
    rows: (PanelId | PanelWorkspaceRowV4)[];
  }[];
  originOffset?: { x: number; y: number };
}

/**
 * An arrangement of the registered panels: every panel named is shown, at its registered height
 * and the first panel's registered width unless given.
 */
export function arrange(
  surface: PanelWorkspaceRect,
  clusters: readonly ArrangedCluster[],
  hidden: readonly PanelId[] = [],
): PanelWorkspaceLayoutV4 {
  const registry = registeredPanels(surface);
  const entry = (panelId: PanelId) =>
    registry.find((candidate) => candidate.id === panelId)!;
  const rowOf = (given: PanelId | PanelWorkspaceRowV4): PanelWorkspaceRowV4 =>
    typeof given === "string"
      ? { panelId: given, height: entry(given).defaultHeight }
      : given;
  const built = clusters.map((cluster) => ({
    id: `zone:${cluster.zone}`,
    placementZone: cluster.zone,
    ...(cluster.originOffset ? { originOffset: cluster.originOffset } : {}),
    columns: cluster.columns.map((column, index) => {
      const rows = column.rows.map(rowOf);
      return {
        id: `zone:${cluster.zone}:column:${index}`,
        width: column.width ?? entry(rows[0]!.panelId).defaultWidth,
        rows,
      };
    }),
  }));
  const shown = built.flatMap((cluster) =>
    cluster.columns.flatMap((column) => column.rows.map((row) => row.panelId)),
  );
  return {
    version: 4,
    visibility: Object.fromEntries(
      shown.map((panelId) => [panelId, !hidden.includes(panelId)]),
    ),
    railOrder: {
      left: panelsOfRail("left"),
      right: panelsOfRail("right"),
      bottom: [],
    },
    clusters: built,
    clusterFocusOrder: built.map((cluster) => cluster.id),
  };
}

/** One panel alone in a zone, at the registered sizes unless given. */
export const alone = (
  zone: PanelWorkspacePlacementZone,
  panelId: PanelId,
  sizes: { width?: number; height?: number } = {},
): ArrangedCluster => ({
  zone,
  columns: [
    {
      ...(sizes.width !== undefined ? { width: sizes.width } : {}),
      rows: [
        sizes.height !== undefined
          ? { panelId, height: sizes.height }
          : panelId,
      ],
    },
  ],
});

/** The area two frames share — judged from the frames alone, whatever stacking order they have. */
export function sharedArea(
  a: PanelFrameGeometry,
  b: PanelFrameGeometry,
): number {
  return (
    Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  );
}

/** How far a frame reaches out of the workspace, in CSS px (0 = inside). */
export function outsideBy(
  frame: PanelFrameGeometry,
  surface: PanelWorkspaceRect,
): number {
  return Math.max(
    0,
    -frame.x,
    -frame.y,
    frame.x + frame.width - surface.width,
    frame.y + frame.height - surface.height,
  );
}

/** The vertical line a zone stands in: clusters of one line share the workspace's height. */
export const lineOf = (
  zone: PanelWorkspacePlacementZone,
): "left" | "middle" | "right" =>
  zone.endsWith("left") ? "left" : zone.endsWith("right") ? "right" : "middle";

/** A frame with the cluster it is of. */
export type RoomFrame = PanelFrameGeometry & {
  clusterId: string;
  placementZone: PanelWorkspacePlacementZone;
};

/**
 * ADR-354 Phase 1 — an arrangement fitted to the window by the cluster rooms
 * (`fitPanelWorkspaceClustersToRooms`), apart from the Builder's own path: the fitted layout,
 * where each cluster stands, and the panels' frames.
 */
export function fittedToRooms(
  layout: PanelWorkspaceLayoutV4,
  surface: PanelWorkspaceRect,
  registry: readonly PanelWorkspaceRegistryEntry[] = registeredPanels(surface),
): {
  layout: PanelWorkspaceLayoutV4;
  rooms: Map<string, PanelWorkspaceClusterRoom>;
  frames: Map<PanelId, RoomFrame>;
} {
  const normal = normalizePanelWorkspaceLayoutV4(layout, registry, surface, {
    fit: false,
  });
  if (!normal.ok) throw new Error(normal.error);
  const fitted = clonePanelWorkspaceLayoutV4(normal.value);
  const rooms = fitPanelWorkspaceClustersToRooms(
    fitted.clusters,
    new Map(registry.map((entry) => [entry.id, entry])),
    fitted.visibility,
    surface,
    new Set(
      fitted.clusters.flatMap((cluster) =>
        cluster.columns.map((column) => column.id),
      ),
    ),
  );
  const frames = new Map<PanelId, RoomFrame>();
  for (const cluster of fitted.clusters) {
    const room = rooms.get(cluster.id);
    if (!room) continue;
    let x = room.x;
    for (const column of cluster.columns) {
      const rows = column.rows.filter(
        (row) => fitted.visibility[row.panelId] === true,
      );
      if (rows.length === 0) continue;
      let y = room.y;
      for (const row of rows) {
        frames.set(row.panelId, {
          clusterId: cluster.id,
          placementZone: cluster.placementZone,
          x,
          y,
          width: column.width,
          height: row.height,
        });
        y += row.height + 4;
      }
      x += column.width + 4;
    }
  }
  return { layout: fitted, rooms, frames };
}

// A small seeded generator (mulberry32): a failing arrangement is named by its seed.
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (from: number, to: number) =>
      from + Math.floor(next() * (to - from + 1)),
    pick: <T>(items: readonly T[]): T =>
      items[Math.floor(next() * items.length)]!,
    chance: (probability: number) => next() < probability,
  };
}

export const RANDOM_WINDOW_HEIGHTS = [300, 483, 512, 668, 848, 1000, 1388];
export const RANDOM_WINDOW_WIDTHS = [660, 900, 1184, 1604, 2464];
const PANEL_IDS = REGISTERED_PANEL_SIZES.map(({ id }) => id);

/** A random arrangement: clusters in random zones, one or two columns, marks, hidden panels. */
export function randomArrangement(seed: number, surface: PanelWorkspaceRect) {
  const rng = seededRandom(seed);
  const zones = [...PANEL_WORKSPACE_PLACEMENT_ZONES];
  const panels = [...PANEL_IDS];
  const take = <T>(items: T[]) =>
    items.splice(rng.int(0, items.length - 1), 1)[0]!;
  const clusters: ArrangedCluster[] = [];
  const hidden: PanelId[] = [];
  const count = rng.int(1, 5);
  for (let index = 0; index < count && panels.length > 0; index += 1) {
    const zone = take(zones);
    const columns: ArrangedCluster["columns"] = [];
    let mark = 0;
    for (
      let column = rng.int(1, 2);
      column > 0 && panels.length > 0;
      column -= 1
    ) {
      const rows: ArrangedCluster["columns"][number]["rows"] = [];
      for (let row = rng.int(1, 3); row > 0 && panels.length > 0; row -= 1) {
        const panelId = take(panels);
        if (rng.chance(0.15)) hidden.push(panelId);
        rows.push({
          panelId,
          height: rng.pick([160, 240, 320, 520, 520, 700]),
          ...(rng.chance(0.2) ? { overflows: (mark += 1) } : {}),
        });
      }
      columns.push({ width: rng.pick([228, 228, 280, 360, 640]), rows });
    }
    clusters.push({
      zone,
      columns,
      // (A displacement is what resizing a cluster in the middle of its line leaves — the
      //  Builder gives none to a cluster at the top or the bottom.)
      ...(rng.chance(0.5) && ["left", "center", "right"].includes(zone)
        ? { originOffset: { x: 0, y: rng.int(-300, 300) } }
        : {}),
    });
  }
  return arrange(surface, clusters, hidden);
}

/** One thing a user does to the workspace. */
export type WorkspaceOperation =
  | { kind: "toggle"; id: PanelId }
  | { kind: "zone"; id: PanelId; zone: PanelWorkspacePlacementZone }
  | { kind: "edge"; id: PanelId; target: PanelId; edge: PanelResizeEdge }
  | {
      kind: "resize";
      id: PanelId;
      edge: PanelResizeEdge;
      dx: number;
      dy: number;
    }
  | { kind: "window"; width: number; height: number };

const ZONE_GRID = [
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

/**
 * A runtime with the registered panels, driven as the workspace UI drives it (`PanelWorkspace.tsx`
 * — a toggle and a boundary inside an interaction, a drag by its pointer). The frame scheduler
 * must be a manual one (`flushFrames`).
 */
export function workspaceRuntime(
  layout: PanelWorkspaceLayoutV4,
  initialSurface: PanelWorkspaceRect,
  flushFrames: () => void,
) {
  let surface = { ...initialSurface };
  const created = createPanelWorkspaceRuntime(
    layout,
    registeredPanels(surface),
    surface,
  );
  if (!created.ok) throw new Error(created.error);
  const runtime = created.value;
  const solvedOf = (given: PanelWorkspaceLayoutV4, fitted = false) => {
    const solved = solvePanelWorkspaceLayoutV4(
      given,
      registeredPanels(surface),
      surface,
      { fitted },
    );
    if (!solved.ok) throw new Error(solved.error);
    return solved.value;
  };
  flushFrames();
  return {
    runtime,
    surface: () => surface,
    /** What is saved (the runtime's arrangement). */
    arrangement: () => runtime.endInteraction(),
    /** What is on the screen: the runtime's layout, as the coordinator shows it. */
    solved: () => solvedOf(runtime.getLayout(), true),
    solvedOf,
    /** The (panel, edge) pairs the UI gives a handle for: outer edges and shared splitters. */
    handles(): [PanelId, PanelResizeEdge][] {
      const snapshot = runtime.coordinator.getSnapshot();
      const handles: [PanelId, PanelResizeEdge][] = [];
      for (const [panelId, frame] of snapshot.frameGeometries)
        for (const edge of frame.resizeEdges) handles.push([panelId, edge]);
      for (const splitter of snapshot.splitters) {
        const before = splitter.beforePanelIds[0]!;
        if (splitter.kind === "row") handles.push([before, "bottom"]);
        else if (
          snapshot.frameGeometries.get(before)?.placementZone.endsWith("right")
        )
          handles.push([splitter.afterPanelIds[0]!, "left"]);
        else handles.push([before, "right"]);
      }
      return handles;
    },
    apply(operation: WorkspaceOperation): {
      offered?: PanelDropCandidate;
      committed?: boolean;
      candidate?: PanelDropCandidate;
    } {
      if (operation.kind === "toggle") {
        runtime.activatePanel(operation.id);
        runtime.endInteraction();
        flushFrames();
        return {};
      }
      if (operation.kind === "window") {
        surface = { width: operation.width, height: operation.height };
        runtime.updateRegistry(registeredPanels(surface));
        runtime.updateWorkspaceRect(surface);
        flushFrames();
        return {};
      }
      if (operation.kind === "resize") {
        runtime.beginInteraction();
        runtime.resizePanelFromReference(
          operation.id,
          operation.edge,
          operation.dx,
          operation.dy,
        );
        flushFrames();
        runtime.endInteraction();
        flushFrames();
        return {};
      }
      const frames = solvedOf(runtime.getLayout(), true).frameGeometries;
      const frame = frames.get(operation.id);
      if (!frame) return {};
      let pointer: { x: number; y: number };
      if (operation.kind === "zone") {
        const index = ZONE_GRID.indexOf(operation.zone);
        pointer = {
          x: (surface.width * ((index % 3) + 0.5)) / 3,
          y: (surface.height * (Math.floor(index / 3) + 0.5)) / 3,
        };
      } else {
        const target = frames.get(operation.target);
        if (!target) return {};
        pointer =
          operation.edge === "top"
            ? { x: target.x + target.width / 2, y: target.y }
            : operation.edge === "bottom"
              ? { x: target.x + target.width / 2, y: target.y + target.height }
              : operation.edge === "left"
                ? { x: target.x, y: target.y + target.height / 2 }
                : {
                    x: target.x + target.width,
                    y: target.y + target.height / 2,
                  };
      }
      if (!runtime.beginDrag(operation.id).ok) return {};
      const moved = runtime.updateDrag(
        operation.id,
        {
          x: pointer.x - frame.width / 2,
          y: pointer.y - 8,
          width: frame.width,
          height: frame.height,
        },
        pointer,
      );
      const offered = moved.ok ? moved.value.candidate : null;
      const end = runtime.endDrag(operation.id);
      flushFrames();
      return {
        offered,
        committed: end.ok && end.value.committed,
        candidate: end.ok ? end.value.candidate : null,
      };
    },
  };
}

/** A random operation on what is shown: panels toggled, dropped, boundaries moved, the window. */
export function randomOperation(
  rng: ReturnType<typeof seededRandom>,
  visible: readonly PanelId[],
  handles: readonly [PanelId, PanelResizeEdge][],
): WorkspaceOperation {
  const roll = rng.next();
  if (roll < 0.3 || visible.length === 0)
    return { kind: "toggle", id: rng.pick(PANEL_IDS) };
  if (roll < 0.45)
    return {
      kind: "zone",
      id: rng.pick(visible),
      zone: rng.pick(ZONE_GRID.filter((zone) => zone !== "center")),
    };
  if (roll < 0.7 && visible.length > 1) {
    const id = rng.pick(visible);
    return {
      kind: "edge",
      id,
      target: rng.pick(visible.filter((other) => other !== id)),
      edge: rng.pick(["top", "bottom", "left", "right"] as const),
    };
  }
  if (roll < 0.9 && handles.length > 0) {
    const [id, edge] = rng.pick(handles);
    return {
      kind: "resize",
      id,
      edge,
      dx: rng.int(-300, 300),
      dy: rng.int(-300, 300),
    };
  }
  return {
    kind: "window",
    width: rng.pick(RANDOM_WINDOW_WIDTHS),
    height: rng.pick(RANDOM_WINDOW_HEIGHTS),
  };
}

/** Each panel's saved place: its height, its column's width, its cluster. */
export const savedRows = (layout: PanelWorkspaceLayoutV4) =>
  new Map(
    layout.clusters.flatMap((cluster) =>
      cluster.columns.flatMap((column) =>
        column.rows.map(
          (row) =>
            [
              row.panelId,
              { height: row.height, width: column.width, cluster: cluster.id },
            ] as const,
        ),
      ),
    ),
  );
