/**
 * ADR-327 Phase 2 — 대상 안 부분 (범주 × 시리즈 칸) 의 선택 key (breakdown §3.1). 부분 key · 선택 칠 · `!item` 이 한
 * 함수 (`chartCellKeys`) 를 읽는다 — 고른 부분의 key 로 `chartItemsOf` 를 부르면 그 칸의 항목 하나가 나와야 한다
 * (key 가 어긋나면 선택한 표식의 `!item` 이 빈다).
 *
 * 불변식:
 * 1. key 가 있는 부분마다 `chartItemsOf(key)` = 항목 하나 — 범주 · 시리즈 열은 그 칸의 값, 값 열은 그 칸 행의 합.
 * 2. 한 대상 안 부분의 key 는 서로 다르다.
 * 3. 여러 표식을 합친 칸 (집계 bucket · 기타) 은 key 가 없다 — 부분에서 빠진다.
 * 4. 시리즈 하나인 띠는 부분 하나이고 그 key = 대상 key.
 * 5. 선택을 켜지 않으면 scene 그대로 (HC1) — `selectionMode` 없음 = `"none"`, 부분 없음.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { chartItemsOf } from "../selection";
import type { ChartProps, ChartRow, ChartTarget } from "../types";

const SIZE = { width: 400, height: 300 };
const TIGHT = { ...CHART_DEFAULT_METRICS, minSlot: 40, minArc: 40 };
const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    showTooltip: true,
    selectionMode: "multiple",
    ...patch,
  }) as ChartProps;

/** 범주 넷 × 시리즈 둘 — 같은 칸의 행이 둘 (합산) 인 칸이 있다. 행 순서는 섞는다. */
const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Tue", series: "b", value: 2 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Wed", series: "a", value: 4 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Wed", series: "b", value: 6 },
  { category: "Mon", series: "a", value: 7 },
  { category: "Thu", series: "a", value: 8 },
  { category: "Thu", series: "b", value: 9 },
];

function targetsOf(
  props: ChartProps,
  rows: readonly ChartRow[],
  metrics = CHART_DEFAULT_METRICS,
): ChartTarget[] {
  const scene = computeChartScene(props, rows, SIZE, metrics);
  expect(scene.empty).toBeFalsy();
  return [...(scene.targets ?? [])];
}

/** 불변식 1 · 2 — 부분 key 마다 항목 하나, 그 칸의 값. 부분 수를 돌려준다. */
function expectPartItems(
  props: ChartProps,
  rows: readonly ChartRow[],
  targets: readonly ChartTarget[],
  item: (key: string) => Record<string, unknown>,
): number {
  let count = 0;
  for (const target of targets) {
    const keys = (target.parts ?? []).map((part) => part.selectKey);
    expect(new Set(keys).size, `${target.id} part keys unique`).toBe(
      keys.length,
    );
    for (const key of keys) {
      const items = chartItemsOf(props, rows, [key], targets);
      expect(items, key).toEqual([item(key)]);
      count++;
    }
  }
  return count;
}

const sumOf = (rows: readonly ChartRow[], category: string, series: string) =>
  rows
    .filter((r) => r.category === category && r.series === series)
    .reduce((t, r) => t + (r.value as number), 0);

/**
 * 부분의 key 가 그 부분의 칸인가 — key 의 범주 = 대상의 범주 (대상 행의 범주), key 의 시리즈 = 부분의 시리즈 자리
 * (`ROWS` 는 a 가 먼저 나온다 — a = 0 · b = 1). 다른 칸의 key 를 실어도 항목은 하나라 `expectPartItems` 만으로는 못 잡는다.
 */
function expectPartIdentity(
  rows: readonly ChartRow[],
  targets: readonly ChartTarget[],
): void {
  for (const t of targets)
    for (const part of t.parts ?? []) {
      const [category, series] = JSON.parse(part.selectKey) as [string, string];
      expect(category, t.id).toBe(rows[t.rows[0]!]!.category);
      expect(series, `${t.id} part ${part.series}`).toBe(
        ["a", "b"][part.series],
      );
    }
}

/** group [category, series] key → 그 칸의 항목. */
const seriesItem =
  (rows: readonly ChartRow[]) =>
  (key: string): Record<string, unknown> => {
    const [category, series] = JSON.parse(key) as [string, string];
    return { category, series, value: sumOf(rows, category, series) };
  };

describe("ADR-327 Phase 2 — part keys inside a band (category × series)", () => {
  for (const chartType of ["bar", "line", "area", "radar"] as const) {
    for (const stackType of ["dodged", "stacked"] as const) {
      if (chartType === "radar" && stackType === "stacked") continue;
      it(`${chartType} ${stackType} — each part's key reads back its one cell`, () => {
        const props = P({ chartType, color: "series", stackType });
        const targets = targetsOf(props, ROWS);
        expect(targets).toHaveLength(4);
        const n = expectPartItems(props, ROWS, targets, seriesItem(ROWS));
        expect(n).toBe(8);
        expectPartIdentity(ROWS, targets);
        // 부분의 히트 모양 — 막대는 상자, 선 · 면 · radar 는 점.
        for (const part of targets.flatMap((t) => t.parts ?? []))
          if (chartType === "bar") expect(part.rect).toBeDefined();
          else expect(typeof part.x).toBe("number");
        // 시리즈가 여럿인 띠는 대상 key 가 없다 (부분이 고른다).
        for (const t of targets) expect(t.selectKey).toBeUndefined();
      });
    }
  }

  it("radial stacked — each ring holds its series arcs", () => {
    const props = P({
      chartType: "radial",
      color: "series",
      stackType: "stacked",
    });
    const targets = targetsOf(props, ROWS);
    expect(expectPartItems(props, ROWS, targets, seriesItem(ROWS))).toBe(8);
    expectPartIdentity(ROWS, targets);
    for (const part of targets.flatMap((t) => t.parts ?? []))
      expect(part.arc).toBeDefined();
  });

  it("pie stacked — each ring's slice is a part", () => {
    const props = P({
      chartType: "pie",
      color: "series",
      stackType: "stacked",
    });
    const targets = targetsOf(props, ROWS);
    expect(expectPartItems(props, ROWS, targets, seriesItem(ROWS))).toBe(8);
  });

  it("single series — one part per band, its key = the band's key", () => {
    const rows = ROWS.filter((r) => r.series === "a");
    const props = P({ chartType: "bar", color: undefined });
    const targets = targetsOf(props, rows);
    for (const t of targets) {
      expect(t.parts).toHaveLength(1);
      expect(t.parts![0]!.selectKey).toBe(t.selectKey);
    }
  });

  it("columns form — key = [category, column name]", () => {
    const rows: ChartRow[] = ["Mon", "Tue", "Wed"].map((day, i) => ({
      day,
      desktop: 10 + i,
      mobile: 20 + i,
    }));
    const props = P({
      chartType: "bar",
      dimension: "day",
      dataMode: "columns",
      valueFields: ["desktop", "mobile"],
      color: undefined,
    });
    const targets = targetsOf(props, rows);
    expect(targets[0]!.parts!.map((p) => p.selectKey)).toEqual([
      JSON.stringify(["Mon", "desktop"]),
      JSON.stringify(["Mon", "mobile"]),
    ]);
    const n = expectPartItems(props, rows, targets, (key) => {
      const [day, column] = JSON.parse(key) as [string, string];
      const row = rows.find((r) => r.day === day)!;
      return { day, [column]: row[column] };
    });
    expect(n).toBe(6);
  });

  it("scatter columns — each point's key = [row key, column name]", () => {
    const rows: ChartRow[] = [
      { id: "r1", x: 1, p: 3, q: 4 },
      { id: "r2", x: 2, p: 5, q: 6 },
    ];
    const props = P({
      chartType: "scatter",
      dimension: "x",
      dataMode: "columns",
      valueFields: ["p", "q"],
      color: undefined,
    });
    const keys = targetsOf(props, rows)
      .map((t) => t.selectKey)
      .sort();
    expect(keys).toEqual(
      [
        ["r1", "p"],
        ["r1", "q"],
        ["r2", "p"],
        ["r2", "q"],
      ].map((k) => JSON.stringify(k)),
    );
    expect(chartItemsOf(props, rows, [JSON.stringify(["r2", "q"])])).toEqual([
      rows[1],
    ]);
  });

  it("scatter by series — each point (one row) keys by its row", () => {
    const rows: ChartRow[] = [
      { id: "r1", category: "1", series: "a", value: 3 },
      { id: "r2", category: "1", series: "b", value: 5 },
    ];
    const props = P({ chartType: "scatter", color: "series" });
    const targets = targetsOf(props, rows);
    expect(targets.map((t) => [t.rows, t.selectKey])).toEqual([
      [[0], "r1"],
      [[1], "r2"],
    ]);
  });

  it("time axis — a date's part key is its own date's cell", () => {
    const rows: ChartRow[] = [];
    for (let d = 0; d < 5; d++)
      for (const series of ["a", "b"])
        rows.push({
          category: `2024-01-0${5 - d}`,
          series,
          value: d + (series === "a" ? 1 : 10),
        });
    const props = P({
      chartType: "line",
      color: "series",
      dimensionScale: "time",
    });
    const targets = targetsOf(props, rows);
    expect(expectPartItems(props, rows, targets, seriesItem(rows))).toBe(10);
  });

  it("aggregate buckets — a bucket's parts have no key", () => {
    const rows: ChartRow[] = [];
    for (let i = 0; i < 40; i++)
      for (const series of ["a", "b"])
        rows.push({
          category: `c${String(i).padStart(2, "0")}`,
          series,
          value: i + 1,
        });
    const props = P({
      chartType: "bar",
      color: "series",
      budgetOverflow: "aggregate",
    });
    const targets = targetsOf(props, rows, TIGHT);
    expect(targets.length).toBeLessThan(40);
    for (const t of targets)
      if (t.rows.length > 2) expect(t.parts).toBeUndefined();
  });

  it("others (pie) — the others slice has no key; the rest read back", () => {
    const rows: ChartRow[] = Array.from({ length: 30 }, (_, i) => ({
      category: `c${String(i).padStart(2, "0")}`,
      value: 30 - i,
    }));
    const props = P({
      chartType: "pie",
      color: undefined,
      budgetOverflow: "others",
    });
    const targets = targetsOf(props, rows, TIGHT);
    expect(targets.length).toBeLessThan(30);
    const others = targets.filter((t) => t.rows.length > 1);
    expect(others).toHaveLength(1);
    expect(others[0]!.parts).toBeUndefined();
    expect(others[0]!.selectKey).toBeUndefined();
    const n = expectPartItems(props, rows, targets, (key) => {
      const [category] = JSON.parse(key) as [string];
      return {
        category,
        value: rows.find((r) => r.category === category)!.value,
      };
    });
    expect(n).toBe(targets.length - 1);
  });

  it("window — the window's categories keep their part keys", () => {
    const rows: ChartRow[] = [];
    for (let i = 0; i < 40; i++)
      for (const series of ["a", "b"])
        rows.push({
          category: `c${String(i).padStart(2, "0")}`,
          series,
          value: i + 1,
        });
    const props = P({
      chartType: "bar",
      color: "series",
      budgetOverflow: "window",
    });
    const scene = computeChartScene(props, rows, SIZE, TIGHT, {
      windowStart: 10,
    });
    const targets = [...(scene.targets ?? [])];
    expect(targets.length).toBeLessThan(40);
    expect(targets[0]!.parts!.map((p) => JSON.parse(p.selectKey))).toEqual([
      ["c10", "a"],
      ["c10", "b"],
    ]);
    expectPartItems(props, rows, targets, seriesItem(rows));
  });

  it("HC1 — without selection the scene is unchanged and carries no parts", () => {
    for (const chartType of [
      "bar",
      "line",
      "area",
      "radar",
      "radial",
      "pie",
    ] as const) {
      const base = {
        chartType,
        color: "series",
        stackType: "stacked" as const,
      };
      const off = computeChartScene(
        P({ ...base, selectionMode: undefined }),
        ROWS,
        SIZE,
      );
      const none = computeChartScene(
        P({ ...base, selectionMode: "none" }),
        ROWS,
        SIZE,
      );
      expect(JSON.stringify(none)).toBe(JSON.stringify(off));
      expect(off.targets?.some((t) => t.parts || t.selectKey)).toBe(false);
    }
  });
});

describe("ADR-327 Phase 2 — targets without the tooltip (breakdown §5 「대상 생성 조건」)", () => {
  beforeAll(async () => {
    await loadChartFamily("kpi");
    await loadChartFamily("category");
  });
  const rows: ChartRow[] = [
    { category: "Mon", value: 3 },
    { category: "Tue", value: 5 },
  ];
  const base = (chartType: string, extra: Partial<ChartProps> = {}) =>
    ({
      ...CHART_DEFAULT_PROPS,
      chartType,
      color: undefined,
      showTooltip: false,
      ...extra,
    }) as ChartProps;

  for (const chartType of ["bar", "lollipop", "gauge"]) {
    it(`${chartType} — a rule (interactive) or selection makes targets; neither, none`, () => {
      const count = (extra: Partial<ChartProps>) =>
        computeChartScene(base(chartType, extra), rows, SIZE).targets?.length ??
        0;
      expect(count({})).toBe(0);
      expect(count({ selectionMode: "none" })).toBe(0);
      expect(count({ interactive: true })).toBeGreaterThan(0);
      expect(count({ selectionMode: "single" })).toBeGreaterThan(0);
    });
  }

  it("!item — an interactive Chart that drew no target has no item; one that drew reads its marks", () => {
    const props = base("bar", { interactive: true });
    expect(chartItemsOf(props, rows, "all", [])).toEqual([]);
    const targets = computeChartScene(props, rows, SIZE).targets!;
    expect(chartItemsOf(props, rows, "all", targets)).toHaveLength(2);
  });
});

describe("ADR-327 Phase 2 — family column targets: rows and parts (stream · sonar · bump · radialArea · radialColumn · skyline)", () => {
  beforeAll(async () => {
    await loadChartFamily("category");
  });
  const familyProps = (chartType: string, selecting = true) =>
    ({
      ...CHART_DEFAULT_PROPS,
      chartType,
      color: "series",
      showTooltip: true,
      ...(selecting ? { selectionMode: "multiple" } : {}),
    }) as ChartProps;

  for (const chartType of [
    "stream",
    "sonar",
    "radialArea",
    "radialColumn",
    "skyline",
  ]) {
    it(`${chartType} — each column holds its rows; each part's key reads back its one cell`, () => {
      const props = familyProps(chartType);
      const targets = targetsOf(props, ROWS);
      expect(targets).toHaveLength(4);
      // 열의 행 = 그 범주의 행 모두 (시리즈 둘 다 그린다).
      for (const t of targets) {
        const category = ROWS[t.rows[0]!]!.category;
        expect(t.rows).toEqual(
          ROWS.flatMap((r, i) => (r.category === category ? [i] : [])),
        );
      }
      expect(expectPartItems(props, ROWS, targets, seriesItem(ROWS))).toBe(8);
      expectPartIdentity(ROWS, targets);
      // 툴팁만 켠 scene 도 열의 행은 같다 (부분만 없다 — HC1).
      const plain = targetsOf(familyProps(chartType, false), ROWS);
      expect(plain.map((t) => t.rows)).toEqual(targets.map((t) => t.rows));
      expect(plain.some((t) => t.parts)).toBe(false);
    });
  }

  it("bump — a part is the item's line at that period; its key is [item]", () => {
    const props = { ...familyProps("bump"), dataMode: "group" } as ChartProps;
    const targets = targetsOf(props, ROWS);
    expect(targets).toHaveLength(4);
    for (const t of targets)
      expect(t.parts!.map((p) => JSON.parse(p.selectKey))).toEqual([
        ["a"],
        ["b"],
      ]);
    const [item] = chartItemsOf(props, ROWS, [JSON.stringify(["a"])], targets);
    expect(item!.series).toBe("a");
  });
});

describe("ADR-327 Phase 2 — node and branch keys (breakdown §3 「노드 · 가지 key」)", () => {
  beforeAll(async () => {
    await loadChartFamily("network");
  });
  const net = (extra: Record<string, unknown>) =>
    ({
      ...CHART_DEFAULT_PROPS,
      showTooltip: true,
      selectionMode: "multiple",
      ...extra,
    }) as ChartProps;

  /** 키가 있는 대상마다 그 key 의 항목 하나 — 대상의 행을 합친 것. key 는 scene 안에서 서로 다르다. */
  function expectTargetItems(
    props: ChartProps,
    rows: readonly ChartRow[],
    targets: readonly ChartTarget[],
    item: (target: ChartTarget) => Record<string, unknown>,
  ): void {
    const keys = targets.flatMap((t) => (t.selectKey ? [t.selectKey] : []));
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of targets)
      if (t.selectKey)
        expect(chartItemsOf(props, rows, [t.selectKey], targets), t.id).toEqual(
          [item(t)],
        );
  }

  const FLOWS: ChartRow[] = [
    { from: "A", to: "B", v: 3 },
    { from: "A", to: "C", v: 2 },
    { from: "B", to: "C", v: 1 },
  ];
  const nodeItem = (rows: readonly ChartRow[]) => (t: ChartTarget) => {
    const sum = t.rows.reduce((s, r) => s + (rows[r]!.v as number), 0);
    const same = (col: string) =>
      t.rows.every((r) => rows[r]![col] === rows[t.rows[0]!]![col]);
    return {
      ...(same("from") ? { from: rows[t.rows[0]!]!.from } : {}),
      ...(same("to") ? { to: rows[t.rows[0]!]!.to } : {}),
      v: sum,
    };
  };

  for (const chartType of ["sankey", "chord"]) {
    it(`${chartType} — a node is [name]; its item merges the flows it touches`, () => {
      const props = net({
        chartType,
        sourceField: "from",
        targetField: "to",
        metric: "v",
      });
      const targets = targetsOf(props, FLOWS);
      const nodes = targets.filter((t) =>
        t.id.startsWith(chartType === "sankey" ? "node-" : "group-"),
      );
      expect(nodes.map((t) => JSON.parse(t.selectKey!)[0]).sort()).toEqual([
        "A",
        "B",
        "C",
      ]);
      for (const t of nodes)
        expect(JSON.parse(t.selectKey!)).toEqual([t.title]);
      expectTargetItems(props, FLOWS, nodes, nodeItem(FLOWS));
      // 노드 A = 흐름 A → B · A → C — 출발 열은 같아 남고 도착 열은 갈려 빠진다.
      expect(
        chartItemsOf(props, FLOWS, [JSON.stringify(["A"])], targets),
      ).toEqual([{ from: "A", v: 5 }]);
    });
  }

  const TREE: ChartRow[] = [
    { region: "East", city: "Seoul", v: 1 },
    { region: "East", city: "Busan", v: 2 },
    { region: "West", city: "LA", v: 3 },
    // 경로가 West 에서 끝난 행 — 부모에서 끝난 잎 (key 는 부모 경로 + "").
    { region: "West", city: "", v: 4 },
  ];
  const treeItem = (t: ChartTarget) => {
    const same = (col: string) =>
      t.rows.every((r) => TREE[r]![col] === TREE[t.rows[0]!]![col]);
    return {
      ...(same("region") ? { region: TREE[t.rows[0]!]!.region } : {}),
      ...(same("city") ? { city: TREE[t.rows[0]!]!.city } : {}),
      v: t.rows.reduce((s, r) => s + (TREE[r]!.v as number), 0),
    };
  };

  for (const chartType of ["treemap", "sunburst"]) {
    it(`${chartType} — every node keys by its tree path; a branch's key prefixes its leaves'`, () => {
      const props = net({
        chartType,
        pathFields: ["region", "city"],
        metric: "v",
      });
      const targets = targetsOf(props, TREE);
      const keys = targets.map((t) => JSON.parse(t.selectKey!) as string[]);
      expect(keys.map((k) => JSON.stringify(k)).sort()).toEqual(
        (chartType === "treemap"
          ? [
              ["East", "Busan"],
              ["East", "Seoul"],
              ["West", ""],
              ["West", "LA"],
            ]
          : [
              ["East"],
              ["East", "Busan"],
              ["East", "Seoul"],
              ["West"],
              ["West", ""],
              ["West", "LA"],
            ]
        )
          .map((k) => JSON.stringify(k))
          .sort(),
      );
      // 가지 key 는 그 가지 잎들 key 의 앞부분이다.
      for (const [i, t] of targets.entries())
        for (const r of t.rows) {
          const leafKey = keys.find(
            (k, j) => k.length === 2 && targets[j]!.rows.includes(r),
          )!;
          expect(leafKey.slice(0, keys[i]!.length)).toEqual(keys[i]);
        }
      expectTargetItems(props, TREE, targets, treeItem);
      // "all" = 그린 잎만 (가지를 두 번 세지 않는다).
      expect(chartItemsOf(props, TREE, "all", targets)).toHaveLength(4);
    });
  }
});

describe("ADR-327 Phase 2 — Codex 종료 판독 수리 (2026-12-02)", () => {
  beforeAll(async () => {
    await loadChartFamily("network");
  });

  it("stacked pie — a category drawn only in an inner ring has a target and its part key", () => {
    // Thu 는 바깥 고리 (a) 에 없고 안쪽 고리 (b) 에만 있다.
    const rows = ROWS.filter(
      (r) => !(r.category === "Thu" && r.series === "a"),
    );
    const props = P({
      chartType: "pie",
      color: "series",
      stackType: "stacked",
    });
    const targets = targetsOf(props, rows);
    const thu = targets.find((t) => t.title === "Thu");
    expect(thu, "Thu target").toBeDefined();
    expect(thu!.parts!.map((p) => p.selectKey)).toEqual([
      JSON.stringify(["Thu", "b"]),
    ]);
    // 히트는 그 조각을 그린 안쪽 고리.
    const part = thu!.parts![0]!;
    expect(thu!.arc!.r0).toBe(part.arc!.r0);
    expect(thu!.arc!.r1).toBe(part.arc!.r1);
    expect(expectPartItems(props, rows, targets, seriesItem(rows))).toBe(7);
  });

  it("stacked pie — an empty outer ring still leaves the drawn rings their targets", () => {
    const rows = ROWS.map((r) => (r.series === "a" ? { ...r, value: 0 } : r));
    const props = P({
      chartType: "pie",
      color: "series",
      stackType: "stacked",
    });
    const targets = targetsOf(props, rows);
    expect(targets).toHaveLength(4);
    expect(targets.flatMap((t) => t.parts ?? [])).toHaveLength(4);
  });

  for (const chartType of ["treemap", "sunburst"])
    it(`${chartType} — leaves whose names end in "/" keep distinct keys`, () => {
      const rows: ChartRow[] = [
        { region: "A/", v: 1 },
        { region: "B/", v: 2 },
      ];
      const targets = targetsOf(
        {
          ...CHART_DEFAULT_PROPS,
          chartType,
          pathFields: ["region"],
          metric: "v",
          showTooltip: true,
          selectionMode: "multiple",
        } as ChartProps,
        rows,
      );
      expect(targets.map((t) => t.selectKey).sort()).toEqual([
        JSON.stringify(["A/"]),
        JSON.stringify(["B/"]),
      ]);
    });
});
