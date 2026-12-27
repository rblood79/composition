/**
 * ADR-327 Phase 0 (G0) — 선택 단위 표 (breakdown §3 · 본문 Decision 2 · 3). 종류 × 형태마다 한 칸 — 표식 하나가
 * 선택 단위이고 그 key 종류는 「형태 + 키 역할이 채워졌는가」 로 정한다 (리뷰 m3). 사용자 결정 1 (2026-12-02 「표식
 * 하나」): 시리즈가 여럿인 종류는 범주 × 시리즈 한 칸이 단위다.
 *
 * 이 표가 정본이고 손으로 쓴다 (구현 출력으로 만들지 않는다). 테스트는 표가 행 정책 (`CHART_FORMS`) 과 어긋나지
 * 않는지만 본다 — 종류 · 형태 · 정책을 더하거나 바꾸면 이 표도 고쳐야 통과한다. Phase 1 이 `ChartTarget.selectKey`
 * 를 이 표대로 내고, 그때 각 칸의 실제 대상을 같은 표로 대조한다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { applyChartRowPolicy } from "../families/rowPolicy";
import { loadChartFamily } from "../families/registry";
import { CHART_FORMS } from "../roles";
import { chartSelectSpec } from "../selection";
import type { ChartRoleDef } from "../roles";
import type { ChartType } from "../types";

type RoleKey = ChartRoleDef["key"];

/** 표식 key 의 종류 (breakdown §3). `none` = 대상이 하나뿐 — 선택 없이 `onAction` 만. */
type KeyKind = "row" | "group" | "derived" | "none";

interface Unit {
  /** 형태 id · 행 정책 · 키 역할 — `CHART_FORMS` 와 같아야 한다. */
  form: string;
  rows: "sum" | "row" | "sample";
  policyKey: readonly RoleKey[];
  /** 무엇을 고르는가 (사람이 읽는 말). */
  unit: string;
  kind: KeyKind;
  /**
   * group key 를 이루는 값 — 역할 key, 또는 `$column` (columns 형태의 값 열 이름) · `$row` (행 key, Decision 4).
   * 행 정책의 키와 다를 수 있다 (bump · slope 는 시점 × 항목으로 묶어도 고르는 것은 항목의 선).
   */
  selectKey?: readonly (RoleKey | "$column" | "$row")[];
  /** 키 역할이 비면 (선택 역할) 바뀌는 종류 — sparkline 은 행마다, 범주 없는 gauge 는 대상 하나. */
  keyEmpty?: KeyKind;
  /**
   * 같은 그림의 두 번째 대상 종류 (sankey · chord 의 노드). 노드 key = `$node` — 노드 이름이고, 출발 · 도착 어느 열에서
   * 왔는지와 무관하다 (도착으로만 나오는 노드는 `sourceField` 값이 없다).
   */
  alsoTargets?: { unit: string; selectKey: readonly "$node"[] };
}

const BY_SERIES: RoleKey[] = ["dimension", "color"];
const BY_CATEGORY: RoleKey[] = ["dimension"];

/** 범주 × 시리즈 격자 종류 — group 형태 (결정 1: 표식 하나) + columns 형태 (범주 × 값 열). */
const cartesian = (): Unit[] => [
  {
    form: "group",
    rows: "sum",
    policyKey: BY_SERIES,
    unit: "표식 하나 (범주 × 시리즈)",
    kind: "group",
    selectKey: BY_SERIES,
  },
  {
    form: "columns",
    rows: "sum",
    policyKey: BY_CATEGORY,
    unit: "표식 하나 (범주 × 값 열)",
    kind: "group",
    selectKey: ["dimension", "$column"],
  },
];
const seriesGrid = (unit: string): Unit[] => [
  {
    form: "group",
    rows: "sum",
    policyKey: BY_SERIES,
    unit,
    kind: "group",
    selectKey: BY_SERIES,
  },
];
const categoryValue = (unit = "항목"): Unit[] => [
  {
    form: "group",
    rows: "sum",
    policyKey: BY_CATEGORY,
    unit,
    kind: "group",
    selectKey: BY_CATEGORY,
  },
];
const eachRow = (unit: string, form = "group"): Unit => ({
  form,
  rows: "row",
  policyKey: [],
  unit,
  kind: "row",
  selectKey: ["$row"],
});

/** 표본 전체에서 계산하는 형태. */
const sampled = (unit: string, kind: "row" | "derived"): Unit => ({
  form: "group",
  rows: "sample",
  policyKey: [],
  unit,
  kind,
  ...(kind === "row" ? { selectKey: ["$row"] as const } : {}),
});

const UNITS: Record<ChartType, readonly Unit[]> = {
  bar: cartesian(),
  line: cartesian(),
  area: cartesian(),
  radar: cartesian(),
  stream: cartesian(),
  skyline: cartesian(),
  pie: seriesGrid("조각"),
  radial: seriesGrid("고리"),
  sonar: seriesGrid("표식 하나 (범주 × 시리즈)"),
  radialArea: seriesGrid("표식 하나 (범주 × 시리즈)"),
  radialColumn: seriesGrid("막대 하나 (범주 × 시리즈)"),
  marimekko: seriesGrid("칸 (범주 × 시리즈)"),
  scatter: [
    eachRow("점"),
    {
      form: "columns",
      rows: "row",
      policyKey: [],
      unit: "점 (행 × 값 열)",
      kind: "row",
      selectKey: ["$row", "$column"],
    },
  ],
  radialScatter: [eachRow("점")],
  map: [eachRow("표시점")],
  // ADR-352 Phase 6 — 계산한 계단 · 칸은 계산 값이 항목이고, 밀도는 원표본의 점을 고른다.
  ecdf: [sampled("계단의 값 하나 (계산)", "derived")],
  hexbin: [sampled("육각 칸 (계산)", "derived")],
  density2d: [sampled("점", "row")],
  vectorField: [eachRow("화살표"), eachRow("화살표", "bearing")],
  nodeTree: [eachRow("노드")],
  // (연결 = 행. 노드는 그 노드의 연결 여럿이라 제 key 를 싣는다.)
  nodeLink: [eachRow("연결")],
  choropleth: categoryValue("나라"),
  bubbleMap: [eachRow("원")],
  routeMap: [eachRow("경로")],
  globe: [eachRow("표시점")],
  waterfall: [eachRow("단계")],
  candlestick: [eachRow("봉")],
  parallel: [eachRow("선", "columns")],
  gauge: [
    {
      form: "group",
      rows: "sum",
      policyKey: BY_CATEGORY,
      unit: "게이지 하나 (범주)",
      kind: "group",
      selectKey: BY_CATEGORY,
      keyEmpty: "none",
    },
  ],
  meter: [
    {
      form: "group",
      rows: "sum",
      policyKey: [],
      unit: "없음 — onAction 만",
      kind: "none",
    },
  ],
  bullet: categoryValue("항목 (행 띠)"),
  dumbbell: categoryValue("항목 (행 띠)"),
  lollipop: categoryValue(),
  segmented: categoryValue(),
  waffle: categoryValue(),
  funnel: categoryValue(),
  bubble: categoryValue(),
  barList: categoryValue(),
  pareto: categoryValue(),
  venn: categoryValue("영역 (집합 목록)"),
  wordCloud: categoryValue("낱말"),
  calendar: categoryValue("날짜 칸"),
  sparkline: [
    {
      form: "group",
      rows: "sum",
      policyKey: BY_CATEGORY,
      unit: "점",
      kind: "group",
      selectKey: BY_CATEGORY,
      keyEmpty: "row",
    },
  ],
  bump: [
    {
      form: "ranked",
      rows: "sum",
      policyKey: BY_SERIES,
      unit: "선 (항목)",
      kind: "group",
      selectKey: ["color"],
    },
    {
      form: "group",
      rows: "sum",
      policyKey: BY_SERIES,
      unit: "선 (항목)",
      kind: "group",
      selectKey: ["color"],
    },
  ],
  slope: [
    {
      form: "group",
      rows: "sum",
      policyKey: BY_SERIES,
      unit: "선 (항목)",
      kind: "group",
      selectKey: ["color"],
    },
    {
      form: "pair",
      rows: "sum",
      policyKey: ["color"],
      unit: "선 (항목)",
      kind: "group",
      selectKey: ["color"],
    },
  ],
  heatmap: [
    {
      form: "group",
      rows: "sum",
      policyKey: ["dimension", "rowField"],
      unit: "칸",
      kind: "group",
      selectKey: ["dimension", "rowField"],
    },
  ],
  histogram: [
    {
      form: "group",
      rows: "sample",
      policyKey: [],
      unit: "구간 막대 (계산)",
      kind: "derived",
    },
    {
      form: "binned",
      rows: "sum",
      policyKey: ["binStartField", "binEndField", "color"],
      unit: "구간 막대 (미리 센 구간)",
      kind: "group",
      selectKey: ["binStartField", "binEndField", "color"],
    },
  ],
  box: [
    {
      form: "group",
      rows: "sample",
      policyKey: [],
      unit: "상자 (범주)",
      kind: "group",
      selectKey: BY_CATEGORY,
    },
  ],
  ridgeline: [
    {
      form: "group",
      rows: "sample",
      policyKey: [],
      unit: "능선 (범주)",
      kind: "group",
      selectKey: BY_CATEGORY,
    },
  ],
  beeswarm: [
    {
      form: "group",
      rows: "sample",
      policyKey: [],
      unit: "점",
      kind: "row",
      selectKey: ["$row"],
    },
  ],
  treemap: [
    {
      form: "group",
      rows: "sum",
      policyKey: ["pathFields"],
      unit: "노드",
      kind: "group",
      selectKey: ["pathFields"],
    },
  ],
  sunburst: [
    {
      form: "group",
      rows: "sum",
      policyKey: ["pathFields"],
      unit: "노드",
      kind: "group",
      selectKey: ["pathFields"],
    },
  ],
  sankey: [
    {
      form: "group",
      rows: "sum",
      policyKey: ["sourceField", "targetField"],
      unit: "흐름",
      kind: "group",
      selectKey: ["sourceField", "targetField"],
      alsoTargets: { unit: "노드", selectKey: ["$node"] },
    },
  ],
  chord: [
    {
      form: "group",
      rows: "sum",
      policyKey: ["sourceField", "targetField"],
      unit: "흐름",
      kind: "group",
      selectKey: ["sourceField", "targetField"],
      alsoTargets: { unit: "마디", selectKey: ["$node"] },
    },
  ],
};

const TYPES = Object.keys(CHART_FORMS) as ChartType[];

describe("ADR-327 §3 — selection units (one row per type × form)", () => {
  it("covers every Chart type (54 — 기존 7 + family 47, ADR-352 Phase 6 의 10 포함)", () => {
    expect(Object.keys(UNITS).sort()).toEqual([...TYPES].sort());
    expect(TYPES).toHaveLength(54);
  });

  it.each(TYPES)("%s — forms · row policy match `CHART_FORMS`", (type) => {
    const forms = CHART_FORMS[type];
    expect(
      UNITS[type].map(({ form, rows, policyKey }) => ({
        form,
        rows,
        policyKey,
      })),
    ).toEqual(
      forms.map((form) => ({
        form: form.id,
        rows: form.rows,
        policyKey: [...form.key],
      })),
    );
  });

  it.each(TYPES)("%s — key kind follows the form (Decision 3)", (type) => {
    CHART_FORMS[type].forEach((form, index) => {
      const unit = UNITS[type][index];
      // 행마다 표식 = row (행 key).
      if (form.rows === "row") expect(unit.kind).toBe("row");
      // 합치는 형태: 키 역할이 없으면 대상 하나, 있으면 group.
      if (form.rows === "sum")
        expect(unit.kind).toBe(form.key.length === 0 ? "none" : "group");
      // 고를 수 있는 단위는 key 가 있고, 대상 하나 · 계산 표식은 역할로 된 key 가 없다.
      if (unit.kind === "group" || unit.kind === "row")
        expect(unit.selectKey?.length).toBeGreaterThan(0);
      else expect(unit.selectKey).toBeUndefined();
      // group key 의 역할은 그 형태가 쓰는 역할이다.
      const used = new Set(form.roles.map((use) => use.role));
      for (const part of unit.selectKey ?? [])
        if (part !== "$row" && part !== "$column")
          expect(used.has(part)).toBe(true);
      // 키 역할이 비면 묶지 않는 형태 — `applyChartRowPolicy` 는 스스로 합치지 않는 (`grouped` 아닌) `sum` 형태에서
      //   키 역할 하나라도 비면 행을 그대로 둔다 (`families/rowPolicy.ts`). 스스로 합치는 형태 (시리즈 격자 ·
      //   histogram binned) 는 빈 시리즈도 한 값으로 묶는다 — 단위가 그대로다.
      const keyMayVanish =
        form.rows === "sum" &&
        !form.grouped &&
        form.key.some(
          (key) =>
            form.roles.find((use) => use.role === key)?.required === false,
        );
      expect(unit.keyEmpty !== undefined).toBe(keyMayVanish);
      expect(unit.keyEmpty !== undefined).toBe(
        form.rows === "sum" && keyMayVanish,
      );
    });
  });
});

describe("ADR-327 §3 — key kinds as the row policy draws them (손계산 행)", () => {
  beforeAll(async () => {
    await loadChartFamily("kpi");
    await loadChartFamily("category");
    await loadChartFamily("layers");
    await loadChartFamily("distribution");
  });
  const props = (extra: Record<string, unknown>) =>
    ({ ...CHART_DEFAULT_PROPS, ...extra }) as never;
  const ROWS = [
    { name: "A", v: 1 },
    { name: "A", v: 2 },
    { name: "B", v: 3 },
  ];

  it("sparkline without a category — rows stay one per mark (`keyEmpty: row`)", () => {
    const read = (dimension: string) =>
      applyChartRowPolicy(
        props({ chartType: "sparkline", dimension, metric: "v" }),
        ROWS,
      );
    expect(read("").sources).toBeNull();
    expect(read("name").sources).toEqual([[0, 1], [2]]);
  });

  it("gauge without a category — every row is one target (`keyEmpty: none`)", () => {
    const read = (dimension: string) =>
      applyChartRowPolicy(
        props({ chartType: "gauge", dimension, metric: "v" }),
        ROWS,
      ).sources;
    expect(read("")).toEqual([[0, 1, 2]]);
    expect(read("name")).toEqual([[0, 1], [2]]);
  });

  it("histogram binned with no series still merges a repeated bin (group, own calculation)", () => {
    const scene = computeChartScene(
      props({
        chartType: "histogram",
        dataMode: "binned",
        binStartField: "s",
        binEndField: "e",
        countField: "n",
        color: "",
        showTooltip: true,
      }),
      [
        { s: 0, e: 10, n: 2 },
        { s: 0, e: 10, n: 3 },
        { s: 10, e: 20, n: 1 },
      ],
      { width: 480, height: 300 },
      CHART_DEFAULT_METRICS,
    );
    expect(scene.targets).toHaveLength(2);
  });
});

describe("ADR-327 §3.1 R1 — a two-series bar: band targets hold the marks (Phase 2 starts here)", () => {
  it("3 bands · 5 rects, each rect inside its band, entries per series — and no identity on the rect yet (F18)", () => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "bar",
        dimension: "q",
        metric: "v",
        color: "team",
        showTooltip: true,
      } as never,
      [
        { q: "Q1", team: "Sales", v: 3 },
        { q: "Q1", team: "Ops", v: 5 },
        { q: "Q2", team: "Sales", v: 4 },
        { q: "Q2", team: "Ops", v: 2 },
        { q: "Q3", team: "Sales", v: 6 },
      ],
      { width: 480, height: 300 },
      CHART_DEFAULT_METRICS,
    );
    const bands = scene.tooltip!.bands;
    expect(bands.map((b) => [b.label, b.entries.map((e) => e.label)])).toEqual([
      ["Q1", ["Sales", "Ops"]],
      ["Q2", ["Sales", "Ops"]],
      ["Q3", ["Sales"]],
    ]);
    const rects = scene.marks.filter((m) => m.kind === "rect");
    expect(rects).toHaveLength(5);
    const bandOf = (x: number, w: number) =>
      bands.findIndex(
        (b) => b.rect && x >= b.rect.x && x + w <= b.rect.x + b.rect.w,
      );
    expect(rects.map((r) => bandOf(r.x, r.w))).toEqual([0, 0, 1, 1, 2]);
    // Phase 2 — the 7 kinds give a target per band (the hover unit kept), its rows the band's rows.
    expect(
      scene.targets?.map((t) => [
        t.id,
        t.key,
        t.rows,
        // (a bar band lies in the plot — the target's hit rect is the band's.)
        JSON.stringify(t.rect) ===
          JSON.stringify(bands[Number(t.id.slice(5))].rect),
      ]),
    ).toEqual([
      ["band-0", "Q1", [0, 1], true],
      ["band-1", "Q2", [2, 3], true],
      ["band-2", "Q3", [4], true],
    ]);
    expect(rects.every((r) => !("selectKey" in r))).toBe(true);
  });
});

describe("ADR-327 §3 — a sankey node is named by its name, from either end", () => {
  beforeAll(() => loadChartFamily("network"));
  it("a node that is only a target has its own node target (no `sourceField` value of its own)", () => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "sankey",
        sourceField: "from",
        targetField: "to",
        metric: "v",
        showTooltip: true,
      } as never,
      [
        { from: "A", to: "B", v: 3 },
        { from: "A", to: "C", v: 2 },
      ],
      { width: 480, height: 300 },
      CHART_DEFAULT_METRICS,
    );
    const nodes = (scene.targets ?? [])
      .filter((t) => t.id.startsWith("node-"))
      .map((t) => t.title)
      .sort();
    expect(nodes).toEqual(["A", "B", "C"]);
  });
});

describe("ADR-327 Phase 1 — the key spec follows the table (`chartSelectSpec`)", () => {
  /** 그 형태의 역할을 모두 채운 props — 선택 역할도 (`keyEmpty` 는 따로 비운다). */
  const filled = (type: ChartType, index: number) => {
    const form = CHART_FORMS[type][index]!;
    const out: Record<string, unknown> = {
      ...CHART_DEFAULT_PROPS,
      chartType: type,
      dataMode: form.id,
    };
    for (const use of form.roles)
      out[use.role] =
        use.role === "valueFields" ||
        use.role === "pathFields" ||
        use.role.endsWith("Fields")
          ? [`${use.role}-a`, `${use.role}-b`]
          : use.role;
    return out as never;
  };

  it.each(TYPES)(
    "%s — kind · roles · value column as the table says",
    (type) => {
      UNITS[type].forEach((unit, index) => {
        const spec = chartSelectSpec(filled(type, index));
        expect(spec.kind).toBe(unit.kind);
        const roles = (unit.selectKey ?? []).filter(
          (part) => part !== "$row" && part !== "$column",
        );
        if (unit.kind === "group") expect(spec.roles).toEqual(roles);
        expect(spec.byColumn === true).toBe(
          (unit.selectKey ?? []).includes("$column"),
        );
        if (unit.keyEmpty) {
          const empty = { ...(filled(type, index) as object), dimension: "" };
          expect(chartSelectSpec(empty as never).kind).toBe(unit.keyEmpty);
        }
      });
    },
  );
});

describe("ADR-327 Phase 1 — targets carry the table's key (손계산 행, `selectionMode` on)", () => {
  beforeAll(async () => {
    await loadChartFamily("kpi");
    await loadChartFamily("category");
    await loadChartFamily("layers");
    await loadChartFamily("distribution");
    await loadChartFamily("network");
  });
  const SIZE = { width: 480, height: 300 };
  const keysOf = (extra: Record<string, unknown>, rows: object[]) =>
    (
      computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          showTooltip: true,
          selectionMode: "single",
          ...extra,
        } as never,
        rows as never,
        SIZE,
        CHART_DEFAULT_METRICS,
      ).targets ?? []
    ).map((t) => t.selectKey);

  it("without `selectionMode` the scene is as before — no target has a key (HC1)", () => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "lollipop",
        dimension: "name",
        metric: "v",
        showTooltip: true,
      } as never,
      [
        { name: "A", v: 1 },
        { name: "B", v: 2 },
      ],
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    expect(scene.targets?.length).toBe(2);
    expect(scene.targets!.every((t) => !("selectKey" in t))).toBe(true);
  });

  it("group — a merged category is one key: its role values as JSON", () => {
    expect(
      keysOf({ chartType: "lollipop", dimension: "name", metric: "v" }, [
        { name: "A", v: 1 },
        { name: "A", v: 2 },
        { name: "B", v: 3 },
      ]),
    ).toEqual(['["A"]', '["B"]']);
  });

  it("row — a sparkline without a category: each point is its row's key (`id` column)", () => {
    expect(
      keysOf({ chartType: "sparkline", dimension: "", metric: "v" }, [
        { id: "p1", v: 1 },
        { id: "p2", v: 3 },
      ]),
    ).toEqual(["p1", "p2"]);
  });

  it("derived — a histogram's bins are keyed by their target id", () => {
    const keys = keysOf(
      { chartType: "histogram", metric: "v", color: "" },
      [1, 2, 3, 11, 12, 30].map((v) => ({ v })),
    );
    expect(keys.length).toBeGreaterThan(0);
    expect(
      keys.every((key) => typeof key === "string" && key.startsWith("bin-")),
    ).toBe(true);
  });

  it("group by item — a slope line is the item (`color`), its periods merged", () => {
    expect(
      keysOf(
        { chartType: "slope", dimension: "t", color: "team", metric: "v" },
        [
          { t: "1", team: "X", v: 1 },
          { t: "1", team: "Y", v: 2 },
          { t: "2", team: "X", v: 2 },
          { t: "2", team: "Y", v: 1 },
        ],
      ).sort(),
    ).toEqual(['["X"]', '["Y"]']);
  });

  it("a bump's target is a period column (its lines are parts — Phase 2): no key", () => {
    expect(
      keysOf(
        { chartType: "bump", dimension: "t", color: "team", rankField: "r" },
        [
          { t: "1", team: "X", r: 1 },
          { t: "1", team: "Y", r: 2 },
          { t: "2", team: "X", r: 2 },
          { t: "2", team: "Y", r: 1 },
        ],
      ).every((key) => key === undefined),
    ).toBe(true);
  });

  it("sankey — a flow is [source, target]; a node is [node name] (Phase 2)", () => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "sankey",
        sourceField: "from",
        targetField: "to",
        metric: "v",
        showTooltip: true,
        selectionMode: "multiple",
      } as never,
      [
        { from: "A", to: "B", v: 3 },
        { from: "A", to: "C", v: 2 },
      ],
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const by = (prefix: string) =>
      (scene.targets ?? [])
        .filter((t) => t.id.startsWith(prefix))
        .map((t) => t.selectKey);
    expect(by("link-").sort()).toEqual(['["A","B"]', '["A","C"]']);
    // 노드 = [노드 이름] (breakdown §3 「노드 · 가지 key」) — 흐름 하나뿐인 노드 B 도 흐름 key 가 아니다.
    expect(by("node-").sort()).toEqual(['["A"]', '["B"]', '["C"]']);
  });

  it("a band of two series (stream) carries no key — its parts choose (Phase 2)", () => {
    const keys = keysOf(
      { chartType: "stream", dimension: "q", metric: "v", color: "s" },
      [
        { q: "Q1", s: "a", v: 1 },
        { q: "Q1", s: "b", v: 2 },
        { q: "Q2", s: "a", v: 3 },
        { q: "Q2", s: "b", v: 4 },
      ],
    );
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((key) => key === undefined)).toBe(true);
  });

  it("none — a meter has one target and no key", () => {
    expect(
      keysOf({ chartType: "meter", metric: "v" }, [{ v: 1 }, { v: 2 }]).every(
        (key) => key === undefined,
      ),
    ).toBe(true);
  });
});

/**
 * ADR-328 §6.2 — 레이어 행. 레이어 조합에서 표식 하나의 key 는 「어느 표식인가」 를 끝에 싣는다 (같은 행 · 같은 범주에서
 * 그린 표식이 둘 이상이라). 손으로 쓴 표다 — 직교 · 극좌표 묶음이 같은 표를 따른다. 레이어 없는 Chart 는 위의 표 그대로.
 */
interface LayerUnit {
  mark: string;
  unit: string;
  kind: "row" | "group";
  /** key 의 모양 — `$mark` = 327 의 표식 key, `$category` = 범주 값, `$row` = 행 key, `$id` = 레이어 id. */
  key: readonly [string, readonly string[]];
  /** `!item` 항목. */
  item: string;
}
const LAYER_UNITS: readonly LayerUnit[] = [
  {
    mark: "base 점 (레이어 조합의 산점도 · radialScatter)",
    unit: "점 하나",
    kind: "row",
    key: ["$mark", ["base"]],
    item: "그 원본 행",
  },
  {
    mark: "범주 레이어 (막대 · 선 · 면 · radialColumn · radialArea)",
    unit: "범주 하나의 그 레이어 표식",
    kind: "group",
    key: ["$category", ["layer", "$id"]],
    item: "범주 열 + 레이어 값의 합",
  },
  {
    mark: "점 레이어 (scatter · radialScatter)",
    unit: "점 하나",
    kind: "row",
    key: ["$row", ["layer", "$id"]],
    item: "그 원본 행",
  },
];

describe("ADR-328 §6.2 — layer units (targets carry the table's key)", () => {
  const rows = [
    { id: "r1", month: "A", x: 1, sales: 10, goal: 4 },
    { id: "r2", month: "B", x: 2, sales: 20, goal: 8 },
  ];
  /** scene 의 모든 선택 key — 대상과 그 부분. */
  const keysOf = (
    chartType: ChartType,
    dimension: string,
    layers: readonly { id: string; type: string; value: string }[],
  ) => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType,
        dimension,
        metric: "sales",
        selectionMode: "multiple",
        showTooltip: true,
        layers,
      } as never,
      rows,
      { width: 400, height: 400 },
      CHART_DEFAULT_METRICS,
    );
    return (scene.targets ?? []).flatMap((t) => [
      ...(t.selectKey !== undefined ? [t.selectKey] : []),
      ...(t.parts ?? []).map((p) => p.selectKey),
    ]);
  };
  const fill = (unit: LayerUnit, values: Record<string, string>): string =>
    JSON.stringify([
      values[unit.key[0]],
      unit.key[1].map((part) => values[part] ?? part),
    ]);
  const [BASE, CATEGORY, POINT] = LAYER_UNITS as [
    LayerUnit,
    LayerUnit,
    LayerUnit,
  ];

  it("three kinds of layer mark — and nothing else is keyed with a tail", () => {
    expect(LAYER_UNITS.map((u) => u.key[1][0])).toEqual([
      "base",
      "layer",
      "layer",
    ]);
  });

  it.each([
    ["bar", "line", "scatter"],
    ["line", "bar", "scatter"],
    ["area", "bar", "scatter"],
    ["radialColumn", "radialArea", "radialScatter"],
    ["radialArea", "radialColumn", "radialScatter"],
  ] as const)(
    "%s base — a %s layer is keyed by category, a %s layer by row; the base keeps its 327 key",
    (base, categoryLayer, pointLayer) => {
      const keys = keysOf(base, "month", [
        { id: "L1", type: categoryLayer, value: "goal" },
        { id: "L2", type: pointLayer, value: "goal" },
      ]);
      for (const [row, category] of [
        ["r1", "A"],
        ["r2", "B"],
      ] as const) {
        expect(keys).toContain(
          fill(CATEGORY, { $category: category, $id: "L1" }),
        );
        expect(keys).toContain(fill(POINT, { $row: row, $id: "L2" }));
        // base 범주 표식 — 기존 327 key (group — 범주 값).
        expect(keys).toContain(JSON.stringify([category]));
      }
      expect(keys.some((key) => key.includes('["base"]'))).toBe(false);
    },
  );

  it.each([
    ["scatter", "x", "line", "scatter"],
    ["radialScatter", "month", "radialColumn", "radialScatter"],
  ] as const)(
    '%s base — its points are wrapped [mark key, ["base"]]; layers as the table',
    (base, dimension, categoryLayer, pointLayer) => {
      const keys = keysOf(base, dimension, [
        { id: "L1", type: categoryLayer, value: "goal" },
        { id: "L2", type: pointLayer, value: "goal" },
      ]);
      for (const row of ["r1", "r2"]) {
        expect(keys).toContain(fill(BASE, { $mark: row }));
        expect(keys).toContain(fill(POINT, { $row: row, $id: "L2" }));
        // 감싸지 않은 base key 는 없다.
        expect(keys).not.toContain(row);
      }
      const category = dimension === "x" ? ["1", "2"] : ["A", "B"];
      for (const value of category)
        expect(keys).toContain(fill(CATEGORY, { $category: value, $id: "L1" }));
    },
  );
});
