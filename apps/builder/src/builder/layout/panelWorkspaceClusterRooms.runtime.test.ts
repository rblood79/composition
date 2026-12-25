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
    const counts = { handles: 0, presses: 0, still: 0, unstable: 0 };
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
        // 기존 위반 (V5 — 묶음 하나의 맞춤이 두 번 ≠ 한 번: 표시 있는 두 열 배치 · 최소 높이 미만
        // 창). 그 화면은 다시 맞추면 달라지므로 끝값 도달을 판정하지 않고 수만 센다.
        const surface = workspace.surface();
        const again = normalizePanelWorkspaceLayoutV4(
          runtime.getLayout(),
          registeredPanels(surface),
          surface,
        );
        if (
          !again.ok ||
          JSON.stringify(again.value) !== JSON.stringify(runtime.getLayout())
        ) {
          counts.unstable += 1;
          continue;
        }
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
    expect(counts.unstable).toBeLessThan(SEEDS / 2);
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
    const counts = { outer: 0, sweeps: 0, unstable: 0, regained: 0 };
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
        // (V5 — 다시 맞추면 달라지는 화면: 판정하지 않는다.)
        if (
          !again.ok ||
          JSON.stringify(again.value) !== JSON.stringify(runtime.getLayout())
        ) {
          counts.unstable += 1;
          continue;
        }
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
        // (V5 — 표시가 두 열 모두에 있는 묶음은 높이가 조금만 달라져도 창이 패널의 열을 맞바꾼다:
        //  묶음 하나의 맞춤이 먼저 갈린 화면이라 판정하지 않는다.)
        if (columnsOf() !== columnsBefore) {
          counts.unstable += 1;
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
