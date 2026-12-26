import { describe, expect, it } from "vitest";
import type { PanelId } from "../panels/core/types";
import type {
  PanelWorkspaceRect,
  PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import {
  parsePanelWorkspaceLayoutV4,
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
      // (But the note that the others were short already when it was opened again.)
      const left = (layout: PanelWorkspaceLayoutV4) =>
        JSON.stringify(layout.clusters[0], (key, value) =>
          key === "sentBack" ? undefined : value,
        );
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

  it("panels never opened there, opened in the low window: beside the user's column while there is no room, the arrangement one column", () => {
    const { runtime } = low();
    const heights = (layout: PanelWorkspaceLayoutV4) =>
      layout.clusters[0]!.columns.map((column) =>
        column.rows
          .filter((row) => layout.visibility[row.panelId] === true)
          .map((row) => [row.panelId, row.height]),
      );
    runtime.activatePanel("settings");
    runtime.endInteraction();
    runtime.activatePanel("theme");
    const saved = runtime.endInteraction();
    // (The arrangement is the user's column with the two in it — the window puts them beside.)
    expect(heights(saved)).toEqual([
      [
        ...LEFT.map((panelId) => [panelId, 340]),
        ["settings", 320],
        ["theme", 320],
      ],
    ]);
    // A window with no room for the five at their own heights: the two beside, the user's panels
    // as arranged.
    runtime.updateWorkspaceRect(TALL);
    expect(heights(runtime.getLayout())).toEqual([
      LEFT.map((panelId) => [panelId, 340]),
      [
        ["settings", 320],
        ["theme", 320],
      ],
    ]);
    // One with room: one column.
    runtime.updateWorkspaceRect({ width: 1400, height: 1700 });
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

// 2026-12-23 — a panel opened where its column has no room for it (at the panels' own heights)
// stands beside while that is so. Before, opening wrote the second column into the arrangement, so
// the window the panel was opened in decided what a higher window showed from then on.
describe("a panel opened where its column has no room for it", () => {
  const open = (
    columns: PanelId[][],
    window: PanelWorkspaceRect,
    registry: PanelWorkspaceRegistryEntry[] = REGISTRY,
  ) => {
    const runtime = createPanelWorkspaceRuntime(
      stack(columns),
      registry,
      window,
    );
    if (!runtime.ok) throw new Error(runtime.error);
    return runtime.value;
  };
  /** The left cluster's shown panels with their heights, and the columns' widths. */
  const shown = (layout: PanelWorkspaceLayoutV4) =>
    layout.clusters[0]!.columns.map(
      (column) =>
        [
          column.width,
          column.rows
            .filter((row) => layout.visibility[row.panelId] === true)
            .map((row) => [row.panelId, row.height]),
        ] as const,
    ).filter(([, rows]) => rows.length > 0);

  it("a low window: beside there at the column's width, in its column in a high window", () => {
    // (Its own default width is not the next column's — the window does not change a width.)
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" ? { ...item, defaultWidth: 560 } : item,
    );
    const runtime = open([["navigator"]], LOW, registry);
    runtime.activatePanel("datatable");
    const saved = runtime.endInteraction();
    expect(shown(saved)).toEqual([
      [
        240,
        [
          ["navigator", 340],
          ["datatable", 320],
        ],
      ],
    ]);
    const beside = [
      [240, [["navigator", 340]]],
      [240, [["datatable", 320]]],
    ];
    expect(shown(runtime.getLayout())).toEqual(beside);
    runtime.updateWorkspaceRect(TALL);
    expect(shown(runtime.getLayout())).toEqual(shown(saved));
    runtime.updateWorkspaceRect(LOW);
    expect(shown(runtime.getLayout())).toEqual(beside);
    // Loaded again in the low window: the same.
    const again = createPanelWorkspaceRuntime(
      JSON.parse(JSON.stringify(saved)),
      registry,
      LOW,
    );
    if (!again.ok) throw new Error(again.error);
    expect(shown(again.value.getLayout())).toEqual(beside);
    again.value.destroy();
    runtime.destroy();
  });

  it("the minimums would fit, the panels' own heights do not: beside — the panels that stand are not squeezed", () => {
    const window = { width: 1400, height: 800 };
    const runtime = open([["navigator", "components"]], window);
    runtime.activatePanel("datatable");
    const saved = runtime.endInteraction();
    expect(shown(runtime.getLayout())).toEqual([
      [
        240,
        [
          ["navigator", 340],
          ["components", 340],
        ],
      ],
      [240, [["datatable", 320]]],
    ]);
    expect(shown(saved)).toEqual([
      [
        240,
        [
          ["navigator", 340],
          ["components", 340],
          ["datatable", 320],
        ],
      ],
    ]);
    runtime.updateWorkspaceRect(TALL);
    expect(shown(runtime.getLayout())).toEqual(shown(saved));
    runtime.destroy();
  });

  it("opened with room: squeezed with the others when the window gets lower, as before", () => {
    const runtime = open([["navigator", "components"]], TALL);
    runtime.activatePanel("datatable");
    runtime.endInteraction();
    runtime.updateWorkspaceRect({ width: 1400, height: 800 });
    expect(shown(runtime.getLayout()).map(([, rows]) => rows.length)).toEqual([
      3,
    ]);
    runtime.destroy();
  });

  it("two opened without room: the one opened first stands beside at every height short of room for all — no panel changes sides", () => {
    const runtime = open([["navigator"]], { width: 1400, height: 600 });
    runtime.activatePanel("components");
    runtime.endInteraction();
    runtime.activatePanel("datatable");
    const saved = runtime.endInteraction();
    expect(shown(saved).map(([, rows]) => rows.map(([id]) => id))).toEqual([
      ["navigator", "components", "datatable"],
    ]);
    const ids = () =>
      shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id));
    // (The next column stands lower than its own: the second goes on there, under the first.)
    const sides = [["navigator"], ["components", "datatable"]];
    expect(ids()).toEqual(sides);
    runtime.updateWorkspaceRect({ width: 1400, height: 800 });
    expect(ids()).toEqual(sides);
    runtime.updateWorkspaceRect(TALL);
    expect(ids()).toEqual([["navigator", "components", "datatable"]]);
    runtime.destroy();
  });

  // 2026-12-23 (판독) — 옆에 선 패널은 다른 패널을 닫아도 그 자리다 (닫은 패널이 선 열의 나머지와
  // 자리를 바꾸지 않는다).
  it("a panel of the column closed: the one beside and the one in the column keep their sides", () => {
    // (Components stands as high as Navigator: Data, opened after it, stays in its own column.)
    const registry = REGISTRY.map((item) =>
      item.id === "components" ? { ...item, defaultHeight: 340 } : item,
    );
    const runtime = open(
      [["navigator"]],
      { width: 1400, height: 600 },
      registry,
    );
    runtime.activatePanel("components");
    runtime.endInteraction();
    runtime.activatePanel("datatable");
    runtime.endInteraction();
    expect(
      shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id)),
    ).toEqual([["navigator", "datatable"], ["components"]]);
    runtime.activatePanel("navigator");
    runtime.endInteraction();
    expect(
      shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id)),
    ).toEqual([["datatable"], ["components"]]);
    runtime.destroy();
  });

  // 2026-12-25 (사용자 결정) — 옆 열에 선 패널들의 위아래는 행 순서 (rail 버튼 순서) 다: 나중에 연
  // 패널이 rail 에서 위에 있으면 먼저 서 있던 패널의 위에 선다 — 높은 창이 한 열로 보여 줄 때와 같은
  // 순서라, 창 높이나 닫기로 위아래가 바뀌지 않는다. (누가 옆 열로 가는지는 그대로 열 때 정한다 —
  // 2026-12-23 에는 서 있던 패널이 밀리지 않게 연 순서로 세웠다.)
  it("opened above one that stands beside already: it stands above it, in the order of their rows", () => {
    const runtime = open([["navigator"]], { width: 1400, height: 600 });
    runtime.activatePanel("datatable");
    runtime.endInteraction();
    const before = shown(runtime.getLayout());
    expect(before).toEqual([
      [240, [["navigator", 340]]],
      [240, [["datatable", 320]]],
    ]);
    // (Components stands above Data in the column's order.)
    runtime.activatePanel("components");
    const saved = runtime.endInteraction();
    expect(shown(runtime.getLayout())).toEqual([
      before[0],
      [
        240,
        [
          ["components", 276],
          ["datatable", 320],
        ],
      ],
    ]);
    // (A window with room for the three shows them in that order.)
    runtime.updateWorkspaceRect(TALL);
    expect(
      shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id)),
    ).toEqual([["navigator", "components", "datatable"]]);
    expect(shown(saved).map(([, rows]) => rows.map(([id]) => id))).toEqual([
      ["navigator", "components", "datatable"],
    ]);
    runtime.destroy();
  });

  // 2026-12-23 (수리 검증) — 「자리」 는 창이 보여 주는 열로 잰다: 옆에 선 패널은 그 열의 높이가 아니다.
  // 배치의 열 (옆에 선 패널까지) 로 재면, 선 패널들 아래에 들어가는 패널까지 표시돼 다음 패널을 열 때
  // 옆 열을 먼저 차지하고 원래 열에서 빠져나갔다.
  it("one stands beside, the next fits under the ones in the column: it is the column's — the one after it goes beside, no panel moves", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" ? { ...item, defaultHeight: 420 } : item,
    );
    const layout = stack([["navigator"]]);
    layout.clusters[0]!.columns[0]!.rows[0]!.height = 400;
    const runtime = createPanelWorkspaceRuntime(layout, registry, {
      width: 1400,
      height: 800,
    });
    if (!runtime.ok) throw new Error(runtime.error);
    const ids = () =>
      shown(runtime.value.getLayout()).map(([, rows]) =>
        rows.map(([id]) => id),
      );
    runtime.value.activatePanel("datatable");
    runtime.value.endInteraction();
    expect(ids()).toEqual([["navigator"], ["datatable"]]);
    runtime.value.activatePanel("components");
    runtime.value.endInteraction();
    expect(ids()).toEqual([["navigator", "components"], ["datatable"]]);
    runtime.value.activatePanel("theme");
    runtime.value.endInteraction();
    expect(ids()).toEqual([
      ["navigator", "components"],
      ["datatable", "theme"],
    ]);
    runtime.value.destroy();
  });

  // 2026-12-23 (판독) — 표시된 패널의 위 · 아래에 다른 패널을 놓으면 사용자가 그 열에 쌓은 것이다.
  // 표시가 남으면 놓자마자 그 패널이 다시 옆 열로 갔다 (끄는 쪽에 따라 결과가 갈렸다).
  it.each(["top", "bottom"] as const)(
    "a panel dropped at the %s of one that stands beside: the two are one column — the user stacked them",
    (edge) => {
      const window = { width: 1400, height: 600 };
      const runtime = open([["navigator"]], window);
      runtime.activatePanel("components");
      runtime.endInteraction();
      expect(shown(runtime.getLayout())).toHaveLength(2);
      const target = frames(runtime.getLayout(), window).get("components")!;
      const own = frames(runtime.getLayout(), window).get("navigator")!;
      expect(runtime.beginDrag("navigator").ok).toBe(true);
      const x = target.x + target.width / 2;
      const y = edge === "top" ? target.y : target.y + target.height;
      const moved = runtime.updateDrag(
        "navigator",
        { x, y, width: own.width, height: own.height },
        { x, y },
      );
      if (!moved.ok) throw new Error(moved.error);
      expect(moved.value.candidate).toMatchObject({
        panelId: "components",
        edge,
      });
      const ended = runtime.endDrag("navigator");
      if (!ended.ok) throw new Error(ended.error);
      expect(ended.value.committed).toBe(true);
      const order =
        edge === "top"
          ? ["navigator", "components"]
          : ["components", "navigator"];
      expect(
        shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id)),
      ).toEqual([order]);
      runtime.updateWorkspaceRect(TALL);
      expect(
        shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id)),
      ).toEqual([order]);
      runtime.destroy();
    },
  );

  // 2026-12-25 — 패널을 다른 패널의 옆 변에 놓아도, 묶음에 닫힌 패널만 있는 열이 있으면 옆에 서지
  // 않았다: 그 열이 묶음의 두 열 중 하나를 차지해, 새로 만든 열이 놓은 자리의 열과 한 열로 접혔다
  // (둘이 쌓이거나, 옆에 서 있던 패널과 좌우가 바뀌었다). 닫힌 패널은 그 자리에 선 열로 간다.
  describe("a panel dropped at the side of another, a column of the cluster showing none of its panels", () => {
    const sides = (layout: PanelWorkspaceLayoutV4) =>
      shown(layout).map(([, rows]) => rows.map(([id]) => id));
    const dropAtSide = (
      runtime: ReturnType<typeof open>,
      window: PanelWorkspaceRect,
      panelId: PanelId,
      targetId: PanelId,
      edge: "left" | "right",
    ) => {
      const found = frames(runtime.getLayout(), window);
      const target = found.get(targetId)!;
      const own = found.get(panelId)!;
      expect(runtime.beginDrag(panelId).ok).toBe(true);
      const moved = runtime.updateDrag(panelId, own, {
        x: edge === "left" ? target.x : target.x + target.width,
        y: target.y + target.height / 2,
      });
      if (!moved.ok) throw new Error(moved.error);
      expect(moved.value.candidate).toMatchObject({ panelId: targetId, edge });
      const ended = runtime.endDrag(panelId);
      if (!ended.ok) throw new Error(ended.error);
      expect(ended.value.committed).toBe(true);
      return ended.value.layout;
    };

    it.each([
      {
        name: "the outer column closed",
        columns: [["theme"], ["navigator", "components"]],
        edge: "left",
        stands: [["components"], ["navigator"]],
        opened: [["components", "theme"], ["navigator"]],
      },
      {
        name: "the outer column closed",
        columns: [["theme"], ["navigator", "components"]],
        edge: "right",
        stands: [["navigator"], ["components"]],
        opened: [["navigator", "theme"], ["components"]],
      },
      {
        name: "the inner column closed",
        columns: [["navigator", "components"], ["theme"]],
        edge: "left",
        stands: [["components"], ["navigator"]],
        opened: [["components"], ["navigator", "theme"]],
      },
      {
        name: "the inner column closed",
        columns: [["navigator", "components"], ["theme"]],
        edge: "right",
        stands: [["navigator"], ["components"]],
        opened: [["navigator"], ["components", "theme"]],
      },
    ] as const)(
      "$name, dropped at the $edge: the two stand side by side — the closed panel opens in the column at its place, under the ones shown",
      ({ columns, edge, stands, opened }) => {
        const layout = stack(columns.map((ids) => [...ids]));
        layout.visibility.theme = false;
        const created = createPanelWorkspaceRuntime(layout, REGISTRY, TALL);
        if (!created.ok) throw new Error(created.error);
        const runtime = created.value;
        // (Both fit the column: they stand in one before.)
        expect(sides(runtime.getLayout())).toEqual([
          ["navigator", "components"],
        ]);
        const saved = dropAtSide(
          runtime,
          TALL,
          "components",
          "navigator",
          edge,
        );
        expect(sides(runtime.getLayout())).toEqual(stands);
        expect(sides(saved)).toEqual(stands);
        // Loaded again: the same.
        const again = createPanelWorkspaceRuntime(saved, REGISTRY, TALL);
        if (!again.ok) throw new Error(again.error);
        expect(sides(again.value.getLayout())).toEqual(stands);
        again.value.destroy();
        runtime.activatePanel("theme");
        runtime.endInteraction();
        expect(sides(runtime.getLayout())).toEqual(opened);
        runtime.destroy();
      },
    );

    /** Navigator and Components beside it in the low window, the column's Data closed under it. */
    const beside = (
      window: PanelWorkspaceRect,
      column: PanelId[] = ["navigator", "datatable"],
    ) => {
      const layout = stack([column]);
      for (const panelId of column)
        layout.visibility[panelId] = panelId === "navigator";
      const created = createPanelWorkspaceRuntime(layout, REGISTRY, window);
      if (!created.ok) throw new Error(created.error);
      created.value.activatePanel("components");
      created.value.endInteraction();
      // (No room under the Navigator: Components beside it.)
      expect(sides(created.value.getLayout())).toEqual([
        ["navigator"],
        ["components"],
      ]);
      return created.value;
    };

    // (2026-12-25 판독) 닫힌 패널이 끈 패널 아래에 있으면 합칠 때 순서가 바뀌어, 화면이 그대로인
    // 드롭인데도 배치가 두 열로 굳고 나중에 연 패널이 끈 패널 위에 섰다.
    it.each([
      { name: "closed panels under it", column: ["navigator", "datatable"] },
      {
        name: "closed panels above and under it",
        column: ["theme", "navigator", "datatable"],
      },
    ] as const)(
      "dropped where it stands (the left of the one the low window shows beside, $name): nothing is changed — a high window and the panels opened after are as if it had not been dragged",
      ({ column }) => {
        const window = { width: 1400, height: 600 };
        const runtime = beside(window, [...column]);
        const untouched = beside(window, [...column]);
        dropAtSide(runtime, window, "navigator", "components", "left");
        const same = () =>
          expect(shown(runtime.getLayout())).toEqual(
            shown(untouched.getLayout()),
          );
        same();
        for (const each of [runtime, untouched]) each.updateWorkspaceRect(TALL);
        same();
        // (One column again, as arranged.)
        expect(sides(runtime.getLayout())).toHaveLength(1);
        for (const panelId of ["datatable", "theme"] as const) {
          for (const each of [runtime, untouched]) {
            each.activatePanel(panelId);
            each.endInteraction();
          }
          same();
        }
        for (const each of [runtime, untouched])
          each.updateWorkspaceRect(window);
        same();
        runtime.destroy();
        untouched.destroy();
      },
    );

    it("dropped at the other side of the one the low window shows beside: it stands at that side — in a high window too, the closed panel under the one at its place", () => {
      const window = { width: 1400, height: 600 };
      const runtime = beside(window);
      dropAtSide(runtime, window, "navigator", "components", "right");
      const stands = [["components"], ["navigator"]];
      expect(sides(runtime.getLayout())).toEqual(stands);
      runtime.updateWorkspaceRect(TALL);
      expect(sides(runtime.getLayout())).toEqual(stands);
      runtime.activatePanel("datatable");
      runtime.endInteraction();
      expect(sides(runtime.getLayout())).toEqual([
        ["components", "datatable"],
        ["navigator"],
      ]);
      runtime.destroy();
    });

    // (2026-12-25 판독) 옆 변에 놓아도 대상의 「자리 없이 열림」 표시가 남아, 닫아 둔 패널을 그
    // 열에 다시 열면 대상이 놓은 패널 쪽 열로 건너갔다 — 사용자가 세운 좌우가 깨졌다.
    it("dropped beside one that was opened without room: that one is its column's now — a closed panel opened in the column does not send it across", () => {
      const window = { width: 1400, height: 600 };
      const registry = REGISTRY.map((item) =>
        item.id === "settings" ? { ...item, defaultHeight: 400 } : item,
      );
      const created = createPanelWorkspaceRuntime(
        stack([["theme"]]),
        registry,
        window,
      );
      if (!created.ok) throw new Error(created.error);
      const runtime = created.value;
      const toggle = (panelId: PanelId) => {
        runtime.activatePanel(panelId);
        runtime.endInteraction();
      };
      toggle("navigator");
      toggle("settings");
      // (Both opened without room: beside Theme.)
      expect(sides(runtime.getLayout())).toEqual([
        ["theme"],
        ["navigator", "settings"],
      ]);
      toggle("theme");
      expect(sides(runtime.getLayout())).toEqual([["navigator"], ["settings"]]);
      dropAtSide(runtime, window, "navigator", "settings", "right");
      expect(sides(runtime.getLayout())).toEqual([["settings"], ["navigator"]]);
      toggle("theme");
      // (Settings keeps its side. Theme has no room under it: beside, under the Navigator.)
      expect(shown(runtime.getLayout()).map(([, rows]) => rows)).toEqual([
        [["settings", 400]],
        [
          ["navigator", 320],
          ["theme", 276],
        ],
      ]);
      runtime.destroy();
    });

    // (2026-12-25 수리 검증) 표시를 지우자 높이를 건드리지 않은 열도 「바뀐 열」 로 읽혀, 창보다
    // 높은 패널의 저장 높이가 창 높이로 줄어 굳었다.
    it("a panel of the other cluster dropped at the right of one opened without room that is higher than the low window: its height is the arranged one — in a high window too", () => {
      const registry = REGISTRY.map((item) =>
        item.id === "settings" ? { ...item, defaultHeight: 560 } : item,
      );
      const created = createPanelWorkspaceRuntime(
        stack([["theme"]]),
        registry,
        LOW,
      );
      if (!created.ok) throw new Error(created.error);
      const runtime = created.value;
      const left = () => shown(runtime.getLayout()).map(([, rows]) => rows);
      for (const each of ["settings", "theme", "properties"] as const) {
        runtime.activatePanel(each);
        runtime.endInteraction();
      }
      // (Settings — 560, opened beside Theme — stands as high as the window.)
      expect(left()).toEqual([[["settings", LOW.height]]]);
      dropAtSide(runtime, LOW, "properties", "settings", "right");
      expect(left()).toEqual([
        [["settings", LOW.height]],
        [["properties", 320]],
      ]);
      runtime.updateWorkspaceRect(TALL);
      expect(left()).toEqual([[["settings", 560]], [["properties", 320]]]);
      runtime.destroy();
    });
  });

  // 2026-12-23 (판독) — 창에 맞춘 결과를 한 번 더 맞춰도 같아야 한다 (runtime 의 배치와 화면이
  // 각각 한 번 · 두 번 맞춘 것이다). 높이가 소수면 눌린 행들의 합이 창 높이를 아주 조금 넘어, 표시된
  // 행이 두 번째에 옆 열로 갔다.
  // 2026-12-23 (수리 검증) — 한쪽에 넷: 자리가 없으면 두 열 중 낮은 열에 선다 — 한 열에 셋이 몰려
  // 눌리지 않고 둘씩 선다.
  it("four on a side: each opened without room stands in the lower of the two columns — two and two", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" || item.id === "theme"
        ? { ...item, defaultHeight: 520 }
        : item,
    );
    const layout = stack([["components"]]);
    layout.clusters[0]!.columns[0]!.rows[0]!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, {
      width: 1400,
      height: 800,
    });
    if (!runtime.ok) throw new Error(runtime.error);
    for (const panelId of ["navigator", "datatable", "theme"] as const) {
      runtime.value.activatePanel(panelId);
      runtime.value.endInteraction();
    }
    // (Data found the next column — Navigator, 320 — lower than its own, Components at 520. Theme
    //  found it higher then: the two stand 844 high.)
    expect(shown(runtime.value.getLayout()).map(([, found]) => found)).toEqual([
      [
        ["components", 520],
        ["theme", 276],
      ],
      [
        ["navigator", 320],
        ["datatable", 476],
      ],
    ]);
    runtime.value.destroy();
  });

  // 2026-12-23 (독립 확인) — 옆에 설지는 열 때 한 번 정한다. 창 높이마다 다시 정하면 창을 50px 만
  // 키워도 패널이 좌우를 맞바꿨다 (850: [컴포넌트, 데이터] | [탐색기] → 900: [컴포넌트] | [탐색기, 데이터]
  // → 1100: 다시 처음). 모두 한 열에 들어갈 때만 한 열이 된다.
  it("the window's height changed: no panel changes sides short of room for all in one column", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" ? { ...item, defaultHeight: 520 } : item,
    );
    const layout = stack([["components"]]);
    layout.clusters[0]!.columns[0]!.rows[0]!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, {
      width: 1400,
      height: 802,
    });
    if (!runtime.ok) throw new Error(runtime.error);
    runtime.value.activatePanel("navigator");
    runtime.value.endInteraction();
    runtime.value.activatePanel("datatable");
    runtime.value.endInteraction();
    const ids = () =>
      shown(runtime.value.getLayout()).map(([, rows]) =>
        rows.map(([id]) => id),
      );
    const sides = [["components"], ["navigator", "datatable"]];
    for (const height of [802, 846, 900, 1000, 1052, 1200, 1367]) {
      runtime.value.updateWorkspaceRect({ width: 1400, height });
      expect([height, ids()]).toEqual([height, sides]);
    }
    runtime.value.updateWorkspaceRect({ width: 1400, height: 1368 });
    expect(ids()).toEqual([["components", "navigator", "datatable"]]);
    runtime.value.updateWorkspaceRect({ width: 1400, height: 802 });
    expect(ids()).toEqual(sides);
    runtime.value.destroy();
  });

  // 2026-12-23 — 원래 열에 자리가 없을 때 옆 열에 「자기 높이로 들어가는가」 만 보면, 안 들어갈 때
  // 이미 더 높은 원래 열에 남아 최소 높이로 눌렸다 (900: [탐색기 320, 컴포넌트 412, 테마 160] |
  // [데이터 520] — 옆 열에 380 이 비는데). 창은 어차피 눌러서 넣으므로 덜 눌리는 열, 곧 두 열 중 낮은
  // 열에 선다.
  it("no room in either column at its own height: it stands in the lower one — the higher is not crowded", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" || item.id === "theme"
        ? { ...item, defaultHeight: 520 }
        : item,
    );
    const layout = stack([["navigator", "components"]]);
    const [first, second] = layout.clusters[0]!.columns[0]!.rows;
    first!.height = 320;
    second!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
    if (!runtime.ok) throw new Error(runtime.error);
    runtime.value.activatePanel("datatable");
    runtime.value.endInteraction();
    runtime.value.activatePanel("theme");
    const saved = runtime.value.endInteraction();
    const stands = [
      [
        ["navigator", 320],
        ["components", 520],
      ],
      [
        ["datatable", 520],
        ["theme", 376],
      ],
    ];
    expect(shown(runtime.value.getLayout()).map(([, found]) => found)).toEqual(
      stands,
    );
    expect(shown(saved).map(([, rows]) => rows.map(([id]) => id))).toEqual([
      ["navigator", "components", "datatable", "theme"],
    ]);
    // (Decided when it was opened: the window's height does not change the sides.)
    for (const height of [850, 1000, 1100, 1300]) {
      runtime.value.updateWorkspaceRect({ width: 1400, height });
      expect([
        height,
        shown(runtime.value.getLayout()).map(([, rows]) =>
          rows.map(([id]) => id),
        ),
      ]).toEqual([height, stands.map((rows) => rows.map(([id]) => id))]);
    }
    runtime.value.destroy();
  });

  // (Marked for the next column there, the window would move it back at once — and show it beside
  //  in a higher one: the sides would change with the window's height.)
  it("the next column is lower but has no room for the minimums with it: it stays in its own column, in a higher window too", () => {
    const runtime = open([["navigator"]], { width: 1400, height: 480 });
    runtime.activatePanel("datatable");
    runtime.endInteraction();
    runtime.activatePanel("components");
    runtime.endInteraction();
    const ids = () =>
      shown(runtime.getLayout()).map(([, rows]) => rows.map(([id]) => id));
    const sides = [["navigator", "components"], ["datatable"]];
    expect(ids()).toEqual(sides);
    runtime.updateWorkspaceRect({ width: 1400, height: 600 });
    expect(ids()).toEqual(sides);
    runtime.destroy();
  });

  // 2026-12-24 (판독) — 배치에 둘째 열이 따로 있을 때 (패널을 끌어 옆에 세운 배치): 옆 열로 보낸
  // 패널을, 그 열 차례에 「이 열의 표시된 패널」 로 다시 읽어 원래 열로 되돌렸다. 몰림이 그대로였고,
  // 창을 키우면 옆 열로 갔다가 더 키우면 돌아왔다 (900: 원래 열 → 1050: 옆 열 → 1400: 원래 열).
  it("the arrangement has a second column of its own: the panel stands in it — and the window's height does not move it back and forth", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "theme" ? { ...item, defaultHeight: 520 } : item,
    );
    // (Theme's place is the first column, hidden: Data was dragged beside the two.)
    const layout = stack([["navigator", "components", "theme"], ["datatable"]]);
    layout.visibility.theme = false;
    const [first, second, third] = layout.clusters[0]!.columns[0]!.rows;
    first!.height = 320;
    second!.height = 520;
    third!.height = 520;
    layout.clusters[0]!.columns[1]!.rows[0]!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
    if (!runtime.ok) throw new Error(runtime.error);
    runtime.value.activatePanel("theme");
    const saved = runtime.value.endInteraction();
    expect(shown(saved).map(([, rows]) => rows.map(([id]) => id))).toEqual([
      ["navigator", "components", "theme"],
      ["datatable"],
    ]);
    const stands = [
      [
        ["navigator", 320],
        ["components", 520],
      ],
      [
        ["datatable", 520],
        ["theme", 376],
      ],
    ];
    expect(shown(runtime.value.getLayout()).map(([, found]) => found)).toEqual(
      stands,
    );
    const ids = () =>
      shown(runtime.value.getLayout()).map(([, rows]) =>
        rows.map(([id]) => id),
      );
    for (const height of [850, 1000, 1040, 1050, 1100, 1300, 1367]) {
      runtime.value.updateWorkspaceRect({ width: 1400, height });
      expect([height, ids()]).toEqual([
        height,
        stands.map((rows) => rows.map(([id]) => id)),
      ]);
    }
    // (Room for all of its own column: the panel stands in it.)
    runtime.value.updateWorkspaceRect({ width: 1400, height: 1368 });
    expect(ids()).toEqual([
      ["navigator", "components", "theme"],
      ["datatable"],
    ]);
    runtime.value.destroy();
  });

  // 2026-12-24 (판독) — 원래 열의 패널이 모두 닫혀 옆에 서던 패널들만 남으면, 창은 그 패널들을 그 열에
  // 보여 준다: 보이는 열이 그 열이다. 표시가 남으면 다음에 연 패널이 그 열을 차지하고 서 있던 패널들이
  // 옆 열로 밀렸다.
  it("only the ones that stood beside are left in the column: another opened without room leaves them where they stand", () => {
    const registry = REGISTRY.map((item) =>
      ["datatable", "theme", "settings"].includes(item.id)
        ? { ...item, defaultHeight: 520 }
        : item,
    );
    const layout = stack([["navigator", "components"]]);
    const [first, second] = layout.clusters[0]!.columns[0]!.rows;
    first!.height = 320;
    second!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
    if (!runtime.ok) throw new Error(runtime.error);
    for (const panelId of [
      "datatable",
      "theme",
      "navigator",
      "components",
    ] as const) {
      runtime.value.activatePanel(panelId);
      runtime.value.endInteraction();
    }
    // (The first opened stands as the column's own, the other beside it — 2026-12-25.)
    const before = shown(runtime.value.getLayout());
    expect(before.map(([, found]) => found)).toEqual([
      [["datatable", 520]],
      [["theme", 520]],
    ]);
    // (The two columns stand as high: Settings is opened in its own, under Data.)
    runtime.value.activatePanel("settings");
    runtime.value.endInteraction();
    expect(shown(runtime.value.getLayout()).map(([, found]) => found)).toEqual([
      [
        ["datatable", 520],
        ["settings", 376],
      ],
      [["theme", 520]],
    ]);
    // (Data is the column's own now: Settings closed, the two stand as before.)
    runtime.value.activatePanel("settings");
    runtime.value.endInteraction();
    expect(shown(runtime.value.getLayout())).toEqual(before);
    runtime.value.destroy();
  });

  // 2026-12-24 (수리 검증) — 닫힌 패널의 자리 (`closedHere`) 는 「같이 서던 패널들이 옆 열에 서 있던」
  // 배치의 자리다. 그 패널들의 표시를 지우면 (그 열의 패널이 되면) 그 자리는 없다: 제자리에 다시 열면
  // 표시된 패널이 하나도 없어 모두 한 열에 눌리고 옆 열은 비었다. 보통의 열기로 판정한다.
  // 2026-12-26 — 그 사이 연 패널을 다시 닫으면 표시도 돌아온다 (`sentBack`): 닫은 자리가 다시 있고,
  // 닫기 전 화면이 된다 (전에는 표시가 지워진 채라 컴포넌트와 데이터가 자리를 바꿨다).
  it.each([
    {
      // (Only the ones that stood beside were left, and another was opened and closed.)
      name: "the column's own closed, another opened and closed",
      opened: 2,
      steps: [
        "datatable",
        "theme",
        "navigator",
        "components",
        "settings",
        "settings",
        "navigator",
        "components",
      ],
      stands: [
        [
          ["navigator", 320],
          ["components", 520],
        ],
        [
          ["datatable", 520],
          ["theme", 376],
        ],
      ],
    },
    {
      // (One closed left room for the one beside in the column, then another was opened there.)
      name: "one of the column's own closed, the one beside stands in the column",
      opened: 1,
      steps: ["datatable", "components", "theme", "theme", "components"],
      stands: [
        [
          ["navigator", 320],
          ["components", 520],
        ],
        [["datatable", 520]],
      ],
    },
  ] as const)(
    "a panel closed beside ones opened without room, opened again after another was opened and closed ($name): the panels stand as before it was closed",
    ({ opened, steps, stands }) => {
      const registry = REGISTRY.map((item) =>
        ["datatable", "theme", "settings"].includes(item.id)
          ? { ...item, defaultHeight: 520 }
          : item,
      );
      const layout = stack([["navigator", "components"]]);
      const [first, second] = layout.clusters[0]!.columns[0]!.rows;
      first!.height = 320;
      second!.height = 520;
      const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
      if (!runtime.ok) throw new Error(runtime.error);
      const views = steps.map((panelId) => {
        runtime.value.activatePanel(panelId);
        runtime.value.endInteraction();
        return shown(runtime.value.getLayout());
      });
      // (The first steps open the panels; the rest close and open again.)
      expect(views.at(-1)).toEqual(views[opened - 1]);
      expect(
        shown(runtime.value.getLayout()).map(([, found]) => found),
      ).toEqual(stands);
      runtime.value.destroy();
    },
  );

  // 2026-12-23 — 옆에 서던 패널이 (창이 커져) 원래 열에 서 있을 때 다른 패널을 자리 없이 열면, 그
  // 패널은 선 자리에 남는다 — 보이는 열이 그 열이다 (전에 옆에 섰다는 이유로 빠져나가지 않는다).
  it("one that stood beside stands in its column in a higher window: another opened without room there leaves it where it stands", () => {
    const runtime = open([["navigator"]], { width: 1400, height: 600 });
    runtime.activatePanel("datatable");
    runtime.endInteraction();
    runtime.updateWorkspaceRect({ width: 1400, height: 700 });
    const before = shown(runtime.getLayout());
    expect(before).toEqual([
      [
        240,
        [
          ["navigator", 340],
          ["datatable", 320],
        ],
      ],
    ]);
    runtime.activatePanel("components");
    runtime.endInteraction();
    expect(shown(runtime.getLayout())).toEqual([
      before[0],
      [240, [["components", 320]]],
    ]);
    runtime.destroy();
  });

  // 2026-12-25 — 원래 열의 패널이 하나도 안 보이면 (닫았거나 끌어서 옮겼다) 그 열은 옆에 서던
  // 패널들의 것이다. 전에는 모두 그 열에 서서, 옆 열이 비어 있는데 한 열에 눌렸다 (900: [데이터 520,
  // 테마 376]). 가장 먼저 연 패널이 그 열의 패널로 서고 나머지는 연 순서대로 옆에 선다. 창이 만든 옆
  // 열에도 표시된 패널만 있으므로, 다른 열에 그런 패널만 서 있으면 옮기지 않는다 — 아니면 최소 높이도
  // 안 들어가는 창에서 두 번째 맞춤이 옆 열의 패널을 되돌려 보낸다.
  describe("a column with none of its own panels shown", () => {
    const marked = (
      columns: PanelId[][],
      order: Partial<Record<PanelId, number>>,
      zone: PanelWorkspacePlacementZone = "top-left",
    ) => {
      const layout = stack(columns, zone);
      for (const column of layout.clusters[0]!.columns)
        for (const row of column.rows)
          Object.assign(row, {
            height: 520,
            ...(order[row.panelId] ? { overflows: order[row.panelId] } : {}),
          });
      return layout;
    };
    const ids = (layout: PanelWorkspaceLayoutV4) =>
      shown(layout).map(([, rows]) => rows.map(([id]) => id));
    const fitted = (
      layout: PanelWorkspaceLayoutV4,
      window: PanelWorkspaceRect,
    ) => {
      const once = solvePanelWorkspaceLayoutV4(layout, REGISTRY, window);
      if (!once.ok) throw new Error(once.error);
      const twice = solvePanelWorkspaceLayoutV4(
        once.value.layout,
        REGISTRY,
        window,
      );
      if (!twice.ok) throw new Error(twice.error);
      // (Fitted again, the columns are the same.)
      expect(ids(twice.value.layout)).toEqual(ids(once.value.layout));
      return ids(once.value.layout);
    };
    const window = { width: 1400, height: 800 };

    it.each([
      {
        name: "two",
        order: { components: 1, theme: 2 },
        stands: [["components"], ["theme"]],
      },
      {
        name: "the one opened first stands lower in the column",
        order: { components: 2, theme: 1 },
        stands: [["theme"], ["components"]],
      },
      {
        name: "three",
        order: { components: 1, settings: 2, theme: 3 },
        stands: [["components"], ["settings", "theme"]],
      },
      {
        // (Rows: Components, Settings, Theme.)
        name: "three, the first opened in the middle",
        order: { components: 3, settings: 1, theme: 2 },
        stands: [["settings"], ["components", "theme"]],
      },
    ])(
      "the first opened stands as its own, the rest beside in the order of their rows ($name)",
      ({ order, stands }) => {
        const layout = marked([Object.keys(order) as PanelId[]], order);
        expect(fitted(layout, window)).toEqual(stands);
      },
    );

    it("room for all of them: one column", () => {
      const layout = marked([["components", "theme"]], {
        components: 1,
        theme: 2,
      });
      expect(fitted(layout, { width: 1400, height: 1044 })).toEqual([
        ["components", "theme"],
      ]);
      expect(fitted(layout, { width: 1400, height: 1043 })).toEqual([
        ["components"],
        ["theme"],
      ]);
    });

    // (Such panels in the next column may be this column's, standing there already.)
    it("the next column holds only panels opened without room too: each column as it is", () => {
      const layout = marked([["components", "theme"], ["navigator"]], {
        components: 1,
        theme: 2,
        navigator: 3,
      });
      expect(fitted(layout, window)).toEqual([
        ["components", "theme"],
        ["navigator"],
      ]);
    });

    // 2026-12-25 (판독 2회) — 다른 열에 보이는 패널이 있으면 그 열은 서 있는 그대로다. 창이 만든 열을
    // 화면 그대로 저장한 배치 (열 안에서 순서만 끌어 바꾸거나 두 열을 맞바꿔도 생긴다) 에서 그 열을
    // 「자기 패널이 없는 열」 로 읽으면, 둘째부터 건너편 열로 넘어가 눌리고 창 높이에 따라 좌우를
    // 오갔다 — 안쪽 열: 880 [컴포넌트, 탐색기, 테마 160] | [데이터] ↔ 900 둘씩 · 바깥 열: 900
    // [데이터, 테마 376] | [사이트] ↔ 890 [데이터] | [사이트, 테마 326] (여기서는 컴포넌트).
    it.each([
      {
        name: "toward the middle, left",
        zone: "top-left",
        columns: [
          ["navigator", "settings"],
          ["datatable", "theme"],
        ],
      },
      {
        name: "toward the middle, right",
        zone: "top-right",
        columns: [
          ["datatable", "theme"],
          ["navigator", "settings"],
        ],
      },
      {
        name: "at the edge, left",
        zone: "top-left",
        columns: [["datatable", "theme"], ["components"]],
      },
      {
        name: "at the edge, right",
        zone: "top-right",
        columns: [["components"], ["datatable", "theme"]],
      },
    ] as const)(
      "beside another column's panels ($name): the panels stand in the column as they do, whatever the window's height",
      ({ zone, columns }) => {
        const layout = marked(
          columns.map((ids) => [...ids]),
          { datatable: 1, theme: 2 },
          zone,
        );
        for (const height of [700, 880, 890, 1043])
          expect([height, fitted(layout, { width: 1400, height })]).toEqual([
            height,
            columns,
          ]);
      },
    );

    // 2026-12-25 (판독) — 최소 높이 합도 안 들어가는 창: 창이 나눈 높이는 창 높이를 넘지 않는다.
    // 그런 열을 다시 「자리가 없는 열」 로 읽으면 두 번째 맞춤이 옆 열의 패널을 되돌려 보낸다.
    it.each([
      {
        name: "the column the window made",
        columns: [
          ["navigator", "settings", "theme", "components", "datatable"],
        ],
        hidden: [],
        // (Beside in the order of their rows. Three with the highest are far from fitting: the
        //  last opened goes back — before 2026-12-26 it stayed, two in one column and three
        //  squeezed in the other.)
        stands: [
          ["navigator", "settings", "components"],
          ["theme", "datatable"],
        ],
      },
      {
        // (The arrangement's other column, its panels hidden, took them: it is not theirs to split.)
        name: "a column of the arrangement that took them",
        columns: [
          ["navigator"],
          ["theme", "components", "datatable", "settings"],
        ],
        hidden: ["navigator"],
        // (Three do not fit the column beside at their minimums: the last opened goes back.)
        stands: [
          ["theme", "datatable"],
          ["components", "settings"],
        ],
      },
    ] as const)(
      "a window too low for the minimums ($name): fitted again, the columns are the same",
      ({ columns, hidden, stands }) => {
        const layout = marked(
          columns.map((ids) => [...ids]),
          { theme: 2, components: 3, datatable: 1 },
        );
        for (const panelId of hidden) layout.visibility[panelId] = false;
        // (`fitted` expects the columns of the second fit to be those of the first.)
        expect(
          fitted(layout, { width: 1400, height: hidden.length ? 420 : 480 }),
        ).toEqual(stands);
      },
    );

    it("no width for a second column: one column", () => {
      const layout = marked([["components", "theme"]], {
        components: 1,
        theme: 2,
      });
      expect(fitted(layout, { width: 400, height: 800 })).toEqual([
        ["components", "theme"],
      ]);
    });
  });

  // 2026-12-25 — 원래 열의 패널을 모두 닫으면 옆에 서던 둘이 그 열에 쌓여 눌리고 옆 열이 비었다.
  // 먼저 연 것이 그 열에 서고 다음 것은 옆에 남는다. 닫은 패널을 다시 열면 닫기 전 배치다.
  it("the column's own panels closed: the first opened beside stands in the column, the other stays beside — opened again, as before", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" || item.id === "theme"
        ? { ...item, defaultHeight: 520 }
        : item,
    );
    const layout = stack([["navigator", "components"]]);
    const [first, second] = layout.clusters[0]!.columns[0]!.rows;
    first!.height = 320;
    second!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
    if (!runtime.ok) throw new Error(runtime.error);
    const toggle = (panelId: PanelId) => {
      runtime.value.activatePanel(panelId);
      return runtime.value.endInteraction();
    };
    const found = () =>
      shown(runtime.value.getLayout()).map(([, rows]) => rows);
    toggle("datatable");
    toggle("theme");
    const before = found();
    expect(before).toEqual([
      [
        ["navigator", 320],
        ["components", 520],
      ],
      [
        ["datatable", 520],
        ["theme", 376],
      ],
    ]);
    toggle("navigator");
    const saved = toggle("components");
    const stands = [[["datatable", 520]], [["theme", 520]]];
    expect(found()).toEqual(stands);
    // (The arrangement is one column: the next one is this window's.)
    expect(shown(saved).map(([, rows]) => rows.map(([id]) => id))).toEqual([
      ["datatable", "theme"],
    ]);
    for (const height of [700, 1000, 1043]) {
      runtime.value.updateWorkspaceRect({ width: 1400, height });
      expect([height, found().map((rows) => rows.map(([id]) => id))]).toEqual([
        height,
        [["datatable"], ["theme"]],
      ]);
    }
    runtime.value.updateWorkspaceRect({ width: 1400, height: 1044 });
    expect(found()).toEqual([
      [
        ["datatable", 520],
        ["theme", 520],
      ],
    ]);
    runtime.value.updateWorkspaceRect(MEDIUM);
    expect(found()).toEqual(stands);
    toggle("navigator");
    expect(found()).toEqual([[["navigator", 320]], before[1]]);
    toggle("components");
    expect(found()).toEqual(before);
    runtime.value.destroy();
  });

  // 2026-12-25 (판독) — 열기 판정도 같다: 안쪽 열에 표시된 패널만 선 배치에서 그 열에 다른 패널을
  // 열면, 서 있던 패널들이 그 열의 패널이다 (먼저 연 것만 그 열의 패널로 보면 나머지가 원래 열로
  // 넘어갔다).
  it("another opened in the column toward the middle that holds only panels opened without room: they keep their column", () => {
    const registry = REGISTRY.map((item) =>
      ["datatable", "theme", "settings"].includes(item.id)
        ? { ...item, defaultHeight: 520 }
        : item,
    );
    const layout = stack([
      ["navigator", "components"],
      ["datatable", "theme"],
    ]);
    const [own, beside] = layout.clusters[0]!.columns;
    own!.rows[0]!.height = 320;
    own!.rows[1]!.height = 520;
    Object.assign(beside!.rows[0]!, { height: 520, overflows: 1 });
    Object.assign(beside!.rows[1]!, { height: 520, overflows: 2 });
    const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
    if (!runtime.ok) throw new Error(runtime.error);
    const ids = () =>
      shown(runtime.value.getLayout()).map(([, rows]) =>
        rows.map(([id]) => id),
      );
    expect(ids()).toEqual([
      ["navigator", "components"],
      ["datatable", "theme"],
    ]);
    // (Settings' place is the last column, hidden.)
    runtime.value.activatePanel("settings");
    runtime.value.endInteraction();
    const found = ids();
    expect(found[1]!.slice(0, 2)).toEqual(["datatable", "theme"]);
    expect(found[0]!.slice(0, 2)).toEqual(["navigator", "components"]);
    runtime.value.destroy();
  });

  // (The arranged column's rows are in the rail's order, not the order opened: the one that
  //  stands as the column's own may be the lower row. The next column is the window's whichever.)
  it("the width given to the column beside the first opened is kept, the arrangement one column", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "datatable" || item.id === "theme"
        ? { ...item, defaultHeight: 520 }
        : item,
    );
    const layout = stack([["navigator", "components"]]);
    const [first, second] = layout.clusters[0]!.columns[0]!.rows;
    first!.height = 320;
    second!.height = 520;
    const runtime = createPanelWorkspaceRuntime(layout, registry, MEDIUM);
    if (!runtime.ok) throw new Error(runtime.error);
    // (Theme first: Data's row is above Theme's.)
    for (const panelId of [
      "theme",
      "datatable",
      "navigator",
      "components",
    ] as const) {
      runtime.value.activatePanel(panelId);
      runtime.value.endInteraction();
    }
    expect(shown(runtime.value.getLayout())).toEqual([
      [240, [["theme", 520]]],
      [240, [["datatable", 520]]],
    ]);
    runtime.value.beginInteraction();
    runtime.value.resizePanelFromReference("datatable", "right", 80, 0);
    const saved = runtime.value.endInteraction();
    expect(shown(runtime.value.getLayout()).map(([width]) => width)).toEqual([
      240, 320,
    ]);
    expect(shown(saved).map(([width, rows]) => [width, rows.length])).toEqual([
      [240, 2],
    ]);
    runtime.value.updateWorkspaceRect(TALL);
    expect(shown(runtime.value.getLayout()).map(([width]) => width)).toEqual([
      240,
    ]);
    runtime.value.updateWorkspaceRect(MEDIUM);
    expect(shown(runtime.value.getLayout()).map(([width]) => width)).toEqual([
      240, 320,
    ]);
    runtime.value.destroy();
  });

  // 2026-12-25 (사용자 결정) — 패널을 닫아 한 열에 자리가 생겼는데 다른 열의 패널은 눌려 있으면,
  // 눌린 열의 패널 중 그 자리에 자기 높이로 들어가는 것이 그 열로 간다 (전에는 닫아도 남은 패널이
  // 열을 옮기지 않아, 한 열은 눌리고 옆은 비어 있었다). 닫은 패널을 제자리에 다시 열면 닫기 전
  // 배치다 — 저장했다 불러온 뒤에도.
  describe("a panel closed leaves room while the other column is squeezed", () => {
    const registry = REGISTRY.map((item) =>
      item.id === "navigator" ? item : { ...item, defaultHeight: 520 },
    );
    const opened = (
      steps: readonly PanelId[],
      window = MEDIUM,
      entries = registry,
      columns: PanelId[][] = [["navigator", "components"]],
    ) => {
      const layout = stack(columns);
      for (const column of layout.clusters[0]!.columns)
        for (const row of column.rows)
          row.height = row.panelId === "navigator" ? 320 : 520;
      layout.visibility = {};
      const runtime = createPanelWorkspaceRuntime(layout, entries, window);
      if (!runtime.ok) throw new Error(runtime.error);
      let saved = runtime.value.getLayout();
      for (const panelId of steps) {
        runtime.value.activatePanel(panelId);
        saved = runtime.value.endInteraction();
      }
      return { runtime: runtime.value, saved: () => saved };
    };
    const stands = (given: PanelWorkspaceLayoutV4) =>
      shown(given).map(([, rows]) => rows);
    // (Data in its column, Settings squeezed under it; the Navigator, Components and Theme
    //  opened without room beside — the three squeezed.)
    const crowded = [
      "datatable",
      "theme",
      "settings",
      "navigator",
      "components",
    ];

    it("the one that fits the room at its own height stands there; opened again, all stand as before — loaded again too", () => {
      const { runtime } = opened(crowded as PanelId[]);
      const before = stands(runtime.getLayout());
      expect(before).toEqual([
        [
          ["datatable", 520],
          ["settings", 376],
        ],
        [
          ["navigator", 320],
          ["components", 412],
          ["theme", 160],
        ],
      ]);
      runtime.activatePanel("settings");
      const closed = runtime.endInteraction();
      // (376 is left under Data: Components and Theme are 520 high, the Navigator 320.)
      const filled = [
        [
          ["navigator", 320],
          ["datatable", 520],
        ],
        [
          ["components", 520],
          ["theme", 376],
        ],
      ];
      expect(stands(runtime.getLayout())).toEqual(filled);
      // (Decided when it was closed: the sides do not follow the window's height.)
      for (const height of [700, 1000, 1300]) {
        runtime.updateWorkspaceRect({ width: 1400, height });
        expect([
          height,
          stands(runtime.getLayout()).map((rows) => rows.map(([id]) => id)),
        ]).toEqual([height, filled.map((rows) => rows.map(([id]) => id))]);
      }
      runtime.updateWorkspaceRect(MEDIUM);
      runtime.activatePanel("settings");
      runtime.endInteraction();
      expect(stands(runtime.getLayout())).toEqual(before);
      runtime.destroy();

      // (As the store reads it: parsed from what was saved.)
      const stored = parsePanelWorkspaceLayoutV4(
        JSON.parse(JSON.stringify(closed)),
        registry,
        MEDIUM,
        { fit: false },
      );
      if (!stored.ok) throw new Error(stored.error);
      const loaded = createPanelWorkspaceRuntime(
        stored.value,
        registry,
        MEDIUM,
      );
      if (!loaded.ok) throw new Error(loaded.error);
      expect(stands(loaded.value.getLayout())).toEqual(filled);
      loaded.value.activatePanel("settings");
      loaded.value.endInteraction();
      expect(stands(loaded.value.getLayout())).toEqual(before);
      loaded.value.destroy();
    });

    it("a squeezed one and one that is not both fit the room: the squeezed one goes, the other stays", () => {
      // (1100 high: Data and Settings in the column; the Navigator, Components and Theme beside
      //  — Theme squeezed.)
      const { runtime } = opened(crowded as PanelId[]);
      runtime.updateWorkspaceRect(TALL);
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["datatable", 520],
          ["settings", 520],
        ],
        [
          ["navigator", 320],
          ["components", 520],
          ["theme", 252],
        ],
      ]);
      runtime.activatePanel("settings");
      runtime.endInteraction();
      // (576 is left under Data: the Navigator fits it too.)
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["datatable", 520],
          ["theme", 520],
        ],
        [
          ["navigator", 320],
          ["components", 520],
        ],
      ]);
      runtime.destroy();
    });

    it("it stood alone in the column beside: the squeezed one of the other column stands there", () => {
      const { runtime } = opened(["datatable", "theme", "settings"]);
      const before = stands(runtime.getLayout());
      expect(before).toEqual([
        [
          ["datatable", 520],
          ["settings", 376],
        ],
        [["theme", 520]],
      ]);
      runtime.activatePanel("theme");
      runtime.endInteraction();
      expect(stands(runtime.getLayout())).toEqual([
        [["datatable", 520]],
        [["settings", 520]],
      ]);
      runtime.activatePanel("theme");
      runtime.endInteraction();
      expect(stands(runtime.getLayout())).toEqual(before);
      runtime.destroy();
    });

    // (Its place is beside the panels as they stood then: opened there again it would stand
    //  squeezed beside room — it is opened as any other panel, `markOverflowRow`.)
    it("another panel closed before stood with the one that moved: it is opened as any other, not at the place it was closed at", () => {
      const window = { width: 1400, height: 800 };
      const { runtime } = opened(
        ["theme", "settings", "components", "navigator"],
        window,
        registry.map((item) =>
          item.id === "settings" ? { ...item, defaultHeight: 500 } : item,
        ),
      );
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["navigator", 320],
          ["theme", 476],
        ],
        [
          ["components", 520],
          ["settings", 276],
        ],
      ]);
      // (Settings closed: nothing fits the 276 it leaves. Components closed, alone in its
      //  column: Theme, squeezed, stands there.)
      for (const panelId of ["settings", "components"] as const) {
        runtime.activatePanel(panelId);
        runtime.endInteraction();
      }
      expect(stands(runtime.getLayout())).toEqual([
        [["navigator", 320]],
        [["theme", 520]],
      ]);
      runtime.activatePanel("settings");
      runtime.endInteraction();
      // (Beside the Navigator, the lower column — not under Theme, where it was closed.)
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["navigator", 320],
          ["settings", 476],
        ],
        [["theme", 520]],
      ]);
      runtime.destroy();
    });

    // (A column is no wider than its narrowest panel allows: the Navigator in Data's wide column
    //  would make it narrow. Closing a panel does not change the width of another.)
    describe("opened again after the cluster changed", () => {
      const window = { width: 1400, height: 800 };

      // (At its place, Settings back in its column: the Navigator, Settings and Data squeezed
      //  there — 568 short — beside 276 of room under Theme. As any other panel: 288 short.)
      it("another panel was opened since, and put back the one that took its room would be squeezed beside room: it is opened as any other panel", () => {
        const { runtime } = opened(
          ["navigator", "theme", "settings"],
          window,
          registry,
          [["theme"], ["navigator", "settings", "datatable", "components"]],
        );
        expect(stands(runtime.getLayout())).toEqual([
          [["theme", 520]],
          [
            ["navigator", 320],
            ["settings", 476],
          ],
        ]);
        runtime.activatePanel("theme");
        runtime.endInteraction();
        expect(stands(runtime.getLayout())).toEqual([
          [["settings", 520]],
          [["navigator", 320]],
        ]);
        runtime.activatePanel("datatable");
        runtime.endInteraction();
        runtime.activatePanel("theme");
        runtime.endInteraction();
        expect(stands(runtime.getLayout())).toEqual([
          [
            ["theme", 520],
            ["settings", 276],
          ],
          [
            ["navigator", 320],
            ["datatable", 476],
          ],
        ]);
        runtime.destroy();
      });

      // (Either way 144 short: at its place, as it was closed.)
      it("another panel was opened since, and at its place the panels are no shorter: it is opened there, the one that took its room where it stood", () => {
        const { runtime } = opened(
          ["theme", "settings", "datatable"],
          MEDIUM,
          registry,
          [["navigator"], ["theme", "components", "settings", "datatable"]],
        );
        expect(stands(runtime.getLayout())).toEqual([
          [["settings", 520]],
          [
            ["theme", 520],
            ["datatable", 376],
          ],
        ]);
        runtime.activatePanel("settings");
        runtime.endInteraction();
        expect(stands(runtime.getLayout())).toEqual([
          [["datatable", 520]],
          [["theme", 520]],
        ]);
        runtime.activatePanel("navigator");
        runtime.endInteraction();
        runtime.activatePanel("settings");
        runtime.endInteraction();
        expect(stands(runtime.getLayout())).toEqual([
          [
            ["navigator", 320],
            ["settings", 520],
          ],
          [
            ["theme", 520],
            ["datatable", 376],
          ],
        ]);
        runtime.destroy();
      });

      // (As any other panel the Navigator would stand over Theme beside Settings — 44 short, not
      //  244. Nothing else was opened: it stands where it was closed.)
      it("no other panel was opened since: all stand as before, though as any other panel it would leave them less short — loaded again too", () => {
        const { runtime } = opened(
          ["theme", "components", "navigator", "settings", "components"],
          window,
          registry,
          [
            ["datatable", "settings", "theme"],
            ["navigator", "components"],
          ],
        );
        const before = stands(runtime.getLayout());
        expect(before).toEqual([
          [
            ["settings", 520],
            ["theme", 276],
          ],
          [["navigator", 320]],
        ]);
        runtime.activatePanel("navigator");
        const closed = runtime.endInteraction();
        expect(stands(runtime.getLayout())).toEqual([
          [["settings", 520]],
          [["theme", 520]],
        ]);
        runtime.activatePanel("navigator");
        runtime.endInteraction();
        expect(stands(runtime.getLayout())).toEqual(before);
        runtime.destroy();

        const stored = parsePanelWorkspaceLayoutV4(
          JSON.parse(JSON.stringify(closed)),
          registry,
          window,
          { fit: false },
        );
        if (!stored.ok) throw new Error(stored.error);
        const loaded = createPanelWorkspaceRuntime(
          stored.value,
          registry,
          window,
        );
        if (!loaded.ok) throw new Error(loaded.error);
        loaded.value.activatePanel("navigator");
        loaded.value.endInteraction();
        expect(stands(loaded.value.getLayout())).toEqual(before);
        loaded.value.destroy();
      });
    });

    // (Theme fits the room beside the Navigator — which stands there marked, a panel of the
    //  other column. Theme marked too, a window 1100 high would show it back under Data.)
    it("the one that fits would stand marked beside a marked panel of the other column: it is not moved, and no window's height changes the sides", () => {
      const { runtime } = opened(
        [
          "settings",
          "theme",
          "components",
          "navigator",
          "datatable",
          "settings",
        ],
        { width: 1400, height: 1000 },
        registry,
        [
          ["components", "settings", "navigator"],
          ["datatable", "theme"],
        ],
      );
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["components", 520],
          ["navigator", 320],
        ],
        [
          ["datatable", 520],
          ["theme", 476],
        ],
      ]);
      runtime.activatePanel("components");
      runtime.endInteraction();
      for (const height of [700, 1000, 1100, 1400]) {
        runtime.updateWorkspaceRect({ width: 1400, height });
        expect([
          height,
          stands(runtime.getLayout()).map((rows) => rows.map(([id]) => id)),
        ]).toEqual([height, [["navigator"], ["datatable", "theme"]]]);
      }
      runtime.destroy();
    });

    it("the one that fits would change the column's width: it is not moved", () => {
      const { runtime } = opened(
        crowded as PanelId[],
        MEDIUM,
        // (Data opens the column at its own width.)
        registry.map((item) =>
          item.id === "navigator"
            ? { ...item, maxWidth: 300 }
            : item.id === "datatable"
              ? { ...item, defaultWidth: 600 }
              : item,
        ),
      );
      const before = shown(runtime.getLayout());
      expect(before.map(([width, rows]) => [width, rows.length])).toEqual([
        [600, 2],
        [300, 3],
      ]);
      runtime.activatePanel("settings");
      runtime.endInteraction();
      expect(shown(runtime.getLayout())).toEqual([
        [600, [["datatable", 520]]],
        before[1],
      ]);
      runtime.destroy();
    });

    it("none fits the room: the panels stand as they did", () => {
      // (The Navigator closed leaves 376 beside Data and Theme, both 520 high.)
      const { runtime } = opened([
        "navigator",
        "components",
        "datatable",
        "theme",
      ]);
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["navigator", 320],
          ["components", 520],
        ],
        [
          ["datatable", 520],
          ["theme", 376],
        ],
      ]);
      runtime.activatePanel("navigator");
      runtime.endInteraction();
      expect(stands(runtime.getLayout())).toEqual([
        [["components", 520]],
        [
          ["datatable", 520],
          ["theme", 376],
        ],
      ]);
      runtime.destroy();
    });

    it("no column squeezed: a panel closed moves none", () => {
      const { runtime } = opened([
        "datatable",
        "theme",
        "settings",
        "navigator",
      ]);
      expect(stands(runtime.getLayout())).toEqual([
        [
          ["datatable", 520],
          ["settings", 376],
        ],
        [
          ["navigator", 320],
          ["theme", 520],
        ],
      ]);
      runtime.activatePanel("settings");
      runtime.endInteraction();
      expect(stands(runtime.getLayout())).toEqual([
        [["datatable", 520]],
        [
          ["navigator", 320],
          ["theme", 520],
        ],
      ]);
      runtime.destroy();
    });
  });

  // 2026-12-25 (사용자 보고) — 두 열이 모두 최소 폭이면 열 사이 경계를 끌 수 없었다. 넓힌 열은 그
  // 폭으로, 이웃 열은 제 폭으로 남는다 — 창이 만든 옆 열이든 배치의 둘째 열이든.
  it.each([
    {
      name: "the next column the window made",
      columns: [["navigator", "components"]],
      saved: [[328, 2]],
    },
    {
      name: "the arrangement's second column",
      columns: [["navigator"], ["components"]],
      saved: [
        [328, 1],
        [228, 1],
      ],
    },
    {
      // (Its width is the panel's that stands in it, not the arranged column's.)
      name: "an arranged column, its own panel hidden, that took the panel",
      columns: [["navigator", "components"], ["settings"]],
      saved: [[328, 2]],
    },
  ] as const)(
    "two columns at their minimum widths, the boundary between them dragged ($name): the first is wider, the second as wide as it was",
    ({ columns, saved }) => {
      const layout = stack(columns.map((ids) => [...ids]));
      for (const column of layout.clusters[0]!.columns) {
        column.width = 228;
        for (const row of column.rows) row.height = 520;
      }
      // (Components in the first column was opened without room, and stands beside.)
      if (columns[0].length === 2)
        layout.clusters[0]!.columns[0]!.rows[1]!.overflows = 1;
      layout.visibility.settings = false;
      const runtime = createPanelWorkspaceRuntime(layout, REGISTRY, MEDIUM);
      if (!runtime.ok) throw new Error(runtime.error);
      const widths = (given: PanelWorkspaceLayoutV4) =>
        shown(given).map(([width, rows]) => [width, rows.length]);
      expect(widths(runtime.value.getLayout())).toEqual([
        [228, 1],
        [228, 1],
      ]);
      runtime.value.beginInteraction();
      runtime.value.resizePanelFromReference("navigator", "right", 100, 0);
      const arrangement = runtime.value.endInteraction();
      expect(widths(runtime.value.getLayout())).toEqual([
        [328, 1],
        [228, 1],
      ]);
      expect(widths(arrangement)).toEqual(saved);
      // (Loaded again — the arrangement fitted to the window — it stands as it was left.)
      const loaded = createPanelWorkspaceRuntime(arrangement, REGISTRY, MEDIUM);
      if (!loaded.ok) throw new Error(loaded.error);
      expect(widths(loaded.value.getLayout())).toEqual([
        [328, 1],
        [228, 1],
      ]);
      loaded.value.destroy();
      runtime.value.destroy();
    },
  );

  it("fitted again, the columns are the same — heights that are not whole numbers", () => {
    // (504.12 + 191.88… + the gap is 700.0000000000001: the two fit the window.)
    const window = { width: 1400, height: 700 };
    const layout = stack([["components", "theme"]]);
    const [first, second] = layout.clusters[0]!.columns[0]!.rows;
    first!.height = 504.12;
    second!.height = 520 - (504.12 + 520 - 696);
    second!.overflows = 1;
    const once = solvePanelWorkspaceLayoutV4(layout, REGISTRY, window);
    if (!once.ok) throw new Error(once.error);
    const twice = solvePanelWorkspaceLayoutV4(
      once.value.layout,
      REGISTRY,
      window,
    );
    if (!twice.ok) throw new Error(twice.error);
    const ids = (fitted: PanelWorkspaceLayoutV4) =>
      shown(fitted).map(([, rows]) => rows.map(([id]) => id));
    expect(ids(once.value.layout)).toEqual([["components", "theme"]]);
    expect(ids(twice.value.layout)).toEqual(ids(once.value.layout));
  });

  it("the width given to the next column there is kept, the arrangement one column", () => {
    const runtime = open([["navigator"]], LOW);
    runtime.activatePanel("datatable");
    runtime.endInteraction();
    runtime.beginInteraction();
    runtime.resizePanelFromReference("datatable", "right", 80, 0);
    const saved = runtime.endInteraction();
    expect(shown(runtime.getLayout()).map(([width]) => width)).toEqual([
      240, 320,
    ]);
    expect(shown(saved).map(([width, rows]) => [width, rows.length])).toEqual([
      [240, 2],
    ]);
    runtime.updateWorkspaceRect(TALL);
    expect(shown(runtime.getLayout()).map(([width]) => width)).toEqual([240]);
    runtime.updateWorkspaceRect(LOW);
    expect(shown(runtime.getLayout()).map(([width]) => width)).toEqual([
      240, 320,
    ]);
    runtime.destroy();
  });
});
