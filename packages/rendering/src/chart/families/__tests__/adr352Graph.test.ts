/**
 * ADR-352 Phase 6 — 관계 2종 (Tree · Network). 기대값은 손으로 정한 것이다 (breakdown 「독립 판정 입력」) — 배치 함수를 부르지
 * 않는다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  computeChartScene,
  createChartInitialProps,
  loadChartFamily,
  type ChartFamily,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type PathMark,
} from "../../index";

let family: ChartFamily;
beforeAll(async () => {
  family = await loadChartFamily("graph");
});

const SIZE = { width: 640, height: 360 };
const propsOf = (
  chartType: "nodeTree" | "nodeLink",
  own: Partial<ChartProps>,
): ChartProps => {
  const { data: _data, ...made } = createChartInitialProps(chartType);
  return {
    ...made,
    targetField: "to",
    sourceField: "from",
    metric: "",
    color: "",
    // (도구 줄의 자리를 빼고 손으로 셀 수 있게.)
    nodeToggle: false,
    moveNodes: false,
    ...own,
  } as ChartProps;
};
const draw = (props: ChartProps, rows: readonly ChartRow[], size = SIZE) =>
  computeChartScene(props, rows, size, CHART_DEFAULT_METRICS);
const titles = (scene: ChartScene) => scene.targets!.map((t) => t.title);
const words = (scene: ChartScene) =>
  scene.marks.flatMap((m) => (m.kind === "text" ? [m.text] : []));
const codes = (scene: ChartScene) =>
  (scene.diagnostics ?? []).map((d) => [d.code, d.value]);
const byTitle = (scene: ChartScene, title: string) =>
  scene.targets!.find((t) => t.title === title)!;
/** 그 대상을 가리켰을 때 흐려지지 않는 이름. */
const litNames = (scene: ChartScene, id: string) =>
  scene.marks.flatMap((m) =>
    m.kind === "text" && m.focus!.includes(id) ? [m.text] : [],
  );
const numbers = (d: string) => (d.match(/-?[\d.]+/g) ?? []).map(Number);

describe("nodeTree", () => {
  const tree = (rows: readonly ChartRow[], own: Partial<ChartProps> = {}) =>
    draw(propsOf("nodeTree", own), rows);
  const CHAIN = [
    { to: "A", from: "" },
    { to: "B", from: "A" },
    { to: "C", from: "B" },
  ];

  it("같은 key 의 노드가 둘이면 자식의 부모를 정하지 않는다", () => {
    const own = tree([
      { to: "A", from: "" },
      { to: "B", from: "A", n: 1 },
      { to: "B", from: "A", n: 2 },
      { to: "C", from: "B" },
    ]);
    expect(titles(own)).toEqual(["A", "B", "B", "C"]);
    expect(new Set(own.targets!.map((t) => t.key)).size).toBe(4);
    expect(byTitle(own, "C").x).toBe(byTitle(own, "A").x);
    expect(codes(own)).toEqual([["rows.duplicate", "1"]]);
  });

  it("A→B→C 에서 B 를 접으면 C 가 대상에서 사라지고 B 에 숨긴 수가 붙는다", () => {
    expect(titles(tree(CHAIN))).toEqual(["A", "B", "C"]);
    const closed = tree(CHAIN, { collapsedNodes: ["B"] });
    expect(titles(closed)).toEqual(["A", "B"]);
    expect(words(closed)).toContain("B +1");
    // 표는 접힘과 무관하게 모두 읽는다.
    expect(
      titles(tree(CHAIN, { collapsedNodes: ["B"], everyTarget: true })),
    ).toEqual(["A", "B", "C"]);
  });

  it("방문자의 접힘이 있으면 비었어도 처음 접힘 대신이다", () => {
    const first = { openDepth: 1, collapsedNodes: ["A"] };
    expect(titles(tree(CHAIN, first))).toEqual(["A"]);
    expect(titles(tree(CHAIN, { openDepth: 1 }))).toEqual(["A", "B"]);
    expect(titles(tree(CHAIN, { ...first, visit: { closed: [] } }))).toEqual([
      "A",
      "B",
      "C",
    ]);
    const input = [CHAIN, SIZE, CHART_DEFAULT_METRICS] as const;
    expect(
      family.visit!.branches!(
        propsOf("nodeTree", { visit: { closed: ["A"] } }),
        ...input,
      ),
    ).toEqual([
      { key: "A", label: "A", closed: true },
      { key: "B", label: "B", closed: false },
    ]);
    expect(
      family.visit!.branches!(propsOf("nodeTree", { openDepth: 1 }), ...input),
    ).toMatchObject([{ closed: false }, { closed: true }]);
  });

  it("두 뿌리 · 같은 이름 · 고아 · 중복 · 순환 · 빈 key 를 구별한다", () => {
    const scene = tree(
      [
        { to: "r1", from: "", name: "Pump" },
        { to: "r2", from: null, name: "Pump" },
        { to: "a", from: "r2", name: "Valve" },
        { to: "a", from: "r1", name: "Second" },
        { to: "lost", from: "gone", name: "Orphan" },
        { to: "x", from: "z", name: "X" },
        { to: "z", from: "x", name: "Z" },
        { to: "under", from: "x", name: "Under" },
        { to: "self", from: "self", name: "Self" },
        { to: "", from: "r1", name: "No key" },
      ],
      { labelField: "name" },
    );
    expect(scene.targets!.map((t) => [t.key, t.title])).toEqual([
      ["r1", "Pump"],
      ["a\n3", "Second"],
      ["r2", "Pump"],
      ["a", "Valve"],
      ["lost", "Orphan"],
    ]);
    expect(codes(scene)).toEqual([
      ["values.excluded", "1"],
      ["rows.duplicate", "1"],
      ["tree.orphan", "1"],
      ["tree.cycle", "4"],
    ]);
    // 고아는 뿌리와 같은 단.
    expect(byTitle(scene, "Orphan").x).toBe(scene.targets![0]!.x);
    expect(byTitle(scene, "Valve").entries).toEqual([
      { label: "Parent", text: "Pump" },
    ]);
  });

  it("노드가 하나도 없으면 빈 그림, 모두 순환이어도 멈추지 않는다", () => {
    expect(tree([]).empty).toBe(true);
    expect(tree([{ to: "", from: "" }]).empty).toBe(true);
    const loop = tree([
      { to: "a", from: "b" },
      { to: "b", from: "a" },
    ]);
    expect(loop.empty).toBe(true);
    expect(codes(loop)).toEqual([["tree.cycle", "2"]]);
  });

  const WIDE = [
    { to: "R", from: "", hours: 100 },
    { to: "P", from: "R", hours: 40 },
    { to: "Q", from: "R", hours: 5 },
    { to: "p1", from: "P", hours: 7 },
    { to: "p2", from: "P", hours: 8 },
    { to: "p3", from: "P", hours: 9 },
    { to: "q1", from: "Q", hours: 1 },
  ];

  it("부모는 자식의 가운데, 끝은 고르게 — 가로 · 세로", () => {
    for (const [layout, along, across] of [
      ["horizontal", "x", "y"],
      ["vertical", "y", "x"],
    ] as const) {
      const scene = tree(WIDE, { treeLayout: layout });
      const at = (title: string) => byTitle(scene, title);
      const gap = at("p2")[across] - at("p1")[across];
      expect(gap).toBeGreaterThan(0);
      expect(at("p3")[across] - at("p2")[across]).toBeCloseTo(gap, 1);
      // 묶음 사이는 두 칸.
      expect(at("q1")[across] - at("p3")[across]).toBeCloseTo(gap * 2, 1);
      expect(at("P")[across]).toBeCloseTo(at("p2")[across], 1);
      expect(at("R")[across]).toBeCloseTo(
        (at("P")[across] + at("Q")[across]) / 2,
        1,
      );
      expect(at("P")[along]).toBe(at("Q")[along]);
      expect(at("p1")[along] - at("P")[along]).toBeCloseTo(
        at("P")[along] - at("R")[along],
        1,
      );
    }
  });

  it("방사형 — 뿌리가 가운데, 같은 단계는 같은 반지름", () => {
    const scene = tree(WIDE, { treeLayout: "radial" });
    const root = byTitle(scene, "R");
    expect([root.x, root.y]).toEqual([320, 180]);
    const far = (title: string) => {
      const t = byTitle(scene, title);
      return Math.hypot(t.x - 320, t.y - 180);
    };
    expect(far("P")).toBeCloseTo(far("Q"), 1);
    for (const leaf of ["p1", "p2", "p3", "q1"])
      expect(far(leaf)).toBeCloseTo(far("P") * 2, 1);
  });

  it("가리키면 조상 경로만 남고, 값은 행의 값 그대로다", () => {
    const scene = tree(WIDE, { metric: "hours" });
    expect(litNames(scene, byTitle(scene, "p2").id).sort()).toEqual([
      "P",
      "R",
      "p2",
    ]);
    expect(litNames(scene, byTitle(scene, "R").id)).toEqual(["R"]);
    expect(byTitle(scene, "R").entries).toEqual([
      { label: "Children", text: "2" },
      { label: "Value", text: "100" },
    ]);
  });

  it("가지와 잎의 id · 노드 key · 선택 key — 누르면 접히는 그림은 가지만 key 를 싣는다", () => {
    const keyed = (own: Partial<ChartProps>) =>
      tree(CHAIN, { idKey: "to", ...own }).targets!.map((t) => [
        t.id,
        t.key,
        t.selectKey,
      ]);
    expect(keyed({ selectionMode: "single" })).toEqual([
      ["branch-0", "A", "A"],
      ["branch-1", "B", "B"],
      ["leaf-2", "C", "C"],
    ]);
    expect(
      keyed({
        selectionMode: "single",
        visit: { press: true, closed: ["B"] },
      }),
    ).toEqual([
      ["branch-0", "A", "A"],
      ["branch-1", "B", "B"],
    ]);
    expect(keyed({ visit: { press: true } }).map((t) => t[2])).toEqual([
      "A",
      "B",
      undefined,
    ]);
    expect(keyed({}).map((t) => t[2])).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("긴 이름도 그림 밖으로 나가지 않고 예산을 넘으면 접는다", () => {
    const long = [
      { to: "항공기 추진 계통 전체 구성품 목록", from: "" },
      {
        to: "저압 터빈 모듈 조립체와 부속 배관 및 단열재 일체",
        from: "항공기 추진 계통 전체 구성품 목록",
      },
    ];
    for (const treeLayout of ["horizontal", "vertical", "radial"] as const)
      for (const m of tree(long, { treeLayout }).marks) {
        if (m.kind !== "text" || m.angle) continue;
        // (한글 한 자 0.9em, 그 밖 0.55em.)
        const w = [...m.text].reduce(
          (sum, c) =>
            sum +
            CHART_DEFAULT_METRICS.fontSize * (/[가-힣]/.test(c) ? 0.9 : 0.55),
          0,
        );
        const left =
          m.x - (m.anchor === "end" ? w : m.anchor === "middle" ? w / 2 : 0);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + w).toBeLessThanOrEqual(640);
      }
    const many = Array.from({ length: 1111 }, (_, i) => ({
      to: `n${i}`,
      from: i === 0 ? "" : `n${Math.floor((i - 1) / 10)}`,
    }));
    const scene = tree(many);
    // 1 + 10 + 100 — 마지막 단계 (1,000) 를 접는다.
    expect(scene.targets).toHaveLength(111);
    expect(codes(scene)).toEqual([["budget.rowsTruncated", "1111"]]);
  });
});

describe("nodeLink", () => {
  const net = (rows: readonly ChartRow[], own: Partial<ChartProps> = {}) =>
    draw(propsOf("nodeLink", own), rows);
  const LOOPS = [
    { from: "A", to: "B", n: 1 },
    { from: "A", to: "B", n: 2 },
    { from: "B", to: "A", n: 3 },
    { from: "A", to: "A", n: 4 },
  ];
  const lineOf = (scene: ChartScene, id: string) =>
    scene.targets!.find((t) => t.id === id)!.path!;

  it("A→B 둘 · B→A · A→A 는 노드 2 · 연결 4, 네 선이 모두 다른 길이다", () => {
    const scene = net(LOOPS, { metric: "n" });
    expect(scene.targets!.map((t) => t.id).sort()).toEqual([
      "link-0",
      "link-1",
      "link-2",
      "link-3",
      "node-0",
      "node-1",
    ]);
    const paths = [0, 1, 2, 3].map((i) => lineOf(scene, `link-${i}`));
    const middles = [0, 1, 2, 3].map((i) => {
      const t = scene.targets!.find((own) => own.id === `link-${i}`)!;
      return `${t.x},${t.y}`;
    });
    expect(new Set(paths).size).toBe(4);
    expect(new Set(middles).size).toBe(4);
    // A = 1 + 2 + 3 + 4 (자기 연결은 한 번), B = 6.
    expect(byTitle(scene, "A").entries).toEqual([
      { label: "Links", text: "4" },
      { label: "Weight", text: "10" },
    ]);
    expect(byTitle(scene, "B").entries[1]!.text).toBe("6");
    // 원 넓이 ∝ 가중치 합.
    const [a, b] = ["A", "B"].map((t) => byTitle(scene, t).dotR!);
    expect((b! / a!) ** 2).toBeCloseTo(0.6, 2);
  });

  const MESH = [
    ["Depot", "East"],
    ["Depot", "West"],
    ["East", "North"],
    ["West", "South"],
    ["South", "Depot"],
    ["North", "Shop"],
  ].map(([from, to]) => ({ from, to }));
  const places = (scene: ChartScene) =>
    Object.fromEntries(
      scene
        .targets!.filter((t) => t.key !== undefined)
        .map((t) => [t.key, [t.x, t.y]]),
    );

  it("행의 순서를 바꿔도 같은 자리이고, 노드는 그림 안에서 서로 떨어져 있다", () => {
    const first = places(net(MESH));
    expect(places(net([...MESH].reverse()))).toEqual(first);
    expect(
      places(net([3, 0, 5, 1, 4, 2].map((i) => ({ ...MESH[i]! })))),
    ).toEqual(first);
    const points = Object.values(first) as [number, number][];
    expect(points).toHaveLength(6);
    points.forEach(([x, y], i) => {
      expect(x > 12 && x < 628 && y > 12 && y < 348).toBe(true);
      for (const [x2, y2] of points.slice(i + 1))
        expect(Math.hypot(x - x2, y - y2)).toBeGreaterThan(30);
    });
  });

  it("옮긴 노드에 연결 · 대상 · `visit` 의 자리가 같이 따라간다", () => {
    const props = propsOf("nodeLink", {
      visit: { nodes: { Depot: [0.25, 0.5], Shop: [2, -1] } },
    });
    const scene = draw(props, MESH);
    // 그림 영역 = 12px 여백 안 616 × 336.
    expect(byTitle(scene, "Depot")).toMatchObject({ x: 166, y: 180 });
    // 밖으로 끈 노드는 원이 남는 자리까지.
    const shop = byTitle(scene, "Shop");
    expect([shop.x, shop.y]).toEqual([628 - shop.dotR!, 12 + shop.dotR!]);
    const line = numbers(lineOf(scene, "link-0"));
    expect(line.slice(0, 2)).toEqual([166, 180]);
    const south = numbers(lineOf(scene, "link-4"));
    expect(south.slice(-2)).toEqual([166, 180]);
    // 옮기지 않은 노드는 제자리다.
    expect(places(scene).East).toEqual(places(net(MESH)).East);

    const input = [props, MESH, SIZE, CHART_DEFAULT_METRICS] as const;
    const nodes = family.visit!.nodes!(...input);
    expect(nodes.map((n) => n.key)).toEqual([
      "Depot",
      "East",
      "North",
      "Shop",
      "South",
      "West",
    ]);
    expect(nodes[0]).toEqual({ key: "Depot", label: "Depot", at: [0.25, 0.5] });
    expect(family.visit!.nodeAt!(166, 180, ...input)).toEqual([0.25, 0.5]);
    const [x, y] = family.visit!.nodeAt!(-50, 999, ...input);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(1);
  });

  it("가리키면 노드는 이웃과 닿는 연결, 연결은 양 끝만 남는다", () => {
    const scene = net(MESH);
    const lit = (id: string) => ({
      names: litNames(scene, id).sort(),
      links: scene.marks.filter(
        (m) =>
          m.kind === "path" &&
          m.strokePaint === "neutral" &&
          m.focus!.includes(id),
      ).length,
    });
    expect(lit(byTitle(scene, "North").id)).toEqual({
      names: ["East", "North", "Shop"],
      links: 2,
    });
    expect(lit("link-3")).toEqual({ names: ["South", "West"], links: 1 });
  });

  it("그룹 — 출발 · 도착에서 모으고 갈리면 먼저 나온 것, 범례 값은 노드 수다", () => {
    const scene = net(
      [
        { from: "D", to: "a", g: "Depot", h: "Base" },
        { from: "D", to: "b", g: "Depot", h: "Base" },
        { from: "a", to: "S", g: "Shop", h: "" },
      ],
      {
        color: "g",
        kindField: "h",
        showLegend: true,
        legendPosition: "right",
        legendValues: "value",
      },
    );
    expect(
      scene.legend!.items.map((i) => [i.label, i.value?.text, i.focusKey]),
    ).toEqual([
      ["Depot", "1", 0],
      ["Base", "2", 1],
    ]);
    expect(codes(scene)).toEqual([["rows.duplicate", "a"]]);
    expect(byTitle(scene, "a").entries[0]).toMatchObject({
      label: "Group",
      text: "Base",
    });
    // 그룹이 없는 노드는 중립이고 범례 항목이 없다.
    expect(byTitle(scene, "S").entries.map((e) => e.label)).toEqual(["Links"]);
  });

  it("빠진 key 는 빼고 알리고, 가중치가 없거나 음수인 연결은 가는 선으로 남는다", () => {
    const scene = net(
      [
        { from: "A", to: "B", n: 10 },
        { from: "A", to: "", n: 5 },
        { from: null, to: "B", n: 5 },
        { from: "B", to: "C", n: null },
        { from: "C", to: "A", n: -3 },
      ],
      { metric: "n" },
    );
    expect(codes(scene)).toEqual([
      ["values.excluded", "2"],
      ["values.excluded", "2"],
    ]);
    expect(scene.targets).toHaveLength(6);
    expect(byTitle(scene, "B → C").entries[0]!.text).toBe("—");
    expect(byTitle(scene, "C").entries[1]!.text).toBe("0");
    const widths = scene.marks.flatMap((m) =>
      m.kind === "path" && m.strokePaint === "neutral"
        ? [(m as PathMark).strokeWidth]
        : [],
    );
    expect(widths).toEqual([3.25, 1.5, 1.5]);
    expect(net([]).empty).toBe(true);
    expect(net([{ from: "A", to: "" }]).empty).toBe(true);
  });

  it("연결의 선택 key 는 행, 노드는 제 key 다", () => {
    const scene = net(
      [
        { id: "L1", from: "A", to: "B" },
        { id: "L2", from: "B", to: "A" },
      ],
      { idKey: "id", selectionMode: "multiple" },
    );
    expect(scene.targets!.map((t) => t.selectKey)).toEqual([
      "L1",
      "L2",
      '["node","A"]',
      '["node","B"]',
    ]);
  });

  it("상한을 넘으면 가중치가 큰 노드 400 개만 그리고 알린다", () => {
    const rows = Array.from({ length: 900 }, (_, i) => ({
      from: "Hub",
      to: `n${i}`,
      n: i,
    }));
    const scene = net(rows, { metric: "n" });
    const nodes = scene.targets!.filter((t) => t.key !== undefined);
    expect(nodes).toHaveLength(400);
    expect(nodes.some((t) => t.key === "n899")).toBe(true);
    expect(nodes.some((t) => t.key === "n0")).toBe(false);
    expect(codes(scene)).toEqual([["budget.rowsTruncated", "900"]]);
    expect(net(rows, { metric: "n", everyTarget: true }).targets).toHaveLength(
      1801,
    );
  });
});
