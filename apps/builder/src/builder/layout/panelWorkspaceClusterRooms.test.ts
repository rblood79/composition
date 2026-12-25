import { describe, expect, it } from "vitest";
import type { PanelFrameGeometry, PanelId } from "../panels/core/types";
import type { PanelWorkspaceRect } from "./panelWorkspaceLayoutV2";
import {
  createDefaultPanelWorkspaceLayoutV4,
  PANEL_WORKSPACE_SNAP_ZONES,
  solvePanelWorkspaceLayoutV4,
  type PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";
import { createPanelWorkspaceRuntime } from "./panelWorkspaceRuntime";
import {
  beginPanelWorkspaceDragSession,
  commitPanelWorkspaceDragSession,
} from "./panelWorkspaceZoneDrop";
import {
  alone,
  arrange,
  lineOf,
  outsideBy,
  panelsOfRail,
  registeredPanels,
  sharedArea,
  WORKSPACE_SIZES,
} from "./panelWorkspaceClusterRooms.testFixtures";

/**
 * ADR-354 — what the Builder shows (the product path: `solvePanelWorkspaceLayoutV4` · the runtime),
 * judged from the frames alone. The registered panels' own sizes, not a test registry's.
 *
 * Each case names what the Builder showed before (G0, `74e0631986`) — the baseline this file
 * first fixed — and holds what it shows now.
 */

type Frames = ReadonlyMap<
  PanelId,
  PanelFrameGeometry & { clusterId: string; placementZone: string }
>;

function solved(layout: PanelWorkspaceLayoutV4, surface: PanelWorkspaceRect) {
  const result = solvePanelWorkspaceLayoutV4(
    layout,
    registeredPanels(surface),
    surface,
  );
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

const framesOf = (
  layout: PanelWorkspaceLayoutV4,
  surface: PanelWorkspaceRect,
): Frames => solved(layout, surface).frameGeometries;

const box = (frames: Frames, panelId: PanelId) => {
  const frame = frames.get(panelId)!;
  return [frame.x, frame.y, frame.width, frame.height];
};

function runtimeOf(
  layout: PanelWorkspaceLayoutV4,
  surface: PanelWorkspaceRect,
) {
  const runtime = createPanelWorkspaceRuntime(
    layout,
    registeredPanels(surface),
    surface,
  );
  if (!runtime.ok) throw new Error(runtime.error);
  return runtime.value;
}

/** The pairs of frames of different clusters that share area, and the largest share of one. */
function overlapsOf(frames: Frames) {
  const list = [...frames];
  const pairs: { ids: [PanelId, PanelId]; sameLine: boolean; of: number }[] =
    [];
  for (let i = 0; i < list.length; i += 1)
    for (let j = i + 1; j < list.length; j += 1) {
      const [a, frameA] = list[i]!;
      const [b, frameB] = list[j]!;
      if (frameA.clusterId === frameB.clusterId) continue;
      const area = sharedArea(frameA, frameB);
      if (area <= 0) continue;
      pairs.push({
        ids: [a, b],
        sameLine:
          lineOf(frameA.placementZone as never) ===
          lineOf(frameB.placementZone as never),
        of:
          area /
          Math.min(frameA.width * frameA.height, frameB.width * frameB.height),
      });
    }
  return pairs;
}

/** The saved heights of the shown panels. */
const savedHeights = (layout: PanelWorkspaceLayoutV4) =>
  Object.fromEntries(
    layout.clusters.flatMap((cluster) =>
      cluster.columns.flatMap((column) =>
        column.rows
          .filter((row) => layout.visibility[row.panelId] === true)
          .map((row) => [row.panelId, row.height]),
      ),
    ),
  );

describe("ADR-354 — 묶음끼리의 겹침 (제품 경로)", () => {
  it("두 zone 에 패널 하나씩 28 쌍: 같은 세로 줄의 겹침 0 (기준선 7 · 7 · 7 · 7 · 4)", () => {
    const counts = WORKSPACE_SIZES.map((surface) => {
      let overlapping = 0;
      let otherLine = 0;
      for (let i = 0; i < PANEL_WORKSPACE_SNAP_ZONES.length; i += 1)
        for (let j = i + 1; j < PANEL_WORKSPACE_SNAP_ZONES.length; j += 1) {
          const pairs = overlapsOf(
            framesOf(
              arrange(surface, [
                alone(PANEL_WORKSPACE_SNAP_ZONES[i]!, "components"),
                alone(PANEL_WORKSPACE_SNAP_ZONES[j]!, "properties"),
              ]),
              surface,
            ),
          );
          if (pairs.length > 0) overlapping += 1;
          if (pairs.some((pair) => !pair.sameLine)) otherLine += 1;
        }
      return [surface.name, overlapping, otherLine];
    });
    // 기준선: 겹침 7 · 7 · 7 · 7 · 4 / 28, 모두 같은 줄 — 다른 줄 사이는 폭 228 에서 0.
    expect(counts).toEqual(
      WORKSPACE_SIZES.map((surface) => [surface.name, 0, 0]),
    );
  });

  /** Opens `left` then `right` from the default arrangement with everything closed. */
  function opened(
    surface: PanelWorkspaceRect,
    left: readonly PanelId[],
    right: readonly PanelId[],
  ): Frames {
    const registry = registeredPanels(surface);
    const initial = createDefaultPanelWorkspaceLayoutV4(registry, surface, {});
    if (!initial.ok) throw new Error(initial.error);
    const runtime = runtimeOf(initial.value, surface);
    for (const panelId of [...left, ...right]) runtime.activatePanel(panelId);
    const frames = framesOf(runtime.getLayout(), surface);
    runtime.destroy();
    return frames;
  }

  const subsets = (ids: readonly PanelId[]) =>
    Array.from({ length: (1 << ids.length) - 1 }, (_, mask) =>
      ids.filter((_id, index) => (mask + 1) & (1 << index)),
    );

  it("등록 순서로 양쪽 패널을 연 1,953 조합: 묶음끼리의 겹침 0 (기준선 248 · 248 · 248 · 217 · 124)", () => {
    const counts = WORKSPACE_SIZES.map((surface) => {
      let combos = 0;
      let overlapping = 0;
      let withoutData = 0;
      let covered = 0;
      let outside = 0;
      for (const left of subsets(panelsOfRail("left")))
        for (const right of subsets(panelsOfRail("right"))) {
          const frames = opened(surface, left, right);
          const pairs = overlapsOf(frames);
          combos += 1;
          if (pairs.length > 0) overlapping += 1;
          if (pairs.length > 0 && !left.includes("datatable")) withoutData += 1;
          if (pairs.some((pair) => pair.of >= 0.99)) covered += 1;
          if ([...frames.values()].some((f) => outsideBy(f, surface) > 0.5))
            outside += 1;
        }
      return [surface.name, combos, overlapping, withoutData, covered, outside];
    });
    // 기준선: 겹침 248 · 248 · 248 · 217 · 124 (모두 기본 폭 100% 인 데이터 패널과 오른쪽 묶음
    // 사이 — 작은 쪽의 99% 이상이 가려진 것 209 · 227 · 223 · 147 · 120), 밖으로 나감 0.
    expect(counts).toEqual(
      WORKSPACE_SIZES.map((surface) => [surface.name, 1953, 0, 0, 0, 0]),
    );
  });

  it("rail 버튼만 쓴 49 조합: 겹침 0 (기준선 크기마다 7)", () => {
    const counts = WORKSPACE_SIZES.map((surface) => {
      let combos = 0;
      let overlapping = 0;
      for (const left of subsets(panelsOfRail("left", { onRail: true })))
        for (const right of subsets(panelsOfRail("right", { onRail: true }))) {
          combos += 1;
          if (overlapsOf(opened(surface, left, right)).length > 0)
            overlapping += 1;
        }
      return [surface.name, combos, overlapping];
    });
    expect(counts).toEqual(
      WORKSPACE_SIZES.map((surface) => [surface.name, 49, 0]),
    );
  });
});

describe("ADR-354 — 설계 리뷰 반례 (제품 경로)", () => {
  const LOW = { width: 1184, height: 668 };

  it("h1 — 같은 줄의 두 묶음 520 + 520 은 높이 668 에서 504 · 160 으로 선다", () => {
    const frames = framesOf(
      arrange(LOW, [
        alone("top-left", "components"),
        alone("bottom-left", "properties"),
      ]),
      LOW,
    );
    // 기준선: 위 0–520 · 아래 148–668 (372 겹침).
    expect(box(frames, "components")).toEqual([0, 0, 228, 504]);
    expect(box(frames, "properties")).toEqual([0, 508, 228, 160]);
  });

  it("h1 — 160 으로 보이던 패널을 다른 zone 으로 옮겨도 저장 높이는 520 · 520 이다", () => {
    const runtime = runtimeOf(
      arrange(LOW, [
        alone("top-left", "components"),
        alone("bottom-left", "properties"),
      ]),
      LOW,
    );
    const frame = runtime.coordinator
      .getSnapshot()
      .frameGeometries.get("properties")!;
    expect(runtime.beginDrag("properties").ok).toBe(true);
    const moved = runtime.updateDrag(
      "properties",
      { ...frame, x: 910, y: 10 },
      { x: 1080, y: 80 },
    );
    expect(moved.ok && moved.value.candidate).toEqual({
      kind: "zone",
      zone: "top-right",
    });
    const end = runtime.endDrag("properties");
    if (!end.ok) throw new Error(end.error);
    expect(end.value.committed).toBe(true);
    expect(savedHeights(end.value.layout)).toEqual({
      components: 520,
      properties: 520,
    });
    // (The one left alone on its line has its own height again at once, and the one moved its
    //  own width — 228, not the hidden column's of the zone it came to.)
    const after = framesOf(runtime.getLayout(), LOW);
    expect(box(after, "components")).toEqual([0, 0, 228, 520]);
    expect(box(after, "properties")).toEqual([956, 0, 228, 520]);
    // (A higher window shows them as saved.)
    const high = { ...LOW, height: 1300 };
    const frames = framesOf(end.value.layout, high);
    expect(box(frames, "components")[3]).toBe(520);
    expect(box(frames, "properties")[3]).toBe(520);
    runtime.destroy();
  });

  /** Drags `panelId` into the empty top-right zone, and returns what is saved. */
  function movedToTopRight(
    layout: PanelWorkspaceLayoutV4,
    surface: PanelWorkspaceRect,
    panelId: PanelId,
  ) {
    const runtime = runtimeOf(layout, surface);
    const frame = runtime.coordinator
      .getSnapshot()
      .frameGeometries.get(panelId)!;
    expect(runtime.beginDrag(panelId).ok).toBe(true);
    runtime.updateDrag(
      panelId,
      { ...frame, x: surface.width - 274, y: 10 },
      { x: surface.width - 104, y: 80 },
    );
    const end = runtime.endDrag(panelId);
    runtime.destroy();
    if (!end.ok) throw new Error(end.error);
    expect(end.value.candidate).toEqual({ kind: "zone", zone: "top-right" });
    return { frame, saved: savedHeights(end.value.layout) };
  }

  // 기존 위반이던 것 (HC3 — 이동은 사용자가 조절하지 않은 크기를 바꾸지 않는다). 기준선: 놓기가
  // 창에 맞춘 배치에서 패널을 떼어 그 높이를 저장했다 (160 · 400).
  it("한 열에서 눌린 패널 (160) 을 빈 zone 으로 옮겨도 저장 높이는 520 이다 (기준선 160)", () => {
    const { frame, saved } = movedToTopRight(
      arrange(LOW, [
        { zone: "top-left", columns: [{ rows: ["components", "theme"] }] },
      ]),
      LOW,
      "theme",
    );
    expect(frame.height).toBe(160);
    expect(saved).toEqual({ components: 520, theme: 520 });
  });

  it("낮은 창 (400) 에 잘린 패널을 옮겨도 저장 높이는 520 이다 (기준선 400)", () => {
    const low = { width: 1184, height: 400 };
    const { frame, saved } = movedToTopRight(
      arrange(low, [alone("top-left", "components")]),
      low,
      "components",
    );
    expect(frame.height).toBe(400);
    expect(saved).toEqual({ components: 520 });
  });

  it("h2 — 위 묶음은 옆 열로 넘겨 최소 높이를 지키고, 483 · 484 · 512 에서 좌우가 같다", () => {
    const at = (height: number) => {
      const surface = { width: 1604, height };
      return framesOf(
        arrange(surface, [
          {
            zone: "top-left",
            columns: [{ width: 228, rows: ["navigator", "datatable"] }],
          },
          alone("bottom-left", "components"),
        ]),
        surface,
      );
    };
    // 기준선: 483 은 두 열, 484 · 512 는 한 열 (탐색기 188 · 데이터 320), 아래 묶음은 창 전체 높이.
    expect(box(at(483), "datatable")).toEqual([232, 0, 228, 319]);
    expect(box(at(483), "components")).toEqual([0, 324, 228, 159]);
    expect(box(at(484), "datatable")).toEqual([232, 0, 228, 320]);
    expect(box(at(512), "navigator")).toEqual([0, 0, 228, 320]);
    expect(box(at(512), "datatable")).toEqual([232, 0, 228, 348]);
    expect(box(at(512), "components")).toEqual([0, 352, 228, 160]);
  });

  it("h2 폭 — 660×700: 오른쪽 묶음 옆에 두 열의 최소 폭이 안 들어가면 한 열 (높이 700) 로 선다", () => {
    const surface = { width: 660, height: 700 };
    const frames = framesOf(
      arrange(surface, [
        {
          zone: "top-left",
          columns: [
            {
              rows: [
                "navigator",
                { panelId: "components", height: 520, overflows: 1 },
              ],
            },
          ],
        },
        alone("top-right", "properties"),
        alone("bottom-right", "events", { height: 160 }),
      ]),
      surface,
    );
    // 기준선: 두 열 (컴포넌트 232–460) 이 디자인 432–660 과 28 겹침. 두 열의 최소 폭 460 + 간격 4
    // + 디자인 최소 228 = 692 > 660 — 한 열이면 높이 700 이고, 아래 이벤트 (540–700) 와도 만난다.
    expect(box(frames, "navigator")).toEqual([0, 0, 228, 320]);
    expect(box(frames, "components")).toEqual([0, 324, 228, 376]);
    expect(box(frames, "properties")).toEqual([432, 0, 228, 520]);
    expect(box(frames, "events")).toEqual([432, 540, 228, 160]);
    // (A window with the width: two columns, as it was.)
    const wide = { width: 900, height: 700 };
    const beside = framesOf(
      arrange(wide, [
        {
          zone: "top-left",
          columns: [
            {
              rows: [
                "navigator",
                { panelId: "components", height: 520, overflows: 1 },
              ],
            },
          ],
        },
        alone("top-right", "properties"),
      ]),
      wide,
    );
    expect(box(beside, "components")).toEqual([232, 0, 228, 520]);
  });

  it("h3 — 900×800: 가운데 묶음은 서로 다른 높이에서 만나는 양쪽 묶음 사이에 한 폭 · 한 위치로 선다", () => {
    const surface = { width: 900, height: 800 };
    const frames = framesOf(
      arrange(surface, [
        alone("top-left", "navigator"),
        alone("top", "codeView"),
        alone("bottom-right", "history"),
      ]),
      surface,
    );
    // 기준선: 코드 210–690 (폭 480) 이 탐색기 (–228) · 기록 (580–) 과 겹친다. 쌍마다는 들어가지만
    // (712 · 804 ≤ 900) 셋을 지나는 폭은 1036 — 가장 넓은 코드가 136 을 내준다: 344, x = 232.
    expect(box(frames, "navigator")).toEqual([0, 0, 228, 320]);
    expect(box(frames, "codeView")).toEqual([232, 0, 344, 600]);
    expect(box(frames, "history")).toEqual([580, 350, 320, 450]);
    // (Without the one in the middle the two sides do not meet: each as wide as it is.)
    const sides = framesOf(
      arrange(surface, [
        alone("top-left", "navigator", { width: 600 }),
        alone("bottom-right", "history", { width: 600 }),
      ]),
      surface,
    );
    expect(box(sides, "navigator")).toEqual([0, 0, 600, 320]);
    expect(box(sides, "history")).toEqual([300, 350, 600, 450]);
  });

  it("h4 — 160 으로 눌린 패널의 윗변에 놓을 수 있다: 출발 묶음이 비운 자리 (668) 로 판정한다", () => {
    const runtime = runtimeOf(
      arrange(LOW, [
        alone("top-left", "components"),
        alone("bottom-left", "properties"),
      ]),
      LOW,
    );
    const snapshot = runtime.coordinator.getSnapshot();
    const dragged = snapshot.frameGeometries.get("components")!;
    const target = snapshot.frameGeometries.get("properties")!;
    expect(runtime.beginDrag("components").ok).toBe(true);
    const moved = runtime.updateDrag(
      "components",
      { ...dragged, y: 100 },
      { x: 114, y: target.y + 2 },
    );
    const candidate = {
      kind: "panel-edge",
      panelId: "properties",
      edge: "top",
    };
    expect(moved.ok && moved.value.candidate).toEqual(candidate);
    const end = runtime.endDrag("components");
    if (!end.ok) throw new Error(end.error);
    expect(end.value.committed).toBe(true);
    expect(end.value.candidate).toEqual(candidate);
    // (기준선의 저장 높이는 맞춘 504 · 160 이었다.)
    expect(savedHeights(end.value.layout)).toEqual({
      components: 520,
      properties: 520,
    });
    const frames = framesOf(end.value.layout, LOW);
    expect(box(frames, "components")).toEqual([0, 0, 228, 504]);
    expect(box(frames, "properties")).toEqual([0, 508, 228, 160]);
    expect(frames.get("components")!.clusterId).toBe(
      frames.get("properties")!.clusterId,
    );
    runtime.destroy();
  });

  /** Drags `panelId` to the top edge of `target`, and returns the end of the drag. */
  function droppedOnTop(
    layout: PanelWorkspaceLayoutV4,
    surface: PanelWorkspaceRect,
    panelId: PanelId,
    target: PanelId,
  ) {
    const runtime = runtimeOf(layout, surface);
    const snapshot = runtime.coordinator.getSnapshot();
    const dragged = snapshot.frameGeometries.get(panelId)!;
    const at = snapshot.frameGeometries.get(target)!;
    expect(runtime.beginDrag(panelId).ok).toBe(true);
    const moved = runtime.updateDrag(
      panelId,
      { ...dragged, y: at.y - 40 },
      { x: at.x + at.width / 2, y: at.y + 2 },
    );
    const end = runtime.endDrag(panelId);
    if (!moved.ok || !end.ok) throw new Error("drag failed");
    const shown = framesOf(runtime.getLayout(), surface);
    runtime.destroy();
    return { offered: moved.value.candidate, end: end.value, shown };
  }

  it("h4 — 높이 600 (놓기 전 436 · 160) 에서도 윗변에 놓인다: 두 행의 최소 합 324 ≤ 600", () => {
    const surface = { width: 1184, height: 600 };
    const { offered, end, shown } = droppedOnTop(
      arrange(surface, [
        alone("top-left", "components"),
        alone("bottom-left", "properties"),
      ]),
      surface,
      "components",
      "properties",
    );
    expect(offered).toEqual({
      kind: "panel-edge",
      panelId: "properties",
      edge: "top",
    });
    expect(end.committed).toBe(true);
    expect(savedHeights(end.layout)).toEqual({
      components: 520,
      properties: 520,
    });
    expect(box(shown, "components")).toEqual([0, 0, 228, 436]);
    expect(box(shown, "properties")).toEqual([0, 440, 228, 160]);
  });

  it("h4 — 비운 뒤의 자리가 최소 합보다 작으면 그 변은 후보가 아니고 기록도 없다", () => {
    const surface = { width: 1184, height: 600 };
    const before = arrange(surface, [
      alone("top-left", "components"),
      alone("left", "theme"),
      {
        zone: "bottom-left",
        columns: [{ rows: ["properties", "events", "ai", "history"] }],
      },
    ]);
    // 아래 묶음은 두 열 (디자인 · 이벤트 | AI · 기록) 로 선다. 디자인 위에 놓으면 그 열의 최소 합
    // 488 — 줄의 다른 묶음 (테마 최소 160 + 간격 4) 을 뺀 436 에 안 든다.
    const shown = framesOf(before, surface);
    expect(shown.get("ai")!.x).toBeGreaterThan(shown.get("properties")!.x);
    const { offered, end } = droppedOnTop(
      before,
      surface,
      "components",
      "properties",
    );
    expect(offered).toBeNull();
    expect(end.committed).toBe(false);
    // (Asked for all the same — a candidate held from before the room was gone: not made.)
    const registry = registeredPanels(surface);
    const session = beginPanelWorkspaceDragSession(
      solved(before, surface).layout,
      registry,
      surface,
      "components",
      before,
    );
    if (!session.ok) throw new Error(session.error);
    const result = commitPanelWorkspaceDragSession(
      {
        ...session.value,
        candidate: { kind: "panel-edge", panelId: "properties", edge: "top" },
      },
      registry,
      surface,
    );
    if (!result.ok) throw new Error(result.error);
    expect(result.value.committed).toBe(false);
    expect(result.value.commitCount).toBe(0);
    expect(result.value.candidate).toBeNull();
  });

  it("경계 조절 — 줄어든 만큼 같은 줄의 묶음이 곧바로 자기 높이를 되찾고, 저장은 그 패널만 바뀐다", () => {
    const runtime = runtimeOf(
      arrange(LOW, [
        alone("top-left", "components"),
        alone("bottom-left", "properties"),
      ]),
      LOW,
    );
    // 위 504 · 아래 160. 위 묶음의 아랫변을 100 올린다 — 끄는 동안의 화면.
    runtime.beginInteraction();
    runtime.resizePanelFromReference("components", "bottom", 0, -100);
    const during = framesOf(runtime.getLayout(), LOW);
    expect(box(during, "components")).toEqual([0, 0, 228, 404]);
    expect(box(during, "properties")).toEqual([0, 408, 228, 260]);
    const saved = runtime.endInteraction();
    expect(savedHeights(saved)).toEqual({ components: 404, properties: 520 });
    expect(framesOf(runtime.getLayout(), LOW)).toEqual(during);
    // (Taken back: as it was.)
    runtime.beginInteraction();
    runtime.resizePanelFromReference("components", "bottom", 0, -50);
    runtime.cancelInteraction();
    expect(framesOf(runtime.getLayout(), LOW)).toEqual(during);
    expect(savedHeights(runtime.endInteraction())).toEqual({
      components: 404,
      properties: 520,
    });
    runtime.destroy();
  });

  it("경계 조절 — 같은 줄의 묶음을 밀지 않는다: 남은 자리가 없으면 커지지 않는다", () => {
    const runtime = runtimeOf(
      arrange(LOW, [
        alone("top-left", "components"),
        alone("bottom-left", "properties"),
      ]),
      LOW,
    );
    runtime.beginInteraction();
    runtime.resizePanelFromReference("components", "bottom", 0, 100);
    const saved = runtime.endInteraction();
    expect(savedHeights(saved)).toEqual({ components: 520, properties: 520 });
    const shown = framesOf(runtime.getLayout(), LOW);
    expect(box(shown, "components")).toEqual([0, 0, 228, 504]);
    expect(box(shown, "properties")).toEqual([0, 508, 228, 160]);
    // (The separator tells as much: no farther than it stands.)
    expect(runtime.boundaryRange("components", "bottom")).toEqual({
      min: 160,
      max: 504,
      value: 504,
    });
    runtime.destroy();
  });

  it("열기 — 같은 줄의 묶음을 누르는 대신 옆 열에 선다 (창이 높아 자리가 나면 한 열)", () => {
    const surface = { width: 1184, height: 1400 };
    // 왼쪽 위 (기본 자리) 컴포넌트 520 · 왼쪽 아래 테마 520. 데이터 520 을 연다: 한 열이면 1044 —
    // 창 (1400) 에는 들어가지만 테마를 뺀 876 에는 안 든다.
    const runtime = runtimeOf(
      arrange(
        surface,
        [
          {
            zone: "top-left",
            columns: [{ width: 228, rows: ["components", "datatable"] }],
          },
          alone("bottom-left", "theme"),
        ],
        ["datatable"],
      ),
      surface,
    );
    expect(runtime.activatePanel("datatable").ok).toBe(true);
    const saved = runtime.endInteraction();
    const shown = framesOf(runtime.getLayout(), surface);
    // 기준선: 한 열 (컴포넌트 · 데이터 1044) 이 테마 (880–1400) 와 164 겹쳤다.
    expect(box(shown, "components")).toEqual([0, 0, 228, 520]);
    expect(box(shown, "datatable")).toEqual([232, 0, 228, 520]);
    expect(box(shown, "theme")).toEqual([0, 880, 228, 520]);
    // (The arrangement keeps it in its own column, marked: a window with room for all shows one.)
    const topLeft = saved.clusters.find(
      (cluster) => cluster.placementZone === "top-left",
    )!;
    expect(topLeft.columns).toHaveLength(1);
    expect(
      topLeft.columns[0]!.rows.find((row) => row.panelId === "datatable")!
        .overflows,
    ).toBe(1);
    const high = { ...surface, height: 1600 };
    const higher = framesOf(saved, high);
    expect(box(higher, "datatable")).toEqual([0, 524, 228, 520]);
    expect(box(higher, "theme")).toEqual([0, 1080, 228, 520]);
    runtime.destroy();
  });

  it.each([
    ["bottom", 1, 50, 240],
    ["top", -1, -50, 140],
  ] as const)(
    "h5 — 가운데 zone 단독 묶음의 %s 변을 100 끌면 이동값이 남고, 낮은 창에서도 안에 선다",
    (edge, sign, offset, y) => {
      const high = { width: 1184, height: 1000 };
      const runtime = runtimeOf(
        arrange(high, [alone("left", "components")]),
        high,
      );
      runtime.beginInteraction();
      runtime.resizePanelFromReference("components", edge, 0, sign * 100);
      const saved = runtime.endInteraction();
      runtime.destroy();
      expect(saved.clusters[0]!.originOffset).toEqual({ x: 0, y: offset });
      expect(savedHeights(saved)).toEqual({ components: 620 });
      expect(box(framesOf(saved, high), "components")).toEqual([
        0,
        y,
        228,
        620,
      ]);
      // 기준선: 높이 520 에서 y = 이동값 그대로 (±50) — 50 만큼 작업 영역 밖.
      const low = { ...high, height: 520 };
      const frame = framesOf(saved, low).get("components")!;
      expect([frame.y, frame.height]).toEqual([0, 520]);
      expect(outsideBy(frame, low)).toBe(0);
      // (The window high again: the displacement is as saved.)
      expect(box(framesOf(saved, high), "components")[1]).toBe(y);
    },
  );

  it("h5 일반 패널 — 폭 640 인 위 양쪽 묶음은 넓은 쪽 (같으면 앞 zone) 부터 줄어 540 · 640 으로 선다", () => {
    const frames = framesOf(
      arrange(LOW, [
        alone("top-left", "components", { width: 640 }),
        alone("top-right", "properties", { width: 640 }),
      ]),
      LOW,
    );
    // 기준선: 640 · 640 — 96 겹침.
    expect(box(frames, "components")).toEqual([0, 0, 540, 520]);
    expect(box(frames, "properties")).toEqual([544, 0, 640, 520]);
    // (Saved as they were, and shown so in a window with the width.)
    const wide = { ...LOW, width: 1604 };
    const shown = framesOf(
      arrange(wide, [
        alone("top-left", "components", { width: 640 }),
        alone("top-right", "properties", { width: 640 }),
      ]),
      wide,
    );
    expect(box(shown, "components")[2]).toBe(640);
    expect(box(shown, "properties")[2]).toBe(640);
  });

  it("m6 — 높이 512 의 왼쪽 줄 세 묶음 (최소 320 · 160 · 160) 은 252 · 126 · 126 으로 선다", () => {
    const surface = { width: 1184, height: 512 };
    const frames = framesOf(
      arrange(surface, [
        alone("top-left", "datatable", { width: 228 }),
        alone("left", "components"),
        alone("bottom-left", "properties"),
      ]),
      surface,
    );
    // 기준선: 셋 모두 [0, 0, 228, 512] — 같은 사각형.
    expect(box(frames, "datatable")).toEqual([0, 0, 228, 252]);
    expect(box(frames, "components")).toEqual([0, 256, 228, 126]);
    expect(box(frames, "properties")).toEqual([0, 386, 228, 126]);
    // separator: 더 움직일 자리가 없는 경계는 min = now = max — 등록 최소 (320 · 160) 를 알리지
    // 않는다 (기준선: 데이터 valuemin 320 · valuenow 512).
    const runtime = runtimeOf(
      arrange(surface, [
        alone("top-left", "datatable", { width: 228 }),
        alone("left", "components"),
        alone("bottom-left", "properties"),
      ]),
      surface,
    );
    expect(runtime.boundaryRange("datatable", "bottom")).toEqual({
      min: 252,
      max: 252,
      value: 252,
    });
    for (const edge of ["top", "bottom"] as const)
      expect(runtime.boundaryRange("components", edge)).toEqual({
        min: 126,
        max: 126,
        value: 126,
      });
    expect(runtime.boundaryRange("properties", "top")).toEqual({
      min: 126,
      max: 126,
      value: 126,
    });
    runtime.destroy();
  });

  it.each([
    // 기준선: 이웃이 있든 없든 1604 · 600 · 640 (기본 폭은 오른쪽 묶음을 덮었다).
    [
      "새 단독 열 (기본 폭 100%)",
      [{ rows: ["datatable"] }],
      [1372, 1604, 1372],
    ],
    ["저장 폭 600", [{ width: 600, rows: ["datatable"] }], [600, 600, 600]],
    [
      "탐색기와 공유한 열 (최대 640)",
      [{ width: 1604, rows: ["datatable", "navigator"] }],
      [640, 640, 640],
    ],
  ] as const)(
    "m7 — 데이터 %s: 오른쪽 묶음을 닫으면 그 묶음 없이 맞춘 폭, 다시 열면 그 옆까지",
    (_name, columns, expected) => {
      const surface = { width: 1604, height: 900 };
      const runtime = runtimeOf(
        arrange(surface, [
          { zone: "top-left", columns: columns as never },
          alone("top-right", "properties"),
        ]),
        surface,
      );
      const dataWidth = () =>
        framesOf(runtime.getLayout(), surface).get("datatable")!.width;
      const savedWidth = () =>
        runtime
          .endInteraction()
          .clusters.find((cluster) => cluster.placementZone === "top-left")!
          .columns[0]!.width;
      const saved = savedWidth();
      const widths = [dataWidth()];
      for (let toggle = 0; toggle < 2; toggle += 1) {
        runtime.beginInteraction();
        runtime.activatePanel("properties");
        widths.push(dataWidth());
        runtime.endInteraction();
        // (What is saved is the user's width — not the one the window shows beside the other.)
        expect(savedWidth()).toBe(saved);
      }
      runtime.destroy();
      expect(widths).toEqual(expected);
    },
  );
});
