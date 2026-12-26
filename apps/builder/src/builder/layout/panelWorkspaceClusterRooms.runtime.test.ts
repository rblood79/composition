import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { PanelId } from "../panels/core/types";
import { PANEL_WORKSPACE_GAP } from "./panelWorkspaceLayoutV2";
import {
  createDefaultPanelWorkspaceLayoutV4,
  normalizePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";
import {
  alone,
  arrange,
  lineOf,
  outsideBy,
  RANDOM_WINDOW_HEIGHTS,
  RANDOM_WINDOW_WIDTHS,
  randomArrangement,
  randomOperation,
  registeredPanels,
  savedRows,
  seededRandom,
  workspaceRuntime,
  type WorkspaceOperation,
} from "./panelWorkspaceClusterRooms.testFixtures";
import { resizePanelWorkspaceBoundaryV4 } from "./panelWorkspacePolicyV4";

/**
 * ADR-354 G2 — what is saved and what is shown after the things a user does (panels toggled,
 * dropped in zones and at panels' edges, boundaries moved, the window resized), on the Builder's
 * own runtime with the registered panels. Random sequences, named by their seed.
 */

const frames: FrameRequestCallback[] = [];
const flushFrames = () => {
  while (frames.length > 0) frames.shift()!(0);
};
beforeAll(() => {
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    frames.push(callback),
  );
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterAll(() => vi.unstubAllGlobals());

const EPSILON = 0.5;
// (`ADR354_SEEDS=5000` runs more of them.)
const SEEDS = Number(process.env.ADR354_SEEDS ?? 200);
const STEPS = 12;

function begin(seed: number) {
  const rng = seededRandom(seed * 104729 + 7);
  const surface = {
    width: rng.pick(RANDOM_WINDOW_WIDTHS),
    height: rng.pick(RANDOM_WINDOW_HEIGHTS),
  };
  let layout: PanelWorkspaceLayoutV4;
  if (seed % 2 === 0) {
    const initial = createDefaultPanelWorkspaceLayoutV4(
      registeredPanels(surface),
      surface,
      {},
      { fit: false },
    );
    if (!initial.ok) throw new Error(initial.error);
    layout = initial.value;
  } else layout = randomArrangement(seed, surface);
  return { rng, workspace: workspaceRuntime(layout, surface, flushFrames) };
}

/** Runs every seed's operations, and gives each step to `judge`. */
function eachStep(
  judge: (step: {
    seed: number;
    at: number;
    operation: WorkspaceOperation;
    result: ReturnType<ReturnType<typeof workspaceRuntime>["apply"]>;
    workspace: ReturnType<typeof workspaceRuntime>;
    before: PanelWorkspaceLayoutV4;
    after: PanelWorkspaceLayoutV4;
  }) => void,
) {
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const { rng, workspace } = begin(seed);
    for (let at = 0; at < STEPS; at += 1) {
      const visible = [...workspace.solved().frameGeometries.keys()];
      const operation = randomOperation(rng, visible, workspace.handles());
      const before = workspace.arrangement();
      const result = workspace.apply(operation);
      judge({
        seed,
        at,
        operation,
        result,
        workspace,
        before,
        after: workspace.arrangement(),
      });
    }
    workspace.runtime.destroy();
  }
}

const heights = (layout: PanelWorkspaceLayoutV4) =>
  JSON.stringify(
    [...savedRows(layout)]
      .map(([panelId, row]) => [panelId, row.height])
      .sort(),
  );

describe("ADR-354 G2 — 무작위 조작열 (제품 runtime · 등록 패널)", () => {
  it("HC1 · HC2 — 조작마다 묶음은 세로 · 가로 모두 간격 4 이상 떨어져 서고 모두 작업 영역 안이다", () => {
    eachStep(({ seed, at, workspace }) => {
      const solved = workspace.solved();
      const surface = workspace.surface();
      for (const frame of solved.frameGeometries.values())
        expect([seed, at, outsideBy(frame, surface) <= EPSILON]).toEqual([
          seed,
          at,
          true,
        ]);
      const clusters = [...solved.clusterGeometries.values()];
      const order = ["left", "middle", "right"];
      for (const a of clusters)
        for (const b of clusters) {
          if (a === b) continue;
          const [lineA, lineB] = [
            lineOf(a.placementZone),
            lineOf(b.placementZone),
          ];
          // (One line: the upper above the lower. Two lines: the one to the left before the
          //  other, where they stand at one height.)
          const apart =
            lineA === lineB
              ? a.y > b.y ||
                b.y - (a.y + a.height) >= PANEL_WORKSPACE_GAP - EPSILON
              : order.indexOf(lineA) > order.indexOf(lineB) ||
                Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) <=
                  EPSILON ||
                b.x - (a.x + a.width) >= PANEL_WORKSPACE_GAP - EPSILON;
          expect([seed, at, a.placementZone, b.placementZone, apart]).toEqual([
            seed,
            at,
            a.placementZone,
            b.placementZone,
            true,
          ]);
        }
    });
  });

  it("경계 조절은 다른 묶음을 누르지 않는다 — 그 묶음 밖의 패널은 줄어들지 않는다", () => {
    let resized = 0;
    let grown = 0;
    /** Each cluster's columns as shown: the panels of each, in their order. */
    const columnsOf = (layout: PanelWorkspaceLayoutV4) =>
      new Map(
        layout.clusters.map((cluster) => [
          cluster.id,
          JSON.stringify(
            cluster.columns
              .map((column) =>
                column.rows
                  .filter((row) => layout.visibility[row.panelId] === true)
                  .map((row) => row.panelId),
              )
              .filter((rows) => rows.length > 0),
          ),
        ]),
      );
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const { rng, workspace } = begin(seed);
      for (let at = 0; at < STEPS; at += 1) {
        const visible = [...workspace.solved().frameGeometries.keys()];
        const operation = randomOperation(rng, visible, workspace.handles());
        const solvedBefore = workspace.solved();
        const before = solvedBefore.frameGeometries;
        const columnsBefore = columnsOf(workspace.runtime.getLayout());
        workspace.apply(operation);
        if (operation.kind !== "resize") continue;
        resized += 1;
        const solvedAfter = workspace.solved();
        const after = solvedAfter.frameGeometries;
        const columnsAfter = columnsOf(workspace.runtime.getLayout());
        const cluster = after.get(operation.id)!.clusterId;
        const [roomBefore, roomAfter] = [
          solvedBefore.clusterGeometries.get(cluster)!,
          solvedAfter.clusterGeometries.get(cluster)!,
        ];
        // (A cluster made smaller gives room: one on its line that has its own height again
        //  may then meet a cluster across the window, and the two share the width — the window
        //  fitting what is arranged, not the boundary pressing. Judged where the cluster grew.)
        if (
          roomAfter.width <= roomBefore.width + EPSILON &&
          roomAfter.height <= roomBefore.height + EPSILON
        )
          continue;
        grown += 1;
        for (const [panelId, frame] of after) {
          if (frame.clusterId === cluster) continue;
          const was = before.get(panelId)!;
          // (A cluster given room back may show its panels in its own columns again — a panel
          //  then stands in another column, at that one's width: judged by its height alone.
          //  One that has height back may then meet a cluster across the window, and share
          //  the width with it — the window fitting, not the boundary pressing.)
          const sameColumns =
            columnsBefore.get(frame.clusterId) ===
              columnsAfter.get(frame.clusterId) &&
            frame.height <= was.height + EPSILON;
          expect([
            seed,
            at,
            panelId,
            frame.height >= was.height - EPSILON &&
              (!sameColumns || frame.width >= was.width - EPSILON),
          ]).toEqual([seed, at, panelId, true]);
        }
      }
      workspace.runtime.destroy();
    }
    expect(resized).toBeGreaterThan(SEEDS);
    expect(grown).toBeGreaterThan(SEEDS / 4);
  });

  it("최소 높이도 안 들어가는 줄: 윗변을 끌어 늘려도 (자리가 없어) 그대로이고, 같은 줄의 묶음은 줄지 않는다", () => {
    // 오른쪽 줄에 묶음 셋, 창 높이 300. 테마를 키운 배치를 창이 「그 묶음은 같은 모습」 으로
    // 보여 줄 수 있어도, 사이트가 열을 옮겨 묶음의 최소 높이가 커지면 줄을 나눌 때 AI · 설정이
    // 준다 — 그런 배치는 저장하지 않는다 (2026-12-26, 무작위 seed 341).
    const surface = { width: 2464, height: 300 };
    const workspace = workspaceRuntime(
      arrange(
        surface,
        [
          {
            zone: "bottom-right",
            columns: [
              {
                width: 228,
                rows: [
                  "events",
                  { panelId: "datatable", height: 320 },
                  { panelId: "site", height: 160, overflows: 1 },
                ],
              },
              { width: 640, rows: ["theme"] },
            ],
          },
          alone("top-right", "ai", { width: 360 }),
          alone("right", "settings", { width: 640, height: 160 }),
        ],
        ["events"],
      ),
      surface,
      flushFrames,
    );
    const heights = () =>
      Object.fromEntries(
        [...workspace.solved().frameGeometries].map(([panelId, frame]) => [
          panelId,
          frame.height,
        ]),
      );
    const before = heights();
    expect(before).toEqual({
      datatable: 146,
      theme: 71,
      site: 71,
      ai: 72,
      settings: 72,
    });
    workspace.apply({
      kind: "resize",
      id: "theme",
      edge: "top",
      dx: 0,
      dy: -153,
    });
    expect(heights()).toEqual(before);
    workspace.runtime.destroy();
  });

  it("HC3 — 놓기 · 여닫기 · 창 크기는 저장된 높이를 바꾸지 않고, 경계 조절은 그 묶음의 것만 바꾼다", () => {
    const counts = { drops: 0, resized: 0 };
    eachStep(({ seed, at, operation, result, workspace, before, after }) => {
      if (operation.kind === "resize") {
        const was = savedRows(before);
        const cluster = savedRows(after).get(operation.id)?.cluster;
        for (const [panelId, row] of savedRows(after)) {
          const changed = row.height !== was.get(panelId)?.height;
          if (changed) counts.resized += 1;
          expect([
            seed,
            at,
            panelId,
            changed && row.cluster !== cluster,
          ]).toEqual([seed, at, panelId, false]);
        }
        return;
      }
      if (result.committed) counts.drops += 1;
      expect([seed, at, operation.kind, heights(after)]).toEqual([
        seed,
        at,
        operation.kind,
        heights(before),
      ]);
      if (operation.kind === "window")
        expect([seed, at, after]).toEqual([seed, at, before]);
      // (A panel moved to a zone keeps its width too: its column's — the one the window shows
      //  it in, where it stood beside its own, `overflowWidth`.)
      if (operation.kind === "zone" && result.candidate?.kind === "zone") {
        const surface = workspace.surface();
        const columns = normalizePanelWorkspaceLayoutV4(
          before,
          registeredPanels(surface),
          surface,
          { fit: "columns" },
        );
        if (!columns.ok) throw new Error(columns.error);
        expect([seed, at, savedRows(after).get(operation.id)?.width]).toEqual([
          seed,
          at,
          savedRows(columns.value).get(operation.id)?.width,
        ]);
      }
    });
    expect(counts.drops).toBeGreaterThan(SEEDS / 2);
    expect(counts.resized).toBeGreaterThan(SEEDS / 2);
  });

  it("보이는 것은 저장된 배치를 창에 맞춘 것이다 — 새로고침해도 같은 화면", () => {
    eachStep(({ seed, at, workspace, after }) => {
      const surface = workspace.surface();
      const fitted = normalizePanelWorkspaceLayoutV4(
        after,
        registeredPanels(surface),
        surface,
      );
      if (!fitted.ok) throw new Error(fitted.error);
      expect([seed, at, workspace.runtime.getLayout()]).toEqual([
        seed,
        at,
        fitted.value,
      ]);
    });
  });

  it("놓기 — 보여 준 후보는 그대로 확정되고, 패널은 놓은 변에 선다", () => {
    const counts = { edges: 0, zones: 0 };
    eachStep(({ seed, at, operation, result, workspace }) => {
      if (operation.kind !== "zone" && operation.kind !== "edge") return;
      if (result.offered === undefined) return;
      // (What was offered is what is made: no offer turned down, none made unoffered.)
      expect([seed, at, result.candidate]).toEqual([seed, at, result.offered]);
      expect([seed, at, result.committed]).toEqual([
        seed,
        at,
        result.offered !== null,
      ]);
      const candidate = result.candidate;
      if (!candidate) return;
      const shown = workspace.solved().frameGeometries;
      const dropped = shown.get(operation.id)!;
      if (candidate.kind === "zone") {
        counts.zones += 1;
        expect([seed, at, dropped.placementZone]).toEqual([
          seed,
          at,
          candidate.zone,
        ]);
        return;
      }
      counts.edges += 1;
      const target = shown.get(candidate.panelId as PanelId)!;
      const off =
        candidate.edge === "top"
          ? [
              dropped.x - target.x,
              dropped.y + dropped.height + PANEL_WORKSPACE_GAP - target.y,
            ]
          : candidate.edge === "bottom"
            ? [
                dropped.x - target.x,
                target.y + target.height + PANEL_WORKSPACE_GAP - dropped.y,
              ]
            : candidate.edge === "left"
              ? [dropped.x + dropped.width + PANEL_WORKSPACE_GAP - target.x]
              : [target.x + target.width + PANEL_WORKSPACE_GAP - dropped.x];
      expect([
        seed,
        at,
        candidate,
        off.every((value) => Math.abs(value) <= EPSILON),
      ]).toEqual([seed, at, candidate, true]);
    });
    expect(counts.edges).toBeGreaterThan(SEEDS / 4);
    expect(counts.zones).toBeGreaterThan(SEEDS / 4);
  });
  it("separator — 알린 범위 안에 현재값이 있고, Home · End 는 알린 끝값에 닿는다 (m6)", () => {
    const counts = { handles: 0, presses: 0, still: 0 };
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const { rng, workspace } = begin(seed);
      const { runtime } = workspace;
      for (let at = 0; at < STEPS; at += 1) {
        const visible = [...workspace.solved().frameGeometries.keys()];
        workspace.apply(randomOperation(rng, visible, workspace.handles()));
        const handles = workspace.handles();
        const shown = workspace.solved().frameGeometries;
        const sizeOf = (panelId: PanelId, edge: string) => {
          const frame = workspace.solved().frameGeometries.get(panelId)!;
          return edge === "left" || edge === "right"
            ? frame.width
            : frame.height;
        };
        for (const [panelId, edge] of handles) {
          const range = runtime.boundaryRange(panelId, edge);
          if (!range) throw new Error(`no range: ${seed} ${at} ${panelId}`);
          counts.handles += 1;
          const frame = shown.get(panelId)!;
          const size =
            edge === "left" || edge === "right" ? frame.width : frame.height;
          expect([
            seed,
            at,
            panelId,
            edge,
            Math.abs(range.value - size) <= EPSILON,
            range.min <= range.value && range.value <= range.max,
          ]).toEqual([seed, at, panelId, edge, true, true]);
        }
        if (handles.length === 0) continue;
        // (The screen fitted again is the screen — also in a window under the panels' minimums
        //  with panels opened without room in both columns: 2026-12-26, before it was not.)
        const surface = workspace.surface();
        const again = normalizePanelWorkspaceLayoutV4(
          runtime.getLayout(),
          registeredPanels(surface),
          surface,
        );
        expect([seed, at, again.ok && again.value]).toEqual([
          seed,
          at,
          runtime.getLayout(),
        ]);
        // (As `PanelSplitter` does on Home and End: the distance from the value to the end.)
        const [panelId, edge] = rng.pick(handles);
        const range = runtime.boundaryRange(panelId, edge)!;
        const target = rng.chance(0.5) ? range.min : range.max;
        const distance = target - range.value;
        if (distance === 0) {
          counts.still += 1;
          continue;
        }
        const toward =
          edge === "right" || edge === "bottom" ? distance : -distance;
        const widthwise = edge === "left" || edge === "right";
        runtime.beginInteraction();
        runtime.resizePanelFromReference(
          panelId,
          edge,
          widthwise ? toward : 0,
          widthwise ? 0 : toward,
        );
        runtime.endInteraction();
        flushFrames();
        counts.presses += 1;
        expect([
          seed,
          at,
          panelId,
          edge,
          target,
          Math.abs(sizeOf(panelId, edge) - target) <= EPSILON,
        ]).toEqual([seed, at, panelId, edge, target, true]);
        // (The value told after is the size shown.)
        expect([
          seed,
          at,
          Math.abs(
            runtime.boundaryRange(panelId, edge)!.value - sizeOf(panelId, edge),
          ) <= EPSILON,
        ]).toEqual([seed, at, true]);
      }
      runtime.destroy();
    }
    expect(counts.handles).toBeGreaterThan(SEEDS * 10);
    expect(counts.presses).toBeGreaterThan(SEEDS * 3);
  });
});

/**
 * ADR-354 판독 (2026-12-25) 의 반례 — 크기만 보면 보이지 않는 것: 잡은 변이 포인터를 따르는가,
 * 같은 경계를 여러 거리로 끌 때 크기가 한 방향으로만 변하는가.
 */
describe("ADR-354 — 경계 조절: 잡은 변이 움직이고 반대 변은 그대로다", () => {
  const edges = (
    workspace: ReturnType<typeof workspaceRuntime>,
    id: PanelId,
  ) => {
    const frame = workspace.solved().frameGeometries.get(id)!;
    return [frame.y, frame.y + frame.height];
  };
  const dragged = (
    workspace: ReturnType<typeof workspaceRuntime>,
    id: PanelId,
    edge: "top" | "bottom",
    dy: number,
  ) => {
    workspace.apply({ kind: "resize", id, edge, dx: 0, dy });
    return edges(workspace, id);
  };

  const handlesOf = (workspace: ReturnType<typeof workspaceRuntime>) =>
    workspace
      .handles()
      .filter(([, edge]) => edge === "top" || edge === "bottom")
      .map((handle) => handle.join("."))
      .sort();
  const twoColumns = (
    zone: "left" | "bottom-left",
    left: PanelId,
    right: PanelId,
  ) => {
    const surface = { width: 1604, height: 1000 };
    return workspaceRuntime(
      arrange(surface, [
        { zone, columns: [{ rows: [left] }, { rows: [right] }] },
      ]),
      surface,
      flushFrames,
    );
  };

  // 묶음의 열은 위쪽에 맞춰 선다. 낮은 열의 윗변은 그 열의 것이 아니라 (가장 높은 열이 정하는)
  // 묶음의 윗변이다 — 전에는 손잡이가 있었고, 끌면 잡은 윗변은 제자리에 아랫변이 움직였다.
  it("가운데 줄의 두 열 묶음: 낮은 열에는 윗변 손잡이가 없고, 아랫변을 끌면 아랫변이 움직인다", () => {
    const workspace = twoColumns("left", "navigator", "components");
    expect(edges(workspace, "navigator")).toEqual([240, 560]);
    expect(edges(workspace, "components")).toEqual([240, 760]);
    expect(handlesOf(workspace)).toEqual([
      "components.bottom",
      "components.top",
      "navigator.bottom",
    ]);
    expect(dragged(workspace, "navigator", "bottom", 60)).toEqual([240, 620]);
    // (The handle the lower column had: taken hold of by any other way, nothing moves.)
    expect(dragged(workspace, "navigator", "top", -60)).toEqual([240, 620]);
    expect(edges(workspace, "components")).toEqual([240, 760]);
    workspace.runtime.destroy();
  });

  it("아래 zone 의 두 열 묶음: 낮은 열은 아랫변 손잡이로 창 끝까지, 가장 높은 열은 윗변 손잡이다", () => {
    const workspace = twoColumns("bottom-left", "navigator", "components");
    expect(edges(workspace, "navigator")).toEqual([480, 800]);
    expect(edges(workspace, "components")).toEqual([480, 1000]);
    expect(handlesOf(workspace)).toEqual([
      "components.top",
      "navigator.bottom",
    ]);
    expect(dragged(workspace, "navigator", "bottom", 60)).toEqual([480, 860]);
    // 창 끝 (묶음의 아랫변) 까지만 — 더 끌어도 윗변이 올라가지 않는다.
    expect(dragged(workspace, "navigator", "bottom", 400)).toEqual([480, 1000]);
    expect(workspace.runtime.boundaryRange("navigator", "bottom")).toEqual({
      min: 160,
      max: 520,
      value: 520,
    });
    expect(edges(workspace, "components")).toEqual([480, 1000]);
    workspace.runtime.destroy();
  });

  it("가장 높은 열의 윗변을 내리면 옆 열의 높이에서 멈춘다 — 아랫변은 그대로다", () => {
    for (const [zone, bottom] of [
      ["left", 760],
      ["bottom-left", 1000],
    ] as const) {
      const workspace = twoColumns(zone, "navigator", "components");
      // 520 → 320 (탐색기 높이) 까지: 윗변이 200 내려오고 아랫변은 제자리다. 전에는 더 줄면서
      // 윗변이 멈추고 아랫변이 올라왔다.
      expect([zone, dragged(workspace, "components", "top", 400)]).toEqual([
        zone,
        [bottom - 320, bottom],
      ]);
      expect([
        zone,
        workspace.runtime.boundaryRange("components", "top")?.min,
      ]).toEqual([zone, 320]);
      workspace.runtime.destroy();
    }
  });

  it("높이가 같은 두 열: 윗변은 늘리기만, 아랫변은 줄이기만 한다", () => {
    const workspace = twoColumns("bottom-left", "theme", "components");
    expect(handlesOf(workspace)).toEqual([
      "components.bottom",
      "components.top",
      "theme.bottom",
      "theme.top",
    ]);
    // (Down: the cluster's top is the other column's too — it does not come down for one.)
    expect(dragged(workspace, "theme", "top", 100)).toEqual([480, 1000]);
    expect(dragged(workspace, "theme", "bottom", 100)).toEqual([480, 1000]);
    expect(dragged(workspace, "theme", "bottom", -100)).toEqual([480, 900]);
    expect(dragged(workspace, "components", "top", -100)).toEqual([380, 1000]);
    // (Theme hangs from the cluster's top: it went up with it, as high as it was.)
    expect(edges(workspace, "theme")).toEqual([380, 800]);
    workspace.runtime.destroy();
  });

  it("가운데 zone 묶음이 위 묶음에 붙어 서 있을 때: 윗변을 내리면 윗변이 내려오고, 올리면 (자리가 없어) 그대로다", () => {
    const surface = { width: 1604, height: 848 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-left", "navigator"),
        alone("left", "components"),
      ]),
      surface,
      flushFrames,
    );
    // 탐색기 0–320, 컴포넌트는 중심 (164) 이 아니라 그 아래 324–844 에 선다.
    expect(edges(workspace, "components")).toEqual([324, 844]);
    expect(dragged(workspace, "components", "top", 60)).toEqual([384, 844]);
    expect(dragged(workspace, "components", "top", 90)).toEqual([474, 844]);
    // (Up again: as far as the Navigator — its bottom edge does not go down for it.)
    expect(dragged(workspace, "components", "top", -400)).toEqual([324, 844]);
    // 아랫변은 남은 4 만큼만 내려간다.
    expect(dragged(workspace, "components", "bottom", 100)).toEqual([324, 848]);
    expect(dragged(workspace, "components", "bottom", -200)).toEqual([
      324, 648,
    ]);
    workspace.runtime.destroy();
  });

  it("낮아진 창에 눌려 선 가운데 zone 묶음: 아랫변을 올리면 아랫변이 올라오고 윗변은 그대로다", () => {
    const high = { width: 1184, height: 1000 };
    const workspace = workspaceRuntime(
      arrange(high, [alone("left", "components")]),
      high,
      flushFrames,
    );
    expect(dragged(workspace, "components", "bottom", 200)).toEqual([240, 960]);
    workspace.apply({ kind: "window", width: 1184, height: 600 });
    expect(edges(workspace, "components")).toEqual([0, 600]);
    expect(dragged(workspace, "components", "bottom", -200)).toEqual([0, 400]);
    workspace.runtime.destroy();
  });

  it("가운데 (top) 묶음이 왼쪽 묶음에 붙어 있을 때: 왼변을 안으로 끌면 왼변이 그 거리만큼 따라오고 오른변은 그대로다", () => {
    const surface = { width: 1184, height: 1000 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-left", "components", { width: 640 }),
        alone("top", "codeView", { width: 480 }),
      ]),
      surface,
      flushFrames,
    );
    const box = () => {
      const frame = workspace.solved().frameGeometries.get("codeView")!;
      return [frame.x, frame.x + frame.width];
    };
    expect(box()).toEqual([644, 1124]);
    workspace.apply({
      kind: "resize",
      id: "codeView",
      edge: "left",
      dx: 60,
      dy: 0,
    });
    // (Held at 644 by Components. Narrower by the 60 — not by twice that (판독 H1) — and on the
    //  side dragged: before, the cluster went back toward the middle and the right edge moved
    //  (독립 확인 F1).)
    expect(box()).toEqual([704, 1124]);
    workspace.runtime.destroy();
  });

  // 독립 확인 (2026-12-25) F1 — 이웃에 밀려 가운데에서 벗어나 선 묶음.
  it("가운데 (top) 묶음이 오른쪽 묶음에 밀려 서 있을 때: 오른변을 안으로 끌면 오른변이 따라오고 왼변은 그대로다", () => {
    const surface = { width: 1604, height: 848 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-right", "history", { width: 640 }),
        alone("top", "codeView", { width: 820 }),
      ]),
      surface,
      flushFrames,
    );
    const box = () => {
      const frame = workspace.solved().frameGeometries.get("codeView")!;
      return [frame.x, frame.x + frame.width];
    };
    const drag = (edge: "left" | "right", dx: number) => {
      workspace.apply({ kind: "resize", id: "codeView", edge, dx, dy: 0 });
      return box();
    };
    // 작업 내역이 964 부터라 코드는 가운데 (392) 가 아니라 140–960 에 선다.
    expect(box()).toEqual([140, 960]);
    // 밖으로는 자리가 없다 — 왼변이 대신 움직이지 않는다.
    expect(drag("right", 60)).toEqual([140, 960]);
    expect(drag("right", -60)).toEqual([140, 900]);
    // (키보드처럼 조금씩 이어서 — 한 번 옮긴 뒤에도 같은 변만 움직인다.)
    expect(drag("right", -5)).toEqual([140, 895]);
    expect(drag("right", -5)).toEqual([140, 890]);
    // (방향키 한 번 = 1: 가운데가 0.5 옮겨 가는 만큼도 왼변은 움직이지 않는다 — 독립 확인 R2.)
    expect(drag("right", -1)).toEqual([140, 889]);
    expect(drag("right", 1)).toEqual([140, 890]);
    expect(drag("left", 1)).toEqual([141, 890]);
    expect(drag("left", -1)).toEqual([140, 890]);
    // 다시 밖으로: 이웃 앞 (960) 까지.
    expect(drag("right", 200)).toEqual([140, 960]);
    // 왼변은 창 끝까지 자리가 있다.
    expect(drag("left", -40)).toEqual([100, 960]);
    // 놓은 것이 저장된다 — 새로고침해도 같은 자리.
    const saved = workspace.arrangement();
    const reloaded = workspace.solvedOf(saved).frameGeometries.get("codeView")!;
    expect([reloaded.x, reloaded.x + reloaded.width]).toEqual([100, 960]);
    workspace.runtime.destroy();
  });

  it("가운데에 선 가운데 (top) 묶음은 전처럼 양쪽으로 커지되, 한쪽이 이웃에 닿으면 그쪽은 멈춘다", () => {
    const surface = { width: 1604, height: 848 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-right", "history", { width: 400 }),
        alone("top", "codeView", { width: 480 }),
      ]),
      surface,
      flushFrames,
    );
    const box = () => {
      const frame = workspace.solved().frameGeometries.get("codeView")!;
      return [frame.x, frame.x + frame.width];
    };
    const drag = (edge: "left" | "right", dx: number) => {
      workspace.apply({ kind: "resize", id: "codeView", edge, dx, dy: 0 });
      return box();
    };
    // 가운데 562–1042, 작업 내역은 1204 부터 — 오른쪽으로 158 이 비어 있다.
    expect(box()).toEqual([562, 1042]);
    expect(drag("left", -100)).toEqual([462, 1142]);
    // 왼변을 100 더: 오른쪽은 이웃 앞 (1200) 까지 58 만 가고, 왼변은 끄는 대로 간다.
    expect(drag("left", -100)).toEqual([362, 1200]);
    workspace.runtime.destroy();
  });

  it("옆 열에 선 패널이 제 열로 돌아올 만큼 줄여도 끄는 대로 줄어들고, 놓으면 그 높이가 저장된다", () => {
    const surface = { width: 1604, height: 848 };
    const initial = createDefaultPanelWorkspaceLayoutV4(
      registeredPanels(surface),
      surface,
      {},
      { fit: false },
    );
    if (!initial.ok) throw new Error(initial.error);
    const workspace = workspaceRuntime(initial.value, surface, flushFrames);
    const { runtime } = workspace;
    workspace.apply({ kind: "toggle", id: "components" });
    workspace.apply({ kind: "toggle", id: "settings" });
    workspace.apply({
      kind: "edge",
      id: "settings",
      target: "components",
      edge: "left",
    });
    workspace.apply({ kind: "toggle", id: "site" });
    const heightOf = (id: PanelId) =>
      workspace.solved().frameGeometries.get(id)!.height;
    // 설정 500 · 사이트 344 (표시 — 옆에 선 것) | 컴포넌트 520.
    expect([
      heightOf("settings"),
      heightOf("site"),
      heightOf("components"),
    ]).toEqual([500, 344, 520]);
    const told = runtime.boundaryRange("components", "bottom")!;
    expect(told.min).toBe(160);
    runtime.beginInteraction();
    const shown = [-100, -230, -240, -300, -360].map((dy) => {
      runtime.resizePanelFromReference("components", "bottom", 0, dy);
      return heightOf("components");
    });
    expect(shown).toEqual([420, 290, 280, 220, 160]);
    const saved = runtime.endInteraction();
    expect(savedRows(saved).get("components")!.height).toBe(160);
    // (Panels the boundary did not touch keep the heights the user gave them.)
    expect(savedRows(saved).get("settings")!.height).toBe(500);
    expect(savedRows(saved).get("site")!.height).toBe(560);
    runtime.destroy();
  });

  // 눌린 이웃의 되찾기 (사용자 결정 2026-12-25 「조작한 자리 유지」): 크기를 조절한 가운데 묶음은
  // 저장한 자리를 지키고, 눌려 있던 이웃은 남는 자리를 받는다 — 이웃의 저장 크기는 그대로다.
  const boxOf = (
    workspace: ReturnType<typeof workspaceRuntime>,
    id: PanelId,
  ) => {
    const frame = workspace.solved().frameGeometries.get(id)!;
    return [frame.x, frame.x + frame.width];
  };
  const savedWidth = (
    workspace: ReturnType<typeof workspaceRuntime>,
    id: PanelId,
  ) =>
    workspace
      .arrangement()
      .clusters.flatMap((cluster) => cluster.columns)
      .find((column) => column.rows.some((row) => row.panelId === id))!.width;

  it("눌린 왼쪽 이웃: 가운데 (top) 묶음의 오른변을 안으로 끌면 오른변이 따라오고 왼변은 그대로다", () => {
    const surface = { width: 1640, height: 848 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-left", "navigator", { width: 640 }),
        alone("top", "codeView", { width: 640 }),
        alone("top-right", "history", { width: 640 }),
      ]),
      surface,
      flushFrames,
    );
    const drag = (edge: "left" | "right", dx: number) => {
      workspace.apply({ kind: "resize", id: "codeView", edge, dx, dy: 0 });
      return boxOf(workspace, "codeView");
    };
    // 탐색기는 640 중 352 만 선다.
    expect(boxOf(workspace, "codeView")).toEqual([356, 996]);
    expect(drag("right", -130)).toEqual([356, 866]);
    expect(boxOf(workspace, "navigator")).toEqual([0, 352]);
    expect(drag("right", -1)).toEqual([356, 865]);
    // (셋이 저장한 폭 그대로 들어갈 만큼 — 코드 최소 320 — 줄여도 이웃이 튀어 되찾지 않는다.)
    expect(drag("right", -400)).toEqual([356, 676]);
    expect(boxOf(workspace, "navigator")).toEqual([0, 352]);
    expect(savedWidth(workspace, "navigator")).toBe(640);
    // 새로고침해도 같고, 코드를 닫으면 탐색기는 저장한 폭으로 선다.
    const saved = workspace.arrangement();
    const reloaded = workspace.solvedOf(saved).frameGeometries.get("codeView")!;
    expect([reloaded.x, reloaded.x + reloaded.width]).toEqual([356, 676]);
    workspace.apply({ kind: "toggle", id: "codeView" });
    expect(boxOf(workspace, "navigator")).toEqual([0, 640]);
    workspace.runtime.destroy();
  });

  // 자리를 지키는 대가 — 창을 바꿔도 자리는 중심 기준이라, 눌렸던 이웃은 그만큼 넓어져야 돌아온다.
  it("자리를 지키는 묶음: 창을 넓히면 눌린 이웃은 조금씩 돌아오고, 낮추면 넘치지 않아도 내준다", () => {
    const surface = { width: 1604, height: 848 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-left", "navigator", { width: 640 }),
        alone("top", "codeView", { width: 640 }),
        alone("top-right", "history", { width: 640 }),
      ]),
      surface,
      flushFrames,
    );
    workspace.apply({
      kind: "resize",
      id: "codeView",
      edge: "right",
      dx: -130,
      dy: 0,
    });
    expect(boxOf(workspace, "codeView")).toEqual([320, 830]);
    expect(boxOf(workspace, "navigator")).toEqual([0, 316]);
    const navigatorAt = (width: number) => {
      workspace.apply({ kind: "window", width, height: 848 });
      return boxOf(workspace, "navigator")[1];
    };
    expect([1798, 2250, 2252].map(navigatorAt)).toEqual([413, 639, 640]);
    workspace.runtime.destroy();

    const tall = { width: 1604, height: 1400 };
    const low = workspaceRuntime(
      arrange(tall, [
        alone("left", "site", { height: 400 }),
        alone("bottom-left", "ai", { height: 400 }),
      ]),
      tall,
      flushFrames,
    );
    expect(dragged(low, "site", "top", -200)).toEqual([300, 900]);
    // 600 + 400 은 1100 에 들어가지만, 사이트는 자리 (150) 를 지키고 AI 가 346 을 받는다.
    low.apply({ kind: "window", width: 1604, height: 1100 });
    expect(edges(low, "site")).toEqual([150, 750]);
    expect(edges(low, "ai")).toEqual([754, 1100]);
    low.runtime.destroy();
  });

  // 판독 H1 — 눌린 이웃이 붙잡고 있는 묶음 (자리가 그대로인 조작) 도 자리를 남긴다.
  it.each([
    // 창 폭 · 코드 폭 · 작업 내역 폭 · 끄는 변 · 거리 · 결과
    [1344, 480, 320, "right", -40, [540, 980]],
    [1200, 480, 640, "left", 100, [332, 712]],
    [900, 480, 640, "left", 40, [272, 628]],
  ] as const)(
    "눌린 이웃에 막혀 선 · 중심에 선 묶음 (폭 %i): 잡은 변이 따라온다",
    (width, code, history, edge, dx, expected) => {
      const surface = { width, height: 848 };
      const workspace = workspaceRuntime(
        arrange(surface, [
          alone("top-left", "navigator", { width: 640 }),
          alone("top", "codeView", { width: code }),
          alone("top-right", "history", { width: history }),
        ]),
        surface,
        flushFrames,
      );
      workspace.apply({ kind: "resize", id: "codeView", edge, dx, dy: 0 });
      expect(boxOf(workspace, "codeView")).toEqual(expected);
      workspace.runtime.destroy();
    },
  );

  // 판독 H2 — 세 묶음이 선 줄: 자리를 지키는 묶음 아래는 남는 자리를 모두 받는다.
  // (사이트를 0 – 360 으로 줄여 둔 배치 — 이동값 −320.)
  it("세 묶음이 선 줄: 아래 묶음은 지킨 자리 아래를 모두 받고, 저장 높이는 그대로다", () => {
    const surface = { width: 1604, height: 1000 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-left", "navigator", { height: 320 }),
        {
          ...alone("left", "site", { height: 360 }),
          originOffset: { x: 0, y: -320 },
        },
        alone("bottom-left", "ai", { height: 500 }),
      ]),
      surface,
      flushFrames,
    );
    expect(edges(workspace, "navigator")).toEqual([0, 160]);
    expect(edges(workspace, "site")).toEqual([164, 524]);
    expect(edges(workspace, "ai")).toEqual([528, 1000]);
    workspace.runtime.destroy();
  });

  // H3 (사용자 결정 2026-12-25 「지킨 자리를 푼다」): 패널을 여는 열이 지킨 자리 위 · 아래에 제
  // 높이로 안 들어가면 그 자리를 푼다. 들어가면 그대로 지킨다.
  it.each([
    // 탐색기 · 컴포넌트 높이 · 연 뒤 두 높이 · 사이트 frame
    // (안 들어간다 — 320 + 520 > 396: 자리를 풀어 사이트가 비켜 선다.)
    [320, 520, [320, 520], [848, 1088]],
    // (들어간다 — 200 + 160 ≤ 396: 자리를 지킨다.)
    [200, 160, [200, 160], [400, 640]],
  ] as const)(
    "자리를 지키는 묶음 위에 패널 (%i · %i) 을 열면 누르지 않는다",
    (navigator, components, heights, site) => {
      const surface = { width: 1604, height: 1100 };
      const workspace = workspaceRuntime(
        arrange(
          surface,
          [
            {
              zone: "top-left",
              columns: [
                {
                  rows: [
                    { panelId: "navigator", height: navigator },
                    { panelId: "components", height: components },
                  ],
                },
              ],
            },
            alone("left", "site", { height: 300 }),
          ],
          ["components"],
        ),
        surface,
        flushFrames,
      );
      workspace.apply({
        kind: "resize",
        id: "site",
        edge: "bottom",
        dx: 0,
        dy: -60,
      });
      expect(edges(workspace, "site")).toEqual([400, 640]);
      workspace.apply({ kind: "toggle", id: "components" });
      const height = (id: PanelId) =>
        workspace.solved().frameGeometries.get(id)!.height;
      expect([height("navigator"), height("components")]).toEqual(heights);
      expect(edges(workspace, "site")).toEqual(site);
      workspace.runtime.destroy();
    },
  );

  it("자리를 지키는 묶음 아래에 패널을 열 때도 같다", () => {
    const surface = { width: 1604, height: 1100 };
    const workspace = workspaceRuntime(
      arrange(
        surface,
        [
          {
            zone: "bottom-left",
            columns: [
              {
                rows: [
                  { panelId: "navigator", height: 320 },
                  { panelId: "components", height: 520 },
                ],
              },
            ],
          },
          alone("left", "site", { height: 300 }),
        ],
        ["components"],
      ),
      surface,
      flushFrames,
    );
    workspace.apply({
      kind: "resize",
      id: "site",
      edge: "top",
      dx: 0,
      dy: 60,
    });
    expect(edges(workspace, "site")).toEqual([460, 700]);
    workspace.apply({ kind: "toggle", id: "components" });
    const height = (id: PanelId) =>
      workspace.solved().frameGeometries.get(id)!.height;
    expect([height("navigator"), height("components")]).toEqual([320, 520]);
    expect(edges(workspace, "site")).toEqual([12, 252]);
    workspace.runtime.destroy();
  });

  // 판독 (2026-12-25) — 자리는 풀어서 덜 눌릴 때만 푼다.
  const lineUp = (
    surface: { width: number; height: number },
    top: Parameters<typeof arrange>[1][number],
    site: number,
    hidden: PanelId[] = [],
  ) =>
    workspaceRuntime(
      arrange(surface, [top, alone("left", "site", { height: site })], hidden),
      surface,
      flushFrames,
    );
  const heightsOf = (
    workspace: ReturnType<typeof workspaceRuntime>,
    ids: PanelId[],
  ) => ids.map((id) => workspace.solved().frameGeometries.get(id)!.height);
  const column = (
    zone: "top-left" | "bottom-left",
    navigator: number,
    components: number,
  ) => ({
    zone,
    columns: [
      {
        rows: [
          { panelId: "navigator" as const, height: navigator },
          { panelId: "components" as const, height: components },
        ],
      },
    ],
  });

  it("딱 맞게 들어가면 (소수 거리) 자리를 지킨다", () => {
    const surface = { width: 1604, height: 1100 };
    const workspace = lineUp(
      surface,
      alone("bottom-left", "navigator", { height: 320 }),
      300,
    );
    const drag = (edge: "top" | "bottom", dy: number) =>
      workspace.apply({ kind: "resize", id: "site", edge, dx: 0, dy });
    drag("top", 22.96);
    drag("bottom", 500);
    const before = edges(workspace, "site");
    workspace.apply({ kind: "toggle", id: "navigator" });
    workspace.apply({ kind: "toggle", id: "navigator" });
    expect(edges(workspace, "site")).toEqual(before);
    workspace.runtime.destroy();
  });

  it("지키는 묶음을 다시 열거나 그 묶음 안에 열어 눌리면 자리를 푼다", () => {
    const surface = { width: 1604, height: 1100 };
    const reopened = lineUp(surface, column("top-left", 320, 520), 300, [
      "components",
    ]);
    reopened.apply({
      kind: "resize",
      id: "site",
      edge: "bottom",
      dx: 0,
      dy: -60,
    });
    reopened.apply({ kind: "toggle", id: "site" });
    reopened.apply({ kind: "toggle", id: "components" });
    reopened.apply({ kind: "toggle", id: "site" });
    expect(heightsOf(reopened, ["navigator", "components", "site"])).toEqual([
      320, 520, 240,
    ]);
    reopened.runtime.destroy();

    const inside = workspaceRuntime(
      arrange(
        surface,
        [
          alone("top-left", "navigator", { height: 320 }),
          {
            zone: "left",
            columns: [
              {
                rows: [
                  { panelId: "site", height: 300 },
                  { panelId: "components", height: 520 },
                ],
              },
            ],
          },
        ],
        ["components"],
      ),
      surface,
      flushFrames,
    );
    inside.apply({
      kind: "resize",
      id: "site",
      edge: "bottom",
      dx: 0,
      dy: -60,
    });
    inside.apply({ kind: "toggle", id: "components" });
    expect(heightsOf(inside, ["navigator"])).toEqual([320]);
    inside.runtime.destroy();
  });

  it("열기가 눌림을 늘리지 않으면, 전부터 눌린 이웃이 있어도 자리를 지킨다", () => {
    const surface = { width: 1604, height: 1200 };
    const workspace = workspaceRuntime(
      arrange(
        surface,
        [
          alone("top-left", "navigator", { height: 200 }),
          alone("left", "site", { height: 560 }),
          alone("bottom-left", "ai", { height: 500 }),
        ],
        ["navigator"],
      ),
      surface,
      flushFrames,
    );
    workspace.apply({
      kind: "resize",
      id: "site",
      edge: "top",
      dx: 0,
      dy: 200,
    });
    workspace.apply({ kind: "window", width: 1604, height: 1000 });
    const before = edges(workspace, "site");
    workspace.apply({ kind: "toggle", id: "navigator" });
    expect(edges(workspace, "site")).toEqual(before);
    expect(heightsOf(workspace, ["navigator"])).toEqual([200]);
    workspace.runtime.destroy();
  });

  it("옆 열에 서는 패널 때문에는 자리를 풀지 않는다", () => {
    const surface = { width: 1604, height: 1000 };
    const workspace = lineUp(surface, column("top-left", 500, 300), 300, [
      "components",
    ]);
    workspace.apply({
      kind: "resize",
      id: "site",
      edge: "bottom",
      dx: 0,
      dy: 190,
    });
    workspace.apply({
      kind: "resize",
      id: "site",
      edge: "top",
      dx: 0,
      dy: 250,
    });
    const before = edges(workspace, "site");
    workspace.apply({ kind: "toggle", id: "components" });
    expect(edges(workspace, "site")).toEqual(before);
    workspace.runtime.destroy();
  });

  it("눌린 아래 이웃: 가운데 zone 묶음의 윗변을 내리면 윗변이 내려오고 아랫변은 그대로다", () => {
    const surface = { width: 1604, height: 1000 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("left", "site", { height: 560 }),
        alone("bottom-left", "ai", { height: 500 }),
      ]),
      surface,
      flushFrames,
    );
    expect(edges(workspace, "site")).toEqual([0, 560]);
    expect(dragged(workspace, "site", "top", 60)).toEqual([60, 560]);
    expect(edges(workspace, "ai")).toEqual([564, 1000]);
    expect(dragged(workspace, "site", "top", 200)).toEqual([260, 560]);
    expect(edges(workspace, "ai")).toEqual([564, 1000]);
    workspace.apply({ kind: "toggle", id: "site" });
    expect(edges(workspace, "ai")).toEqual([500, 1000]);
    workspace.runtime.destroy();
  });

  it("끌어 놓은 자리가 마침 중심이어도 그 자리를 지킨다", () => {
    const surface = { width: 1604, height: 1388 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        {
          zone: "top-right",
          columns: [{ rows: ["properties", "history"] }],
        },
        // 위 묶음을 누르고 자리를 지키는 묶음 (334 – 1034).
        {
          ...alone("right", "site", { height: 700 }),
          originOffset: { x: 0, y: -10 },
        },
      ]),
      surface,
      flushFrames,
    );
    const [top, bottom] = edges(workspace, "site") as [number, number];
    // 윗변을 중심 ((1388 − 높이) / 2) 까지 내린다 — 이동값이 정확히 0 이 되는 거리.
    const toCenter = 1388 - bottom - top;
    expect(toCenter).toBeGreaterThan(0);
    expect(dragged(workspace, "site", "top", toCenter)).toEqual([
      top + toCenter,
      bottom,
    ]);
    workspace.runtime.destroy();
  });

  it("자리를 지키는 묶음: 창 폭 · 높이를 훑어도 frame 이 끊기지 않는다", () => {
    const surface = { width: 1604, height: 848 };
    const workspace = workspaceRuntime(
      arrange(surface, [
        alone("top-left", "navigator", { width: 640 }),
        alone("top", "codeView", { width: 640 }),
        alone("top-right", "history", { width: 640 }),
      ]),
      surface,
      flushFrames,
    );
    workspace.apply({
      kind: "resize",
      id: "codeView",
      edge: "right",
      dx: -130,
      dy: 0,
    });
    let last: number[] | null = null;
    const jumps: unknown[] = [];
    for (let width = 2400; width >= 900; width -= 1) {
      workspace.apply({ kind: "window", width, height: 848 });
      const now = ["navigator", "codeView", "history"].flatMap((id) =>
        boxOf(workspace, id as PanelId),
      );
      // (창이 1 좁아질 때 어느 변도 3 넘게 뛰지 않는다 — 오른쪽 묶음은 창을 따라 1.)
      if (last && now.some((edge, i) => Math.abs(edge - last![i]!) > 3))
        jumps.push([width, last, now]);
      last = now;
    }
    expect(jumps.slice(0, 5)).toEqual([]);
    workspace.runtime.destroy();
  });

  it("무작위 조작열 — 바깥 변을 끌면 반대 변은 그대로이고, 여러 거리로 끌 때 크기는 한 방향으로만 변하며 알린 범위 안이다", () => {
    const counts = { outer: 0, sweeps: 0, recolumned: 0, regained: 0 };
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const { rng, workspace } = begin(seed);
      const { runtime } = workspace;
      for (let at = 0; at < STEPS; at += 1) {
        const visible = [...workspace.solved().frameGeometries.keys()];
        workspace.apply(randomOperation(rng, visible, workspace.handles()));
        const surface = workspace.surface();
        const again = normalizePanelWorkspaceLayoutV4(
          runtime.getLayout(),
          registeredPanels(surface),
          surface,
        );
        expect([seed, at, again.ok && again.value]).toEqual([
          seed,
          at,
          runtime.getLayout(),
        ]);
        const handles = workspace.handles();
        if (handles.length === 0) continue;
        const [panelId, edge] = rng.pick(handles);
        const before = workspace.solved();
        const frame = before.frameGeometries.get(panelId)!;
        const cluster = before.clusterGeometries.get(frame.clusterId)!;
        const widthwise = edge === "left" || edge === "right";
        const sizeOf = () => {
          const now = workspace.solved().frameGeometries.get(panelId)!;
          return widthwise ? now.width : now.height;
        };
        const range = runtime.boundaryRange(panelId, edge)!;
        // (l) 같은 경계를 여러 거리로: 커지는 쪽으로 갈수록 크기가 줄지 않고, 알린 범위 안.
        runtime.beginInteraction();
        const grows = edge === "right" || edge === "bottom" ? 1 : -1;
        const sizes = [-320, -160, -60, -10, 0, 10, 60, 160, 320].map(
          (toward) => {
            runtime.resizePanelFromReference(
              panelId,
              edge,
              widthwise ? toward * grows : 0,
              widthwise ? 0 : toward * grows,
            );
            return sizeOf();
          },
        );
        runtime.cancelInteraction();
        flushFrames();
        counts.sweeps += 1;
        expect([
          seed,
          at,
          panelId,
          edge,
          sizes,
          sizes.every(
            (size, index) =>
              (index === 0 || size >= sizes[index - 1]! - EPSILON) &&
              size >= range.min - EPSILON &&
              size <= range.max + EPSILON,
          ),
        ]).toEqual([seed, at, panelId, edge, sizes, true]);
        // (k) 묶음의 바깥 변 (세로): 반대 변은 그대로다.
        const outer = runtime.coordinator
          .getSnapshot()
          .frameGeometries.get(panelId)
          ?.resizeEdges.includes(edge);
        if (!outer || widthwise) continue;
        const toward = rng.pick([-140, -40, 40, 140]);
        const columnsOf = () =>
          JSON.stringify(
            runtime
              .getLayout()
              .clusters.find(({ id }) => id === frame.clusterId)
              ?.columns.map((column) => column.rows.map((row) => row.panelId)),
          );
        const columnsBefore = columnsOf();
        workspace.apply({
          kind: "resize",
          id: panelId,
          edge,
          dx: 0,
          dy: toward,
        });
        // (A panel made smaller may give one that stood beside room in its own column again,
        //  and one made higher send it there: the columns are other ones then — not judged.)
        if (columnsOf() !== columnsBefore) {
          counts.recolumned += 1;
          continue;
        }
        const solvedAfter = workspace.solved();
        const after = solvedAfter.clusterGeometries.get(frame.clusterId);
        if (!after) continue;
        // (A cluster on the line that was squeezed has its own height again where this one
        //  gives room — it stands at its zone's edge, and the one in the middle makes way:
        //  the window fitting what is arranged. Judged where no other on the line changed.)
        const regained = [...solvedAfter.clusterGeometries.values()].some(
          (other) =>
            other.clusterId !== frame.clusterId &&
            lineOf(other.placementZone) === lineOf(cluster.placementZone) &&
            Math.abs(
              other.height -
                (before.clusterGeometries.get(other.clusterId)?.height ??
                  other.height),
            ) > EPSILON,
        );
        if (regained) {
          counts.regained += 1;
          continue;
        }
        counts.outer += 1;
        const [fixedBefore, fixedAfter, movedBefore, movedAfter] =
          edge === "bottom"
            ? [
                cluster.y,
                after.y,
                cluster.y + cluster.height,
                after.y + after.height,
              ]
            : [
                cluster.y + cluster.height,
                after.y + after.height,
                cluster.y,
                after.y,
              ];
        const moved = movedAfter - movedBefore;
        expect([
          seed,
          at,
          panelId,
          edge,
          toward,
          Math.abs(fixedAfter - fixedBefore) <= EPSILON,
          // (The edge goes the pointer's way, no farther than it.)
          moved === 0 ||
            (Math.sign(moved) === Math.sign(toward) &&
              Math.abs(moved) <= Math.abs(toward) + EPSILON),
        ]).toEqual([seed, at, panelId, edge, toward, true, true]);
        // The panel's own edge across stays too (a column lower than the one beside it: its
        // top is the cluster's, and had a handle that moved its bottom).
        const panelAfter = solvedAfter.frameGeometries.get(panelId)!;
        expect([
          seed,
          at,
          panelId,
          edge,
          toward,
          edge === "bottom"
            ? Math.abs(panelAfter.y - frame.y) <= EPSILON
            : Math.abs(
                panelAfter.y + panelAfter.height - (frame.y + frame.height),
              ) <= EPSILON,
        ]).toEqual([seed, at, panelId, edge, toward, true]);
      }
      runtime.destroy();
    }
    expect(counts.sweeps).toBeGreaterThan(SEEDS * 3);
    expect(counts.outer).toBeGreaterThan(SEEDS / 2);
  });
});

describe("ADR-354 — 위쪽 묶음에 남은 이동값", () => {
  // 위 zone 묶음은 이동값과 관계없이 줄의 위 끝에 선다 — 늘릴 수 있는 높이도 줄이지 않는다.
  it("저장한 y 이동값이 있어도 경계는 같은 만큼 내려간다", () => {
    const surface = { width: 1824, height: 1028 };
    const grown = (originOffset?: { x: number; y: number }) => {
      const result = resizePanelWorkspaceBoundaryV4(
        arrange(surface, [
          {
            zone: "top-left",
            columns: [{ rows: ["navigator", "components"] }],
            ...(originOffset ? { originOffset } : {}),
          },
        ]),
        registeredPanels(surface),
        "navigator",
        "bottom",
        0,
        900,
        surface,
      );
      if (!result.ok) throw new Error(result.error);
      return result.value.layout.clusters[0]!.columns[0]!.rows.map(
        (row) => row.height,
      );
    };
    expect(grown({ x: 0, y: 300 })).toEqual(grown());
  });
});

/**
 * 닫힌 패널이 다시 열릴 때 (2026-12-26) — 자리 없이 연 표시 (`overflows`) 는 묶음의 한 배치
 * 열에만 있다. 두 열에 있으면 서로 상대 열에 서고, 어느 쪽이 서는지는 창 높이를 따른다.
 */
describe("ADR-354 — 닫힌 패널이 다시 열릴 때", () => {
  const opened = (
    surface: { width: number; height: number },
    operations: readonly WorkspaceOperation[],
    start?: PanelWorkspaceLayoutV4,
  ) => {
    const initial =
      start ??
      (() => {
        const created = createDefaultPanelWorkspaceLayoutV4(
          registeredPanels(surface),
          surface,
          {},
          { fit: false },
        );
        if (!created.ok) throw new Error(created.error);
        return created.value;
      })();
    const workspace = workspaceRuntime(initial, surface, flushFrames);
    for (const operation of operations) workspace.apply(operation);
    return workspace;
  };
  const toggle = (id: PanelId): WorkspaceOperation => ({ kind: "toggle", id });
  /** The columns on the screen: each its panels and their heights. */
  const columns = (workspace: ReturnType<typeof workspaceRuntime>) => {
    const shown = workspace.runtime.getLayout();
    return shown.clusters.flatMap((cluster) =>
      cluster.columns.flatMap((column) => {
        const rows = column.rows.filter(
          (row) => shown.visibility[row.panelId] === true,
        );
        return rows.length > 0
          ? [rows.map((row) => `${row.panelId} ${row.height}`)]
          : [];
      }),
    );
  };
  const panelsByColumn = (workspace: ReturnType<typeof workspaceRuntime>) =>
    columns(workspace).map((rows) => rows.map((row) => row.split(" ")[0]));

  it("빈 배치 열의 주인이 돌아오면, 그 열에 와 있던 옆 열의 패널은 제 열로 돌아간다", () => {
    // 사이트의 열이 비자 (닫음) 옆 열의 데이터가 그 자리에 섰다. 사이트가 돌아오면 — 전에는
    // [사이트 476, 데이터 320] | [탐색기 320]: 둘이 눌리고 옆 열은 480 이 비었다.
    const workspace = opened({ width: 1372, height: 800 }, [
      toggle("components"),
      toggle("site"),
      { kind: "edge", id: "site", target: "components", edge: "left" },
      toggle("datatable"),
      toggle("site"),
      toggle("navigator"),
      toggle("components"),
    ]);
    expect(columns(workspace)).toEqual([["datatable 520"], ["navigator 320"]]);
    workspace.apply(toggle("site"));
    expect(columns(workspace)).toEqual([
      ["site 560"],
      ["navigator 320", "datatable 476"],
    ]);
    workspace.runtime.destroy();
  });

  it("옆 열에서 온 패널과 함께 덜 눌리면 그대로 둔다", () => {
    // 데이터 (오른쪽 열) 는 탐색기가 닫힌 왼쪽 열에 섰다. 설정을 왼쪽 열에 열어도 둘은 들어간다.
    const surface = { width: 1372, height: 1000 };
    const workspace = opened(
      surface,
      [toggle("navigator")],
      arrange(
        surface,
        [
          {
            zone: "top-left",
            columns: [
              { rows: ["navigator", { panelId: "settings", height: 300 }] },
              { rows: ["components", "datatable"] },
            ],
          },
        ],
        ["settings"],
      ),
    );
    expect(columns(workspace)).toEqual([["datatable 520"], ["components 520"]]);
    workspace.apply(toggle("settings"));
    expect(columns(workspace)).toEqual([
      ["settings 300", "datatable 520"],
      ["components 520"],
    ]);
    workspace.runtime.destroy();
  });

  it("숨은 패널에 남은 표시는, 다른 열의 패널이 빈 자리를 채울 때 지운다 — 창 높이에 좌우가 바뀌지 않는다", () => {
    // 테마는 옆에 서 있다가 (표시) 닫혔다. 설정을 닫아 데이터가 왼쪽 열의 빈 자리로 간 뒤 테마를
    // 열면 — 전에는 두 열에 표시가 하나씩 남아, 800 에서 [탐색기, 데이터] | [컴포넌트, 테마],
    // 900 에서 [탐색기, 테마, 데이터] | [컴포넌트], 1100 에서 [탐색기, 테마] | [컴포넌트, 데이터].
    const surface = { width: 1700, height: 900 };
    const all: PanelId[] = [
      "navigator",
      "settings",
      "site",
      "theme",
      "components",
      "datatable",
    ];
    const workspace = opened(
      surface,
      [
        toggle("settings"),
        toggle("theme"),
        toggle("navigator"),
        toggle("theme"),
        toggle("components"),
        toggle("datatable"),
        toggle("settings"),
      ],
      arrange(
        surface,
        [
          {
            zone: "top-left",
            columns: [
              { rows: ["navigator", "settings", "site", "theme"] },
              { rows: ["components", "datatable"] },
            ],
          },
        ],
        all,
      ),
    );
    expect(columns(workspace)).toEqual([
      ["navigator 320", "datatable 520"],
      ["components 520"],
    ]);
    workspace.apply(toggle("theme"));
    for (const height of [600, 700, 800, 900, 1000, 1100, 1400]) {
      workspace.apply({ kind: "window", width: 1700, height });
      expect([height, panelsByColumn(workspace)]).toEqual([
        height,
        [
          ["navigator", "theme"],
          ["components", "datatable"],
        ],
      ]);
    }
    workspace.runtime.destroy();
  });

  it("다른 zone 의 묶음에 남은 닫힌 패널도 자리가 없으면 옆 열에 선다", () => {
    // 닫힌 사이트가 있는 아래 zone 에 컴포넌트를 놓고 사이트를 연다. 전에는 rail 의 기본 zone
    // 에서만 옆 열에 섰고, 여기서는 [컴포넌트 520, 사이트 276] 한 열이었다.
    for (const zone of ["bottom-left", "left"] as const) {
      const workspace = opened({ width: 1604, height: 800 }, [
        toggle("site"),
        { kind: "zone", id: "site", zone },
        toggle("site"),
        toggle("components"),
        { kind: "zone", id: "components", zone },
        toggle("site"),
      ]);
      expect([zone, columns(workspace)]).toEqual([
        zone,
        [["components 520"], ["site 560"]],
      ]);
      workspace.runtime.destroy();
    }
  });

  it("닫았다 바로 다시 열면 닫기 전 그대로다 — 덜 눌리는 배치가 따로 있어도", () => {
    // 속성의 열에 옆 열의 데이터가 와 있다. 데이터를 제 열로 돌려보내면 눌림 합은 20 줄지만
    // (196 → 176) 데이터가 열을 옮기고 멀쩡하던 설정이 500 → 324 로 눌린다.
    const workspace = opened({ width: 1184, height: 848 }, [
      toggle("settings"),
      toggle("properties"),
      { kind: "edge", id: "properties", target: "settings", edge: "right" },
      toggle("components"),
      toggle("datatable"),
      toggle("components"),
    ]);
    const before = columns(workspace);
    expect(before).toEqual([
      ["settings 500"],
      ["properties 520", "datatable 324"],
    ]);
    workspace.apply(toggle("properties"));
    workspace.apply(toggle("properties"));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it("자리 없이 연 표시가 남은 패널도 닫았다 바로 열면 닫기 전 그대로다", () => {
    // 테마 (표시 있음) 는 제 배치 열에 혼자 서고, 그 열에 옆 열의 설정이 와 있다. 설정을 제 열로
    // 돌려보내면 [탐색기 320, 설정 352, 데이터 320] | [테마 520] — 눌림 합 24 → 348.
    const workspace = opened({ width: 1604, height: 1000 }, [
      toggle("datatable"),
      toggle("settings"),
      toggle("theme"),
      toggle("navigator"),
      toggle("site"),
      toggle("site"),
      toggle("datatable"),
      { kind: "edge", id: "settings", target: "navigator", edge: "bottom" },
      toggle("datatable"),
    ]);
    const before = columns(workspace);
    expect(before).toEqual([
      ["navigator 320", "datatable 520"],
      ["theme 520", "settings 476"],
    ]);
    workspace.apply(toggle("theme"));
    workspace.apply(toggle("theme"));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it("패널을 열었다 바로 닫으면, 열 때 제 열로 돌아간 패널이 다시 그 자리에 선다", () => {
    // 사이트는 코드 보기가 닫힌 열에 서 있다. 코드 보기를 열면 사이트가 제 열 (데이터 아래) 로
    // 돌아간다. 닫으면 — 전에는 [데이터 520, 사이트 476] 한 열에 눌린 채 옆 열이 비었다.
    const surface = { width: 1824, height: 1000 };
    const workspace = opened(surface, [
      toggle("codeView"),
      toggle("datatable"),
      { kind: "edge", id: "codeView", target: "datatable", edge: "left" },
      toggle("components"),
      toggle("site"),
      toggle("codeView"),
      toggle("components"),
    ]);
    const before = columns(workspace);
    expect(before).toEqual([["site 560"], ["datatable 520"]]);
    for (const round of [1, 2]) {
      workspace.apply(toggle("codeView"));
      expect([round, columns(workspace)]).toEqual([
        round,
        [["codeView 600"], ["datatable 520", "site 476"]],
      ]);
      workspace.apply(toggle("codeView"));
      expect([round, columns(workspace)]).toEqual([round, before]);
    }
    // 저장했다 다시 읽은 뒤 닫아도 같다 (돌려보낸 패널의 기록 `sentBack` 이 저장본에 남는다).
    workspace.apply(toggle("codeView"));
    const loaded = opened(
      surface,
      [toggle("codeView")],
      JSON.parse(JSON.stringify(workspace.arrangement())),
    );
    expect(columns(loaded)).toEqual(before);
    loaded.runtime.destroy();
    workspace.runtime.destroy();
  });

  it("닫아 둔 사이 다른 패널을 열었다 닫아도 닫은 자리에 다시 열린다 — 옆 열에 서 있던 패널만 남아 있어도", () => {
    // 컴포넌트를 닫으면 탐색기 (자리 없이 열려 옆 열에 선 패널) 만 남는다. 데이터를 열면 탐색기가
    // 열의 주인이 되고, 데이터를 닫으면 — 전에는 주인으로 남아 다시 연 컴포넌트가 오른쪽에 섰다:
    // [탐색기 320] | [컴포넌트 520].
    const surface = { width: 1604, height: 800 };
    const workspace = opened(surface, [
      toggle("components"),
      toggle("navigator"),
    ]);
    const before = columns(workspace);
    expect(before).toEqual([["components 520"], ["navigator 320"]]);
    workspace.apply(toggle("components"));
    for (const round of [1, 2]) {
      workspace.apply(toggle("datatable"));
      expect([round, columns(workspace)]).toEqual([
        round,
        [["navigator 320"], ["datatable 520"]],
      ]);
      workspace.apply(toggle("datatable"));
    }
    // 저장했다 다시 읽은 뒤 열어도 같다.
    const loaded = opened(
      surface,
      [toggle("components")],
      JSON.parse(JSON.stringify(workspace.arrangement())),
    );
    expect(columns(loaded)).toEqual(before);
    loaded.runtime.destroy();
    workspace.apply(toggle("components"));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it("둘을 열어 연 순서대로 닫아도, 그 전에 닫은 패널은 닫은 자리에 열린다", () => {
    // 데이터를 닫을 때 그 위에 연 테마가 되돌릴 것을 넘겨받고, 테마를 닫으면 탐색기의 표시와
    // 컴포넌트의 닫은 자리가 돌아온다. 전에는 탐색기가 열의 주인으로 남아 좌우가 바뀌었다.
    const workspace = opened(
      { width: 1604, height: 800 },
      [
        "components",
        "navigator",
        "components",
        "datatable",
        "theme",
        "datatable",
        "theme",
        "components",
      ].map((id) => toggle(id as PanelId)),
    );
    expect(columns(workspace)).toEqual([["components 520"], ["navigator 320"]]);
    workspace.runtime.destroy();
  });

  it("둘을 닫고 닫은 순서대로 열면 처음 화면이다 — 채우느라 옮긴 패널이 돌아오면 닫은 자리도 따라온다", () => {
    // 데이터를 닫으면 사이트가 빈 열을 채운다. 그 뒤에 닫은 설정의 자리는 「사이트가 옆에 선」
    // 자리인데, 데이터를 다시 열면 사이트가 돌아온다. 자리가 따라오지 않으면 설정이 데이터
    // 아래에 선다: [사이트 560] | [데이터 520, 설정 376].
    const workspace = opened({ width: 1824, height: 900 }, [
      toggle("site"),
      toggle("datatable"),
      toggle("settings"),
      { kind: "edge", id: "settings", target: "site", edge: "top" },
    ]);
    const before = columns(workspace);
    expect(before).toEqual([["settings 500", "site 396"], ["datatable 520"]]);
    for (const id of ["datatable", "settings", "datatable", "settings"])
      workspace.apply(toggle(id as PanelId));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it("둘을 모두 닫고 닫은 순서대로 열면 처음 화면이다 — 옆 열에 섰던 패널이 먼저 돌아와도", () => {
    // 설정은 탐색기 옆 열에 섰다. 설정을 닫고 탐색기를 닫은 뒤 설정부터 열면 설정이 혼자 선다.
    // 탐색기를 닫은 자리는 설정이 옆 열에 선 자리다 — 아니면 [설정 500] | [탐색기 320].
    const workspace = opened({ width: 1824, height: 668 }, [
      toggle("navigator"),
      toggle("settings"),
    ]);
    const before = columns(workspace);
    expect(before).toEqual([["navigator 320"], ["settings 500"]]);
    for (const id of ["settings", "navigator", "settings", "navigator"])
      workspace.apply(toggle(id as PanelId));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it.each([
    {
      name: "표시가 되돌아온 뒤 그 패널을 닫고 연 패널",
      steps:
        "components navigator components settings navigator settings components navigator",
      stands: [["components 520"], ["navigator 320"]],
    },
    {
      name: "같은 패널을 두 번 연 뒤 다른 패널과 연 순서대로 닫은 경우",
      steps:
        "components navigator components datatable datatable datatable theme datatable theme components",
      stands: [["components 520"], ["navigator 320"]],
    },
    {
      name: "열의 주인이 될 패널이 숨은 사이 다른 패널을 다시 연 경우",
      steps:
        "site navigator site components components navigator components navigator components site",
      stands: [["navigator 320"], ["site 560"]],
    },
    {
      name: "다른 패널을 다시 열었다 닫아도 숨은 패널의 표시가 남는 경우",
      steps:
        "datatable theme datatable site site theme datatable datatable site site datatable theme",
      stands: [["datatable 520"], ["theme 520"]],
    },
    {
      name: "다른 패널을 다시 열었다 닫는 동안 숨어 있던 패널",
      steps:
        "navigator components theme components theme components components theme",
      stands: [["navigator 320"], ["theme 520"]],
    },
    {
      name: "숨은 사이 열의 주인이 된 패널이 옆 열에 섰던 자리",
      steps:
        "site theme site components components navigator navigator theme site site components theme components site",
      stands: [["theme 520"], ["site 560"]],
    },
  ])(
    "엇갈려 여닫아도 한 열에 눌리면서 옆 열이 비지 않는다 — $name",
    ({ steps, stands }) => {
      const workspace = opened(
        { width: 1604, height: 800 },
        steps.split(" ").map((id) => toggle(id as PanelId)),
      );
      expect(columns(workspace)).toEqual(stands);
      workspace.runtime.destroy();
    },
  );

  it("다시 연 패널이 보이는 사이 열었다 닫은 패널은, 그 패널을 닫아도 옛 표시가 돌아오지 않는다", () => {
    // 이벤트를 다시 열 때 숨은 사이트의 표시가 지워진다. 그 뒤 사이트를 열어 제 열에 세웠다.
    const workspace = opened({ width: 1604, height: 848 }, [
      toggle("events"),
      toggle("theme"),
      { kind: "edge", id: "events", target: "theme", edge: "left" },
      ...(
        [
          "history",
          "site",
          "events",
          "navigator",
          "datatable",
          "datatable",
          "site",
          "events",
          "ai",
          "site",
        ] as const
      ).map(toggle),
    ]);
    const before = columns(workspace);
    expect(before.slice(0, 2)).toEqual([
      ["events 520"],
      ["navigator 320", "theme 360", "site 160"],
    ]);
    for (const id of ["site", "events", "events", "site"])
      workspace.apply(toggle(id as PanelId));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it("연 패널을 닫았다 다시 열어도, 함께 서 있다가 닫힌 패널은 닫은 자리에 열린다", () => {
    // 속성을 닫으면 이벤트가 (속성을 열기 전처럼) 옆 열로 간다. 그 뒤 작업 내역을 닫고 속성 ·
    // 작업 내역 순서로 연다. 작업 내역의 자리를 버리면 이벤트 아래에 선다.
    const workspace = opened({ width: 1184, height: 848 }, [
      ...(
        [
          "codeView",
          "events",
          "theme",
          "history",
          "theme",
          "codeView",
          "properties",
        ] as const
      ).map(toggle),
    ]);
    const before = columns(workspace);
    expect(before).toEqual([["properties 520", "history 324"], ["events 520"]]);
    for (const id of ["properties", "history", "properties", "history"])
      workspace.apply(toggle(id as PanelId));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
  });

  it("끌어다 놓은 뒤에는 닫기가 열기 전의 표시를 되돌리지 않는다", () => {
    const workspace = opened({ width: 1604, height: 800 }, [
      toggle("components"),
      toggle("navigator"),
      toggle("components"),
      toggle("datatable"),
      { kind: "edge", id: "navigator", target: "datatable", edge: "right" },
      toggle("datatable"),
    ]);
    const rows = workspace
      .arrangement()
      .clusters.flatMap((cluster) =>
        cluster.columns.flatMap((column) => column.rows),
      );
    expect(
      rows.find((row) => row.panelId === "navigator")?.overflows,
    ).toBeUndefined();
    workspace.runtime.destroy();
  });

  it("표시가 남는 열기가 숨은 패널의 닫은 자리를 미리 지우지 않는다 — 닫았다가 다시 열린다", () => {
    // 데이터를 닫은 자리를 설정이 채웠다. 컴포넌트를 열었다 닫는 동안 (자리 없이 열려 표시가
    // 남는다) 숨은 데이터의 닫은 자리를 지우면, 다시 연 데이터가 설정과 한 열에 선다:
    // [속성 520] | [데이터 520, 설정 376].
    const filled = opened({ width: 1824, height: 900 }, [
      toggle("settings"),
      toggle("datatable"),
      toggle("properties"),
      { kind: "edge", id: "properties", target: "settings", edge: "top" },
      toggle("theme"),
      toggle("theme"),
    ]);
    const before = columns(filled);
    expect(before).toEqual([
      ["properties 520", "settings 376"],
      ["datatable 520"],
    ]);
    for (const id of ["datatable", "components", "components", "datatable"])
      filled.apply(toggle(id as PanelId));
    expect(columns(filled)).toEqual(before);
    filled.runtime.destroy();

    // 둘을 닫고 닫은 순서대로 연다. 전에는 [AI 472, 설정 160, 작업 내역 160] | [이벤트 520].
    const two = opened({ width: 1824, height: 800 }, [
      toggle("events"),
      toggle("ai"),
      toggle("settings"),
      { kind: "edge", id: "settings", target: "events", edge: "bottom" },
      toggle("history"),
    ]);
    const stood = columns(two);
    expect(stood).toEqual([
      ["ai 500", "history 296"],
      ["events 520", "settings 276"],
    ]);
    for (const id of ["history", "ai", "history", "ai"])
      two.apply(toggle(id as PanelId));
    expect(columns(two)).toEqual(stood);
    two.runtime.destroy();
  });

  it("표시가 남은 패널이 제 열에 혼자 설 때는 덜 눌리는 쪽으로 연다", () => {
    // 이벤트 (표시 있음) 의 배치 열에는 다른 패널이 없어, 열어도 옆 열로 가지 않는다 — 두 열이
    // 서로의 열로 패널을 보내는 경우가 아니다. 그 열에 와 있던 코드 보기를 제 열로 돌려보내면
    // [이벤트 520] | [AI 500, 기록 232, 코드 보기 160]: 눌림 합 278 → 658. (이벤트를 닫은 뒤
    // 컴포넌트가 닫혀, 닫을 때 그대로는 아니다.)
    const surface = { width: 1184, height: 900 };
    const workspace = opened(
      surface,
      [toggle("events")],
      arrange(
        surface,
        [
          {
            zone: "top-right",
            columns: [
              {
                width: 320,
                rows: [
                  {
                    panelId: "events",
                    height: 520,
                    overflows: 1,
                    closedHere: {
                      width: 320,
                      with: [],
                      shown: ["ai", "components", "history", "codeView"],
                    },
                  },
                ],
              },
              {
                width: 320,
                rows: [
                  "ai",
                  "components",
                  "history",
                  { panelId: "codeView", height: 600, overflows: 2 },
                ],
              },
            ],
          },
        ],
        ["events", "components"],
      ),
    );
    expect(columns(workspace)).toEqual([
      ["events 520", "codeView 376"],
      ["ai 500", "history 396"],
    ]);
    workspace.runtime.destroy();
  });

  // 2026-12-26 — 끌어 놓아 한 열에 눌려 있던 패널이, 다른 패널을 옆에 열었다 닫으면 그 빈 자리로
  // 옮겨 갔다. 열기 전부터 눌려 있었으면 (`sentBack.short`) 닫아도 그대로다.
  describe("열기 전부터 눌려 있던 패널 옆에 열었다 닫기", () => {
    const surface = { width: 1604, height: 848 };
    /** 컴포넌트 (520) 아래에 설정 (500) 을 놓은 한 열 — 848 에 둘이 들어가지 않는다. */
    const squeezed = (hidden: PanelId[] = ["navigator"]) =>
      arrange(
        surface,
        [
          {
            zone: "top-left",
            columns: [
              { width: 228, rows: ["components", "settings", ...hidden] },
            ],
          },
        ],
        hidden,
      );
    const stood = [["components 520", "settings 324"]];

    it("연 패널을 닫으면 열기 전 그대로다 — 저장했다 다시 읽어도, 몇 번을 여닫아도", () => {
      let layout = squeezed();
      for (let time = 0; time < 3; time += 1) {
        const open = opened(surface, [toggle("navigator")], layout);
        expect(columns(open)).toEqual([...stood, ["navigator 320"]]);
        const saved = JSON.parse(
          JSON.stringify(open.arrangement()),
        ) as PanelWorkspaceLayoutV4;
        open.runtime.destroy();
        const closed = opened(surface, [toggle("navigator")], saved);
        expect(columns(closed)).toEqual(stood);
        layout = structuredClone(closed.arrangement());
        closed.runtime.destroy();
      }
    });

    it.each([
      ["navigator datatable", "navigator datatable"],
      ["navigator datatable", "datatable navigator"],
      ["navigator datatable theme", "navigator datatable theme"],
      ["navigator datatable theme", "datatable navigator theme"],
      ["navigator datatable theme", "navigator theme datatable"],
    ])("%s 을 열고 %s 순서로 닫아도 처음 그대로다", (open, close) => {
      const workspace = opened(
        surface,
        `${open} ${close}`.split(" ").map((id) => toggle(id as PanelId)),
        squeezed(["navigator", "datatable", "theme"]),
      );
      expect(columns(workspace)).toEqual(stood);
      workspace.runtime.destroy();
    });

    it("먼저 닫아 빈 자리를 채운 패널도, 뒤에 연 패널까지 닫으면 제 열로 돌아온다", () => {
      // 이벤트 (표시 없음) 는 코드 보기를 닫을 때 옆 열로 간다. 전에는 AI 까지 닫아도 거기 남았다.
      const workspace = opened(
        { width: 1604, height: 1000 },
        "events history properties codeView ai codeView ai"
          .split(" ")
          .map((id) => toggle(id as PanelId)),
      );
      const plain = opened(
        { width: 1604, height: 1000 },
        "events history properties"
          .split(" ")
          .map((id) => toggle(id as PanelId)),
      );
      expect(columns(workspace)).toEqual(columns(plain));
      workspace.runtime.destroy();
      plain.runtime.destroy();
    });

    // 기록을 넘기는 동안 섞이면 안 되는 것 — 닫는 패널 자신의 표시, 먼저 열려 있던 패널의 기록,
    // 뒤에 연 패널이 함께 보일 때의 비교 (무작위 대조에서 하나씩 나온 배치다).
    it.each([
      {
        name: "자신의 표시",
        surface: { width: 1344, height: 848 },
        before: "components history datatable ai events site",
        steps: "datatable site datatable site",
      },
      {
        name: "먼저 열려 있던 패널",
        surface: { width: 1344, height: 1000 },
        before:
          "ai ai components events history events history>components.left datatable history navigator theme datatable",
        steps: "history site datatable history datatable site",
      },
      {
        name: "뒤에 연 패널이 보임",
        surface: { width: 1344, height: 1028 },
        before:
          "theme components events theme events>components.top datatable site history navigator",
        steps: "datatable site site datatable",
      },
      {
        name: "닫으며 옮긴 것은 뒤에 연 패널에 한 번만",
        surface: { width: 1824, height: 1000 },
        before: "properties history ai theme datatable theme codeView",
        steps: "properties codeView codeView properties",
      },
    ])("여닫은 뒤 처음 그대로다 — $name", ({ surface, before, steps }) => {
      const operations = (text: string) =>
        text.split(" ").map((step) => {
          const drop = /^(\w+)>(\w+)\.(\w+)$/.exec(step);
          return drop
            ? {
                kind: "edge" as const,
                id: drop[1] as PanelId,
                target: drop[2] as PanelId,
                edge: drop[3] as "left" | "top",
              }
            : toggle(step as PanelId);
        });
      const plain = opened(surface, operations(before));
      const workspace = opened(surface, operations(`${before} ${steps}`));
      expect(columns(workspace)).toEqual(columns(plain));
      plain.runtime.destroy();
      workspace.runtime.destroy();
    });

    // 먼저 열려 있던 패널이 사이에 닫히면, 그 자리는 뒤에 연 패널이 막고 있다. 뒤 패널까지 닫으면
    // 그 자리를 채운다 — 뒤 패널을 열지 않았을 때와 같다 (판독 재현 넷).
    it.each([
      [1604, 848, "settings site datatable", "components", "site"],
      [1604, 800, "components theme settings", "navigator", "theme"],
      [1604, 668, "theme site navigator", "settings", "site"],
      [1184, 640, "settings site datatable", "navigator", "site"],
    ] as const)(
      "%i×%i %s — %s 를 연 사이 %s 를 닫으면, 마지막에 그 자리를 채운다",
      (width, height, before, later, closed) => {
        const steps = (text: string) =>
          text.split(" ").map((id) => toggle(id as PanelId));
        const plain = opened({ width, height }, steps(`${before} ${closed}`));
        const workspace = opened(
          { width, height },
          steps(`${before} ${later} ${closed} ${later}`),
        );
        expect(columns(workspace)).toHaveLength(2);
        expect(columns(workspace)).toEqual(columns(plain));
        plain.runtime.destroy();
        workspace.runtime.destroy();
      },
    );

    it("연 사이에 창이 낮아져 더 눌렸으면, 닫을 때 빈 자리로 옮겨 간다", () => {
      const workspace = opened(
        surface,
        [
          toggle("navigator"),
          { kind: "window", width: 1604, height: 668 },
          toggle("navigator"),
        ],
        squeezed(),
      );
      expect(columns(workspace)).toEqual([
        ["settings 500"],
        ["components 520"],
      ]);
      workspace.runtime.destroy();
    });

    it("먼저 열려 있던 패널을 닫으면, 전처럼 빈 자리로 옮겨 간다", () => {
      const layout = squeezed();
      layout.visibility.navigator = true;
      layout.clusters[0]!.columns[0]!.rows[2]!.overflows = 1;
      const workspace = opened(surface, [toggle("navigator")], layout);
      expect(columns(workspace)).toEqual([
        ["components 520"],
        ["settings 500"],
      ]);
      workspace.runtime.destroy();
    });
  });

  it("닫은 자리로 다시 열 때 옆 패널에 되살린 표시도, 닫으면 되돌린다", () => {
    // 테마를 닫은 뒤 사이트를 끌어 제 열에 세웠다. 테마를 닫은 자리에 열면 사이트가 옆으로 가는데
    // (`closedHere.moved`), 전에는 테마를 닫아도 옆 열에 눌린 채였다.
    const surface = { width: 1604, height: 1000 };
    const layout = arrange(
      surface,
      [
        {
          zone: "top-left",
          columns: [
            {
              width: 228,
              rows: [
                "navigator",
                {
                  panelId: "theme",
                  height: 520,
                  closedHere: {
                    width: 228,
                    with: ["navigator", "datatable", "site"],
                    moved: [{ panelId: "site", overflows: 2 }],
                    shown: ["navigator", "datatable", "site"],
                  },
                },
                "site",
              ],
            },
            { width: 228, rows: ["ai", "datatable"] },
          ],
        },
        { zone: "bottom-left", columns: [{ width: 480, rows: ["events"] }] },
      ],
      ["theme"],
    );
    const workspace = opened(surface, [], layout);
    const before = columns(workspace);
    workspace.apply(toggle("theme"));
    expect(columns(workspace)).not.toEqual(before);
    const saved = JSON.parse(
      JSON.stringify(workspace.arrangement()),
    ) as PanelWorkspaceLayoutV4;
    workspace.apply(toggle("theme"));
    expect(columns(workspace)).toEqual(before);
    workspace.runtime.destroy();
    const again = opened(surface, [toggle("theme")], saved);
    expect(columns(again)).toEqual(before);
    again.runtime.destroy();
  });

  it("최소 높이보다 작게 나뉜 창에서 경계를 끌어도 패널이 열을 바꾸지 않는다", () => {
    // 셋이 최소 높이 (160) 에 못 미치는 130 씩 선다. 전에는 경계를 잡으면 기록이 160 으로 올라가
    // 열이 창을 넘고, 창이 기록을 옆 열로 보냈다.
    const surface = { width: 660, height: 400 };
    for (const dy of [-150, -30, 30, 150]) {
      const workspace = opened(
        surface,
        [],
        arrange(surface, [
          {
            zone: "top-right",
            columns: [
              { width: 228, rows: ["properties"] },
              {
                width: 228,
                rows: [
                  "site",
                  { panelId: "events", height: 520, overflows: 2 },
                  { panelId: "history", height: 450, overflows: 1 },
                  "codeView",
                ],
              },
            ],
          },
        ]),
      );
      const before = columns(workspace);
      expect(before).toEqual([
        ["properties 130", "events 130", "history 130"],
        ["site 236", "codeView 160"],
      ]);
      workspace.apply({
        kind: "resize",
        id: "history",
        edge: "bottom",
        dx: 0,
        dy,
      });
      expect([dy, columns(workspace)]).toEqual([dy, before]);
      workspace.runtime.destroy();
    }
  });

  it("무작위 조작열 — 어느 패널이든 닫았다 바로 열거나 열었다 바로 닫으면 화면이 그 전과 같다 (열고 닫기 · 놓기)", () => {
    const panels = registeredPanels({ width: 1604, height: 848 }).map(
      (entry) => entry.id,
    );
    const zones = [
      "top-left",
      "left",
      "bottom-left",
      "top-right",
      "right",
      "bottom-right",
    ] as const;
    let judged = 0;
    for (let seed = 0; seed < SEEDS; seed += 4) {
      const rng = seededRandom(seed * 7919 + 11);
      const surface = {
        width: rng.pick([900, 1184, 1344, 1604, 1824]),
        height: rng.pick([668, 800, 848, 900, 1000]),
      };
      const workspace = opened(surface, []);
      for (let at = 0; at < STEPS; at += 1) {
        const visible = [...workspace.solved().frameGeometries.keys()];
        const roll = rng.next();
        if (roll < 0.8 || visible.length < 2)
          workspace.apply(toggle(rng.pick(panels)));
        else {
          const id = rng.pick(visible);
          workspace.apply(
            roll < 0.92
              ? {
                  kind: "edge",
                  id,
                  target: rng.pick(visible.filter((other) => other !== id)),
                  edge: rng.pick(["top", "bottom", "left", "right"] as const),
                }
              : { kind: "zone", id, zone: rng.pick(zones) },
          );
        }
        const arrangement = workspace.arrangement();
        const reopened = (id?: PanelId) => {
          const again = opened(surface, [], structuredClone(arrangement));
          if (id) {
            again.apply(toggle(id));
            again.apply(toggle(id));
          }
          const shown = columns(again);
          again.runtime.destroy();
          return shown;
        };
        const before = reopened();
        for (const id of panels) {
          judged += 1;
          expect([seed, at, id, reopened(id)]).toEqual([seed, at, id, before]);
        }
      }
      workspace.runtime.destroy();
    }
    expect(judged).toBeGreaterThan(SEEDS);
  });

  // (제 패널과 자리 없이 연 패널을 함께 보이는 배치 열이 옆 열로 패널을 보낸다. 그런 열이 둘이면
  //  창 높이에 따라 서로의 열로 보내 좌우가 바뀐다.)
  it("무작위 조작열 — 옆 열로 패널을 보내는 배치 열은 묶음마다 하나뿐이다 (기본 배치에서 시작)", () => {
    let judged = 0;
    for (let seed = 0; seed < SEEDS; seed += 2) {
      const { rng, workspace } = begin(seed);
      for (let at = 0; at < STEPS; at += 1) {
        const visible = [...workspace.solved().frameGeometries.keys()];
        const operation = randomOperation(rng, visible, workspace.handles());
        workspace.apply(operation);
        const arrangement = workspace.arrangement();
        for (const cluster of arrangement.clusters) {
          judged += 1;
          expect([
            seed,
            at,
            cluster.placementZone,
            cluster.columns.filter((column) => {
              const shown = column.rows.filter(
                (row) => arrangement.visibility[row.panelId] === true,
              );
              return (
                shown.some((row) => row.overflows !== undefined) &&
                shown.some((row) => row.overflows === undefined)
              );
            }).length <= 1,
          ]).toEqual([seed, at, cluster.placementZone, true]);
        }
      }
      workspace.runtime.destroy();
    }
    expect(judged).toBeGreaterThan(SEEDS * 3);
  });
});
