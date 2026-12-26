import { describe, expect, it } from "vitest";
import type { PanelFrameGeometry, PanelId } from "../panels/core/types";
import { clonePanelWorkspaceLayoutV4 } from "./clonePanelWorkspaceLayoutV4";
import {
  fitClusterToSurface,
  panelWorkspaceClusterRows,
} from "./panelWorkspaceClusterFit";
import {
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRect,
} from "./panelWorkspaceLayoutV2";
import {
  normalizePanelWorkspaceLayoutV4,
  PANEL_WORKSPACE_SNAP_ZONES,
  panelWorkspaceZoneOrigin,
  type PanelWorkspaceLayoutV4,
  type PanelWorkspacePlacementZone,
} from "./panelWorkspaceLayoutV4";
import {
  alone,
  arrange,
  fittedToRooms,
  lineOf,
  outsideBy,
  RANDOM_WINDOW_HEIGHTS,
  RANDOM_WINDOW_WIDTHS,
  randomArrangement,
  registeredPanels,
  seededRandom,
  sharedArea,
  WORKSPACE_SIZES,
  type RoomFrame,
} from "./panelWorkspaceClusterRooms.testFixtures";

/**
 * ADR-354 G1 — the cluster rooms by themselves (`fitPanelWorkspaceClustersToRooms`), judged from
 * the frames: by hand-worked sizes, and by what must hold of any arrangement in any window.
 */

const EPSILON = 0.5;

const boxes = (frames: ReadonlyMap<PanelId, PanelFrameGeometry>) =>
  Object.fromEntries(
    [...frames].map(([panelId, frame]) => [
      panelId,
      [frame.x, frame.y, frame.width, frame.height],
    ]),
  );

const roomsBoxes = (
  layout: PanelWorkspaceLayoutV4,
  surface: PanelWorkspaceRect,
) => boxes(fittedToRooms(layout, surface).frames);

/**
 * The reference: every cluster fitted to the window by itself and stood at its zone's anchor —
 * what the Builder showed before the rooms (ADR-186 decision 8), rebuilt from the one-cluster
 * steps so it stays the reference when the Builder's own path is the rooms.
 */
function fittedAlone(
  layout: PanelWorkspaceLayoutV4,
  surface: PanelWorkspaceRect,
) {
  const registry = registeredPanels(surface);
  const normal = normalizePanelWorkspaceLayoutV4(layout, registry, surface, {
    fit: false,
  });
  if (!normal.ok) throw new Error(normal.error);
  const fitted = clonePanelWorkspaceLayoutV4(normal.value);
  const entries = new Map(registry.map((entry) => [entry.id, entry]));
  const used = new Set(
    fitted.clusters.flatMap((cluster) => cluster.columns.map(({ id }) => id)),
  );
  const frames = new Map<PanelId, RoomFrame>();
  const rooms = new Map<string, PanelFrameGeometry>();
  for (const cluster of fitted.clusters) {
    const rows = panelWorkspaceClusterRows(
      cluster,
      entries,
      fitted.visibility,
      surface,
      used,
    );
    rows.settle();
    rows.order();
    fitClusterToSurface(cluster, entries, fitted.visibility, surface);
    const columns = cluster.columns.flatMap((column) => {
      const rows = column.rows.filter(
        (row) => fitted.visibility[row.panelId] === true,
      );
      return rows.length > 0 ? [{ column, rows }] : [];
    });
    if (columns.length === 0) continue;
    const width =
      columns.reduce((sum, { column }) => sum + column.width, 0) +
      PANEL_WORKSPACE_GAP * (columns.length - 1);
    const height = Math.max(
      ...columns.map(
        ({ rows }) =>
          rows.reduce((sum, row) => sum + row.height, 0) +
          PANEL_WORKSPACE_GAP * (rows.length - 1),
      ),
    );
    const origin = panelWorkspaceZoneOrigin(cluster.placementZone, surface, {
      width,
      height,
    });
    const at = {
      x: origin.x + (cluster.originOffset?.x ?? 0),
      y: origin.y + (cluster.originOffset?.y ?? 0),
    };
    rooms.set(cluster.id, { ...at, width, height });
    let x = at.x;
    for (const { column, rows } of columns) {
      let y = at.y;
      for (const row of rows) {
        frames.set(row.panelId, {
          clusterId: cluster.id,
          placementZone: cluster.placementZone,
          x,
          y,
          width: column.width,
          height: row.height,
        });
        y += row.height + PANEL_WORKSPACE_GAP;
      }
      x += column.width + PANEL_WORKSPACE_GAP;
    }
  }
  return { layout: fitted, rooms, frames };
}

/** The clusters of each line, from the top: `[zone, room]`. */
function linesOf(
  layout: PanelWorkspaceLayoutV4,
  rooms: ReadonlyMap<string, PanelFrameGeometry>,
) {
  const lines = new Map<
    string,
    [PanelWorkspacePlacementZone, PanelFrameGeometry][]
  >();
  for (const cluster of layout.clusters) {
    const room = rooms.get(cluster.id);
    if (!room) continue;
    const line = lineOf(cluster.placementZone);
    lines.set(line, [
      ...(lines.get(line) ?? []),
      [cluster.placementZone, room],
    ]);
  }
  const rank = (zone: string) =>
    zone.startsWith("top") ? 0 : zone.startsWith("bottom") ? 2 : 1;
  for (const members of lines.values())
    members.sort(([a], [b]) => rank(a) - rank(b));
  return lines;
}

/**
 * Whether the clusters stand apart, inside the window: the ones of a line by the gap, in their
 * order — and the ones of different lines that stand at one height by the gap across (HC1 · HC2).
 */
function standsApart(
  layout: PanelWorkspaceLayoutV4,
  rooms: ReadonlyMap<string, PanelFrameGeometry>,
  surface: PanelWorkspaceRect,
): boolean {
  for (const room of rooms.values())
    if (outsideBy(room, surface) > EPSILON) return false;
  for (const members of linesOf(layout, rooms).values())
    for (let index = 1; index < members.length; index += 1) {
      const above = members[index - 1]![1];
      const under = members[index]![1];
      if (under.y - (above.y + above.height) < PANEL_WORKSPACE_GAP - EPSILON)
        return false;
    }
  const across = [...linesOf(layout, rooms)];
  const order = ["left", "middle", "right"];
  for (const [lineA, membersA] of across)
    for (const [lineB, membersB] of across) {
      if (order.indexOf(lineA) >= order.indexOf(lineB)) continue;
      for (const [, a] of membersA)
        for (const [, b] of membersB) {
          const together =
            Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
          if (together <= EPSILON) continue;
          if (b.x - (a.x + a.width) < PANEL_WORKSPACE_GAP - EPSILON)
            return false;
        }
    }
  return true;
}

describe("ADR-354 G1 — 손계산과의 대조", () => {
  const LOW = { width: 1184, height: 668 };

  it("h1 — 520 + 520 은 높이 668 에서 아래 묶음부터 줄어 504 · 160 이다", () => {
    expect(
      roomsBoxes(
        arrange(LOW, [
          alone("top-left", "components"),
          alone("bottom-left", "properties"),
        ]),
        LOW,
      ),
    ).toEqual({
      components: [0, 0, 228, 504],
      properties: [0, 508, 228, 160],
    });
  });

  const h2 = (height: number) => {
    const surface = { width: 1604, height };
    return {
      surface,
      layout: arrange(surface, [
        {
          zone: "top-left",
          columns: [{ width: 228, rows: ["navigator", "datatable"] }],
        },
        alone("bottom-left", "components"),
      ]),
    };
  };

  it.each([
    // 두 열의 위 최소 320 · 아래 최소 160. 483 은 최소 합 480 이 479 에 안 들어가 같은 비율.
    [483, [0, 0, 228, 319], [232, 0, 228, 319], [0, 324, 228, 159]],
    [484, [0, 0, 228, 320], [232, 0, 228, 320], [0, 324, 228, 160]],
    [512, [0, 0, 228, 320], [232, 0, 228, 348], [0, 352, 228, 160]],
  ])(
    "h2 — 높이 %i: 위 묶음은 옆 열로 넘겨 최소 높이를 지킨다",
    (height, navigator, datatable, components) => {
      const { surface, layout } = h2(height);
      expect(roomsBoxes(layout, surface)).toEqual({
        navigator,
        datatable,
        components,
      });
    },
  );

  it("h2 — 483 · 484 · 512 를 오가도 탐색기와 데이터의 좌우가 바뀌지 않고, 다시 맞춰도 같다", () => {
    for (const height of [483, 484, 512, 484, 483]) {
      const { surface, layout } = h2(height);
      const once = fittedToRooms(layout, surface);
      expect(once.frames.get("navigator")!.x).toBeLessThan(
        once.frames.get("datatable")!.x,
      );
      const twice = fittedToRooms(
        JSON.parse(JSON.stringify(once.layout)),
        surface,
      );
      expect(boxes(twice.frames)).toEqual(boxes(once.frames));
      expect(twice.layout).toEqual(once.layout);
    }
  });

  it("m6 — 높이 512 의 세 묶음 (최소 320 · 160 · 160) 은 같은 비율로 252 · 126 · 126", () => {
    const surface = { width: 1184, height: 512 };
    expect(
      roomsBoxes(
        arrange(surface, [
          alone("top-left", "datatable", { width: 228 }),
          alone("left", "components"),
          alone("bottom-left", "properties"),
        ]),
        surface,
      ),
    ).toEqual({
      datatable: [0, 0, 228, 252],
      components: [0, 256, 228, 126],
      properties: [0, 386, 228, 126],
    });
  });

  it.each([
    [50, 240],
    [-50, 140],
  ])(
    "h5 — 가운데 zone 단독 묶음의 이동값 %i: 낮은 창에서는 안에 서고 높은 창에서 돌아온다",
    (offset, y) => {
      const at = (height: number) => {
        const surface = { width: 1184, height };
        const layout = arrange(surface, [
          {
            ...alone("left", "components", { height: 620 }),
            originOffset: { x: 0, y: offset },
          },
        ]);
        const fitted = fittedToRooms(layout, surface);
        // (The displacement is kept as saved.)
        expect(fitted.layout.clusters[0]!.originOffset).toEqual({
          x: 0,
          y: offset,
        });
        return boxes(fitted.frames).components;
      };
      expect(at(1000)).toEqual([0, y, 228, 620]);
      expect(at(520)).toEqual([0, 0, 228, 520]);
      expect(at(1000)).toEqual([0, y, 228, 620]);
    },
  );

  it("가운데 묶음은 중심 + 이동값을 지키고, 위 · 아래 묶음은 최소 높이까지 자리를 내준다", () => {
    const surface = { width: 1184, height: 1000 };
    const at = (y: number) =>
      roomsBoxes(
        arrange(surface, [
          alone("top-right", "ai", { height: 200 }),
          {
            ...alone("right", "properties", { height: 300 }),
            originOffset: { x: 0, y },
          },
          alone("bottom-right", "events", { height: 200 }),
        ]),
        surface,
      ).properties![1];
    // 중심 350. 이동값이 가리키는 자리 (0 – 700) 를 지킨다 — 위 · 아래 묶음 (200) 이 최소
    // (AI 160 · Events 160) 까지 내주고, 그 너머는 밀린다.
    expect(at(0)).toBe(350);
    expect(at(-100)).toBe(250);
    expect(at(-400)).toBe(164);
    expect(at(400)).toBe(536);
  });

  it("결정 2 (가로) — 같은 높이에서 만나는 묶음은 넓은 쪽부터 최소 폭까지 줄어든다", () => {
    const surface = { width: 1000, height: 800 };
    const at = (left: number, right: number) => {
      const frames = fittedToRooms(
        arrange(surface, [
          alone("top-left", "site", { width: left }),
          alone("top-right", "codeView", { width: right }),
        ]),
        surface,
      ).frames;
      return [frames.get("site")!.width, frames.get("codeView")!.width];
    };
    // 가용 996. 700 + 500: 넓은 왼쪽이 204 를 내준다.
    expect(at(700, 500)).toEqual([496, 500]);
    // 600 + 900: 오른쪽 (최소 320) 이 396 까지, 나머지는 없다.
    expect(at(600, 900)).toEqual([600, 396]);
    // 900 + 900: 왼쪽 (최소 228) 이 먼저 228 까지 — 그래도 넘치는 132 는 오른쪽이.
    expect(at(900, 900)).toEqual([228, 768]);
    // (Clusters that do not stand at one height do not share the width.)
    const apart = fittedToRooms(
      arrange(surface, [
        alone("top-left", "site", { width: 900, height: 300 }),
        alone("bottom-right", "codeView", { width: 900, height: 300 }),
      ]),
      surface,
    ).frames;
    expect(apart.get("site")!.width).toBe(900);
    expect(apart.get("codeView")!.width).toBe(900);
  });

  it("결정 3 (가로) — 최소 폭 합도 안 들어가면 같은 비율로 줄어 겹치지 않는다", () => {
    const surface = { width: 500, height: 800 };
    const frames = fittedToRooms(
      arrange(surface, [
        alone("top-left", "components"),
        alone("top-right", "codeView", { width: 320 }),
      ]),
      surface,
    ).frames;
    // 최소 228 + 320 = 548 > 496: 각각 496 / 548 — 206 · 289.
    expect(boxes(frames)).toEqual({
      components: [0, 0, 206, 520],
      codeView: [211, 0, 289, 600],
    });
  });

  it("두 zone 에 패널 하나씩 28 쌍 × 5 크기: 같은 줄의 겹침 0 · 간격 4 · 밖으로 나감 0", () => {
    for (const surface of WORKSPACE_SIZES)
      for (let i = 0; i < PANEL_WORKSPACE_SNAP_ZONES.length; i += 1)
        for (let j = i + 1; j < PANEL_WORKSPACE_SNAP_ZONES.length; j += 1) {
          const zones = [
            PANEL_WORKSPACE_SNAP_ZONES[i]!,
            PANEL_WORKSPACE_SNAP_ZONES[j]!,
          ] as const;
          const fitted = fittedToRooms(
            arrange(surface, [
              alone(zones[0], "components"),
              alone(zones[1], "properties"),
            ]),
            surface,
          );
          const [a, b] = [
            fitted.frames.get("components")!,
            fitted.frames.get("properties")!,
          ];
          if (lineOf(zones[0]) === lineOf(zones[1]))
            expect([surface.name, zones, sharedArea(a, b)]).toEqual([
              surface.name,
              zones,
              0,
            ]);
          expect(standsApart(fitted.layout, fitted.rooms, surface)).toBe(true);
        }
  });
});

describe("ADR-354 G1 — 어떤 배치 · 어떤 창에서도 (무작위 배치, seed 고정)", () => {
  // (`ADR354_SEEDS=20000` runs more of them — the counts below are for the default.)
  const SEEDS = Number(process.env.ADR354_SEEDS ?? 1500);
  const cases = Array.from({ length: SEEDS }, (_, seed) => {
    const rng = seededRandom(seed * 7919 + 13);
    const surface = {
      width: rng.pick(RANDOM_WINDOW_WIDTHS),
      height: rng.pick(RANDOM_WINDOW_HEIGHTS),
    };
    return { seed, surface, layout: randomArrangement(seed, surface) };
  });

  it("원배치는 바뀌지 않는다", () => {
    for (const { seed, surface, layout } of cases) {
      const before = JSON.stringify(layout);
      fittedToRooms(layout, surface);
      expect([seed, JSON.stringify(layout)]).toEqual([seed, before]);
    }
  });

  it("HC1 · HC2 · HC6 — 묶음은 세로 · 가로 모두 간격 4 이상 떨어져 서고, 작업 영역 안, 바깥 변은 기준점", () => {
    for (const { seed, surface, layout } of cases) {
      const fitted = fittedToRooms(layout, surface);
      expect([seed, standsApart(fitted.layout, fitted.rooms, surface)]).toEqual(
        [seed, true],
      );
      for (const frame of fitted.frames.values())
        expect([seed, outsideBy(frame, surface) <= EPSILON]).toEqual([
          seed,
          true,
        ]);
      for (const cluster of fitted.layout.clusters) {
        const room = fitted.rooms.get(cluster.id);
        if (!room) continue;
        const zone = cluster.placementZone;
        const off = [
          zone.startsWith("top") ? room.y : 0,
          zone.startsWith("bottom") ? surface.height - room.y - room.height : 0,
          zone.endsWith("left") ? room.x : 0,
          zone.endsWith("right") ? surface.width - room.x - room.width : 0,
        ].map(Math.abs);
        expect([seed, zone, Math.max(...off) <= EPSILON]).toEqual([
          seed,
          zone,
          true,
        ]);
      }
    }
  });

  it("HC5 — 맞춘 결과를 다시 맞춰도 열 · 행과 frame 이 같다", () => {
    const again = (given: PanelWorkspaceLayoutV4) =>
      JSON.parse(JSON.stringify(given)) as PanelWorkspaceLayoutV4;
    // (최소 높이 합도 안 들어가는 창 · 자리 없이 연 표시가 있는 두 열 배치도 같다 — 2026-12-26
    //  전에는 묶음 하나의 맞춤이 그 입력에서 두 번 ≠ 한 번이라 판정에서 뺐다.)
    for (const { seed, surface, layout } of cases) {
      const alone = fittedAlone(layout, surface);
      expect([seed, fittedAlone(again(alone.layout), surface).layout]).toEqual([
        seed,
        alone.layout,
      ]);
      const once = fittedToRooms(layout, surface);
      const twice = fittedToRooms(again(once.layout), surface);
      expect([seed, boxes(twice.frames)]).toEqual([seed, boxes(once.frames)]);
      expect([seed, twice.layout]).toEqual([seed, once.layout]);
    }
  });

  it("최소 높이도 안 들어가는 창: 자리 없이 연 패널은 한 번 옮겨 간 열에 그대로 선다", () => {
    // 오른쪽 열의 데이터 (자리 없이 연 표시) 는 왼쪽 열로 가면 셋이 최소 높이에서 648 이라 제 열로
    // 돌아온다 (484). 다시 맞춰도 거기 선다 — 전에는 나눈 높이를 최소 높이로 올려 재어, 맞출
    // 때마다 두 열을 오갔다.
    const surface = { width: 1184, height: 300 };
    const layout = arrange(surface, [
      {
        zone: "right",
        columns: [
          { rows: ["theme", { panelId: "codeView", height: 320 }] },
          {
            rows: ["site", { panelId: "datatable", height: 320, overflows: 1 }],
          },
        ],
      },
    ]);
    const columns = (given: PanelWorkspaceLayoutV4) =>
      given.clusters[0]!.columns.map((column) =>
        column.rows
          .filter((row) => given.visibility[row.panelId] === true)
          .map((row) => row.panelId),
      );
    const once = fittedToRooms(layout, surface);
    expect(columns(once.layout)).toEqual([
      ["theme", "codeView"],
      ["site", "datatable"],
    ]);
    const twice = fittedToRooms(
      JSON.parse(JSON.stringify(once.layout)) as PanelWorkspaceLayoutV4,
      surface,
    );
    expect(twice.layout).toEqual(once.layout);
  });

  /** The pairs of panels of one cluster that stand on both sides of each other over the sweep. */
  const flips = (
    framesAt: (surface: PanelWorkspaceRect) => ReadonlyMap<PanelId, RoomFrame>,
    width: number,
  ) => {
    const sides = new Map<string, Set<number>>();
    for (let height = 300; height <= 1400; height += 20) {
      const frames = [...framesAt({ width, height })];
      for (const [a, frameA] of frames)
        for (const [b, frameB] of frames) {
          if (a >= b || frameA.clusterId !== frameB.clusterId) continue;
          const key = `${a}|${b}`;
          sides.set(
            key,
            (sides.get(key) ?? new Set()).add(Math.sign(frameA.x - frameB.x)),
          );
        }
    }
    return [...sides]
      .filter(([, seen]) => seen.has(-1) && seen.has(1))
      .map(([pair]) => pair);
  };

  // 데이터 (최소 320) 와 다른 패널 (최소 160) 은 484 보다 낮은 창에서 한 열에 설 수 없다. 전에는
  // 그때 데이터 대신 다른 패널을 보내, 480 과 490 에서 둘의 좌우가 바뀌었다 (2026-12-26).
  it.each([
    {
      name: "제 패널의 맨 아래가 데이터",
      columns: [
        { rows: ["components", "properties", "datatable"] },
        { rows: [{ panelId: "site", height: 560, overflows: 1 }] },
      ],
      low: [
        ["components", "properties"],
        ["site", "datatable"],
      ],
    },
    {
      name: "자리 없이 연 패널이 여럿",
      columns: [
        {
          rows: [
            { panelId: "components", height: 520, overflows: 1 },
            { panelId: "datatable", height: 520, overflows: 3 },
            "theme",
            { panelId: "settings", height: 500, overflows: 2 },
          ],
        },
      ],
      low: [
        ["datatable", "theme"],
        ["components", "settings"],
      ],
    },
    {
      // (데이터에게 열을 내주고 떠나면 둘이 자리를 맞바꾼다 — 최소 높이보다 작게 나눠 선다.)
      name: "하나 남은 제 패널은 열을 지킨다",
      columns: [
        { rows: ["history"] },
        {
          rows: [
            { panelId: "datatable", height: 520, overflows: 1 },
            "settings",
          ],
        },
      ],
      low: [["history", "datatable"], ["settings"]],
    },
  ] satisfies {
    name: string;
    columns: Parameters<typeof arrange>[1][number]["columns"];
    low: PanelId[][];
  }[])(
    "낮은 창에서 누가 옆 열로 가는지는 창 높이로 정하지 않는다 — $name",
    ({ columns, low }) => {
      const width = 1372;
      const layout = arrange({ width, height: 1400 }, [
        { zone: "top-left", columns },
      ]);
      expect(
        flips((given) => fittedToRooms(layout, given).frames, width),
      ).toEqual([]);
      for (const height of [350, 480, 490]) {
        const fitted = fittedToRooms(layout, { width, height }).layout;
        expect([
          height,
          fitted.clusters[0]!.columns.map((column) =>
            column.rows
              .filter((row) => fitted.visibility[row.panelId] === true)
              .map((row) => row.panelId),
          ),
        ]).toEqual([height, low]);
      }
    },
  );

  it("HC5 — 창 높이만 바꿀 때 두 패널이 좌우를 맞바꾸지 않는다", () => {
    /**
     * 조작으로는 나오지 않는 배치라 세지 않는다: 두 열이 서로를 향한 표시를 가짐 (여는 쪽이 막는다),
     * 저장 높이가 최소 높이보다 작음. 한 묶음에 다섯 이상이면 최소 높이가 먼저다 (맞바꾸면 들어간다).
     */
    const judgedNot = (layout: PanelWorkspaceLayoutV4) =>
      layout.clusters.some((cluster) => {
        const shown = cluster.columns.map((column) =>
          column.rows.filter((row) => layout.visibility[row.panelId] === true),
        );
        return (
          shown.flat().length > 4 ||
          shown
            .flat()
            .some((row) => row.panelId === "datatable" && row.height < 320) ||
          shown.filter(
            (rows) =>
              rows.some((row) => row.overflows !== undefined) &&
              rows.some((row) => row.overflows === undefined),
          ).length > 1
        );
      });
    let judged = 0;
    for (const { seed, surface } of cases.slice(0, SEEDS / 5)) {
      // (Arranged for a high window: the sweep is that arrangement in lower ones.)
      const layout = randomArrangement(seed, { ...surface, height: 1400 });
      if (judgedNot(layout)) continue;
      judged += 1;
      expect([
        seed,
        flips((given) => fittedAlone(layout, given).frames, surface.width),
        flips((given) => fittedToRooms(layout, given).frames, surface.width),
      ]).toEqual([seed, [], []]);
    }
    expect(judged).toBeGreaterThan(SEEDS / 10);
  });

  it("HC4 — 묶음마다 따로 맞춘 결과가 이미 간격 · 경계를 지키면 그 결과와 같다", () => {
    let kept = 0;
    for (const { seed, surface, layout } of cases) {
      const before = fittedAlone(layout, surface);
      if (!standsApart(before.layout, before.rooms, surface)) continue;
      kept += 1;
      const fitted = fittedToRooms(layout, surface);
      expect([seed, boxes(fitted.frames)]).toEqual([
        seed,
        boxes(before.frames),
      ]);
      expect([seed, fitted.layout]).toEqual([seed, before.layout]);
    }
    // (The generator must give both kinds: arrangements that fit, and ones that do not.)
    expect(kept).toBeGreaterThan(SEEDS / 8);
    expect(cases.length - kept).toBeGreaterThan(SEEDS / 8);
  });

  it("최소 높이 — 줄의 최소 합이 들어가는 동안 어느 패널도 최소 미만이 아니다", () => {
    let judged = 0;
    for (const { seed, surface, layout } of cases) {
      const fitted = fittedToRooms(layout, surface);
      const registry = registeredPanels(surface);
      const minimum = (panelId: PanelId) =>
        Math.min(
          registry.find((entry) => entry.id === panelId)!.minHeight,
          surface.height,
        );
      const { visibility } = fitted.layout;
      const shownRows = (cluster: (typeof fitted.layout.clusters)[number]) =>
        cluster.columns
          .map((column) => column.rows.filter((row) => visibility[row.panelId]))
          .filter((rows) => rows.length > 0);
      const lines = new Map<string, number[]>();
      for (const cluster of fitted.layout.clusters) {
        const columns = shownRows(cluster);
        if (columns.length === 0) continue;
        const line = lineOf(cluster.placementZone);
        lines.set(line, [
          ...(lines.get(line) ?? []),
          Math.max(
            ...columns.map(
              (rows) =>
                rows.reduce((sum, row) => sum + minimum(row.panelId), 0) +
                PANEL_WORKSPACE_GAP * (rows.length - 1),
            ),
          ),
        ]);
      }
      for (const cluster of fitted.layout.clusters) {
        const minimums = lines.get(lineOf(cluster.placementZone));
        if (!minimums) continue;
        const room =
          surface.height - PANEL_WORKSPACE_GAP * (minimums.length - 1);
        if (minimums.reduce((sum, value) => sum + value, 0) > room) continue;
        judged += 1;
        for (const rows of shownRows(cluster))
          for (const row of rows)
            expect([
              seed,
              row.panelId,
              row.height >= minimum(row.panelId) - EPSILON,
            ]).toEqual([seed, row.panelId, true]);
      }
    }
    expect(judged).toBeGreaterThan(SEEDS / 2);
  });

  it("최소 폭 — 만나는 묶음들의 최소 합이 들어가는 동안 어느 열도 최소 미만이 아니다", () => {
    let judged = 0;
    for (const { seed, surface, layout } of cases) {
      const fitted = fittedToRooms(layout, surface);
      const registry = registeredPanels(surface);
      const { visibility } = fitted.layout;
      const columnsOf = (id: string) =>
        fitted.layout.clusters
          .find((cluster) => cluster.id === id)!
          .columns.map((column) => ({
            width: column.width,
            minimum: Math.min(
              surface.width,
              Math.max(
                0,
                ...column.rows
                  .filter((row) => visibility[row.panelId])
                  .map(
                    (row) =>
                      registry.find((entry) => entry.id === row.panelId)!
                        .minWidth,
                  ),
              ),
            ),
          }))
          .filter((column) => column.minimum > 0);
      const members = fitted.layout.clusters.flatMap((cluster) => {
        const room = fitted.rooms.get(cluster.id);
        if (!room) return [];
        const columns = columnsOf(cluster.id);
        return [
          {
            id: cluster.id,
            line: lineOf(cluster.placementZone),
            room,
            columns,
            minimum:
              columns.reduce((sum, column) => sum + column.minimum, 0) +
              PANEL_WORKSPACE_GAP * (columns.length - 1),
          },
        ];
      });
      const meets = (
        a: (typeof members)[number],
        b: (typeof members)[number],
      ) =>
        Math.min(a.room.y + a.room.height, b.room.y + b.room.height) -
          Math.max(a.room.y, b.room.y) >
        EPSILON;
      const of = (line: string) => members.filter((m) => m.line === line);
      // (Every way across: two that meet, or three through one in the middle.)
      const paths = [
        ...of("left").flatMap((l) =>
          of("right").flatMap((r) => (meets(l, r) ? [[l, r]] : [])),
        ),
        ...of("left").flatMap((l) =>
          of("middle").flatMap((m) => (meets(l, m) ? [[l, m]] : [])),
        ),
        ...of("middle").flatMap((m) =>
          of("right").flatMap((r) => (meets(m, r) ? [[m, r]] : [])),
        ),
        ...of("left").flatMap((l) =>
          of("middle").flatMap((m) =>
            of("right").flatMap((r) =>
              meets(l, m) && meets(m, r) ? [[l, m, r]] : [],
            ),
          ),
        ),
      ];
      const short = paths.some(
        (path) =>
          path.reduce((sum, member) => sum + member.minimum, 0) +
            PANEL_WORKSPACE_GAP * (path.length - 1) >
          surface.width,
      );
      if (short) continue;
      judged += 1;
      for (const member of members)
        for (const column of member.columns)
          expect([
            seed,
            member.id,
            column.width >= column.minimum - EPSILON,
          ]).toEqual([seed, member.id, true]);
    }
    expect(judged).toBeGreaterThan(SEEDS / 2);
  });

  it("결정 2 — 위 묶음이 줄어들었으면 그 아래 묶음은 모두 최소 높이다", () => {
    let squeezed = 0;
    for (const { seed, surface, layout } of cases) {
      const fitted = fittedToRooms(layout, surface);
      const before = fittedAlone(layout, surface);
      const registry = registeredPanels(surface);
      const { visibility } = fitted.layout;
      const columnsOf = (given: PanelWorkspaceLayoutV4, id: string) =>
        JSON.stringify(
          given.clusters
            .find((cluster) => cluster.id === id)!
            .columns.map((column) =>
              column.rows
                .filter((row) => visibility[row.panelId])
                .map((row) => row.panelId),
            ),
        );
      const minimumOf = (id: string) =>
        Math.max(
          ...fitted.layout.clusters
            .find((cluster) => cluster.id === id)!
            .columns.map((column) => {
              const rows = column.rows.filter((row) => visibility[row.panelId]);
              return (
                rows.reduce(
                  (sum, row) =>
                    sum +
                    Math.min(
                      registry.find((entry) => entry.id === row.panelId)!
                        .minHeight,
                      surface.height,
                    ),
                  0,
                ) +
                PANEL_WORKSPACE_GAP * Math.max(0, rows.length - 1)
              );
            }),
        );
      const lines = new Map<string, string[]>();
      for (const cluster of fitted.layout.clusters) {
        if (!fitted.rooms.has(cluster.id)) continue;
        const line = lineOf(cluster.placementZone);
        lines.set(line, [...(lines.get(line) ?? []), cluster.id]);
      }
      for (const ids of lines.values()) {
        // (A cluster keeping the place its resizing left has its neighbors give first.)
        if (
          fitted.layout.clusters.some(
            (cluster) =>
              ids.includes(cluster.id) &&
              !/^(top|bottom)/.test(cluster.placementZone) &&
              (cluster.originOffset?.y ?? 0) !== 0,
          )
        )
          continue;
        const ordered = ids.toSorted(
          (a, b) => fitted.rooms.get(a)!.y - fitted.rooms.get(b)!.y,
        );
        const minimums = ordered.map(minimumOf);
        const room =
          surface.height - PANEL_WORKSPACE_GAP * (ordered.length - 1);
        // (Where not even the minimums fit, all give by the same share — decision 3.)
        if (minimums.reduce((sum, value) => sum + value, 0) > room) continue;
        ordered.forEach((id, index) => {
          if (columnsOf(fitted.layout, id) !== columnsOf(before.layout, id))
            return;
          if (
            fitted.rooms.get(id)!.height >=
            before.rooms.get(id)!.height - EPSILON
          )
            return;
          squeezed += 1;
          for (let under = index + 1; under < ordered.length; under += 1)
            expect([
              seed,
              ordered[under],
              fitted.rooms.get(ordered[under]!)!.height <=
                minimums[under]! + EPSILON,
            ]).toEqual([seed, ordered[under], true]);
        });
      }
    }
    expect(squeezed).toBeGreaterThan(SEEDS / 15);
  });
});
