// @vitest-environment jsdom

import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { PanelLeft } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactElement } from "react";
import { I18nProvider } from "../../i18n";
import type { PanelConfig } from "../panels/core/types";
import { PanelRegistry } from "../panels/core/PanelRegistry";
import { useBuilderUiStore } from "../stores/builderUiStore";
import {
  PANEL_WORKSPACE_TEST_REGISTRY,
  createPanelWorkspaceLayoutV2,
} from "./panelWorkspaceLayoutV2.testFixtures";
import { createPanelWorkspaceRegistryEntry } from "./panelWorkspaceLayoutV2";
import { dispatchPanelWorkspaceActivation } from "./panelWorkspaceActivationDispatcher";
import type { PanelWorkspaceLayoutV2 } from "./panelWorkspaceLayoutV2";
import {
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";
import { migratePanelWorkspaceLayoutV2ToV4 } from "./panelWorkspaceLayoutV4Migration";
import {
  beginPanelWorkspaceDragSession,
  commitPanelWorkspaceDragSession,
  updatePanelWorkspaceDragSession,
} from "./panelWorkspaceZoneDrop";
import { PanelWorkspace } from "./PanelWorkspace";

const TEST_CONFIGS: PanelConfig[] = PANEL_WORKSPACE_TEST_REGISTRY.map(
  (entry): PanelConfig => ({
    id: entry.id,
    name: entry.id,
    icon: PanelLeft,
    component: () => null,
    defaultPosition: entry.defaultPosition,
    defaultWidth: entry.defaultWidth,
    minWidth: entry.minWidth,
    maxWidth: entry.maxWidth,
    defaultHeight: entry.defaultHeight,
    minHeight: entry.minHeight,
    maxHeight: entry.maxHeight,
  }),
);

const EVENTS_TEST_CONFIG: PanelConfig = {
  id: "events",
  name: "events",
  icon: PanelLeft,
  component: () => null,
  defaultPosition: "right",
  defaultWidth: 320,
  minWidth: 233,
  maxWidth: 640,
  defaultHeight: 300,
  minHeight: 160,
  maxHeight: 800,
};

const TEST_REGISTRY = [...TEST_CONFIGS, EVENTS_TEST_CONFIG].map((config) =>
  createPanelWorkspaceRegistryEntry(config),
);

function migrateFixture(
  source: PanelWorkspaceLayoutV2 = createPanelWorkspaceLayoutV2(),
): PanelWorkspaceLayoutV4 {
  const migrated = migratePanelWorkspaceLayoutV2ToV4(source, TEST_REGISTRY, {
    surfaceRect: { width: 1600, height: 852 },
    migrationId: "panel-workspace-occupancy-fixture",
  });
  if (!migrated.ok) throw new Error(migrated.error);
  return migrated.value;
}

function RepresentativePanel() {
  return (
    <div className="panel representative-panel">
      <div className="panel-header">
        <span className="panel-title">Navigator</span>
        <div className="panel-actions" />
      </div>
      <div className="panel-contents" />
    </div>
  );
}

function renderPanelWorkspace(ui: ReactElement) {
  return render(<I18nProvider initialLocale="en-US">{ui}</I18nProvider>);
}

describe("PanelWorkspace full-screen canvas shell", () => {
  beforeEach(() => {
    Object.defineProperty(Element.prototype, "getAnimations", {
      configurable: true,
      value: () => [],
    });
    vi.spyOn(PanelRegistry, "getAllPanels").mockReturnValue([
      ...TEST_CONFIGS,
      EVENTS_TEST_CONFIG,
    ]);
    vi.spyOn(PanelRegistry, "getPanel").mockImplementation((panelId) =>
      [...TEST_CONFIGS, EVENTS_TEST_CONFIG].find(
        (config) => config.id === panelId,
      ),
    );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1600,
    });
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 900,
    });
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1600);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(852);
    useBuilderUiStore.getState().initializePanelWorkspaceLayout(TEST_REGISTRY, {
      width: 1592,
      height: 844,
    });
    useBuilderUiStore.setState({
      panelWorkspaceLayout: migrateFixture(),
      panelWorkspaceHydrationStatus: "memory-fallback",
      panelWorkspaceHydrationError: null,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("다시 mount 한 뒤의 저장은 지금 표면을 따른다 — 앞서 열었던 낮은 창이 아니라", () => {
    const store = useBuilderUiStore.getState();
    store.initializePanelWorkspaceLayout(TEST_REGISTRY, {
      width: 1592,
      height: 300,
    });
    renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );
    const next = structuredClone(
      useBuilderUiStore.getState().panelWorkspaceLayout!,
    );
    const column = next.clusters.flatMap((cluster) => cluster.columns)[0]!;
    column.rows.forEach((row, index) => {
      next.visibility[row.panelId] = index === 0;
    });
    column.rows[0]!.height = 600;

    expect(store.setPanelWorkspaceLayout(next)).toBe(true);
    expect(
      useBuilderUiStore
        .getState()
        .panelWorkspaceLayout!.clusters.flatMap(
          (cluster) => cluster.columns,
        )[0]!.rows[0]!.height,
    ).toBe(600);
  });

  it("v3 zone cluster를 overlay로 배치해 Canvas 전체 track을 유지한다", () => {
    const { container } = renderPanelWorkspace(
      <PanelWorkspace chrome={<div data-testid="workspace-chrome" />}>
        <div data-testid="canvas-content" />
      </PanelWorkspace>,
    );
    const dockSurface = container.querySelector<HTMLElement>(
      ".panel-dock-surface",
    );
    const panelWorkspace =
      container.querySelector<HTMLElement>(".panel-workspace");
    const nodesFrame = container.querySelector<HTMLElement>(
      '.workspace-panel-frame[data-panel="navigator"]',
    );
    const propertiesFrame = container.querySelector<HTMLElement>(
      '.workspace-panel-frame[data-panel="properties"]',
    );

    expect(container.querySelector(".panel-workspace-host")).toBeNull();
    // 헤더 · 레일 · 표면은 `.panel-workspace` 의 직속 자식 (dock 래퍼 없음).
    expect(
      panelWorkspace?.querySelector(
        ":scope > [data-testid='workspace-chrome']",
      ),
    ).not.toBeNull();
    // 캔버스 (children) 와 chrome 층은 래퍼 없이 형제다 (둘 다 `.app` 의 칸에 겹친다).
    expect(
      container.querySelector("[data-testid='canvas-content']")?.parentElement,
    ).toBe(panelWorkspace?.parentElement);
    // 의미 태그 — 패널 표면 aside · 토글 레일 nav.
    expect(dockSurface?.tagName).toBe("ASIDE");
    expect(
      [
        ...(panelWorkspace?.querySelectorAll(":scope > .panel-toggle-rail") ??
          []),
      ].map((rail) => rail.tagName),
    ).toEqual(["NAV", "NAV"]);
    expect(container.querySelector(".panel-dock")).toBeNull();
    expect(container.querySelector(".panel-dock-chrome")).toBeNull();
    expect(container.querySelector(".panel-dock-stage")).toBeNull();
    expect(dockSurface?.style.cssText).toBe("");
    expect(dockSurface?.parentElement).toBe(panelWorkspace);
    expect(
      panelWorkspace?.querySelectorAll(":scope > .panel-toggle-rail"),
    ).toHaveLength(2);
    expect(
      panelWorkspace?.querySelectorAll(":scope > .panel-activity-rail"),
    ).toHaveLength(0);
    expect(nodesFrame?.parentElement).toBe(dockSurface);
    expect(propertiesFrame?.parentElement).toBe(dockSurface);
    expect(nodesFrame?.style.left).toBe("0px");
    expect(propertiesFrame?.style.left).toBe("");
    expect(propertiesFrame?.style.right).toBe("0px");
    expect(dockSurface?.querySelectorAll(".panel-dock-rail")).toHaveLength(2);
    expect(dockSurface?.querySelectorAll(".panel-dock-dropper")).toHaveLength(
      0,
    );
    expect(dockSurface?.querySelector(".panel-zone-overlay")).toBeNull();
    expect(
      panelWorkspace?.querySelectorAll(".workspace-panel-frame"),
    ).toHaveLength(TEST_CONFIGS.length + 1);

    expect(
      container.querySelector('.panel-toggle-rail[data-side="bottom"]'),
    ).toBeNull();
    expect(
      container
        .querySelector('.workspace-panel-frame[data-panel="navigator"]')
        ?.getAttribute("data-zone"),
    ).toBe("top-left");
    expect(
      container
        .querySelector('.workspace-panel-frame[data-panel="properties"]')
        ?.getAttribute("data-zone"),
    ).toBe("top-right");
  });

  it("shell이 기존 panel header/action/content DOM을 복제하지 않는다", () => {
    vi.mocked(PanelRegistry.getAllPanels).mockReturnValue(
      TEST_CONFIGS.map((config) =>
        config.id === "navigator"
          ? { ...config, component: RepresentativePanel }
          : config,
      ),
    );

    const { container } = renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );
    const frame = container.querySelector(
      '.workspace-panel-frame[data-panel="navigator"]',
    );

    expect(frame?.querySelectorAll(".workspace-panel-content")).toHaveLength(1);
    expect(frame?.querySelectorAll(".panel-header")).toHaveLength(1);
    expect(frame?.querySelectorAll(".panel-title")).toHaveLength(1);
    expect(frame?.querySelectorAll(".panel-actions")).toHaveLength(1);
    expect(frame?.querySelectorAll(".panel-contents")).toHaveLength(1);

    const splitter = frame?.querySelector('[role="separator"]');
    const controlledPaneId = splitter?.getAttribute("aria-controls");
    const controlledPane = frame?.querySelector(".workspace-panel-content");
    expect(controlledPaneId).toBe("panel-navigator-content");
    expect(controlledPane?.id).toBe(controlledPaneId);
  });

  it("한 번도 열지 않은 패널은 첫 열림까지 지연하고 이후 hidden 마운트를 보존한다", async () => {
    const scheduledFrames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      scheduledFrames.push(callback);
      return scheduledFrames.length;
    });
    const flushScheduledFrames = () => {
      while (scheduledFrames.length > 0) {
        scheduledFrames.shift()?.(performance.now());
      }
    };
    let stateInitializations = 0;
    const DeferredPanel = vi.fn(() => {
      const [instanceId] = useState(() => ++stateInitializations);
      return (
        <div data-testid="deferred-panel" data-instance-id={instanceId}>
          Data Editor
        </div>
      );
    });
    const configs = [...TEST_CONFIGS, EVENTS_TEST_CONFIG].map((config) =>
      config.id === "codeView"
        ? { ...config, component: DeferredPanel }
        : config,
    );
    vi.mocked(PanelRegistry.getAllPanels).mockReturnValue(configs);
    vi.mocked(PanelRegistry.getPanel).mockImplementation((panelId) =>
      configs.find((config) => config.id === panelId),
    );

    const source = createPanelWorkspaceLayoutV2();
    const left = source.clusters.find((cluster) => cluster.anchor === "left");
    if (!left) throw new Error("left cluster is required");
    left.columns[0]!.rows = [
      { panelId: "navigator", height: 350 },
      { panelId: "codeView", height: 300 },
    ];
    source.visibility = {
      ...source.visibility,
      codeView: false,
    };
    useBuilderUiStore.setState({
      panelWorkspaceLayout: migrateFixture(source),
    });

    const { container } = renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );

    expect(DeferredPanel).not.toHaveBeenCalled();
    expect(
      container.querySelector('[data-testid="deferred-panel"]'),
    ).toBeNull();

    act(() => {
      expect(dispatchPanelWorkspaceActivation("codeView", true)).toBe(true);
      flushScheduledFrames();
    });
    await waitFor(() => {
      expect(DeferredPanel).toHaveBeenCalled();
      expect(
        container.querySelector('[data-testid="deferred-panel"]'),
      ).not.toBeNull();
      expect(
        container
          .querySelector('[data-testid="deferred-panel"]')
          ?.getAttribute("data-instance-id"),
      ).toBe("1");
    });

    act(() => {
      expect(dispatchPanelWorkspaceActivation("codeView", false)).toBe(true);
      flushScheduledFrames();
    });
    await waitFor(() => {
      expect(
        container
          .querySelector('.workspace-panel-frame[data-panel="codeView"]')
          ?.getAttribute("data-mode"),
      ).toBe("hidden");
      expect(
        container.querySelector('[data-testid="deferred-panel"]'),
      ).not.toBeNull();
    });

    act(() => {
      expect(dispatchPanelWorkspaceActivation("codeView", true)).toBe(true);
      flushScheduledFrames();
    });
    await waitFor(() => {
      expect(
        container
          .querySelector('.workspace-panel-frame[data-panel="codeView"]')
          ?.getAttribute("data-mode"),
      ).toBe("placed");
      expect(
        container
          .querySelector('[data-testid="deferred-panel"]')
          ?.getAttribute("data-instance-id"),
      ).toBe("1");
      expect(stateInitializations).toBe(1);
    });
  });

  it("bottom placement는 유지하되 rail order가 비면 빈 rail DOM을 만들지 않는다", () => {
    const layout = migrateFixture();
    layout.railOrder.bottom = [];
    layout.railOrder.right.push("theme");
    useBuilderUiStore.setState({ panelWorkspaceLayout: layout });

    const { container } = renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );

    expect(
      container.querySelector('.panel-toggle-rail[data-side="bottom"]'),
    ).toBeNull();
    expect(
      container.querySelector(
        '.panel-toggle-rail[data-side="right"] button[aria-label="Theme"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector('.workspace-panel-frame[data-panel="theme"]'),
    ).not.toBeNull();
  });

  it("right/left rail activation은 floating-first launch에서도 stack과 반대쪽 column을 유지한다", () => {
    const layout = createPanelWorkspaceLayoutV2();
    const left = layout.clusters.find((cluster) => cluster.anchor === "left");
    const right = layout.clusters.find((cluster) => cluster.anchor === "right");
    if (!left || !right) throw new Error("anchored clusters are required");

    left.columns[0]!.rows = [
      { panelId: "navigator", height: 350 },
      { panelId: "codeView", height: 300 },
      { panelId: "settings", height: 300 },
    ];
    right.columns[0]!.rows = [
      { panelId: "properties", height: 350 },
      { panelId: "history", height: 300 },
      { panelId: "events", height: 300 },
    ];
    layout.railOrder.right.push("events");
    layout.visibility = {
      ...layout.visibility,
      codeView: false,
      history: false,
      settings: false,
      events: false,
    };
    useBuilderUiStore.setState({
      panelWorkspaceLayout: migrateFixture(layout),
    });

    const { container } = renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );

    const clickRailButton = (side: "left" | "right", panelId: string) => {
      const panelLabels: Record<string, string> = {
        codeView: "Code",
        history: "History",
        settings: "Settings",
        events: "Interactions",
      };
      const button = container.querySelector<HTMLButtonElement>(
        `.panel-toggle-rail[data-side="${side}"] button[aria-label="${panelLabels[panelId] ?? panelId}"]`,
      );
      if (!button) throw new Error(`${panelId} rail button is required`);
      fireEvent.click(button);
    };

    clickRailButton("right", "history");
    clickRailButton("right", "events");
    clickRailButton("left", "codeView");
    clickRailButton("left", "settings");

    // 저장되는 배치는 한 열이다 (자리 없이 연 패널에 표시만) — 반대쪽 column 은 창이 보여 주는 모습이다
    // (2026-12-23: 여는 순간의 창 높이가 배치의 열을 정하지 않는다).
    const saved = useBuilderUiStore.getState().panelWorkspaceLayout!;
    const solved = solvePanelWorkspaceLayoutV4(saved, TEST_REGISTRY, {
      width: 1600,
      height: 852,
    });
    if (!solved.ok) throw new Error(solved.error);
    const shownColumns = (
      layout: PanelWorkspaceLayoutV4,
      zone: "top-left" | "top-right",
    ) =>
      layout.clusters
        .find((cluster) => cluster.placementZone === zone)!
        .columns.map((column) =>
          column.rows
            .filter((row) => layout.visibility[row.panelId] === true)
            .map((row) => row.panelId),
        )
        .filter((rows) => rows.length > 0);
    expect(saved.version).toBe(4);
    expect(shownColumns(saved, "top-right")).toEqual([
      ["properties", "history", "events"],
    ]);
    expect(shownColumns(saved, "top-left")).toEqual([
      ["navigator", "codeView", "settings"],
    ]);
    expect(shownColumns(solved.value.layout, "top-right")).toEqual([
      ["events"],
      ["properties", "history"],
    ]);
    expect(shownColumns(solved.value.layout, "top-left")).toEqual([
      ["navigator", "codeView"],
      ["settings"],
    ]);
  });

  it("cross-rail snap은 anchor 기준 outer edge와 shared column splitter 하나를 렌더링한다", () => {
    const layout = migrateFixture();
    layout.visibility.settings = true;
    const started = beginPanelWorkspaceDragSession(
      layout,
      TEST_REGISTRY,
      { width: 1600, height: 852 },
      "settings",
    );
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const target = started.value.snapTargetFrameGeometries.get("properties");
    if (!target) throw new Error("properties frame is required");
    const updated = updatePanelWorkspaceDragSession(
      started.value,
      TEST_REGISTRY,
      { width: 1600, height: 852 },
      {
        x: target.x - 404,
        y: target.y,
        width: 400,
        height: 500,
      },
      { x: target.x - 4, y: target.y + 250 },
    );
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.value.candidate).toEqual({
      kind: "panel-edge",
      panelId: "properties",
      edge: "left",
    });
    const committed = commitPanelWorkspaceDragSession(
      updated.value,
      TEST_REGISTRY,
      { width: 1600, height: 852 },
    );
    expect(committed.ok).toBe(true);
    if (!committed.ok) return;
    useBuilderUiStore.setState({
      panelWorkspaceLayout: committed.value.layout,
    });

    const { container } = renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );
    const settingsFrame = container.querySelector<HTMLElement>(
      '.workspace-panel-frame[data-panel="settings"]',
    );

    expect(settingsFrame?.getAttribute("data-side")).toBe("left");
    expect(settingsFrame?.getAttribute("data-zone")).toBe("top-right");
    expect(settingsFrame?.style.left).toBe("");
    expect(settingsFrame?.style.right).not.toBe("");
    expect(
      [...(settingsFrame?.querySelectorAll(".panel-resize-handle") ?? [])].map(
        (handle) => handle.getAttribute("data-edge"),
      ),
    ).toEqual(["left", "bottom"]);
    const splitters = container.querySelectorAll<HTMLElement>(
      '.panel-cluster-splitter[data-splitter-kind="column"]',
    );
    expect(splitters).toHaveLength(1);
    // 2026-12-25 — 오른쪽에 붙은 묶음에서 열 사이 경계의 자리는 rail 쪽 (뒤) 열의 폭이 정한다. 그 열만
    // 넓어지거나 좁아질 수 있으므로 separator 의 값 · 범위 · 대상도 그 열이다 (앞 열 폭을 읽으면 경계가
    // 움직여도 값이 그대로고 End 가 최대에 못 간다).
    const propertiesFrame = container.querySelector<HTMLElement>(
      '.workspace-panel-frame[data-panel="properties"]',
    );
    expect(splitters[0]!.getAttribute("data-edge")).toBe("left");
    expect(splitters[0]!.getAttribute("aria-controls")).toBe(
      "panel-properties-content",
    );
    expect(splitters[0]!.getAttribute("aria-valuenow")).toBe(
      String(parseFloat(propertiesFrame!.style.width)),
    );
  });

  it("우측 rail 패널을 좌측 zone에 배치하면 좌측 anchor로 렌더링한다", () => {
    const layout = migrateFixture();
    const rightCluster = layout.clusters.find(
      (cluster) => cluster.placementZone === "top-right",
    );
    const leftCluster = layout.clusters.find(
      (cluster) => cluster.placementZone === "top-left",
    );
    if (!rightCluster || !leftCluster) {
      throw new Error("anchored clusters are required");
    }

    const rightColumn = rightCluster.columns[0];
    const leftColumn = leftCluster.columns[0];
    if (!rightColumn || !leftColumn) {
      throw new Error("anchored columns are required");
    }
    const propertiesRowIndex = rightColumn.rows.findIndex(
      (row) => row.panelId === "properties",
    );
    const propertiesRow = rightColumn.rows.splice(propertiesRowIndex, 1)[0];
    if (!propertiesRow) throw new Error("properties row is required");
    leftColumn.rows.push(propertiesRow);

    useBuilderUiStore.setState({ panelWorkspaceLayout: layout });
    const { container } = renderPanelWorkspace(
      <PanelWorkspace>
        <div />
      </PanelWorkspace>,
    );
    const propertiesFrame = container.querySelector<HTMLElement>(
      '.workspace-panel-frame[data-panel="properties"]',
    );

    expect(propertiesFrame?.getAttribute("data-side")).toBe("right");
    expect(propertiesFrame?.getAttribute("data-zone")).toBe("top-left");
    expect(propertiesFrame?.style.left).not.toBe("");
    expect(propertiesFrame?.style.right).toBe("");
  });
});
