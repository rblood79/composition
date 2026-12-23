import { describe, expect, it } from "vitest";
import type { PanelId } from "../panels/core/types";
import type {
  PanelWorkspaceRect,
  PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import {
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspacePlacementZone,
} from "./panelWorkspaceLayoutV4";
import { createPanelWorkspaceRuntime } from "./panelWorkspaceRuntime";

const entry = (
  id: PanelId,
  minHeight: number,
  defaultPosition: PanelWorkspaceRegistryEntry["defaultPosition"] = "left",
): PanelWorkspaceRegistryEntry => ({
  id,
  defaultPosition,
  minWidth: 228,
  maxWidth: 1400,
  defaultWidth: 233,
  minHeight,
  maxHeight: 2000,
  defaultHeight: 320,
});
const REGISTRY = [
  entry("navigator", 160),
  entry("components", 160),
  entry("datatable", 320),
  entry("settings", 160),
  entry("theme", 160),
  entry("properties", 160, "right"),
];
const LEFT: PanelId[] = ["navigator", "components", "datatable"];
const TALL = { width: 1400, height: 1100 };
const LOW = { width: 1400, height: 508 };
/** Lower than three rows of 340, higher than their minimums: one column, squeezed. */
const MEDIUM = { width: 1400, height: 900 };

const stack = (
  columns: PanelId[][],
  zone: PanelWorkspacePlacementZone = "top-left",
): PanelWorkspaceLayoutV4 => ({
  version: 4,
  visibility: Object.fromEntries(columns.flat().map((id) => [id, true])),
  railOrder: {
    left: REGISTRY.filter((item) => item.defaultPosition === "left").map(
      ({ id }) => id,
    ),
    right: [],
    bottom: [],
  },
  clusters: [
    {
      id: "c",
      placementZone: zone,
      columns: columns.map((ids, index) => ({
        id: `c:${index}`,
        width: 240,
        rows: ids.map((panelId) => ({ panelId, height: 340 })),
      })),
    },
  ],
  clusterFocusOrder: ["c"],
});

function frames(layout: PanelWorkspaceLayoutV4, surface: PanelWorkspaceRect) {
  const solved = solvePanelWorkspaceLayoutV4(layout, REGISTRY, surface);
  if (!solved.ok) throw new Error(solved.error);
  for (const frame of solved.value.frameGeometries.values()) {
    expect(frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.x + frame.width).toBeLessThanOrEqual(surface.width);
    expect(frame.y + frame.height).toBeLessThanOrEqual(surface.height);
  }
  return solved.value.frameGeometries;
}

describe("a column too low for its panels' minimums", () => {
  it.each([
    ["top-left", 0, 244],
    ["top-right", 1160, 916],
  ] as const)(
    "%s: the last panel goes on in the next column, no panel under its minimum",
    (zone, first, second) => {
      const found = frames(
        stack([["navigator", "components", "datatable"]], zone),
        LOW,
      );
      expect(found.get("navigator")!.x).toBe(first);
      expect(found.get("components")!.x).toBe(first);
      expect(found.get("datatable")!).toMatchObject({ x: second, width: 240 });
      for (const { id, minHeight } of REGISTRY.slice(0, 3))
        expect(found.get(id)!.height).toBeGreaterThanOrEqual(minHeight);
    },
  );

  it("the last panel fits nowhere else: the lowest one that does moves", () => {
    // datatable (320) beside settings · theme does not fit in 520; components (160) does.
    const found = frames(
      stack([
        ["navigator", "components", "datatable"],
        ["settings", "theme"],
      ]),
      { width: 1400, height: 520 },
    );
    expect(found.get("components")!.x).toBe(found.get("settings")!.x);
    expect(found.get("datatable")!.x).toBe(found.get("navigator")!.x);
    for (const { id, minHeight } of REGISTRY)
      expect(found.get(id)?.height ?? minHeight).toBeGreaterThanOrEqual(
        minHeight,
      );
  });

  it("a column that fits stays one column", () => {
    const found = frames(stack([["navigator", "datatable"]]), LOW);
    expect(found.get("datatable")!.x).toBe(0);
  });

  it("no width for a second column: every panel gives up the same share, none is squeezed away", () => {
    const found = frames(stack([["navigator", "components", "datatable"]]), {
      width: 300,
      height: 328,
    });
    expect([...found.values()].map((frame) => frame.height)).toEqual([
      80, 80, 160,
    ]);
  });

  it("the window grows back: the panels stand as the user arranged them", () => {
    const runtime = createPanelWorkspaceRuntime(
      stack([["navigator", "components", "datatable"]]),
      REGISTRY,
      TALL,
    );
    if (!runtime.ok) throw new Error(runtime.error);
    const before = JSON.stringify(runtime.value.getLayout());
    runtime.value.updateWorkspaceRect(LOW);
    expect(runtime.value.getLayout().clusters[0]!.columns).toHaveLength(2);
    runtime.value.updateWorkspaceRect(TALL);
    expect(JSON.stringify(runtime.value.getLayout())).toBe(before);
    runtime.value.destroy();
  });

  const low = (columns: PanelId[][] = [LEFT]) => {
    const layout = stack(columns);
    layout.railOrder.right = ["properties"];
    layout.clusters.push({
      id: "r",
      placementZone: "top-right",
      columns: [
        {
          id: "r:0",
          width: 240,
          rows: [{ panelId: "properties", height: 340 }],
        },
      ],
    });
    layout.clusterFocusOrder.push("r");
    const runtime = createPanelWorkspaceRuntime(layout, REGISTRY, TALL);
    if (!runtime.ok) throw new Error(runtime.error);
    const arranged = JSON.stringify(runtime.value.getLayout().clusters[0]);
    runtime.value.updateWorkspaceRect(LOW);
    expect(runtime.value.getLayout().clusters[0]!.columns).toHaveLength(2);
    return { runtime: runtime.value, arranged };
  };
  const left = (layout: PanelWorkspaceLayoutV4) =>
    JSON.stringify(layout.clusters[0]);

  /** The left cluster's shown panels with their heights, column by column. */
  const shownHeights = (layout: PanelWorkspaceLayoutV4) =>
    layout.clusters[0]!.columns.map((column) =>
      column.rows
        .filter((row) => layout.visibility[row.panelId] === true)
        .map((row) => [row.panelId, row.height]),
    );

  it("a panel opened on the other side in the low window: the column is saved and comes back as arranged", () => {
    const { runtime, arranged } = low();
    runtime.activatePanel("properties");
    const saved = runtime.endInteraction();
    expect(saved.visibility.properties).toBe(true);
    expect(left(saved)).toBe(arranged);
    runtime.updateWorkspaceRect(TALL);
    expect(left(runtime.getLayout())).toBe(arranged);
    runtime.destroy();
  });

  it("a boundary pressed and let go where it was changes nothing of the arrangement", () => {
    const { runtime, arranged } = low();
    runtime.beginInteraction();
    runtime.resizePanelFromReference("navigator", "bottom", 0, 0);
    expect(left(runtime.endInteraction())).toBe(arranged);
    runtime.destroy();
  });

  // 2026-12-23 — a boundary moved changes the two panels beside it, not the arrangement: the
  // column the low window goes on with in the next one is still one column, and the panel there
  // keeps its height (before, the whole side was saved as the low window showed it).
  it("a boundary moved in the low window: the panels beside it take the heights given, the rest stands as arranged", () => {
    const { runtime, arranged } = low();
    runtime.activatePanel("properties");
    const right = JSON.stringify(runtime.endInteraction().clusters[1]);
    runtime.beginInteraction();
    runtime.resizePanelFromReference("navigator", "bottom", 0, -40);
    const shown = left(runtime.getLayout());
    const saved = runtime.endInteraction();
    // (Let go, the window shows what the user left.)
    expect(left(runtime.getLayout())).toBe(shown);
    expect(left(saved)).not.toBe(arranged);
    expect(shownHeights(saved)).toEqual([
      [
        ["navigator", 300],
        ["components", 204],
        ["datatable", 340],
      ],
    ]);
    expect(JSON.stringify(saved.clusters[1])).toBe(right);
    runtime.updateWorkspaceRect(TALL);
    expect(shownHeights(runtime.getLayout())).toEqual(shownHeights(saved));
    runtime.destroy();
  });

  it("a boundary moved in a window that squeezes the column: the panel not beside it keeps its arranged height", () => {
    const { runtime } = low();
    runtime.updateWorkspaceRect(MEDIUM);
    // (340 · 340 · 340 arranged; 900 high shows the last two squeezed.)
    expect(shownHeights(runtime.getLayout())).toEqual([
      [
        ["navigator", 340],
        ["components", 232],
        ["datatable", 320],
      ],
    ]);
    runtime.beginInteraction();
    runtime.resizePanelFromReference("navigator", "bottom", 0, -40);
    const shown = left(runtime.getLayout());
    const saved = runtime.endInteraction();
    expect(left(runtime.getLayout())).toBe(shown);
    expect(shownHeights(saved)).toEqual([
      [
        ["navigator", 300],
        ["components", 272],
        ["datatable", 340],
      ],
    ]);
    runtime.updateWorkspaceRect(TALL);
    expect(shownHeights(runtime.getLayout())).toEqual(shownHeights(saved));
    runtime.destroy();
  });

  it("a column's width changed in a window that squeezes it: the heights stay as arranged", () => {
    const { runtime } = low();
    runtime.updateWorkspaceRect(MEDIUM);
    expect(shownHeights(runtime.getLayout())[0]![2]).not.toEqual([
      "datatable",
      340,
    ]);
    runtime.beginInteraction();
    runtime.resizePanelFromReference("navigator", "right", 60, 0);
    const shown = left(runtime.getLayout());
    const saved = runtime.endInteraction();
    expect(left(runtime.getLayout())).toBe(shown);
    expect(saved.clusters[0]!.columns.map((column) => column.width)).toEqual([
      300,
    ]);
    expect(shownHeights(saved)).toEqual([
      LEFT.map((panelId) => [panelId, 340]),
    ]);
    runtime.destroy();
  });

  // 2026-12-23 — the next column is the low window's own: its width is kept with the panel
  // (`overflowWidth`), the arrangement stays one column (before, both columns were saved as shown
  // and a high window kept the two).
  it("the width of the column the low window made: kept for a low window, the arrangement stays one column", () => {
    const { runtime } = low();
    const framesNow = () =>
      JSON.stringify([...frames(runtime.getLayout(), LOW)].sort());
    runtime.beginInteraction();
    runtime.resizePanelFromReference("datatable", "right", 80, 0);
    const shown = framesNow();
    const saved = runtime.endInteraction();
    // (Let go, the window shows what the user left.)
    expect(framesNow()).toBe(shown);
    expect(
      runtime.getLayout().clusters[0]!.columns.map((column) => column.width),
    ).toEqual([240, 320]);
    expect(
      saved.clusters[0]!.columns.map((column) => [
        column.width,
        column.rows
          .filter((row) => saved.visibility[row.panelId] === true)
          .map((row) => [row.panelId, row.height, row.overflowWidth]),
      ]),
    ).toEqual([
      [
        240,
        [
          ["navigator", 340, undefined],
          ["components", 340, undefined],
          ["datatable", 340, 320],
        ],
      ],
    ]);
    // A high window: one column as arranged. Low again (and loaded again): the next column 320.
    runtime.updateWorkspaceRect(TALL);
    expect(shownHeights(runtime.getLayout())).toEqual([
      LEFT.map((panelId) => [panelId, 340]),
    ]);
    runtime.updateWorkspaceRect(LOW);
    expect(framesNow()).toBe(shown);
    const again = createPanelWorkspaceRuntime(
      JSON.parse(JSON.stringify(saved)),
      REGISTRY,
      LOW,
    );
    if (!again.ok) throw new Error(again.error);
    expect(
      JSON.stringify([...frames(again.value.getLayout(), LOW)].sort()),
    ).toBe(shown);
    again.value.destroy();
    runtime.destroy();
  });

  it("the boundary between the column and the one the low window made: both widths are kept, the arrangement one column", () => {
    const { runtime } = low();
    runtime.beginInteraction();
    runtime.resizePanelFromReference("navigator", "right", 60, 0);
    const widths = runtime
      .getLayout()
      .clusters[0]!.columns.map((column) => column.width);
    const saved = runtime.endInteraction();
    expect(
      runtime.getLayout().clusters[0]!.columns.map((column) => column.width),
    ).toEqual(widths);
    expect(saved.clusters[0]!.columns).toHaveLength(1);
    expect(saved.clusters[0]!.columns[0]!.width).toBe(widths[0]);
    runtime.updateWorkspaceRect(TALL);
    expect(runtime.getLayout().clusters[0]!.columns).toHaveLength(1);
    runtime.destroy();
  });

  // 2026-12-23 — a panel dragged out of the column leaves the arrangement without it: the window
  // fits the rest again, as when a panel is closed (before, the rest was saved as the low window
  // showed it — two columns and the squeezed heights, in a high window too).
  it("a panel dragged to another zone in the low window: the column it left is the arrangement without it", () => {
    const { runtime } = low();
    expect(runtime.beginDrag("navigator").ok).toBe(true);
    const moved = runtime.updateDrag(
      "navigator",
      { x: 580, y: 380, width: 240, height: 120 },
      { x: 700, y: 490 },
    );
    if (!moved.ok) throw new Error(moved.error);
    expect(moved.value.candidate).toEqual({ kind: "zone", zone: "bottom" });
    const ended = runtime.endDrag("navigator");
    if (!ended.ok) throw new Error(ended.error);
    expect(ended.value.committed).toBe(true);
    const saved = ended.value.layout;
    const leftOf = (layout: PanelWorkspaceLayoutV4) =>
      layout.clusters
        .find((cluster) => cluster.placementZone === "top-left")!
        .columns.map((column) =>
          column.rows
            .filter((row) => layout.visibility[row.panelId] === true)
            .map((row) => [row.panelId, row.height]),
        );
    expect(leftOf(saved)).toEqual([
      [
        ["components", 340],
        ["datatable", 340],
      ],
    ]);
    // (The low window fits the two in one column now.)
    expect(leftOf(runtime.getLayout())).toHaveLength(1);
    runtime.updateWorkspaceRect(TALL);
    expect(leftOf(runtime.getLayout())).toEqual(leftOf(saved));
    runtime.destroy();
  });

  /** The cluster without the note of where a panel was closed. */
  const places = (layout: PanelWorkspaceLayoutV4) =>
    JSON.stringify(layout.clusters[0], (key, value) =>
      key === "closedHere" ? undefined : value,
    );

  it("a panel closed in the low window: the rest fit one column again, and stand as arranged in a high one", () => {
    const { runtime, arranged } = low();
    runtime.activatePanel("components");
    const saved = runtime.endInteraction();
    expect(saved.visibility.components).toBe(false);
    expect(places(saved)).toBe(arranged);
    expect(runtime.getLayout().clusters[0]!.columns).toHaveLength(1);
    runtime.updateWorkspaceRect(TALL);
    expect(places(runtime.getLayout())).toBe(arranged);
    runtime.destroy();
  });

  it.each([
    ["low (the column goes on in the next one)", LOW, 2],
    ["lower than arranged (the column is only squeezed)", MEDIUM, 1],
  ] as const)(
    "a panel closed and opened again in a window %s: shown as before, and as arranged in a high one",
    (_name, window, columns) => {
      const { runtime, arranged } = low();
      runtime.updateWorkspaceRect(window);
      const shown = left(runtime.getLayout());
      expect(runtime.getLayout().clusters[0]!.columns).toHaveLength(columns);
      runtime.activatePanel("components");
      runtime.endInteraction();
      runtime.activatePanel("components");
      const saved = runtime.endInteraction();
      expect(saved.visibility.components).toBe(true);
      expect(left(saved)).toBe(arranged);
      expect(left(runtime.getLayout())).toBe(shown);
      runtime.updateWorkspaceRect(TALL);
      expect(left(runtime.getLayout())).toBe(arranged);
      runtime.destroy();
    },
  );

  it("panels never opened there, opened in the low window: placed as in the window the arrangement was made in, the user's panels as arranged", () => {
    const { runtime } = low();
    const heights = (layout: PanelWorkspaceLayoutV4) =>
      layout.clusters[0]!.columns.map((column) =>
        column.rows
          .filter((row) => layout.visibility[row.panelId] === true)
          .map((row) => [row.panelId, row.height]),
      );
    runtime.activatePanel("settings");
    runtime.endInteraction();
    // (Judged by the low window alone, the second one finds no room beside the first either and
    // is squeezed into the user's column.)
    runtime.activatePanel("theme");
    const saved = runtime.endInteraction();
    expect(heights(saved)).toEqual([
      LEFT.map((panelId) => [panelId, 340]),
      [
        ["settings", 320],
        ["theme", 320],
      ],
    ]);
    runtime.updateWorkspaceRect(TALL);
    expect(heights(runtime.getLayout())).toEqual(heights(saved));
    runtime.destroy();
  });

  it("the layout reset in the low window: the default arrangement, not what the low window shows of it", () => {
    const { runtime } = low();
    runtime.resetLayout();
    const saved = runtime.endInteraction();
    const column = saved.clusters.find(
      (cluster) => cluster.placementZone === "top-left",
    )!.columns;
    expect(column).toHaveLength(1);
    expect(column[0]!.rows.every((row) => row.height === 320)).toBe(true);
    runtime.destroy();
  });
});
