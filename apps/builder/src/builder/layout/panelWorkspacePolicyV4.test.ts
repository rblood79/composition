import { describe, expect, it } from "vitest";
import type { PanelId } from "../panels/core/types";
import {
  MAX_PANEL_WORKSPACE_COLUMNS,
  type PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import {
  createDefaultPanelWorkspaceLayoutV4,
  parsePanelWorkspaceLayoutV4,
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspacePlacementZone,
} from "./panelWorkspaceLayoutV4";
import {
  activatePanelWorkspacePanelV4,
  resetPanelWorkspaceLayoutV4,
  resizePanelWorkspaceBoundaryV4,
} from "./panelWorkspacePolicyV4";
import {
  beginPanelWorkspaceDragSession,
  commitPanelWorkspaceDragSession,
  updatePanelWorkspaceDragSession,
} from "./panelWorkspaceZoneDrop";

const SURFACE_RECT = { width: 1200, height: 204 } as const;
const ZONES = [
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const satisfies readonly PanelWorkspacePlacementZone[];
const OUTER_RESIZE_CASES = [
  { edge: "left", deltaX: -40, deltaY: 0, width: 240, height: 100 },
  { edge: "right", deltaX: 40, deltaY: 0, width: 240, height: 100 },
  { edge: "top", deltaX: 0, deltaY: -30, width: 200, height: 130 },
  { edge: "bottom", deltaX: 0, deltaY: 30, width: 200, height: 130 },
] as const;

const REGISTRY: PanelWorkspaceRegistryEntry[] = [
  registryEntry("navigator", "left"),
  registryEntry("components", "left"),
  registryEntry("settings", "left"),
  registryEntry("properties", "right"),
  registryEntry("events", "right"),
  registryEntry("history", "right"),
  registryEntry("theme", "bottom"),
];

function registryEntry(
  id: PanelId,
  defaultPosition: "left" | "right" | "bottom",
): PanelWorkspaceRegistryEntry {
  return {
    id,
    defaultPosition,
    minWidth: 80,
    maxWidth: 640,
    defaultWidth: 200,
    minHeight: 60,
    maxHeight: 800,
    defaultHeight: 100,
  };
}

function requireLayout(
  result: ReturnType<typeof createDefaultPanelWorkspaceLayoutV4>,
): PanelWorkspaceLayoutV4 {
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

function activate(
  layout: PanelWorkspaceLayoutV4,
  panelId: PanelId,
): PanelWorkspaceLayoutV4 {
  const result = activatePanelWorkspacePanelV4(
    layout,
    REGISTRY,
    panelId,
    SURFACE_RECT,
  );
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error);
  return result.value.layout;
}

function rowsByColumn(
  layout: PanelWorkspaceLayoutV4,
  zone: PanelWorkspacePlacementZone,
): PanelId[][] {
  const cluster = layout.clusters.find(
    (candidate) => candidate.placementZone === zone,
  );
  return (
    cluster?.columns.map((column) =>
      column.rows
        .filter((row) => layout.visibility[row.panelId] === true)
        .map((row) => row.panelId),
    ) ?? []
  ).filter((rows) => rows.length > 0);
}

function anchorPoint(
  zone: PanelWorkspacePlacementZone,
  frame: { x: number; y: number; width: number; height: number },
): { x: number; y: number } {
  const x =
    zone.endsWith("left") || zone === "left"
      ? frame.x
      : zone.endsWith("right") || zone === "right"
        ? frame.x + frame.width
        : frame.x + frame.width / 2;
  const y =
    zone.startsWith("top") || zone === "top"
      ? frame.y
      : zone.startsWith("bottom") || zone === "bottom"
        ? frame.y + frame.height
        : frame.y + frame.height / 2;
  return { x, y };
}

function singleZoneLayout(
  zone: PanelWorkspacePlacementZone,
): PanelWorkspaceLayoutV4 {
  return {
    version: 4,
    visibility: { properties: true },
    railOrder: {
      left: ["navigator", "components", "settings"],
      right: ["properties", "events", "history"],
      bottom: ["theme"],
    },
    clusters: [
      {
        id: `zone:${zone}`,
        placementZone: zone,
        columns: [
          {
            id: `zone:${zone}:column:0`,
            width: 200,
            rows: [{ panelId: "properties", height: 100 }],
          },
        ],
      },
    ],
    clusterFocusOrder: [`zone:${zone}`],
  };
}

describe("ADR-186 G4 v4 panel policy", () => {
  it("right는 아래로 stack한 뒤 왼쪽 column으로 overflow한다", () => {
    let layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(REGISTRY, SURFACE_RECT),
    );
    layout = activate(layout, "properties");
    layout = activate(layout, "events");
    layout = activate(layout, "history");

    expect(rowsByColumn(layout, "top-right")).toEqual([
      ["history"],
      ["properties", "events"],
    ]);
  });

  it("첫 번째 우측 패널은 숨겨진 패널의 defaultWidth가 아니라 자신의 폭으로 열린다", () => {
    const registry = REGISTRY.map((entry) =>
      entry.id === "properties"
        ? { ...entry, minWidth: 233, defaultWidth: 233 }
        : entry.id === "history"
          ? { ...entry, minWidth: 233, defaultWidth: 320 }
          : entry.id === "events"
            ? { ...entry, minWidth: 233, defaultWidth: 360 }
            : entry,
    );
    const initial = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(registry, SURFACE_RECT),
    );
    const activated = activatePanelWorkspacePanelV4(
      initial,
      registry,
      "properties",
      SURFACE_RECT,
    );
    expect(activated.ok).toBe(true);
    if (!activated.ok) throw new Error(activated.error);
    const solved = solvePanelWorkspaceLayoutV4(
      activated.value.layout,
      registry,
      SURFACE_RECT,
    );
    expect(solved.ok).toBe(true);
    if (!solved.ok) throw new Error(solved.error);
    expect(solved.value.frameGeometries.get("properties")?.width).toBe(233);
  });

  it("left는 아래로 stack한 뒤 오른쪽 column으로 overflow한다", () => {
    let layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(REGISTRY, SURFACE_RECT),
    );
    layout = activate(layout, "navigator");
    layout = activate(layout, "components");
    layout = activate(layout, "settings");

    expect(rowsByColumn(layout, "top-left")).toEqual([
      ["navigator", "components"],
      ["settings"],
    ]);
  });

  // 2026-12-23 — 옆 열의 폭은 원래 열의 폭이다 (리서치 U1 의 「자기 defaultWidth」 를 대체 — 창 크기가
  // 패널 폭을 바꾸지 않는다). 직접 끈 폭은 `overflowWidth` 로 남는다.
  it("자리가 없어 옆 열에 서는 패널은 원래 열의 폭을 받는다", () => {
    const registry = REGISTRY.map((entry) =>
      entry.id === "settings" ? { ...entry, defaultWidth: 560 } : entry,
    );
    let layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(registry, SURFACE_RECT),
    );
    for (const id of ["navigator", "components", "settings"] as const) {
      const result = activatePanelWorkspacePanelV4(
        layout,
        registry,
        id,
        SURFACE_RECT,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      layout = result.value.layout;
    }
    const cluster = layout.clusters.find((c) => c.placementZone === "top-left");
    expect(
      cluster?.columns.map((column) => column.rows.map((r) => r.panelId)),
    ).toEqual([["navigator", "components"], ["settings"]]);
    expect(cluster?.columns[0]?.width).toBe(200);
    expect(cluster?.columns[1]?.width).toBe(200);
  });

  // 2026-12-23 — 여는 순간의 창 높이는 저장되는 배치의 열을 정하지 않는다. 자리가 없던 패널이라는
  // 표시 (`overflows`) 만 남고, 옆 열은 창에 맞출 때 생긴다.
  it("자리가 없어도 배치는 한 열이다 — 자리 없이 연 패널에 표시만 남는다 (fit: false)", () => {
    let layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(
        REGISTRY,
        SURFACE_RECT,
        {},
        {
          fit: false,
        },
      ),
    );
    for (const id of ["navigator", "components", "settings"] as const) {
      const result = activatePanelWorkspacePanelV4(
        layout,
        REGISTRY,
        id,
        SURFACE_RECT,
        { fit: false },
      );
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      layout = result.value.layout;
    }
    const cluster = layout.clusters.find((c) => c.placementZone === "top-left");
    const shown = cluster!.columns.map((column) =>
      column.rows
        .filter((row) => layout.visibility[row.panelId] === true)
        .map((row) => [row.panelId, row.overflows]),
    );
    expect(shown.filter((rows) => rows.length > 0)).toEqual([
      [
        ["navigator", undefined],
        ["components", undefined],
        ["settings", 1],
      ],
    ]);
    // 저장하고 다시 읽어도 표시가 남는다.
    const parsed = parsePanelWorkspaceLayoutV4(
      JSON.parse(JSON.stringify(layout)),
      REGISTRY,
      SURFACE_RECT,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(rowsByColumn(parsed.value, "top-left")).toEqual([
      ["navigator", "components"],
      ["settings"],
    ]);
    // 자리가 있는 창에서 열면 표시가 없다.
    const roomy = { width: 1200, height: 900 };
    let high = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(REGISTRY, roomy, {}, { fit: false }),
    );
    for (const id of ["navigator", "components", "settings"] as const) {
      const result = activatePanelWorkspacePanelV4(high, REGISTRY, id, roomy, {
        fit: false,
      });
      if (!result.ok) throw new Error(result.error);
      high = result.value.layout;
    }
    expect(
      high.clusters
        .flatMap((c) => c.columns)
        .flatMap((column) => column.rows)
        .some((row) => row.overflows),
    ).toBe(false);
  });

  it("snapTo 패널은 anchor 옆 새 column 으로 스냅하고, column 상한이면 anchor 아래 행으로 간다 (ADR-212 HC2)", () => {
    // 목록 233 · 편집기 560 · 필드 260 — Widths 아트보드. surface 는 세 패널이 한 column
    // 에 세로로 다 들어갈 만큼 높다 (overflow 가 아니라 snapTo 가 옮기는지 본다).
    const surface = { width: 1600, height: 2000 } as const;
    const registry: PanelWorkspaceRegistryEntry[] = [
      { ...registryEntry("datatable", "left"), defaultWidth: 233 },
      { ...registryEntry("codeView", "left"), defaultWidth: 560 },
      {
        ...registryEntry("events", "left"),
        defaultWidth: 260,
        snapTo: "codeView",
      },
      registryEntry("navigator", "left"),
      registryEntry("components", "left"),
    ];
    const act = (layout: PanelWorkspaceLayoutV4, id: PanelId) => {
      const result = activatePanelWorkspacePanelV4(
        layout,
        registry,
        id,
        surface,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) throw new Error(result.error);
      return result.value.layout;
    };
    const columnsOf = (layout: PanelWorkspaceLayoutV4) =>
      layout.clusters
        .find((c) => c.placementZone === "top-left")!
        .columns.map((column) => ({
          width: column.width,
          rows: column.rows
            .filter((row) => layout.visibility[row.panelId] === true)
            .map((row) => row.panelId),
        }))
        .filter((column) => column.rows.length > 0);

    let layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(registry, surface),
    );
    layout = act(layout, "datatable");
    layout = act(layout, "codeView");
    // 편집기는 목록 아래에 stack (surface 가 높아 overflow 없음 — column 폭은 목록 233 유지)
    expect(columnsOf(layout)).toEqual([
      { width: 233, rows: ["datatable", "codeView"] },
    ]);

    layout = act(layout, "events");
    // 필드 패널은 세로 자리가 남아도 anchor 옆 새 column (자기 defaultWidth) 으로
    expect(columnsOf(layout)).toEqual([
      { width: 233, rows: ["datatable", "codeView"] },
      { width: 260, rows: ["events"] },
    ]);

    // 닫았다 다시 열어도 같은 자리
    layout = act(layout, "events");
    expect(columnsOf(layout)).toEqual([
      { width: 233, rows: ["datatable", "codeView"] },
    ]);
    layout = act(layout, "events");
    expect(columnsOf(layout)[1]).toEqual({
      width: 260,
      rows: ["events"],
    });

    // anchor 가 안 보이면 일반 경로 — 마지막 자리 (자기 column) 를 그대로 보존한다
    layout = act(layout, "events");
    layout = act(layout, "codeView");
    layout = act(layout, "events");
    expect(columnsOf(layout)).toEqual([
      { width: 233, rows: ["datatable"] },
      { width: 260, rows: ["events"] },
    ]);
  });

  it("snapTo 패널은 column 상한 (MAX) 에서 anchor 바로 아래 행으로 들어간다", () => {
    const surface = { width: 4000, height: 2000 } as const;
    const registry: PanelWorkspaceRegistryEntry[] = [
      registryEntry("datatable", "left"),
      registryEntry("codeView", "left"),
      {
        ...registryEntry("events", "left"),
        defaultWidth: 260,
        snapTo: "codeView",
      },
    ];
    const layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(registry, surface),
    );
    // column 상한까지 빈 column 을 채워 둔다
    const cluster = layout.clusters.find(
      (c) => c.placementZone === "top-left",
    )!;
    cluster.columns = [
      { id: "c0", width: 200, rows: [{ panelId: "datatable", height: 100 }] },
      {
        id: "c1",
        width: 200,
        rows: [
          { panelId: "codeView", height: 100 },
          { panelId: "events", height: 100 },
        ],
      },
    ];
    while (cluster.columns.length < MAX_PANEL_WORKSPACE_COLUMNS) {
      cluster.columns.push({
        id: `filler-${cluster.columns.length}`,
        width: 200,
        rows: [],
      });
    }
    layout.visibility.datatable = true;
    layout.visibility.codeView = true;
    const result = activatePanelWorkspacePanelV4(
      layout,
      registry,
      "events",
      surface,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    const column = result.value.layout.clusters
      .find((c) => c.placementZone === "top-left")!
      .columns.find((c) => c.rows.some((r) => r.panelId === "codeView"))!;
    expect(column.rows.map((r) => r.panelId)).toEqual(["codeView", "events"]);
  });

  it("hidden panel은 마지막 zone/row와 rail identity를 보존해 reopen한다", () => {
    const base = singleZoneLayout("center");
    const hidden = activate(base, "properties");
    const reopened = activate(hidden, "properties");

    expect(reopened.visibility.properties).toBe(true);
    expect(reopened.railOrder.right).toContain("properties");
    expect(
      reopened.clusters.find((cluster) => cluster.placementZone === "center")
        ?.columns[0]?.rows,
    ).toEqual([
      {
        panelId: "properties",
        height: 100,
        sentBack: { panels: [], short: 0, shown: [] },
      },
    ]);
    expect(
      reopened.clusters.flatMap((cluster) =>
        cluster.columns.flatMap((column) =>
          column.rows.filter((row) => row.panelId === "properties"),
        ),
      ),
    ).toHaveLength(1);
  });

  // 2026-12-23 — 사용자가 닫은 자리는 다시 열 때의 자리다: 닫을 때 함께 서 있던 패널들 곁으로, 닫을 때의
  // 열 폭으로. 넘침 규칙은 그 패널들과 함께 선 적 없는 패널에 적용한다.
  describe("a panel the user closed where it stood", () => {
    const arranged = (): PanelWorkspaceLayoutV4 => ({
      version: 4,
      visibility: { navigator: true, components: true, settings: true },
      railOrder: {
        left: ["navigator", "components", "settings"],
        right: ["properties", "events", "history"],
        bottom: ["theme"],
      },
      clusters: [
        {
          id: "zone:top-left",
          placementZone: "top-left",
          columns: [
            {
              id: "zone:top-left:column:0",
              width: 320,
              // Arranged in a higher window: three rows of 100 do not fit in 204.
              rows: (["navigator", "components", "settings"] as const).map(
                (panelId) => ({ panelId, height: 100 }),
              ),
            },
          ],
        },
      ],
      clusterFocusOrder: ["zone:top-left"],
    });
    const toggle = (
      layout: PanelWorkspaceLayoutV4,
      panelId: PanelId,
      registry = REGISTRY,
      surface: { width: number; height: number } = SURFACE_RECT,
    ) => {
      const result = activatePanelWorkspacePanelV4(
        layout,
        registry,
        panelId,
        surface,
        { fit: false },
      );
      if (!result.ok) throw new Error(result.error);
      return result.value.layout;
    };
    const columns = (
      layout: PanelWorkspaceLayoutV4,
      zone: PanelWorkspacePlacementZone = "top-left",
    ) =>
      layout.clusters.find((cluster) => cluster.placementZone === zone)!
        .columns;
    const left = (layout: PanelWorkspaceLayoutV4) => columns(layout);
    /** The same, without what each panel's opening left for its closing (`sentBack`). */
    const stands = (layout: PanelWorkspaceLayoutV4) =>
      left(layout).map((column) => ({
        ...column,
        rows: column.rows.map(({ sentBack: _record, ...row }) => row),
      }));
    /** What the window shows of an arrangement. */
    const fitted = (layout: PanelWorkspaceLayoutV4) => {
      const solved = solvePanelWorkspaceLayoutV4(
        layout,
        REGISTRY,
        SURFACE_RECT,
      );
      if (!solved.ok) throw new Error(solved.error);
      return solved.value.layout;
    };
    const fresh = (registry = REGISTRY) =>
      requireLayout(
        createDefaultPanelWorkspaceLayoutV4(
          registry,
          SURFACE_RECT,
          {},
          {
            fit: false,
          },
        ),
      );

    it("comes back to its row, though the column has no room for it", () => {
      const closed = toggle(arranged(), "components");
      expect(left(closed)[0]!.rows[1]).toEqual({
        panelId: "components",
        height: 100,
        closedHere: {
          width: 320,
          with: ["navigator", "settings"],
          shown: ["navigator", "settings"],
        },
      });
      const reopened = toggle(closed, "components");
      expect(reopened.visibility.components).toBe(true);
      expect(stands(reopened)).toEqual(stands(arranged()));
    });

    it("two closed, opened again in either order: each stands by the ones it stood with", () => {
      for (const order of [
        ["components", "settings"],
        ["settings", "components"],
      ] as const) {
        let layout = toggle(toggle(arranged(), "components"), "settings");
        for (const panelId of order) layout = toggle(layout, panelId);
        expect(stands(layout)).toEqual(stands(arranged()));
      }
    });

    it("panels that never stood together go by the overflow rule (the last beside), each closed alone or not", () => {
      let layout = fresh();
      for (const panelId of ["navigator", "components", "settings"] as const)
        layout = toggle(toggle(layout, panelId), panelId);
      for (const panelId of ["navigator", "components", "settings"] as const)
        layout = toggle(layout, panelId);
      // (The arrangement: one column, the one opened without room marked — the window shows it
      //  beside.)
      expect(
        left(layout).map((column) =>
          column.rows.map((row) => [row.panelId, row.overflows]),
        ),
      ).toEqual([
        [
          ["navigator", undefined],
          ["components", undefined],
          ["settings", 1],
        ],
      ]);
      expect(rowsByColumn(fitted(layout), "top-left")).toEqual([
        ["navigator", "components"],
        ["settings"],
      ]);
    });

    it("alone in its column: the width the column had when it was closed, whatever opened there in between", () => {
      const registry = REGISTRY.map((entry) =>
        entry.id === "settings" ? { ...entry, defaultWidth: 560 } : entry,
      );
      const open = (layout: PanelWorkspaceLayoutV4, panelId: PanelId) =>
        toggle(layout, panelId, registry);
      // Navigator opened (its own 200) and closed, then Settings (560) the same.
      let layout = open(open(fresh(registry), "navigator"), "navigator");
      layout = open(open(layout, "settings"), "settings");
      expect(left(open(layout, "navigator"))[0]!.width).toBe(200);
      expect(left(open(layout, "settings"))[0]!.width).toBe(560);
      // The width the user gave it, not the default one.
      layout = open(layout, "settings");
      left(layout)[0]!.width = 400;
      layout = open(layout, "settings");
      layout = open(open(layout, "navigator"), "navigator");
      expect(left(open(layout, "settings"))[0]!.width).toBe(400);
      // Never opened there: its own default width, as before.
      expect(left(open(layout, "components"))[0]!.width).toBe(200);
    });

    it("is kept through save and load, and only for a hidden panel", () => {
      const closed = toggle(arranged(), "components");
      const loaded = parsePanelWorkspaceLayoutV4(
        JSON.parse(JSON.stringify(closed)),
        REGISTRY,
        SURFACE_RECT,
        { fit: false },
      );
      if (!loaded.ok) throw new Error(loaded.error);
      expect(left(loaded.value)).toEqual(left(closed));

      const shown = structuredClone(closed);
      shown.visibility.components = true;
      const normal = parsePanelWorkspaceLayoutV4(
        shown,
        REGISTRY,
        SURFACE_RECT,
        {
          fit: false,
        },
      );
      if (!normal.ok) throw new Error(normal.error);
      expect(left(normal.value)).toEqual(left(arranged()));
    });

    it("a panel never opened there still stands in the next column when the column has no room — the arrangement one column", () => {
      const two = arranged();
      two.visibility = { navigator: true, components: true };
      const opened = toggle(two, "settings");
      expect(
        left(opened).map((column) => column.rows.map((row) => row.panelId)),
      ).toEqual([["navigator", "components", "settings"]]);
      expect(rowsByColumn(fitted(opened), "top-left")).toEqual([
        ["navigator", "components"],
        ["settings"],
      ]);
    });

    it.each([
      ["navigator", "top-left"],
      ["properties", "top-right"],
    ] as const)(
      "%s opened alone in a window lower than its own height stays in its column (nothing to overflow from)",
      (panelId, zone) => {
        const low = { width: 1200, height: 80 };
        const opened = toggle(fresh(), panelId, REGISTRY, low);
        expect(columns(opened, zone)).toHaveLength(1);
        expect(rowsByColumn(opened, zone)).toEqual([[panelId]]);
      },
    );
  });

  it("cross-rail relative snap은 target zone만 승계하고 railOrder는 바꾸지 않는다", () => {
    const layout = requireLayout(
      createDefaultPanelWorkspaceLayoutV4(
        REGISTRY,
        { width: 1200, height: 800 },
        {
          navigator: true,
          properties: true,
        },
      ),
    );
    const beforeRailOrder = JSON.stringify(layout.railOrder);
    const started = beginPanelWorkspaceDragSession(
      layout,
      REGISTRY,
      { width: 1200, height: 800 },
      "properties",
    );
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const target = started.value.snapTargetFrameGeometries.get("navigator");
    expect(target).toBeDefined();
    if (!target) return;
    const updated = updatePanelWorkspaceDragSession(
      started.value,
      REGISTRY,
      { width: 1200, height: 800 },
      {
        x: target.x,
        y: target.y + target.height + 4,
        width: 200,
        height: 100,
      },
      { x: target.x + 100, y: target.y + target.height + 4 },
    );
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.value.candidate).toEqual({
      kind: "panel-edge",
      panelId: "navigator",
      edge: "bottom",
    });
    const committed = commitPanelWorkspaceDragSession(updated.value, REGISTRY, {
      width: 1200,
      height: 800,
    });
    expect(committed.ok).toBe(true);
    if (!committed.ok) return;

    expect(JSON.stringify(committed.value.layout.railOrder)).toBe(
      beforeRailOrder,
    );
    expect(
      committed.value.layout.clusters.find((cluster) =>
        cluster.columns.some((column) =>
          column.rows.some((row) => row.panelId === "properties"),
        ),
      )?.placementZone,
    ).toBe("top-left");
  });

  it("explicit reset은 registry rail/default zone/default size를 복원하고 visibility는 보존한다", () => {
    const moved = singleZoneLayout("center");
    moved.railOrder = {
      left: ["properties"],
      right: ["navigator", "components", "settings", "events", "history"],
      bottom: ["theme"],
    };
    moved.clusters[0]!.columns[0]!.width = 333;
    moved.clusters[0]!.columns[0]!.rows[0]!.height = 177;
    const reset = resetPanelWorkspaceLayoutV4(moved, REGISTRY, {
      width: 1200,
      height: 800,
    });
    expect(reset.ok).toBe(true);
    if (!reset.ok) return;

    expect(reset.value.layout.visibility.properties).toBe(true);
    expect(reset.value.layout.railOrder.right).toEqual([
      "properties",
      "events",
      "history",
    ]);
    const placement = reset.value.layout.clusters.find(
      (cluster) => cluster.placementZone === "top-right",
    );
    expect(placement?.columns[0]).toMatchObject({
      width: 200,
      rows: expect.arrayContaining([{ panelId: "properties", height: 100 }]),
    });
  });

  it.each(
    ZONES.flatMap((zone) =>
      OUTER_RESIZE_CASES.map((resize) => ({ zone, ...resize })),
    ),
  )(
    "$zone $edge outer resize는 zone anchor를 고정한다",
    ({ zone, edge, deltaX, deltaY, width, height }) => {
      const surfaceRect = { width: 1200, height: 800 } as const;
      const base = singleZoneLayout(zone);
      const before = solvePanelWorkspaceLayoutV4(base, REGISTRY, surfaceRect);
      const resized = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        edge,
        deltaX,
        deltaY,
        surfaceRect,
      );
      expect(before.ok).toBe(true);
      expect(resized.ok).toBe(true);
      if (!before.ok || !resized.ok) return;
      const after = solvePanelWorkspaceLayoutV4(
        resized.value.layout,
        REGISTRY,
        surfaceRect,
      );
      expect(after.ok).toBe(true);
      if (!after.ok) return;
      const beforeFrame = before.value.frameGeometries.get("properties");
      const afterFrame = after.value.frameGeometries.get("properties");
      expect(beforeFrame).toBeDefined();
      expect(afterFrame).toBeDefined();
      if (!beforeFrame || !afterFrame) return;

      const horizontallyCentered =
        zone === "top" || zone === "center" || zone === "bottom";
      const verticallyCentered =
        zone === "left" || zone === "center" || zone === "right";
      if (horizontallyCentered && (edge === "left" || edge === "right")) {
        expect(afterFrame.x + afterFrame.width / 2).toBe(
          beforeFrame.x + beforeFrame.width / 2,
        );
        if (edge === "left") {
          expect(afterFrame.x).toBe(beforeFrame.x + deltaX);
          expect(afterFrame.x + afterFrame.width).toBe(
            beforeFrame.x + beforeFrame.width - deltaX,
          );
        } else {
          expect(afterFrame.x).toBe(beforeFrame.x - deltaX);
          expect(afterFrame.x + afterFrame.width).toBe(
            beforeFrame.x + beforeFrame.width + deltaX,
          );
        }
      } else if (verticallyCentered && (edge === "top" || edge === "bottom")) {
        if (edge === "top") {
          expect(afterFrame.y + afterFrame.height).toBe(
            beforeFrame.y + beforeFrame.height,
          );
          expect(afterFrame.y).toBe(beforeFrame.y + deltaY);
        } else {
          expect(afterFrame.y).toBe(beforeFrame.y);
          expect(afterFrame.y + afterFrame.height).toBe(
            beforeFrame.y + beforeFrame.height + deltaY,
          );
        }
      } else {
        expect(anchorPoint(zone, afterFrame)).toEqual(
          anchorPoint(zone, beforeFrame),
        );
      }
      const expectedWidth =
        horizontallyCentered && (edge === "left" || edge === "right")
          ? beforeFrame.width + (edge === "left" ? -2 * deltaX : 2 * deltaX)
          : width;
      expect(afterFrame).toMatchObject({ width: expectedWidth, height });
    },
  );

  it.each(["top", "center", "bottom"] as const)(
    "%s zone outer horizontal resize는 center를 고정하고 pointer edge를 따른다",
    (zone) => {
      const surfaceRect = { width: 1200, height: 800 } as const;
      const base = singleZoneLayout(zone);
      const beforeResult = solvePanelWorkspaceLayoutV4(
        base,
        REGISTRY,
        surfaceRect,
      );
      expect(beforeResult.ok).toBe(true);
      if (!beforeResult.ok) return;
      const before = beforeResult.value.frameGeometries.get("properties");
      expect(before).toBeDefined();
      if (!before) return;

      const resized = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        "right",
        40,
        0,
        surfaceRect,
      );
      expect(resized.ok).toBe(true);
      if (!resized.ok) return;
      const afterResult = solvePanelWorkspaceLayoutV4(
        resized.value.layout,
        REGISTRY,
        surfaceRect,
      );
      expect(afterResult.ok).toBe(true);
      if (!afterResult.ok) return;
      const after = afterResult.value.frameGeometries.get("properties");
      expect(after).toBeDefined();
      if (!after) return;

      expect(after.x + after.width / 2).toBe(before.x + before.width / 2);
      expect(after.x).toBe(before.x - 40);
      expect(after.x + after.width).toBe(before.x + before.width + 40);
      expect(after.width).toBe(before.width + 80);
      expect(resized.value.layout.clusters[0]?.originOffset).toBeUndefined();
    },
  );

  it.each([
    { edge: "left", overDelta: -1000, returnDelta: -20 },
    { edge: "right", overDelta: 1000, returnDelta: 20 },
  ] as const)(
    "centered $edge resize는 clamp를 넘겼다가 돌아와도 pointer와 center가 어긋나지 않는다",
    ({ edge, overDelta, returnDelta }) => {
      const surfaceRect = { width: 1200, height: 800 } as const;
      const base = singleZoneLayout("top");
      const beforeResult = solvePanelWorkspaceLayoutV4(
        base,
        REGISTRY,
        surfaceRect,
      );
      const over = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        edge,
        overDelta,
        0,
        surfaceRect,
      );
      const returned = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        edge,
        returnDelta,
        0,
        surfaceRect,
      );
      expect(beforeResult.ok).toBe(true);
      expect(over.ok).toBe(true);
      expect(returned.ok).toBe(true);
      if (!beforeResult.ok || !over.ok || !returned.ok) return;
      const returnedResult = solvePanelWorkspaceLayoutV4(
        returned.value.layout,
        REGISTRY,
        surfaceRect,
      );
      expect(returnedResult.ok).toBe(true);
      if (!returnedResult.ok) return;
      const before = beforeResult.value.frameGeometries.get("properties");
      const after = returnedResult.value.frameGeometries.get("properties");
      expect(before).toBeDefined();
      expect(after).toBeDefined();
      if (!before || !after) return;

      expect(after.x + after.width / 2).toBe(before.x + before.width / 2);
      expect(after.width).toBe(before.width + 40);
      if (edge === "left") {
        expect(after.x).toBe(before.x + returnDelta);
      } else {
        expect(after.x + after.width).toBe(
          before.x + before.width + returnDelta,
        );
      }
    },
  );

  it.each(ZONES)(
    "%s paired row resize는 합계와 zone anchor를 고정한다",
    (zone) => {
      const surfaceRect = { width: 1200, height: 800 } as const;
      const base = singleZoneLayout(zone);
      base.visibility.events = true;
      base.clusters[0]!.columns[0]!.rows.push({
        panelId: "events",
        height: 100,
      });
      const before = solvePanelWorkspaceLayoutV4(base, REGISTRY, surfaceRect);
      const resized = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        "bottom",
        0,
        30,
        surfaceRect,
      );
      expect(before.ok).toBe(true);
      expect(resized.ok).toBe(true);
      if (!before.ok || !resized.ok) return;
      const rows = resized.value.layout.clusters[0]!.columns[0]!.rows.filter(
        (row) => resized.value.layout.visibility[row.panelId] === true,
      );
      expect(rows).toEqual([
        { panelId: "properties", height: 130 },
        { panelId: "events", height: 70 },
      ]);
      expect(rows.reduce((sum, row) => sum + row.height, 0)).toBe(200);
      const after = solvePanelWorkspaceLayoutV4(
        resized.value.layout,
        REGISTRY,
        surfaceRect,
      );
      expect(after.ok).toBe(true);
      if (!after.ok) return;
      const beforeCluster = before.value.clusterGeometries.get(`zone:${zone}`);
      const afterCluster = after.value.clusterGeometries.get(`zone:${zone}`);
      expect(beforeCluster).toBeDefined();
      expect(afterCluster).toBeDefined();
      if (!beforeCluster || !afterCluster) return;
      expect(anchorPoint(zone, afterCluster)).toEqual(
        anchorPoint(zone, beforeCluster),
      );
    },
  );

  it.each(["top-left", "top", "top-right"] as const)(
    "%s short row stack은 paired min 이후 남은 workspace 높이까지 확장한다",
    (zone) => {
      const surfaceRect = { width: 1200, height: 800 } as const;
      const base = singleZoneLayout(zone);
      base.visibility.events = true;
      base.clusters[0]!.columns[0]!.rows.push({
        panelId: "events",
        height: 100,
      });

      const resized = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        "bottom",
        0,
        700,
        surfaceRect,
      );
      const returned = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        "bottom",
        0,
        300,
        surfaceRect,
      );
      expect(resized.ok).toBe(true);
      expect(returned.ok).toBe(true);
      if (!resized.ok || !returned.ok) return;

      expect(
        resized.value.layout.clusters[0]!.columns[0]!.rows.filter(
          (row) => resized.value.layout.visibility[row.panelId] === true,
        ),
      ).toEqual([
        { panelId: "properties", height: 736 },
        { panelId: "events", height: 60 },
      ]);
      const solved = solvePanelWorkspaceLayoutV4(
        resized.value.layout,
        REGISTRY,
        surfaceRect,
      );
      expect(solved.ok).toBe(true);
      if (!solved.ok) return;
      const lastFrame = solved.value.frameGeometries.get("events");
      expect(lastFrame).toBeDefined();
      if (!lastFrame) return;
      expect(lastFrame.y + lastFrame.height).toBe(surfaceRect.height);

      expect(
        returned.value.layout.clusters[0]!.columns[0]!.rows.filter(
          (row) => returned.value.layout.visibility[row.panelId] === true,
        ),
      ).toEqual([
        { panelId: "properties", height: 400 },
        { panelId: "events", height: 60 },
      ]);
    },
  );

  it.each(ZONES)(
    "%s paired column resize는 합계와 zone anchor를 고정한다",
    (zone) => {
      const surfaceRect = { width: 1200, height: 800 } as const;
      const base = singleZoneLayout(zone);
      base.visibility.events = true;
      base.clusters[0]!.columns.push({
        id: `zone:${zone}:column:1`,
        width: 200,
        rows: [{ panelId: "events", height: 100 }],
      });
      const before = solvePanelWorkspaceLayoutV4(base, REGISTRY, surfaceRect);
      const resized = resizePanelWorkspaceBoundaryV4(
        base,
        REGISTRY,
        "properties",
        "right",
        30,
        0,
        surfaceRect,
      );
      expect(before.ok).toBe(true);
      expect(resized.ok).toBe(true);
      if (!before.ok || !resized.ok) return;
      const columns = resized.value.layout.clusters[0]!.columns;
      expect(columns.slice(0, 2).map((column) => column.width)).toEqual([
        230, 170,
      ]);
      expect(
        columns.slice(0, 2).reduce((sum, column) => sum + column.width, 0),
      ).toBe(400);
      const after = solvePanelWorkspaceLayoutV4(
        resized.value.layout,
        REGISTRY,
        surfaceRect,
      );
      expect(after.ok).toBe(true);
      if (!after.ok) return;
      const beforeCluster = before.value.clusterGeometries.get(`zone:${zone}`);
      const afterCluster = after.value.clusterGeometries.get(`zone:${zone}`);
      expect(beforeCluster).toBeDefined();
      expect(afterCluster).toBeDefined();
      if (!beforeCluster || !afterCluster) return;
      expect(anchorPoint(zone, afterCluster)).toEqual(
        anchorPoint(zone, beforeCluster),
      );
    },
  );

  it("reference-frame resize는 clamp를 넘겼다가 돌아와도 drift가 없다", () => {
    const surfaceRect = { width: 1200, height: 800 } as const;
    const base = singleZoneLayout("top-right");
    base.visibility.events = true;
    base.clusters[0]!.columns[0]!.rows.push({
      panelId: "events",
      height: 100,
    });
    const over = resizePanelWorkspaceBoundaryV4(
      base,
      REGISTRY,
      "properties",
      "bottom",
      0,
      1000,
      surfaceRect,
    );
    const returned = resizePanelWorkspaceBoundaryV4(
      base,
      REGISTRY,
      "properties",
      "bottom",
      0,
      20,
      surfaceRect,
    );
    const zero = resizePanelWorkspaceBoundaryV4(
      base,
      REGISTRY,
      "properties",
      "bottom",
      0,
      0,
      surfaceRect,
    );
    expect(over.ok).toBe(true);
    expect(returned.ok).toBe(true);
    expect(zero.ok).toBe(true);
    if (!over.ok || !returned.ok || !zero.ok) return;
    expect(
      returned.value.layout.clusters[0]!.columns[0]!.rows.filter(
        (row) => returned.value.layout.visibility[row.panelId] === true,
      ),
    ).toEqual([
      { panelId: "properties", height: 120 },
      { panelId: "events", height: 80 },
    ]);
    expect(
      zero.value.layout.clusters[0]!.columns[0]!.rows.filter(
        (row) => zero.value.layout.visibility[row.panelId] === true,
      ),
    ).toEqual([
      { panelId: "properties", height: 100 },
      { panelId: "events", height: 100 },
    ]);
  });

  it("config maxHeight보다 큰 브라우저 surface 높이까지 패널을 확장한다", () => {
    const surfaceRect = { width: 1200, height: 800 } as const;
    const registry = REGISTRY.map((entry) =>
      entry.id === "properties" ? { ...entry, maxHeight: 100 } : entry,
    );
    const base = singleZoneLayout("top-right");
    const resized = resizePanelWorkspaceBoundaryV4(
      base,
      registry,
      "properties",
      "bottom",
      0,
      700,
      surfaceRect,
    );

    expect(resized.ok).toBe(true);
    if (!resized.ok) return;
    const solved = solvePanelWorkspaceLayoutV4(
      resized.value.layout,
      registry,
      surfaceRect,
    );
    expect(solved.ok).toBe(true);
    if (!solved.ok) return;
    expect(solved.value.frameGeometries.get("properties")).toMatchObject({
      height: 800,
    });
  });
});

// 2026-12-25 (사용자 보고) — 두 열이 모두 최소 폭이면 열 사이 경계가 움직이지 않았다 (탐색기 228 |
// 컴포넌트 228 — 탐색기의 최대 폭은 640 인데 넓힐 수 없었다). 경계는 두 열의 폭 합을 고정한 채
// 주고받기만 했고, 세로 경계와 달리 이웃이 더 줄 (받을) 수 없을 때 남은 끌기를 작업 영역의 빈
// 폭으로 넘기지 않았다.
describe("a boundary between two columns dragged past what the neighbour gives or takes", () => {
  const surfaceRect = { width: 1200, height: 800 };
  const columns = (
    zone: PanelWorkspacePlacementZone,
    widths: readonly [number, number],
  ): PanelWorkspaceLayoutV4 => {
    const layout = singleZoneLayout(zone);
    layout.visibility.events = true;
    layout.clusters[0]!.columns[0]!.width = widths[0];
    layout.clusters[0]!.columns.push({
      id: `zone:${zone}:column:1`,
      width: widths[1],
      rows: [{ panelId: "events", height: 100 }],
    });
    return layout;
  };
  /** The two widths after the drag, and how far the boundary moved on the screen. */
  const dragged = (
    zone: PanelWorkspacePlacementZone,
    widths: readonly [number, number],
    grabbed: "properties" | "events",
    deltaX: number,
    surface = surfaceRect,
  ) => {
    const base = columns(zone, widths);
    const result = resizePanelWorkspaceBoundaryV4(
      base,
      REGISTRY,
      grabbed,
      grabbed === "properties" ? "right" : "left",
      deltaX,
      0,
      surface,
    );
    if (!result.ok) throw new Error(result.error);
    const boundary = (layout: PanelWorkspaceLayoutV4) => {
      const solved = solvePanelWorkspaceLayoutV4(layout, REGISTRY, surface);
      if (!solved.ok) throw new Error(solved.error);
      return solved.value.frameGeometries.get("events")!.x;
    };
    return {
      widths: result.value.layout.clusters[0]!.columns.map(
        (column) => column.width,
      ),
      moved: boundary(result.value.layout) - boundary(base),
    };
  };

  // (Widths 80 – 640. `moved` is the drag where the boundary follows the pointer.)
  it.each([
    // The cluster stands at the left: the boundary is where the first column ends.
    ["top-left", [80, 80], 200, [280, 80], 200],
    ["top-left", [80, 80], 1000, [640, 80], 560],
    ["top-left", [300, 200], 200, [500, 80], 200],
    ["top-left", [640, 80], -200, [440, 280], -200],
    ["top-left", [300, 640], -100, [200, 640], -100],
    ["top-left", [80, 300], -100, [80, 300], 0],
    ["top-left", [640, 300], 100, [640, 300], 0],
    // At the right: where the second column begins.
    ["top-right", [80, 80], -200, [80, 280], -200],
    ["top-right", [80, 80], -1000, [80, 640], -560],
    ["top-right", [200, 300], -200, [80, 500], -200],
    ["top-right", [80, 640], 200, [280, 440], 200],
    ["top-right", [640, 300], 100, [640, 200], 100],
    ["top-right", [300, 80], 100, [300, 80], 0],
    ["top-right", [300, 640], -100, [300, 640], 0],
    // In the middle the cluster grows on both sides: twice the drag.
    ["top", [80, 80], 100, [280, 80], 100],
    ["top", [80, 80], -100, [80, 280], -100],
    ["top", [640, 300], 50, [640, 200], 50],
    ["top", [300, 640], -50, [200, 640], -50],
  ] as const)(
    "%s %j dragged %i: %j, the boundary moved %i",
    (zone, widths, deltaX, expected, moved) => {
      for (const grabbed of ["properties", "events"] as const)
        expect([grabbed, dragged(zone, widths, grabbed, deltaX)]).toEqual([
          grabbed,
          { widths: expected, moved },
        ]);
    },
  );

  it.each(["top-left", "top-right", "top"] as const)(
    "%s: a column grows no wider than the workspace has room for",
    (zone) => {
      const narrow = { width: 400, height: 800 };
      const grown = dragged(
        zone,
        [80, 80],
        "properties",
        zone === "top-right" ? -1000 : 1000,
        narrow,
      );
      // (80 + 4 + 316: the whole width.)
      expect(grown.widths).toEqual(
        zone === "top-right" ? [80, 316] : [316, 80],
      );
    },
  );
});
