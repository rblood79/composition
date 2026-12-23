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

  it("a boundary moved in the low window: that column is arranged as shown, the other side as it was", () => {
    const { runtime, arranged } = low();
    runtime.activatePanel("properties");
    const right = JSON.stringify(runtime.endInteraction().clusters[1]);
    runtime.beginInteraction();
    runtime.resizePanelFromReference("navigator", "bottom", 0, -40);
    const saved = runtime.endInteraction();
    expect(left(saved)).not.toBe(arranged);
    expect(saved.clusters[0]!.columns).toHaveLength(2);
    expect(JSON.stringify(saved.clusters[1])).toBe(right);
    runtime.destroy();
  });

  it("a panel closed in the low window: the rest fit one column again, and stand as arranged in a high one", () => {
    const { runtime, arranged } = low();
    runtime.activatePanel("components");
    const saved = runtime.endInteraction();
    expect(saved.visibility.components).toBe(false);
    expect(left(saved)).toBe(arranged);
    expect(runtime.getLayout().clusters[0]!.columns).toHaveLength(1);
    runtime.updateWorkspaceRect(TALL);
    expect(left(runtime.getLayout())).toBe(arranged);
    runtime.destroy();
  });
});
