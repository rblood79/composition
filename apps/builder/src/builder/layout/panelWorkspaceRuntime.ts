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
  ownPanelWorkspaceRows,
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceClusterV4,
  type PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";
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

export interface PanelWorkspaceRuntimeDragMutation {
  candidate: PanelDropCandidate;
}

export interface PanelWorkspaceRuntimeDragEnd {
  layout: PanelWorkspaceLayoutV4;
  committed: boolean;
  candidate: PanelDropCandidate;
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
  let interactionBaseLayout: PanelWorkspaceLayoutV4 | null = null;
  let dragSession: PanelWorkspaceDragSession | null = null;
  const coordinatorResult = createPanelWorkspaceLayoutCoordinator({
    layout,
    registry: currentRegistry,
    workspaceRect: currentWorkspaceRect,
  });
  if (!coordinatorResult.ok) return coordinatorResult;
  const coordinator = coordinatorResult.value;

  const queueCurrentLayout = (): void => {
    coordinator.queueInput({
      layout,
      registry: currentRegistry,
      workspaceRect: currentWorkspaceRect,
    });
  };

  const refit = (): void => {
    const normalized = normalizePanelWorkspaceLayoutV4(
      pendingArrangement ??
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

  /** Where the window shows the panels of `given` — what the user sees of it. */
  const framesOf = (given: PanelWorkspaceLayoutV4): string | null => {
    const solved = solvePanelWorkspaceLayoutV4(
      given,
      currentRegistry,
      currentWorkspaceRect,
    );
    return solved.ok
      ? JSON.stringify(
          [...solved.value.frameGeometries].sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : null;
  };

  /**
   * The arrangement after a change the user made to what the window shows (a boundary moved, a
   * panel dropped). What the window shows is the arrangement fitted to it, so the change is put
   * into the arrangement and the rest of it stays: the clusters the change left as shown (a right
   * panel resized is no change to a left column the low window shows in two), and in a changed
   * cluster the columns of the arrangement (one the low window goes on with in the next column is
   * still one), the heights of the panels not resized, the heights of hidden panels. The window
   * must show the result as the user left it — where it would not, more is taken as shown: the
   * whole column resized (the window divides a column's height among its panels), then the
   * cluster's columns, at last all. The width of a column the low window made is kept with its
   * panels (`overflowWidth`). A cluster a panel was taken out of is the arrangement without it —
   * the window fits the rest again, as when a panel is closed.
   */
  const arrangementOf = (
    shownBefore: PanelWorkspaceLayoutV4,
    shown: PanelWorkspaceLayoutV4,
  ): PanelWorkspaceLayoutV4 => {
    const before = new Map(
      shownBefore.clusters.map((cluster) => [cluster.id, cluster]),
    );
    const own = new Map(
      arrangedLayout.clusters.map((cluster) => [cluster.id, cluster]),
    );
    const arrangedHeights = new Map<PanelId, number>();
    for (const cluster of arrangedLayout.clusters)
      for (const column of cluster.columns)
        for (const row of column.rows)
          arrangedHeights.set(row.panelId, row.height);
    const { visibility } = shown;
    const isShown = (row: { panelId: PanelId }) =>
      visibility[row.panelId] === true;
    const panels = (cluster: PanelWorkspaceClusterV4) =>
      JSON.stringify(
        cluster.columns.map((column) => column.rows.map((row) => row.panelId)),
      );

    /**
     * The arrangement's own cluster, with the sizes the user changed: the panels whose height
     * changed, or (`wholeColumns`) every shown panel of a column where one did.
     */
    const resized = (
      arranged: PanelWorkspaceClusterV4,
      was: PanelWorkspaceClusterV4,
      now: PanelWorkspaceClusterV4,
      wholeColumns: boolean,
    ): PanelWorkspaceClusterV4 => {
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
      //  shown, that took them: its width is theirs too, `moveRowsThatCannotFit`.)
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

    /** A cluster's panels in `keep`, a column left empty gone. */
    const only = (
      cluster: PanelWorkspaceClusterV4,
      keep: ReadonlySet<PanelId>,
    ): PanelWorkspaceClusterV4 => ({
      ...cluster,
      columns: cluster.columns
        .map((column) => ({
          ...column,
          rows: column.rows.filter((row) => keep.has(row.panelId)),
        }))
        .filter((column) => column.rows.length > 0),
    });
    const panelIds = (cluster: PanelWorkspaceClusterV4) =>
      new Set(
        cluster.columns.flatMap((column) =>
          column.rows.map((row) => row.panelId),
        ),
      );

    const sizes = (rows?: readonly { panelId: PanelId; height: number }[]) =>
      JSON.stringify(rows?.map((row) => [row.panelId, row.height]));
    /** The cluster as shown: its untouched columns and hidden panels at their arranged heights. */
    const asShown = (
      was: PanelWorkspaceClusterV4 | undefined,
      now: PanelWorkspaceClusterV4,
    ): PanelWorkspaceClusterV4 => ({
      ...now,
      columns: now.columns.map((column, index) => {
        // (The same panels at the same heights: a mark taken away where a panel was dropped
        //  beside is no change to the column.)
        const untouched =
          sizes(was?.columns[index]?.rows) === sizes(column.rows);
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
    });

    let changed = false;
    let sized = false;
    /** What the window must show after: `shown`, the clusters a panel left fitted again. */
    const expected: PanelWorkspaceClusterV4[] = [];
    /** Candidates, the most of the arrangement first: panels resized · columns resized · as shown. */
    const exact: PanelWorkspaceClusterV4[] = [];
    const kept: PanelWorkspaceClusterV4[] = [];
    const taken: PanelWorkspaceClusterV4[] = [];
    const all = (cluster: PanelWorkspaceClusterV4) => {
      exact.push(cluster);
      kept.push(cluster);
      taken.push(cluster);
    };
    for (const cluster of shown.clusters) {
      const arranged = own.get(cluster.id);
      const was = before.get(cluster.id);
      const text = JSON.stringify(cluster);
      if (arranged && was && JSON.stringify(was) === text) {
        all(arranged);
        expected.push(cluster);
        continue;
      }
      if (arranged && JSON.stringify(arranged) === text) {
        all(cluster);
        expected.push(cluster);
        continue;
      }
      changed = true;
      const left = panelIds(cluster);
      if (
        arranged &&
        was &&
        left.size < panelIds(was).size &&
        panels(only(was, left)) === panels(cluster)
      ) {
        // A panel taken out (dropped elsewhere): the arrangement without it.
        const rest = only(arranged, left);
        all(rest);
        expected.push(rest);
        continue;
      }
      expected.push(cluster);
      const fallback = asShown(was, cluster);
      taken.push(fallback);
      if (
        arranged &&
        was &&
        was.placementZone === cluster.placementZone &&
        panels(was) === panels(cluster)
      ) {
        sized = true;
        exact.push(resized(arranged, was, cluster, false));
        kept.push(resized(arranged, was, cluster, true));
      } else {
        exact.push(fallback);
        kept.push(fallback);
      }
    }
    const text = JSON.stringify(shown.clusters);
    /** (The window fits what it shows: `shown` itself where the arrangement is no other.) */
    const arrangement = (clusters: PanelWorkspaceClusterV4[]) =>
      JSON.stringify(clusters) === text ? shown : { ...shown, clusters };
    if (!changed) return arrangement(kept);
    const frames = framesOf({ ...shown, clusters: expected });
    for (const clusters of sized ? [exact, kept, taken] : [taken]) {
      const candidate = arrangement(clusters);
      if (
        candidate === shown ||
        (frames !== null && framesOf(candidate) === frames)
      )
        return candidate;
    }
    return shown;
  };

  /** A user action is done: `arrangement` is what is saved, and the window shows it fitted. */
  const commit = (
    arrangement: PanelWorkspaceLayoutV4,
    shown: PanelWorkspaceLayoutV4,
  ): PanelWorkspaceLayoutV4 => {
    arrangedLayout = arrangement;
    pendingArrangement = null;
    if (arrangement === shown) {
      layout = shown;
    } else {
      const fitted = normalizePanelWorkspaceLayoutV4(
        arrangement,
        currentRegistry,
        currentWorkspaceRect,
      );
      const next = fitted.ok ? fitted.value : shown;
      if (JSON.stringify(next) !== JSON.stringify(layout)) {
        layout = next;
        queueCurrentLayout();
      }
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
    const result = policy(
      pendingArrangement ??
        (interactionBaseLayout === null
          ? arrangedLayout
          : arrangementOf(interactionBaseLayout, layout)),
    );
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

  const applyPolicyInteraction = (
    result: PanelWorkspaceResult<PanelWorkspacePolicyResultV4>,
  ): PanelWorkspaceResult<void> => {
    if (!result.ok) return result;
    layout = result.value.layout;
    queueCurrentLayout();
    return { ok: true, value: undefined };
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
        const arranged = commit(arrangementOf(committedLayout, shown), shown);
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
        const before = interactionBaseLayout ?? committedLayout;
        interactionBaseLayout = null;
        return pendingArrangement
          ? commit(pendingArrangement, layout)
          : commit(arrangementOf(before, layout), layout);
      },
      cancelInteraction(): PanelWorkspaceLayoutV4 {
        if (interactionBaseLayout !== null || pendingArrangement !== null) {
          layout = interactionBaseLayout ?? committedLayout;
          committedLayout = layout;
          interactionBaseLayout = null;
          pendingArrangement = null;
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
        return applyPolicyInteraction(
          resizePanelWorkspaceBoundaryV4(
            layout,
            currentRegistry,
            panelId,
            edge,
            deltaX,
            deltaY,
            currentWorkspaceRect,
          ),
        );
      },
      resizePanelFromReference(panelId, edge, deltaX, deltaY) {
        return applyPolicyInteraction(
          resizePanelWorkspaceBoundaryV4(
            interactionBaseLayout ?? layout,
            currentRegistry,
            panelId,
            edge,
            deltaX,
            deltaY,
            currentWorkspaceRect,
          ),
        );
      },
      destroy(): void {
        dragSession = null;
        coordinator.destroy();
      },
    },
  };
}
