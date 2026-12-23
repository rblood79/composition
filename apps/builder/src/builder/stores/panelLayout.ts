import type { StateCreator } from "zustand";
import { DEFAULT_PANEL_LAYOUT } from "../panels/core/types";
import {
  migratePanelWorkspaceStorageToV2,
  PANEL_WORKSPACE_LAYOUT_PRIMARY_KEY,
} from "../layout/panelWorkspaceLayoutV2Persistence";
import type {
  PanelWorkspaceRect,
  PanelWorkspaceRegistryEntry,
} from "../layout/panelWorkspaceLayoutV2";
import {
  createDefaultPanelWorkspaceLayoutV4,
  normalizePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
} from "../layout/panelWorkspaceLayoutV4";
import { migratePanelWorkspaceStorageToV3 } from "../layout/panelWorkspaceLayoutV3Persistence";
import { migratePanelWorkspaceStorageToV4 } from "../layout/panelWorkspaceLayoutV4Persistence";
import { resetPanelWorkspaceLayoutV4 } from "../layout/panelWorkspacePolicyV4";

export type PanelWorkspaceHydrationStatus =
  "pending" | "ready" | "memory-fallback";

export interface PanelLayoutSliceState {
  /** ADR-186 production panel placement/visibility SSOT. */
  panelWorkspaceLayout: PanelWorkspaceLayoutV4 | null;
  panelWorkspaceHydrationStatus: PanelWorkspaceHydrationStatus;
  panelWorkspaceHydrationError: string | null;
}

export interface PanelLayoutSliceActions {
  initializePanelWorkspaceLayout: (
    registry: readonly PanelWorkspaceRegistryEntry[],
    surfaceRect: PanelWorkspaceRect,
  ) => boolean;
  /**
   * The layout here is the arrangement the user made; the runtime fits it to the window. `fit: false`
   * for what the runtime commits (already the arrangement); the default fits a layout made without
   * one (see `normalizePanelWorkspaceLayoutV4`).
   */
  setPanelWorkspaceLayout: (
    layout: PanelWorkspaceLayoutV4,
    options?: { fit?: boolean },
  ) => boolean;
  resetPanelWorkspaceLayout: () => boolean;
}

export type PanelLayoutSlice = PanelLayoutSliceState & PanelLayoutSliceActions;

let activeRegistry: readonly PanelWorkspaceRegistryEntry[] | null = null;
let activeSurfaceRect: PanelWorkspaceRect | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function migrationId(): string {
  return crypto.randomUUID();
}

function createDefaultV4(
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): PanelWorkspaceLayoutV4 {
  // The default arrangement itself — the runtime fits it to the window, as it does a saved one
  // (fitted here, a first run in a low window kept every panel at that window's height).
  const created = createDefaultPanelWorkspaceLayoutV4(
    registry,
    surfaceRect,
    {},
    { fit: false },
  );
  if (!created.ok) {
    throw new Error(created.error);
  }
  return created.value;
}

let pendingLayout: PanelWorkspaceLayoutV4 | null = null;
let pagehideBound = false;

function flushPendingV4Write(): void {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  const layout = pendingLayout;
  pendingLayout = null;
  if (!layout) return;
  try {
    localStorage.setItem(
      PANEL_WORKSPACE_LAYOUT_PRIMARY_KEY,
      JSON.stringify(layout),
    );
  } catch (error) {
    console.error("[PanelWorkspace] Failed to persist v4 layout:", error);
  }
}

/**
 * 연속 조작은 300 ms 뒤 한 번 저장한다. 그 사이 페이지를 떠나면 (새로고침 · 탭 닫기 · lazy
 * 패널 로드 실패 복구의 `location.reload()`) 대기 중인 저장을 `pagehide` 에서 즉시 쓴다 —
 * 그렇지 않으면 방금 연 패널이 새로고침 뒤 닫혀 있다 (ADR-242 후속, WebKit live 실측).
 */
function scheduleV4Write(layout: PanelWorkspaceLayoutV4): void {
  pendingLayout = layout;
  if (!pagehideBound && typeof window !== "undefined") {
    pagehideBound = true;
    window.addEventListener("pagehide", flushPendingV4Write);
  }
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushPendingV4Write, 300);
}

function writeV4Now(layout: PanelWorkspaceLayoutV4): boolean {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  // 즉시 저장이 대기 중인 옛 레이아웃보다 새롭다 — pagehide 가 되돌려 쓰지 않게
  pendingLayout = null;
  try {
    localStorage.setItem(
      PANEL_WORKSPACE_LAYOUT_PRIMARY_KEY,
      JSON.stringify(layout),
    );
    return true;
  } catch (error) {
    console.error("[PanelWorkspace] Failed to persist v4 layout:", error);
    return false;
  }
}

function fallbackLayout(
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
  error: unknown,
): { layout: PanelWorkspaceLayoutV4; error: string } {
  return {
    layout: createDefaultV4(registry, surfaceRect),
    error: error instanceof Error ? error.message : String(error),
  };
}

function migratePrimaryToV3(
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): ReturnType<typeof migratePanelWorkspaceStorageToV3> {
  const options = {
    storage: localStorage,
    registry,
    surfaceRect,
    createMigrationId: migrationId,
    now: () => new Date().toISOString(),
  };
  let migration = migratePanelWorkspaceStorageToV3(options);
  if (migration.status === "recovered-v2") {
    migration = migratePanelWorkspaceStorageToV3(options);
  }
  if (migration.status !== "failed") return migration;

  const v2Recovery = migratePanelWorkspaceStorageToV2({
    storage: localStorage,
    registry,
    defaultV1Layout: DEFAULT_PANEL_LAYOUT,
    createMigrationId: migrationId,
    now: options.now,
  });
  if (v2Recovery.status === "failed") return migration;
  return migratePanelWorkspaceStorageToV3(options);
}

function migratePrimaryToV4(
  registry: readonly PanelWorkspaceRegistryEntry[],
  surfaceRect: PanelWorkspaceRect,
): ReturnType<typeof migratePanelWorkspaceStorageToV4> {
  const options = {
    storage: localStorage,
    registry,
    surfaceRect,
    createMigrationId: migrationId,
    now: () => new Date().toISOString(),
  };
  let migration = migratePanelWorkspaceStorageToV4(options);
  if (migration.status === "recovered-v3") {
    migration = migratePanelWorkspaceStorageToV4(options);
  }
  if (migration.status !== "failed") return migration;

  const v3Recovery = migratePrimaryToV3(registry, surfaceRect);
  if (v3Recovery.status === "failed") return migration;
  migration = migratePanelWorkspaceStorageToV4(options);
  if (migration.status === "recovered-v3") {
    migration = migratePanelWorkspaceStorageToV4(options);
  }
  return migration;
}

export const createPanelLayoutSlice: StateCreator<
  PanelLayoutSlice,
  [],
  [],
  PanelLayoutSlice
> = (set, get) => ({
  panelWorkspaceLayout: null,
  panelWorkspaceHydrationStatus: "pending",
  panelWorkspaceHydrationError: null,

  initializePanelWorkspaceLayout: (registry, surfaceRect) => {
    activeRegistry = registry;
    activeSurfaceRect = { ...surfaceRect };
    const current = get().panelWorkspaceLayout;
    if (current) {
      const normalized = normalizePanelWorkspaceLayoutV4(
        current,
        registry,
        surfaceRect,
        { fit: false },
      );
      if (!normalized.ok) return false;
      set({ panelWorkspaceLayout: normalized.value });
      return true;
    }

    let primaryRaw: string | null;
    try {
      primaryRaw = localStorage.getItem(PANEL_WORKSPACE_LAYOUT_PRIMARY_KEY);
    } catch (error) {
      const fallback = fallbackLayout(registry, surfaceRect, error);
      set({
        panelWorkspaceLayout: fallback.layout,
        panelWorkspaceHydrationStatus: "memory-fallback",
        panelWorkspaceHydrationError: fallback.error,
      });
      return false;
    }

    if (primaryRaw === null) {
      const layout = createDefaultV4(registry, surfaceRect);
      const persisted = writeV4Now(layout);
      set({
        panelWorkspaceLayout: layout,
        panelWorkspaceHydrationStatus: persisted ? "ready" : "memory-fallback",
        panelWorkspaceHydrationError: persisted
          ? null
          : "Failed to write the v4-born default layout",
      });
      return persisted;
    }

    const migration = migratePrimaryToV4(registry, surfaceRect);
    if (migration.status !== "failed" && migration.status !== "recovered-v3") {
      set({
        panelWorkspaceLayout: migration.layout,
        panelWorkspaceHydrationStatus: "ready",
        panelWorkspaceHydrationError: null,
      });
      return true;
    }

    const error =
      migration.status === "failed"
        ? `${migration.stage}: ${migration.error}`
        : "V3 recovery did not reach a v4 primary";
    const fallback = fallbackLayout(registry, surfaceRect, error);
    set({
      panelWorkspaceLayout: fallback.layout,
      panelWorkspaceHydrationStatus: "memory-fallback",
      panelWorkspaceHydrationError: fallback.error,
    });
    return false;
  },

  setPanelWorkspaceLayout: (layout, options) => {
    if (!activeRegistry || !activeSurfaceRect) return false;
    const normalized = normalizePanelWorkspaceLayoutV4(
      layout,
      activeRegistry,
      activeSurfaceRect,
      options,
    );
    if (!normalized.ok) return false;
    const { migrationSource: _migrationSource, ...v4Born } = normalized.value;
    set({ panelWorkspaceLayout: v4Born });
    if (get().panelWorkspaceHydrationStatus === "ready") {
      scheduleV4Write(v4Born);
    }
    return true;
  },

  resetPanelWorkspaceLayout: () => {
    if (!activeRegistry || !activeSurfaceRect) return false;
    const current = get().panelWorkspaceLayout;
    if (!current) return false;
    // The default arrangement itself — the runtime fits it to the window, as it does a saved one.
    const reset = resetPanelWorkspaceLayoutV4(
      current,
      activeRegistry,
      activeSurfaceRect,
      { fit: false },
    );
    if (!reset.ok) return false;
    const layout = reset.value.layout;
    set({ panelWorkspaceLayout: layout });
    if (get().panelWorkspaceHydrationStatus !== "ready") return true;
    return writeV4Now(layout);
  },
});

/**
 * The measured surface (and its registry) the runtime follows now. `setPanelWorkspaceLayout`
 * normalizes against these — with only the first entry's rect it shrank a panel the user resized
 * after the window grew back to that first size (2026-10-05 audit M6). No-op before initialize.
 */
export function updatePanelWorkspaceSurface(
  surfaceRect: PanelWorkspaceRect,
): void {
  if (!activeSurfaceRect) return;
  activeSurfaceRect = { ...surfaceRect };
}

/** The registry the runtime follows now (its `maxWidth: "100%"` resolves against the panel surface). */
export function updatePanelWorkspaceRegistry(
  registry: readonly PanelWorkspaceRegistryEntry[],
): void {
  if (!activeRegistry) return;
  activeRegistry = registry;
}
