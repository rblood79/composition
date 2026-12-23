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

  /**
   * The arrangement after a change the user made to what the window shows (a boundary moved, a
   * panel dropped). The clusters it left as they were shown keep the user's arrangement (a right
   * panel resized is no change to a left column the low window shows in two); the others are
   * arranged as shown now.
   */
  const arrangementOf = (
    shownBefore: PanelWorkspaceLayoutV4,
    shown: PanelWorkspaceLayoutV4,
  ): PanelWorkspaceLayoutV4 => {
    const before = new Map(
      shownBefore.clusters.map((cluster) => [
        cluster.id,
        JSON.stringify(cluster),
      ]),
    );
    const own = new Map(
      arrangedLayout.clusters.map((cluster) => [cluster.id, cluster]),
    );
    let kept = false;
    const clusters = shown.clusters.map((cluster) => {
      const arranged = own.get(cluster.id);
      const text = JSON.stringify(cluster);
      if (
        !arranged ||
        before.get(cluster.id) !== text ||
        JSON.stringify(arranged) === text
      )
        return cluster;
      kept = true;
      return arranged;
    });
    return kept ? { ...shown, clusters } : shown;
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
