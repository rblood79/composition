import type {
  PanelFrameGeometry,
  PanelId,
  PanelResizeEdge,
} from "../panels/core/types";
import {
  createPanelWorkspaceLayoutCoordinator,
  type PanelWorkspaceLayoutCoordinator,
} from "./panelWorkspaceLayoutCoordinator";
import type {
  PanelWorkspaceRect,
  PanelWorkspaceRegistryEntry,
  PanelWorkspaceResult,
} from "./panelWorkspaceLayoutV2";
import {
  normalizePanelWorkspaceLayoutV4,
  type PanelWorkspaceClusterV4,
  type PanelWorkspaceColumnV4,
  type PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";
import { ownPanelWorkspaceRows } from "./panelWorkspaceClusterFit";
import {
  activatePanelWorkspacePanelV4,
  resetPanelWorkspaceLayoutV4,
  resizePanelWorkspaceBoundaryV4,
  type PanelWorkspacePolicyResultV4,
} from "./panelWorkspacePolicyV4";
import {
  beginPanelWorkspaceDragSession,
  commitPanelWorkspaceDragSession,
  updatePanelWorkspaceDragSession,
  type PanelDropCandidate,
  type PanelWorkspaceDragSession,
  type PanelWorkspacePointerPosition,
} from "./panelWorkspaceZoneDrop";
import {
  panelWorkspaceClusterHolds as holds,
  panelWorkspaceClusterPanels as panels,
  shownHeightOf,
  shownWidthOf,
} from "./panelWorkspaceClusterRooms";
import {
  boundaryReach,
  clamp,
  farthestShare,
  PANEL_WORKSPACE_ROUNDING,
} from "./panelWorkspaceValues";

export interface PanelWorkspaceRuntimeDragMutation {
  candidate: PanelDropCandidate;
}

export interface PanelWorkspaceRuntimeDragEnd {
  layout: PanelWorkspaceLayoutV4;
  committed: boolean;
  candidate: PanelDropCandidate;
}

export interface PanelWorkspaceBoundaryRange {
  min: number;
  max: number;
  value: number;
}

/** Farther than any window is wide or high: a boundary moved this far stands at its end. */
const TO_THE_END = 1_000_000;

/** The arrangement a boundary moved leaves, and — where already fitted — what shows of it. */
interface PanelWorkspaceResizedArrangement {
  arrangement: PanelWorkspaceLayoutV4;
  layout?: PanelWorkspaceLayoutV4;
}

export interface PanelWorkspaceRuntime {
  coordinator: PanelWorkspaceLayoutCoordinator;
  getLayout(): PanelWorkspaceLayoutV4;
  getRegistry(): readonly PanelWorkspaceRegistryEntry[];
  getDragSession(): PanelWorkspaceDragSession | null;
  replaceCommittedLayout(layout: PanelWorkspaceLayoutV4): void;
  beginDrag(panelId: PanelId): PanelWorkspaceResult<PanelWorkspaceDragSession>;
  updateDrag(
    panelId: PanelId,
    geometry: PanelFrameGeometry,
    pointer: PanelWorkspacePointerPosition,
  ): PanelWorkspaceResult<PanelWorkspaceRuntimeDragMutation>;
  suppressDragCandidate(): void;
  endDrag(panelId: PanelId): PanelWorkspaceResult<PanelWorkspaceRuntimeDragEnd>;
  cancelDrag(): PanelWorkspaceRuntimeDragEnd;
  beginInteraction(): void;
  endInteraction(): PanelWorkspaceLayoutV4;
  cancelInteraction(): PanelWorkspaceLayoutV4;
  updateWorkspaceRect(workspaceRect: PanelWorkspaceRect): void;
  updateRegistry(registry: readonly PanelWorkspaceRegistryEntry[]): void;
  activatePanel(panelId: PanelId): PanelWorkspaceResult<void>;
  resetLayout(): PanelWorkspaceResult<void>;
  resizePanel(
    panelId: PanelId,
    edge: PanelResizeEdge,
    deltaX: number,
    deltaY: number,
  ): PanelWorkspaceResult<void>;
  resizePanelFromReference(
    panelId: PanelId,
    edge: PanelResizeEdge,
    deltaX: number,
    deltaY: number,
  ): PanelWorkspaceResult<void>;
  /**
   * The sizes that boundary of the panel can be moved to (its height by a top or bottom edge,
   * its column's width by a left or right one): what the separator tells of itself, and where
   * Home and End take it (ADR-354 — the ends the move reaches, not the panel's registered ones:
   * a panel the window shows under its minimum, a cluster with no room left on its line).
   */
  boundaryRange(
    panelId: PanelId,
    edge: PanelResizeEdge,
  ): PanelWorkspaceBoundaryRange | null;
  destroy(): void;
}

export function createPanelWorkspaceRuntime(
  initialLayout: PanelWorkspaceLayoutV4,
  registry: readonly PanelWorkspaceRegistryEntry[],
  workspaceRect: PanelWorkspaceRect,
): PanelWorkspaceResult<PanelWorkspaceRuntime> {
  let currentRegistry = [...registry];
  let currentWorkspaceRect = { ...workspaceRect };
  /** A layout in its normal form (every panel placed), its tracks as they are. */
  const unfitted = (given: PanelWorkspaceLayoutV4): PanelWorkspaceLayoutV4 => {
    const normal = normalizePanelWorkspaceLayoutV4(
      given,
      currentRegistry,
      currentWorkspaceRect,
      { fit: false },
    );
    return normal.ok ? normal.value : given;
  };
  const initial = normalizePanelWorkspaceLayoutV4(
    initialLayout,
    currentRegistry,
    currentWorkspaceRect,
  );
  if (!initial.ok) return initial;
  let layout = initial.value;
  let committedLayout = initial.value;
  /**
   * As the user arranged it — what is saved. `layout` is this fitted to the window, so a window that
   * got smaller and larger again shows the panels as they were.
   */
  let arrangedLayout = unfitted(initialLayout);
  /** The arrangement a toggle or a reset made, shown already and not committed yet. */
  let pendingArrangement: PanelWorkspaceLayoutV4 | null = null;
  /** The arrangement with the boundary being moved put into it — what `layout` shows fitted. */
  let pendingResize: PanelWorkspaceLayoutV4 | null = null;
  let interactionBaseLayout: PanelWorkspaceLayoutV4 | null = null;
  let dragSession: PanelWorkspaceDragSession | null = null;
  const coordinatorResult = createPanelWorkspaceLayoutCoordinator({
    layout,
    registry: currentRegistry,
    workspaceRect: currentWorkspaceRect,
    fitted: true,
  });
  if (!coordinatorResult.ok) return coordinatorResult;
  const coordinator = coordinatorResult.value;

  const queueCurrentLayout = (): void => {
    // (`layout` is the arrangement fitted to the window: the screen shows it as it is.)
    coordinator.queueInput({
      layout,
      registry: currentRegistry,
      workspaceRect: currentWorkspaceRect,
      fitted: true,
    });
  };

  const refit = (): void => {
    const normalized = normalizePanelWorkspaceLayoutV4(
      pendingArrangement ??
        pendingResize ??
        (layout === committedLayout ? arrangedLayout : layout),
      currentRegistry,
      currentWorkspaceRect,
    );
    if (normalized.ok) {
      layout = normalized.value;
      if (interactionBaseLayout === null && dragSession === null) {
        committedLayout = normalized.value;
      }
    }
    queueCurrentLayout();
  };

  /**
   * `arrangement` after the user moved a boundary of `panelId`: `shownBefore` is what the window
   * showed of it, `shown` that with the boundary moved (`resizePanelWorkspaceBoundaryV4`). What
   * the window shows is the arrangement fitted to it, so the change is put into the arrangement
   * and the rest of it stays: every other cluster (ADR-354 — one squeezed by the clusters on
   * its line is not resized, and has its own height again where they give room), and in the
   * panel's cluster the columns of the arrangement (one the low window goes on with in the next
   * column is still one), the heights of the panels not resized, the heights of hidden panels.
   * The window must show the cluster as the user left it — where it would not, more of it is
   * taken as shown: the whole column resized (the window divides a column's height among its
   * panels), then its columns, at last all of it. The width of a column the low window made is
   * kept with its panels (`overflowWidth`). Nothing (`null`) where the window would show none of
   * that as the user left it.
   */
  const arrangementOf = (
    arrangement: PanelWorkspaceLayoutV4,
    shownBefore: PanelWorkspaceLayoutV4,
    shown: PanelWorkspaceLayoutV4,
    panelId: PanelId,
  ): PanelWorkspaceResizedArrangement | null => {
    const now = shown.clusters.find((cluster) => holds(cluster, panelId));
    const was = shownBefore.clusters.find((cluster) => cluster.id === now?.id);
    const arranged = arrangement.clusters.find(
      (cluster) => cluster.id === now?.id,
    );
    if (!now || !was || !arranged) return { arrangement };
    /** The cluster as a layout shows it: its columns' widths, the panels of each and their heights. */
    const shownAs = (given: PanelWorkspaceLayoutV4): string =>
      JSON.stringify(
        (
          given.clusters.find((cluster) => cluster.id === now.id)?.columns ?? []
        ).flatMap((column) => {
          const rows = column.rows.filter(
            (row) => given.visibility[row.panelId] === true,
          );
          return rows.length > 0
            ? [
                [
                  Math.round(column.width * 1000),
                  rows.map((row) => [
                    row.panelId,
                    Math.round(row.height * 1000),
                  ]),
                ],
              ]
            : [];
        }),
      );
    // (No panel of it another size: nothing was moved — a displacement alone is none the
    //  user gave, the window fitted the boundary back to where it stood.)
    if (shownAs(shownBefore) === shownAs(shown)) return { arrangement };
    const arrangedHeights = new Map<PanelId, number>();
    for (const column of arranged.columns)
      for (const row of column.rows)
        arrangedHeights.set(row.panelId, row.height);
    const { visibility } = shown;
    const isShown = (row: { panelId: PanelId }) =>
      visibility[row.panelId] === true;

    /**
     * The arrangement's own cluster, with the sizes the user changed: the panels whose height
     * changed, or (`wholeColumns`) every shown panel of a column where one did.
     */
    const resized = (wholeColumns: boolean): PanelWorkspaceClusterV4 => {
      const shownColumn = new Map<PanelId, number>();
      const heights = new Map<PanelId, number>();
      const widened = (index: number) =>
        now.columns[index]!.width !== was.columns[index]!.width;
      now.columns.forEach((column, index) => {
        for (const row of column.rows) shownColumn.set(row.panelId, index);
        const rows = was.columns[index]!.rows;
        const changed = column.rows.filter(
          (row, at) => isShown(row) && row.height !== rows[at]!.height,
        );
        for (const row of wholeColumns && changed.length > 0
          ? column.rows.filter(isShown)
          : changed)
          heights.set(row.panelId, row.height);
      });
      // (The shown column an arranged one is: where the first of its own shown panels stands —
      //  one opened without room stands beside, whatever its row. A shown column that is none's
      //  is one the window made for the panels in it — or an arranged one with none of its own
      //  shown, that took them: its width is theirs too, `panelWorkspaceClusterRows`.)
      const homes = arranged.columns.map((column) => {
        const first = ownPanelWorkspaceRows(column.rows.filter(isShown))[0];
        return first ? shownColumn.get(first.panelId) : undefined;
      });
      // (A column the window made is as wide as the one its panels left, unless they keep a
      //  width of their own: where either changed, its width is kept with them — the boundary
      //  between the two may widen the arranged column alone.)
      const anyWidened = now.columns.some((_, index) => widened(index));
      const overflowWidths = new Map<PanelId, number>();
      now.columns.forEach((column, index) => {
        if (homes.includes(index) || !anyWidened) return;
        for (const row of column.rows)
          if (isShown(row)) overflowWidths.set(row.panelId, column.width);
      });
      const { originOffset: _offset, ...rest } = arranged;
      return {
        ...rest,
        ...(now.originOffset ? { originOffset: { ...now.originOffset } } : {}),
        columns: arranged.columns.map((column, at) => {
          const home = homes[at];
          return {
            ...column,
            width:
              home !== undefined && widened(home)
                ? now.columns[home]!.width
                : column.width,
            rows: column.rows.map((row) => ({
              ...row,
              ...(heights.has(row.panelId)
                ? { height: heights.get(row.panelId)! }
                : {}),
              ...(overflowWidths.has(row.panelId)
                ? { overflowWidth: overflowWidths.get(row.panelId)! }
                : {}),
            })),
          };
        }),
      };
    };

    const sizes = (rows?: readonly { panelId: PanelId; height: number }[]) =>
      JSON.stringify(rows?.map((row) => [row.panelId, row.height]));
    /** The cluster as shown: its untouched columns and hidden panels at their arranged heights. */
    const asShown: PanelWorkspaceClusterV4 = {
      ...now,
      columns: now.columns.map((column, index) => {
        // (The same panels at the same heights: a mark taken away is no change to the column.)
        const untouched =
          sizes(was.columns[index]?.rows) === sizes(column.rows);
        return {
          ...column,
          rows: column.rows.map((row) => {
            const height = arrangedHeights.get(row.panelId);
            return height !== undefined && (untouched || !isShown(row))
              ? { ...row, height }
              : row;
          }),
        };
      }),
    };

    /** The arrangement with the panel's cluster as given — every other cluster as arranged. */
    const withCluster = (
      cluster: PanelWorkspaceClusterV4,
    ): PanelWorkspaceLayoutV4 => ({
      ...arrangement,
      clusters: arrangement.clusters.map((own) =>
        own.id === cluster.id ? cluster : own,
      ),
    });
    // What the window must show after: the cluster as the user left it. (The clusters beside it
    // may stand otherwise than they did — one that was squeezed is given room back.)
    const left = shownAs(shown);
    const sized =
      was.placementZone === now.placementZone && panels(was) === panels(now);
    // (Last: as shown, its panels the columns' own. A panel made smaller may give a panel that
    //  stood beside — opened without room — room in its own column again: the arrangement's
    //  columns are then not the ones shown, and with its mark the window would send the panel
    //  across again. The user sized what is shown: those are its columns now. A hidden
    //  panel's place among them — `closedHere` — is opened as any other panel is.)
    const settled = new Set(
      asShown.columns.flatMap((column) =>
        column.rows
          .filter((row) => isShown(row) && row.overflows !== undefined)
          .map((row) => row.panelId),
      ),
    );
    const asStands: PanelWorkspaceClusterV4 = {
      ...asShown,
      columns: asShown.columns.map((column) => ({
        ...column,
        rows: column.rows.map((row) => {
          const { overflows: _mark, closedHere, ...rest } = row;
          if (isShown(row)) return rest;
          return closedHere?.with.some((panelId) => settled.has(panelId))
            ? {
                ...rest,
                ...(row.overflows ? { overflows: row.overflows } : {}),
              }
            : row;
        }),
      })),
    };
    /**
     * Whether the window, fitting `given`, shows the cluster larger than it was and a panel of
     * another cluster smaller for it: the boundary pressed that cluster. (The move itself is
     * held to that — `resizePanelWorkspaceBoundaryV4` — but an arrangement that shows this
     * cluster the same may leave the others less: its columns are other ones, its minimums
     * higher, and a line short of room is shared by those.) A cluster made no larger gives
     * room: what the others do with it is the window fitting what is arranged.
     */
    const pressesOthers = (given: PanelWorkspaceLayoutV4): boolean => {
      const shownNow = given.clusters.find((cluster) => cluster.id === now.id);
      if (
        !shownNow ||
        (shownWidthOf(given, shownNow) <=
          shownWidthOf(shownBefore, was) + PANEL_WORKSPACE_ROUNDING &&
          shownHeightOf(given, shownNow) <=
            shownHeightOf(shownBefore, was) + PANEL_WORKSPACE_ROUNDING)
      )
        return false;
      return given.clusters.some((other) => {
        const before = shownBefore.clusters.find(({ id }) => id === other.id);
        if (other.id === now.id || !before) return false;
        const sizes = new Map(
          before.columns.flatMap((column) =>
            column.rows.map((row) => [row.panelId, [column.width, row.height]]),
          ),
        );
        const sameColumns = panels(before) === panels(other);
        return other.columns.some((column) =>
          column.rows.some((row) => {
            const size = sizes.get(row.panelId);
            if (!size || !isShown(row)) return false;
            const [width, height] = size as [number, number];
            return (
              row.height < height - PANEL_WORKSPACE_ROUNDING ||
              (sameColumns &&
                row.height <= height + PANEL_WORKSPACE_ROUNDING &&
                column.width < width - PANEL_WORKSPACE_ROUNDING)
            );
          }),
        );
      });
    };
    for (const cluster of sized
      ? [resized(false), resized(true), asShown, asStands]
      : [asShown, asStands]) {
      const candidate = withCluster(cluster);
      const fitted = normalizePanelWorkspaceLayoutV4(
        candidate,
        currentRegistry,
        currentWorkspaceRect,
      );
      if (
        fitted.ok &&
        shownAs(fitted.value) === left &&
        !pressesOthers(fitted.value)
      )
        return { arrangement: candidate, layout: fitted.value };
    }
    // None of them would be shown as the user left it, pressing no other cluster: a cluster
    // among clusters short of room, where what it is given is taken back by the window (the
    // widest gives first) or taken from them. The boundary goes less far, or not at all.
    return null;
  };

  /** The arrangement as it is now: with what is not committed yet. */
  const currentArrangement = (): PanelWorkspaceLayoutV4 =>
    pendingArrangement ?? pendingResize ?? arrangedLayout;

  /** A user action is done: `arrangement` is what is saved, and the window shows it fitted. */
  const commit = (
    arrangement: PanelWorkspaceLayoutV4,
    shown: PanelWorkspaceLayoutV4,
  ): PanelWorkspaceLayoutV4 => {
    arrangedLayout = arrangement;
    pendingArrangement = null;
    pendingResize = null;
    if (arrangement === shown) {
      layout = shown;
    } else {
      const fitted = normalizePanelWorkspaceLayoutV4(
        arrangement,
        currentRegistry,
        currentWorkspaceRect,
      );
      const next = fitted.ok ? fitted.value : shown;
      const text = JSON.stringify(next);
      if (text !== JSON.stringify(layout)) {
        layout = next;
        queueCurrentLayout();
      }
      // (The window fits what is arranged as it is: the one layout is both.)
      if (text === JSON.stringify(arrangement)) layout = arrangement;
    }
    committedLayout = layout;
    return arrangedLayout;
  };

  /**
   * A panel toggle or a reset changes the arrangement itself, not what this window shows of it —
   * a panel closed and opened again in a low window stands where the user had it, and so do the
   * others when the window is high again.
   */
  const applyArrangementPolicy = (
    policy: (
      arrangement: PanelWorkspaceLayoutV4,
    ) => PanelWorkspaceResult<PanelWorkspacePolicyResultV4>,
  ): PanelWorkspaceResult<void> => {
    const result = policy(currentArrangement());
    if (!result.ok) return result;
    const fitted = normalizePanelWorkspaceLayoutV4(
      result.value.layout,
      currentRegistry,
      currentWorkspaceRect,
    );
    if (!fitted.ok) return fitted;
    pendingArrangement = result.value.layout;
    layout = fitted.value;
    queueCurrentLayout();
    return { ok: true, value: undefined };
  };

  /**
   * A boundary of `panelId` moved by the pointer or a key: `shownBefore` with the boundary moved
   * is put into the arrangement, and the window shows that fitted — while the boundary moves,
   * what its release will leave (a cluster on the line that is given room back has it at once).
   */
  const boundaryMoved = (
    panelId: PanelId,
    edge: PanelResizeEdge,
    deltaX: number,
    deltaY: number,
    arrangement: PanelWorkspaceLayoutV4,
    shownBefore: PanelWorkspaceLayoutV4,
  ): PanelWorkspaceResult<{
    arrangement: PanelWorkspaceLayoutV4;
    layout: PanelWorkspaceLayoutV4;
  }> => {
    const reach = boundaryReach(currentWorkspaceRect);
    const [x, y] = [deltaX, deltaY].map((delta) => clamp(delta, -reach, reach));
    const moved = (share: number) => {
      const result = resizePanelWorkspaceBoundaryV4(
        shownBefore,
        currentRegistry,
        panelId,
        edge,
        x! * share,
        y! * share,
        currentWorkspaceRect,
      );
      return result.ok
        ? {
            ok: true as const,
            value: arrangementOf(
              arrangement,
              shownBefore,
              result.value.layout,
              panelId,
            ),
          }
        : result;
    };
    const whole = moved(1);
    if (!whole.ok) return whole;
    // As far as the window shows what the boundary leaves: a boundary dragged on past that
    // stays there — it does not spring back to where it was taken hold of.
    const next = whole.value ??
      farthestShare(reach, (share) => {
        const tried = moved(share);
        return tried.ok ? tried.value : null;
      }) ?? { arrangement };
    if (next.layout)
      return {
        ok: true,
        value: { arrangement: next.arrangement, layout: next.layout },
      };
    const fitted = normalizePanelWorkspaceLayoutV4(
      next.arrangement,
      currentRegistry,
      currentWorkspaceRect,
    );
    return fitted.ok
      ? {
          ok: true,
          value: { arrangement: next.arrangement, layout: fitted.value },
        }
      : fitted;
  };
  /** The arrangement and what is shown of it, for the boundary to be moved in. */
  const boundaryBase = (): [PanelWorkspaceLayoutV4, PanelWorkspaceLayoutV4] =>
    interactionBaseLayout === null
      ? [currentArrangement(), layout]
      : [arrangedLayout, interactionBaseLayout];
  const applyBoundary = (
    panelId: PanelId,
    edge: PanelResizeEdge,
    deltaX: number,
    deltaY: number,
    [arrangement, shownBefore]: [
      PanelWorkspaceLayoutV4,
      PanelWorkspaceLayoutV4,
    ],
  ): PanelWorkspaceResult<void> => {
    const moved = boundaryMoved(
      panelId,
      edge,
      deltaX,
      deltaY,
      arrangement,
      shownBefore,
    );
    if (!moved.ok) return moved;
    pendingResize = moved.value.arrangement;
    layout = moved.value.layout;
    queueCurrentLayout();
    return { ok: true, value: undefined };
  };

  /**
   * The ranges worked out for what is shown and arranged (a boundary's ends do not move while it
   * does). Kept while their contents are the same — a layout made again, or the focus order
   * alone changed (`key`), moves no boundary's ends.
   */
  let ranges: {
    shown: PanelWorkspaceLayoutV4;
    arrangement: PanelWorkspaceLayoutV4;
    key: string;
    registry: readonly PanelWorkspaceRegistryEntry[];
    width: number;
    height: number;
    of: Map<string, PanelWorkspaceBoundaryRange | null>;
    /** A column's left or right boundary taken to an end: the same for each of its panels. */
    widthEnds: Map<string, PanelWorkspaceLayoutV4 | null>;
    /** The columns shown: a boundary is moved in them. */
    columns: readonly PanelWorkspaceColumnV4[];
  } | null = null;
  const boundaryRange = (
    panelId: PanelId,
    edge: PanelResizeEdge,
  ): PanelWorkspaceBoundaryRange | null => {
    const shown = interactionBaseLayout ?? layout;
    const [arrangement] = boundaryBase();
    const surfaceChanged =
      ranges?.registry !== currentRegistry ||
      ranges.width !== currentWorkspaceRect.width ||
      ranges.height !== currentWorkspaceRect.height;
    if (
      surfaceChanged ||
      ranges!.shown !== shown ||
      ranges!.arrangement !== arrangement
    ) {
      const contents = JSON.stringify(
        [shown, arrangement].map((given) => [
          given.clusters,
          given.visibility,
          given.railOrder,
        ]),
      );
      if (surfaceChanged || ranges!.key !== contents) {
        ranges = {
          shown,
          arrangement,
          key: contents,
          registry: currentRegistry,
          ...currentWorkspaceRect,
          of: new Map(),
          widthEnds: new Map(),
          columns: shown.clusters.flatMap((cluster) => cluster.columns),
        };
      } else {
        ranges!.shown = shown;
        ranges!.arrangement = arrangement;
      }
    }
    const cache = ranges!;
    const key = `${panelId}:${edge}`;
    const known = cache.of.get(key);
    if (known !== undefined) return known;
    const widthwise = edge === "left" || edge === "right";
    const sizeIn = (given: PanelWorkspaceLayoutV4): number | null => {
      for (const cluster of given.clusters)
        for (const column of cluster.columns)
          for (const row of column.rows)
            if (row.panelId === panelId)
              return widthwise ? column.width : row.height;
      return null;
    };
    const { widthEnds, columns } = cache;
    const columnId = columns.find((column) =>
      column.rows.some((row) => row.panelId === panelId),
    )?.id;
    // (By the move itself — what a pointer or Home · End taken that far leaves on the screen.)
    const endOf = (grow: boolean): PanelWorkspaceLayoutV4 | null => {
      const delta =
        (edge === "right" || edge === "bottom") === grow
          ? TO_THE_END
          : -TO_THE_END;
      const moved = boundaryMoved(
        panelId,
        edge,
        widthwise ? delta : 0,
        widthwise ? 0 : delta,
        arrangement,
        shown,
      );
      return moved.ok ? moved.value.layout : null;
    };
    const reached = (grow: boolean): number | null => {
      const key = `${columnId}:${edge}:${grow}`;
      let end = widthwise ? widthEnds.get(key) : undefined;
      if (end === undefined) {
        end = endOf(grow);
        if (widthwise) widthEnds.set(key, end);
      }
      return end && sizeIn(end);
    };
    const value = sizeIn(shown);
    const least = reached(false);
    const most = reached(true);
    const range =
      value === null || least === null || most === null
        ? null
        : {
            min: Math.min(least, value),
            max: Math.max(most, value),
            value,
          };
    cache.of.set(key, range);
    return range;
  };

  return {
    ok: true,
    value: {
      coordinator,
      getLayout: () => layout,
      getRegistry: () => currentRegistry,
      getDragSession: () => dragSession,
      replaceCommittedLayout(nextLayout): void {
        const normalized = normalizePanelWorkspaceLayoutV4(
          nextLayout,
          currentRegistry,
          currentWorkspaceRect,
        );
        if (!normalized.ok) return;
        committedLayout = normalized.value;
        arrangedLayout = unfitted(nextLayout);
        pendingArrangement = null;
        pendingResize = null;
        if (interactionBaseLayout !== null || dragSession !== null) return;
        if (JSON.stringify(layout) === JSON.stringify(normalized.value)) {
          layout = normalized.value;
          return;
        }
        layout = normalized.value;
        queueCurrentLayout();
      },
      beginDrag(panelId) {
        if (dragSession !== null) {
          return { ok: false, error: "A panel drag session is already active" };
        }
        const session = beginPanelWorkspaceDragSession(
          committedLayout,
          currentRegistry,
          currentWorkspaceRect,
          panelId,
          arrangedLayout,
        );
        if (!session.ok) return session;
        dragSession = session.value;
        return session;
      },
      updateDrag(panelId, geometry, pointer) {
        if (dragSession === null || dragSession.panelId !== panelId) {
          return { ok: false, error: `Panel "${panelId}" has no drag session` };
        }
        const updated = updatePanelWorkspaceDragSession(
          dragSession,
          currentRegistry,
          currentWorkspaceRect,
          geometry,
          pointer,
        );
        if (!updated.ok) return updated;
        dragSession = updated.value;
        coordinator.queuePreview(panelId, geometry);
        return {
          ok: true,
          value: { candidate: dragSession.candidate },
        };
      },
      suppressDragCandidate(): void {
        if (dragSession === null) return;
        dragSession = { ...dragSession, candidate: null };
      },
      endDrag(panelId) {
        if (dragSession === null || dragSession.panelId !== panelId) {
          return { ok: false, error: `Panel "${panelId}" has no drag session` };
        }
        const session = dragSession;
        dragSession = null;
        const committed = commitPanelWorkspaceDragSession(
          session,
          currentRegistry,
          currentWorkspaceRect,
        );
        if (!committed.ok) {
          coordinator.clearPreview();
          return committed;
        }
        if (!committed.value.committed) {
          coordinator.clearPreview();
          return {
            ok: true,
            value: {
              layout: committedLayout,
              committed: false,
              candidate: null,
            },
          };
        }
        const shown = committed.value.layout;
        layout = shown;
        const arranged = commit(committed.value.arrangement, shown);
        queueCurrentLayout();
        coordinator.clearPreview();
        return {
          ok: true,
          value: {
            layout: arranged,
            committed: true,
            candidate: committed.value.candidate,
          },
        };
      },
      cancelDrag() {
        dragSession = null;
        coordinator.clearPreview();
        return {
          layout: committedLayout,
          committed: false,
          candidate: null,
        };
      },
      beginInteraction(): void {
        if (interactionBaseLayout === null) {
          interactionBaseLayout = committedLayout;
        }
      },
      endInteraction(): PanelWorkspaceLayoutV4 {
        interactionBaseLayout = null;
        return commit(currentArrangement(), layout);
      },
      cancelInteraction(): PanelWorkspaceLayoutV4 {
        if (
          interactionBaseLayout !== null ||
          pendingArrangement !== null ||
          pendingResize !== null
        ) {
          // (What is arranged, fitted to the window as it is now — it may have been resized
          //  since the boundary was taken hold of.)
          const fitted = normalizePanelWorkspaceLayoutV4(
            arrangedLayout,
            currentRegistry,
            currentWorkspaceRect,
          );
          layout = fitted.ok
            ? fitted.value
            : (interactionBaseLayout ?? committedLayout);
          committedLayout = layout;
          interactionBaseLayout = null;
          pendingArrangement = null;
          pendingResize = null;
          queueCurrentLayout();
        }
        return layout;
      },
      updateWorkspaceRect(nextWorkspaceRect): void {
        if (
          currentWorkspaceRect.width === nextWorkspaceRect.width &&
          currentWorkspaceRect.height === nextWorkspaceRect.height
        ) {
          return;
        }
        currentWorkspaceRect = { ...nextWorkspaceRect };
        refit();
      },
      updateRegistry(nextRegistry): void {
        if (currentRegistry === nextRegistry) return;
        currentRegistry = [...nextRegistry];
        refit();
      },
      activatePanel(panelId) {
        return applyArrangementPolicy((arrangement) =>
          activatePanelWorkspacePanelV4(
            arrangement,
            currentRegistry,
            panelId,
            currentWorkspaceRect,
            { fit: false },
          ),
        );
      },
      resetLayout() {
        return applyArrangementPolicy((arrangement) =>
          resetPanelWorkspaceLayoutV4(
            arrangement,
            currentRegistry,
            currentWorkspaceRect,
            { fit: false },
          ),
        );
      },
      resizePanel(panelId, edge, deltaX, deltaY) {
        return applyBoundary(panelId, edge, deltaX, deltaY, [
          currentArrangement(),
          layout,
        ]);
      },
      resizePanelFromReference(panelId, edge, deltaX, deltaY) {
        return applyBoundary(panelId, edge, deltaX, deltaY, boundaryBase());
      },
      boundaryRange,
      destroy(): void {
        dragSession = null;
        coordinator.destroy();
      },
    },
  };
}
