/**
 * ADR-306 G4 — network family 손계산 fixture (breakdown §7.1 · 외부 oracle) + 진단 · 예산 · 크기 표.
 *
 * 수치는 ztd-charts 0.5.0 (`3c4376c`) 식을 손으로 푼 값이다 — 코드 출력으로 만들지 않았다:
 * - squarify [6, 3, 1] · 상자 10 × 6: 넓이 [36, 18, 6]. 첫 줄 side 6 — [36] 의 최악비 1, 18 을 더하면 4.5
 *   로 나빠져 멈춤 → 열 폭 36 / 6 = 6 → {0, 0, 6, 6}. 남은 4 × 6 은 side 4 — [18] 1.125, 6 을 더하면 6 →
 *   멈춤, 세로가 길어 행: 높이 18 / 4 = 4.5 → {6, 0, 4, 4.5}. 남은 4 × 1.5 → {6, 4.5, 4, 1.5}.
 * - 트리: 경로 [A x] 1 · [A y] 2 · [B z] 3 · [A x] 4 → A 7 (x 5 · 행 [0, 3] · y 2) · B 3 · 전체 10.
 *   sunburst 각도: A 0.7 바퀴 · B 0.3 바퀴, A 안 x 는 A 의 5 / 7.
 * - sankey: A→B 5 · A→C 3 · B→C 2 → 노드 값 = max(들어옴, 나감) A 8 · B 5 · C 5, 열 A 0 · B 1 · C 2 (가장
 *   긴 경로). A→B · B→A 순환은 되돌아가는 연결 1 → 진단 `links.cycle`.
 * - chord: [[0, 2], [1, 0]] · 틈 0 → 마디 크기 3 · 3 → 각 반 바퀴, 리본 출발 = 큰 쪽 (0 → 1 의 2).
 * - treemap 칸 넓이 합 = 그림 넓이 (틈 포함 — (w + 2)(h + 2)) · 부모 = 자식 합.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
} from "../../computeChartScene";
import { getChartDescriptor } from "../../authoring";
import { r2 } from "../../scales";
import {
  chartInkComposite,
  chartInkGradientMean,
  chartInkIsWhite,
} from "../../ink";
import { CHART_CATEGORICAL_HEX } from "../../../primitives/chartPaletteMap";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../../types";
import { categoryContext } from "../category/common";
import { networkFamily, NETWORK_TYPES } from "../network";
import { chordLayout, sankeyGraph, sankeyPlace } from "../network/flow";
import {
  buildTree,
  leaves,
  partitionAngles,
  squarify,
} from "../network/hierarchy";
import { sankeyModel } from "../network/links";
import { packCircles } from "../network/pack";
import { treemapLayout, treeModel } from "../network/tree";

type Type = (typeof NETWORK_TYPES)[number];
const SIZE = { width: 640, height: 360 };
const TAU = Math.PI * 2;
const props = (patch: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  ...patch,
});
const sampled = (type: Type, patch: Partial<ChartProps> = {}) => ({
  props: props({
    ...getChartDescriptor(type).defaults,
    chartType: type,
    showTooltip: true,
    ...networkFamily.sampleProps(type),
    ...patch,
  }),
  rows: networkFamily.sample(type) as ChartRow[],
});
const sceneOf = (
  type: Type,
  patch: Partial<ChartProps> = {},
  rows?: ChartRow[],
  size = SIZE,
): ChartScene => {
  const s = sampled(type, patch);
  return networkFamily.buildScene(
    s.props,
    rows ?? s.rows,
    size,
    CHART_DEFAULT_METRICS,
  );
};
const ctxOf = (type: Type, patch: Partial<ChartProps>, rows: ChartRow[]) =>
  categoryContext(
    sampled(type, patch).props,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    false,
  );

function finiteScene(scene: ChartScene): string[] {
  const bad: string[] = [];
  const check = (mark: Mark, where: string) => {
    for (const [key, value] of Object.entries(mark)) {
      if (typeof value === "number" && !Number.isFinite(value))
        bad.push(`${where}.${key}`);
      if (
        key === "d" &&
        typeof value === "string" &&
        /NaN|Infinity/.test(value)
      )
        bad.push(`${where}.d`);
      if (key === "bbox" && value && typeof value === "object")
        for (const [bk, bv] of Object.entries(value))
          if (typeof bv === "number" && !Number.isFinite(bv))
            bad.push(`${where}.bbox.${bk}`);
    }
  };
  scene.marks.forEach((m, i) => check(m, `marks[${i}]`));
  for (const t of scene.targets ?? [])
    if (![t.x, t.y].every(Number.isFinite)) bad.push(`target ${t.id}`);
  return bad;
}

/** treemap 의 칸 (묶음 상자가 아닌 것) — 가리킬 수 있는 path. */
const cellsOf = (scene: ChartScene) =>
  scene.marks.filter(
    (m): m is Extract<Mark, { kind: "path" }> =>
      m.kind === "path" && m.brighten !== undefined,
  );

describe("ADR-306 G4 — 계층 (손계산)", () => {
  it("squarify [6, 3, 1] · 10 × 6 → 세 상자 · 넓이 합 = 상자 넓이", () => {
    const rects = squarify([6, 3, 1], { x: 0, y: 0, w: 10, h: 6 });
    expect(rects).toEqual([
      { x: 0, y: 0, w: 6, h: 6 },
      { x: 6, y: 0, w: 4, h: 4.5 },
      { x: 6, y: 4.5, w: 4, h: 1.5 },
    ]);
    expect(rects.reduce((s, r) => s + r.w * r.h, 0)).toBeCloseTo(60, 9);
  });

  it("buildTree — 부모 = 자식 합 · 같은 경로는 한 잎 (행 [0, 3])", () => {
    const { root, excluded } = buildTree(
      [
        ["A", "x"],
        ["A", "y"],
        ["B", "z"],
        ["A", "x"],
      ],
      [1, 2, 3, 4],
    );
    expect(excluded).toBe(0);
    expect(root.value).toBe(10);
    const [a, b] = root.children;
    expect([a.label, a.value, b.label, b.value]).toEqual(["A", 7, "B", 3]);
    expect(a.children.map((c) => [c.label, c.value, c.rows])).toEqual([
      ["x", 5, [0, 3]],
      ["y", 2, [1]],
    ]);
  });

  it("경로가 다른 행 경로의 앞부분이면 (하위 분류 빈 칸) 그 값은 부모 이름의 자식 잎으로 남는다 (판독)", () => {
    const { root } = buildTree(
      [
        ["Gear", ""],
        ["Gear", "Socks"],
        ["Shoes", "Run"],
      ],
      [5, 7, 3],
    );
    expect(root.value).toBe(15);
    const gear = root.children[0];
    expect(gear.value).toBe(12);
    expect(gear.children.map((c) => [c.label, c.value, c.rows])).toEqual([
      ["Socks", 7, [1]],
      ["Gear", 5, [0]],
    ]);
    expect(gear.rows).toEqual([]);
  });

  it("partitionAngles — A 0.7 바퀴 · B 0.3 바퀴 · x 는 A 의 5 / 7", () => {
    const { root } = buildTree(
      [
        ["A", "x"],
        ["A", "y"],
        ["B", "z"],
        ["A", "x"],
      ],
      [1, 2, 3, 4],
    );
    const arcs = partitionAngles(root);
    const span = (label: string) => {
      const a = arcs.find((q) => q.node.label === label)!;
      return a.a1 - a.a0;
    };
    expect(span("A")).toBeCloseTo(0.7 * TAU, 9);
    expect(span("B")).toBeCloseTo(0.3 * TAU, 9);
    expect(span("x")).toBeCloseTo(0.7 * TAU * (5 / 7), 9);
  });

  it("treemap 배치 — 칸 넓이 합 = 그림 넓이 (틈 포함) · 머리글 없이 2 단계", () => {
    const ctx = ctxOf(
      "treemap",
      {},
      networkFamily.sample("treemap") as ChartRow[],
    );
    const model = treeModel(ctx, "descending")!;
    const plot = { x: 0, y: 0, w: 300, h: 200 };
    // 틈 기본 5 (reaviz `TreeMap` `paddingInner`, 2026-12-01) — 칸마다 오른쪽 · 아래 틈을 넣어 나눈다.
    const { cells } = treemapLayout(model, plot, 0);
    expect(cells.length).toBe(leaves(model.root).length);
    expect(cells.reduce((s, c) => s + c.rect.w * c.rect.h, 0)).toBeCloseTo(
      305 * 205,
      6,
    );
  });

  it("음수 · 결측 값은 0 + values.excluded", () => {
    const ctx = ctxOf("treemap", {}, [
      { category: "A", product: "x", share: 5 },
      { category: "A", product: "y", share: -3 },
      { category: "B", product: "z", share: null },
    ]);
    const model = treeModel(ctx, "descending")!;
    expect(model.root.value).toBe(5);
    expect(ctx.input.diagnostics.map((d) => d.code)).toContain(
      "values.excluded",
    );
  });
});

describe("treemap 칸 이름 줄바꿈 (reaviz `TreeMapLabel` `wrap` — 사용자 결정 2026-12-01)", () => {
  const LONG = "Enterprise annual subscription renewals";
  const texts = (rows: ChartRow[], size = { width: 240, height: 360 }) =>
    sceneOf("treemap", { showValueLabels: true }, rows, size).marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
    );

  it("칸보다 긴 이름은 단어 사이에서 줄을 바꾼다 — 말줄임 없이 이름 전체 · 비율은 그 아래 줄", () => {
    const all = texts([{ category: "A", product: LONG, share: 100 }]);
    const share = all.find((t) => t.text === "100%" && t.role === "value")!;
    const lines = all.filter(
      (t) => t.role === "value" && t.x === share.x && t.y < share.y,
    );
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((t) => t.text).join(" ")).toBe(LONG);
    // 줄 간격 = 글자 1.3 (12 × 1.3), 비율 줄도 같은 간격으로 이어진다.
    const ys = [...lines.map((t) => t.y), share.y];
    for (let k = 1; k < ys.length; k++)
      expect(ys[k] - ys[k - 1]).toBeCloseTo(15.6, 1);
  });

  it("줄이 다 들어가지 않는 낮은 칸은 마지막 줄을 말줄임한다", () => {
    // 칸 높이 ≈ 55 — 머리글 30 · 묶음 여백 5 (reaviz `TreeMap` 기본, 2026-12-01) 를 뺀 자리.
    const all = texts([{ category: "A", product: LONG, share: 100 }], {
      width: 240,
      height: 95,
    });
    const names = all.filter((t) => t.text.startsWith("Enterprise"));
    expect(names).toHaveLength(1);
    expect(all.some((t) => t.text.endsWith("…"))).toBe(true);
  });

  it("칸에 들어가는 이름은 그전처럼 한 줄", () => {
    const all = texts([{ category: "A", product: "Short", share: 100 }]);
    expect(all.filter((t) => t.text === "Short")).toHaveLength(1);
  });
});

describe("ADR-306 G4 — 흐름 (손계산)", () => {
  const link = (source: string, target: string, value: number, row = 0) => ({
    source,
    target,
    value,
    row,
  });

  it("sankey 노드 값 = max(들어옴, 나감) · 열 = 가장 긴 경로", () => {
    const g = sankeyGraph([
      link("A", "B", 5),
      link("A", "C", 3),
      link("B", "C", 2),
    ]);
    const by = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    expect([by.A.value, by.B.value, by.C.value]).toEqual([8, 5, 5]);
    expect([by.A.layer, by.B.layer, by.C.layer]).toEqual([0, 1, 2]);
    expect(g.back).toBe(0);
  });

  it("sankey 배치 — 같은 열 노드 높이 비율 = 값 비율 · 띠 폭 합 = 노드 높이", () => {
    const g = sankeyGraph([link("A", "C", 6), link("B", "C", 2)]);
    sankeyPlace(g, {
      x0: 0,
      y0: 0,
      width: 200,
      height: 100,
      nodeWidth: 10,
      nodePadding: 10,
    });
    const by = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    const h = (id: string) => by[id].y1 - by[id].y0;
    expect(h("A") / h("B")).toBeCloseTo(3, 9);
    expect(h("A") + h("B") + 10).toBeCloseTo(100, 6);
    expect(g.links.reduce((s, l) => s + l.width, 0)).toBeCloseTo(h("C"), 6);
    expect(by.C.x1).toBeCloseTo(200, 9);
  });

  it("sankey 순환 → 되돌아가는 연결 1 + links.cycle 진단 · 자기 자신 · 0 이하 값은 그리지 않는다", () => {
    const ctx = ctxOf("sankey", {}, [
      { source: "A", target: "B", value: 1 },
      { source: "B", target: "A", value: 1 },
      { source: "A", target: "A", value: 4 },
      { source: "B", target: "C", value: 0 },
    ]);
    const g = sankeyModel(ctx)!;
    expect(g.back).toBe(1);
    expect(g.dropped).toBe(2);
    const codes = ctx.input.diagnostics.map((d) => d.code);
    expect(codes).toContain("links.cycle");
    expect(codes).toContain("values.excluded");
  });

  it("sankey — 같은 출발 · 도착 행은 한 연결로 합산 (행 둘)", () => {
    const g = sankeyGraph([link("A", "B", 2, 0), link("A", "B", 3, 1)]);
    expect(g.links.map((l) => [l.value, l.rows])).toEqual([[5, [0, 1]]]);
  });

  it("chord [[0, 2], [1, 0]] · 틈 0 → 마디 반 바퀴씩 · 리본 출발 = 큰 쪽", () => {
    const { groups, chords } = chordLayout(
      [
        [0, 2],
        [1, 0],
      ],
      0,
    );
    expect(groups.map((g) => g.value)).toEqual([3, 3]);
    expect(groups[0].a1 - groups[0].a0).toBeCloseTo(Math.PI, 9);
    expect(chords).toHaveLength(1);
    expect([chords[0].source.index, chords[0].source.value]).toEqual([0, 2]);
    expect(chords[0].target.value).toBe(1);
  });
});

describe("ADR-306 G4 — network 4 종 scene (표본 · 경계 입력)", () => {
  for (const type of NETWORK_TYPES)
    for (const size of [
      { width: 320, height: 240 },
      { width: 640, height: 360 },
      { width: 160, height: 48 },
    ])
      it(`${type} ${size.width}×${size.height} 표본 — 마크 있음 · 숫자 유한 · 설정 오류 없음`, () => {
        const scene = sceneOf(type, {}, undefined, size);
        expect(finiteScene(scene)).toEqual([]);
        expect(
          (scene.diagnostics ?? []).filter((d) => d.severity === "error"),
        ).toEqual([]);
        if (size.width >= 320) {
          expect(scene.empty).toBe(false);
          expect(scene.marks.length).toBeGreaterThan(0);
          expect(scene.targets?.length ?? 0).toBeGreaterThan(0);
        }
      });

  for (const type of NETWORK_TYPES) {
    it(`${type} — 행 0 은 빈 상태 · 역할 비면 설정 오류`, () => {
      expect(sceneOf(type, {}, []).empty).toBe(true);
      const broken = sceneOf(type, {
        metric: "",
        pathFields: [],
        sourceField: "",
        targetField: "",
      });
      expect(broken.empty).toBe(true);
      expect(broken.diagnostics?.some((d) => d.code === "role.missing")).toBe(
        true,
      );
    });
    it(`${type} — 음수 · 0 · 결측 행에서도 숫자 유한`, () => {
      const s = sampled(type);
      const rows = s.rows.map((row, i) => {
        const out: ChartRow = { ...row };
        for (const [k, v] of Object.entries(row))
          if (typeof v === "number")
            out[k] = i % 3 === 0 ? -v : i % 3 === 1 ? 0 : null;
        return out;
      });
      expect(finiteScene(sceneOf(type, {}, rows))).toEqual([]);
    });
    it(`${type} — 항목 하나 · 긴 한국어 이름에서도 숫자 유한`, () => {
      const s = sampled(type);
      const longKo = s.rows.map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([k, v]) => [
            k,
            typeof v === "string" ? `아주 긴 한국어 이름 ${v}` : v,
          ]),
        ),
      );
      expect(finiteScene(sceneOf(type, {}, s.rows.slice(0, 1)))).toEqual([]);
      expect(finiteScene(sceneOf(type, {}, longKo))).toEqual([]);
    });
    it(`${type} — 항목이 아주 많아도 기하가 음수 · NaN 이 아니다`, () => {
      const s = sampled(type);
      const many: ChartRow[] = [];
      for (let k = 0; k < 120; k++)
        for (const row of s.rows)
          many.push(
            Object.fromEntries(
              Object.entries(row).map(([key, v]) => [
                key,
                typeof v === "string" ? `${v}-${k % 40}` : v,
              ]),
            ),
          );
      for (const size of [
        { width: 640, height: 360 },
        { width: 140, height: 78 },
        { width: 40, height: 30 },
      ]) {
        const scene = sceneOf(type, {}, many, size);
        expect(finiteScene(scene), `${size.width}`).toEqual([]);
        expect(
          scene.marks.filter((m) => m.kind === "rect" && (m.w < 0 || m.h < 0)),
          `${size.width}`,
        ).toEqual([]);
        expect(
          scene.marks.filter(
            (m) => m.kind === "path" && (m.bbox.w < 0 || m.bbox.h < 0),
          ),
          `${size.width}`,
        ).toEqual([]);
      }
    });
  }

  // 사용자 결정 2026-11-30 (reaviz 대조) — treemap · sunburst · sankey 는 팔레트 색 (그전 중립 + 강조 하나), chord 는 그대로.
  it("treemap · sunburst — 가장 위 묶음마다 팔레트 색 · 강조 없으면 흐리지 않는다", () => {
    const tm = sceneOf("treemap");
    const cells = cellsOf(tm);
    expect(cells.every((m) => m.fillPaint === undefined)).toBe(true);
    expect(new Set(cells.map((m) => m.fillSeries)).size).toBeGreaterThan(1);
    // 칸은 묶음 안 순서대로 0.62 → 0.36 (참조 — 사용자 결정 2026-12-28).
    expect(cells.every((m) => m.fillOpacity! >= 0.36)).toBe(true);
    const sb = sceneOf("sunburst");
    const arcs = sb.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillRule === "evenodd",
    );
    expect(arcs.every((m) => m.fillSeries !== undefined)).toBe(true);
    expect(new Set(arcs.map((m) => m.fillSeries)).size).toBeGreaterThan(1);
    // 강조가 없으면 고리 (안 1 · 바깥 0.85) 만 다르다.
    expect(new Set(arcs.map((m) => m.fillOpacity))).toEqual(new Set([1, 0.85]));
  });

  it("highlight 를 주면 그 잎 밖은 옅게 (treemap 0.35)", () => {
    const cells = cellsOf(sceneOf("treemap", { highlight: "max" }));
    expect(cells.filter((m) => m.fillOpacity! >= 0.36)).toHaveLength(1);
    expect(cells.filter((m) => m.fillOpacity! <= 0.22).length).toBe(
      cells.length - 1,
    );
  });

  it("sankey — 노드마다 팔레트 색 · 흐름은 출발 → 도착 노드 색 gradient", () => {
    const scene = sceneOf("sankey");
    const nodes = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    expect(new Set(nodes.map((m) => m.seriesIndex)).size).toBeGreaterThan(1);
    const links = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillGradient !== undefined,
    );
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) {
      const [from, to] = l.fillGradient!.stops;
      expect(from.series).toBe(l.fillSeries);
      expect(to.series).toBeDefined();
      expect(l.fillGradient!.x2).toBeGreaterThan(l.fillGradient!.x1);
    }
    // 출발과 도착 색이 다른 흐름이 있다.
    expect(
      links.some(
        (l) =>
          l.fillGradient!.stops[0].series !== l.fillGradient!.stops[1].series,
      ),
    ).toBe(true);
  });

  it("chord 는 그대로 — 가장 큰 마디만 accent", () => {
    const chord = sceneOf("chord");
    const groupArcs = chord.marks.filter(
      (m) => m.kind === "path" && m.fillRule === "evenodd",
    );
    expect(
      groupArcs.filter((m) => m.kind === "path" && m.fillPaint === "accent"),
    ).toHaveLength(1);
  });

  // 2026-11-30 판독 — 칸 안 이름은 그 칠의 해석된 색에서 검정 · 흰색을 고른다 (`ink.ts`). 미리 정한 역할은 밝은
  //   범주 칠에서 1.46 : 1, 테마가 mono 칸 색을 바꾸면 1.09 : 1 까지 떨어졌다.
  it("칸 안 이름 = 그 칸 칠 위 글자 (`inkOn` = 칸의 시리즈 자리) · 흐린 칸 · 이름 끔은 없음", () => {
    for (const palette of [undefined, "mono"] as const) {
      const tm = sceneOf("treemap", palette ? { palette } : {});
      const cells = cellsOf(tm);
      const inCell = tm.marks.filter(
        (m): m is Extract<Mark, { kind: "text" }> =>
          // (굵기 600 은 묶음 상자의 머리줄이다.)
          m.kind === "text" && m.inkOn !== undefined && m.weight !== 600,
      );
      expect(inCell.length).toBeGreaterThan(0);
      for (const t of inCell) {
        const cell = cells.find(
          ({ bbox: r }) =>
            t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.h,
        )!;
        expect([t.inkOn, t.inkAlpha]).toEqual([
          cell.fillSeries,
          cell.fillOpacity,
        ]);
        expect(t.paint).toBeUndefined();
      }
    }
    const sb = sceneOf("sunburst");
    const sbIn = sb.marks.filter(
      (m) => m.kind === "text" && m.inkOn !== undefined,
    );
    expect(sbIn.length).toBeGreaterThan(0);
    // 이름을 끄면 칸 안 글자 0.
    expect(
      sceneOf("treemap", { showValueLabels: false }).marks.filter(
        (m) => m.kind === "text" && m.inkOn !== undefined && m.weight !== 600,
      ),
    ).toEqual([]);
    // 흐린 칸 (highlight 밖) 은 바탕 글자 색 — inkOn 없음.
    const dim = sceneOf("treemap", { highlight: "max" });
    const dimRects = cellsOf(dim)
      .filter((m) => m.fillOpacity! < 0.36)
      .map((m) => m.bbox);
    expect(dimRects.length).toBeGreaterThan(0);
    for (const t of dim.marks)
      if (
        t.kind === "text" &&
        dimRects.some(
          (r) =>
            t.x >= r.x && t.x <= r.x + r.w && t.y >= r.y && t.y <= r.y + r.h,
        )
      )
        expect(t.inkOn).toBeUndefined();
  });

  it("검정 · 흰색 판정 — 어떤 칠이든 고른 쪽 대비 4.5 이상 (범주 8 · 경계 · 무작위 4,096 색)", () => {
    const lin = (c: number) =>
      c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    const check = (r: number, g: number, b: number) => {
      const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
      const white = 1.05 / (y + 0.05);
      const black = (y + 0.05) / 0.05;
      const chosen = chartInkIsWhite(r, g, b) ? white : black;
      expect(chosen).toBeGreaterThanOrEqual(4.5);
      expect(chosen).toBe(Math.max(white, black));
    };
    for (const hex of CHART_CATEGORICAL_HEX)
      check(
        parseInt(hex.slice(1, 3), 16) / 255,
        parseInt(hex.slice(3, 5), 16) / 255,
        parseInt(hex.slice(5, 7), 16) / 255,
      );
    for (let v = 0; v <= 255; v++) check(v / 255, v / 255, v / 255);
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let i = 0; i < 4096; i++) check(rand(), rand(), rand());
    // 2026-11-30 판독 — 경계 근처 #cf3986 도 검정 · 흰색 중 대비 큰 쪽 하나.
    check(0xcf / 255, 0x39 / 255, 0x86 / 255);
  });

  it("그라데이션 평균 = stop 위치로 가중 (위치 없음 · 역순 · 끝 밖은 CSS 처럼)", () => {
    const K = [0, 0, 0, 1] as const;
    const W = [1, 1, 1, 1] as const;
    const close = (got: readonly number[] | undefined, want: number[]) =>
      want.forEach((v, i) => expect(got![i]).toBeCloseTo(v, 6));
    // 위치 없음 = 0 · 1 → 반반
    close(
      chartInkGradientMean([{ color: K }, { color: W }]),
      [0.5, 0.5, 0.5, 1],
    );
    // 검정 0 ~ 95 % · 흰색 96 % ~ → 흰색 몫 0.045
    close(
      chartInkGradientMean([
        { color: K, position: 0 },
        { color: K, position: 0.95 },
        { color: W, position: 0.96 },
        { color: W, position: 1 },
      ]),
      [0.045, 0.045, 0.045, 1],
    );
    // 첫 stop 앞 (0 ~ 0.5) 은 그 색 · 사이 위치 없음은 고르게 · 앞보다 작은 위치는 앞 위치로
    close(
      chartInkGradientMean([
        { color: W, position: 0.5 },
        { color: K, position: 0.2 },
      ]),
      [0.5, 0.5, 0.5, 1],
    );
    expect(chartInkGradientMean([])).toBeUndefined();
    // 2026-11-30 판독 — 투명 stop 은 premultiplied 로 (투명 0 ~ 50 % · 흰색 50 % ~ = 흰색 반투명 0.5).
    const T = [0, 0, 0, 0] as const;
    close(
      chartInkGradientMean([
        { color: T, position: 0 },
        { color: T, position: 0.5 },
        { color: W, position: 0.5 },
      ]),
      [1, 1, 1, 0.5],
    );
    // 흰 바탕 위 그 바탕 + #00000066 칸 = #999999 → 검정 글자.
    const under = chartInkComposite(
      chartInkGradientMean([
        { color: T, position: 0 },
        { color: T, position: 0.5 },
        { color: W, position: 0.5 },
      ])!,
      [1, 1, 1, 1],
    );
    const cell = chartInkComposite([0, 0, 0, 0.4], [...under, 1]);
    expect(chartInkIsWhite(...cell)).toBe(false);
    // CSS stop 보정 — 지정 위치는 앞서 지정된 최대 위치로 먼저 (검정 95 % · 흰색 (빈) · 검정 5 % → 셋 다 95 %).
    close(
      chartInkGradientMean([
        { color: K, position: 0.95 },
        { color: W },
        { color: K, position: 0.05 },
      ]),
      [0, 0, 0, 1],
    );
  });

  it("반투명 칠은 바탕 위에 합성한 화면 색으로 판정 (#0000001a → 흰 바탕 위 #e5e5e5 = 검정 글자)", () => {
    const [r, g, b] = chartInkComposite([0, 0, 0, 0x1a / 255], [1, 1, 1, 1]);
    expect(Math.round(r * 255)).toBe(0xe5);
    expect(chartInkIsWhite(r, g, b)).toBe(false);
    // 어두운 바탕 위 옅은 흰색 = 어두움 → 흰 글자.
    const dark = chartInkComposite([1, 1, 1, 0.1], [0.1, 0.1, 0.1, 1]);
    expect(chartInkIsWhite(...dark)).toBe(true);
    // 바탕이 반투명이면 흰색 위에 먼저 합성한다.
    expect(chartInkComposite([0, 0, 0, 0], [0, 0, 0, 0])).toEqual([1, 1, 1]);
  });

  it("treemap labelKey value — 칸 안에 비율만 (이름 없음)", () => {
    const texts = sceneOf("treemap", { labelKey: "value" }).marks.filter(
      (m) => m.kind === "text" && m.inkOn !== undefined && m.weight !== 600,
    );
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.every((m) => m.kind === "text" && /%$/.test(m.text))).toBe(
      true,
    );
  });

  it("숫자 옵션이 NaN · 문자여도 기본값으로", () => {
    for (const patch of [
      { nodeWidth: Number.NaN, nodePadding: "x" as unknown as number },
      { padAngle: Number.NaN },
      { innerRadius: Number.NaN },
    ])
      for (const type of NETWORK_TYPES)
        expect(finiteScene(sceneOf(type, patch)), type).toEqual([]);
  });
});

// 사용자 2026-11-30 (reaviz 대조 — 놓친 hover 동작 1 · 2 · 3).
describe("hover — 경로 제목 · 강조 목록 · chord 흐리기", () => {
  const deep: ChartRow[] = [
    { a: "Asia", b: "Korea", c: "Seoul", v: 5 },
    { a: "Asia", b: "Korea", c: "Busan", v: 3 },
    { a: "Asia", b: "Japan", c: "Tokyo", v: 4 },
    { a: "Europe", b: "France", c: "Paris", v: 2 },
  ];
  it.each(["treemap", "sunburst"] as const)(
    "%s 툴팁 제목 = 뿌리 아래 첫 묶음부터 전체 경로",
    (type) => {
      const scene = sceneOf(
        type,
        { pathFields: ["a", "b", "c"], metric: "v" },
        deep,
      );
      const titles = (scene.targets ?? []).map((t) => t.title);
      expect(titles).toContain("Asia › Korea › Seoul");
      expect(titles).toContain("Europe › France › Paris");
    },
  );

  it.each(["treemap", "sunburst"] as const)(
    "%s — 칸 · 조각마다 자기 대상 하나에 밝아진다",
    (type) => {
      const scene = sceneOf(type);
      const ids = new Set((scene.targets ?? []).map((t) => t.id));
      const lit = scene.marks.filter(
        (m) => (m.kind === "rect" || m.kind === "path") && m.brighten,
      ) as { brighten: readonly string[] }[];
      expect(lit.length).toBe(ids.size);
      for (const m of lit) {
        expect(m.brighten).toHaveLength(1);
        expect(ids.has(m.brighten[0])).toBe(true);
      }
    },
  );

  it("chord — 띠: 그 띠 + 양 끝 마디 · 마디: 그 마디 + 이어진 띠 + 이웃 마디 (+ 이름)", () => {
    const scene = sceneOf("chord");
    const targets = scene.targets ?? [];
    const ribbons = targets.filter((t) => t.id.startsWith("chord-"));
    expect(ribbons.length).toBeGreaterThan(0);
    // 띠 대상은 띠 모양 전체가 히트 영역.
    for (const t of ribbons) expect(t.path).toMatch(/^M/);
    const kept = (id: string) =>
      scene.marks.filter((m) => m.kind !== "line" && m.focus?.includes(id));
    for (const t of ribbons) {
      const [, s, g] = t.id.match(/^chord-(\d+)-(\d+)$/)!;
      const paths = kept(t.id).filter((m) => m.kind === "path");
      // 띠 하나 + 마디 호 (같은 마디끼리면 하나, 아니면 둘).
      expect(paths).toHaveLength(s === g ? 2 : 3);
    }
    const group = targets.find((t) => t.id === "group-0")!;
    const ribbonsOf0 = ribbons.filter((t) =>
      /^chord-(0-\d+|\d+-0)$/.test(t.id),
    );
    const keptPaths = kept(group.id).filter((m) => m.kind === "path");
    const neighbours = new Set(
      ribbonsOf0.flatMap((t) => t.id.slice(6).split("-")),
    );
    neighbours.add("0");
    expect(keptPaths).toHaveLength(ribbonsOf0.length + neighbours.size);
    // 모든 띠 · 마디 · 이름이 흐리기 대상 (`focus` 있음).
    expect(
      scene.marks.filter((m) => m.kind !== "line" && m.focus === undefined),
    ).toHaveLength(0);
  });
});

/**
 * bubble — 원 채우기 (reaviz `BubbleChart` — 2026-12-01). 배치는 d3-hierarchy 3.1.2 `pack().padding(3)` 를 옮긴 것이다
 * (scratchpad 에서 원본과 대조 — 좌표 · 반지름 차이 3e-14). 여기서는 배치가 지켜야 할 성질을 본다.
 */
describe("bubble — 원 채우기", () => {
  const VALUES = [4800, 2900, 2400, 1700, 1500, 1100, 900, 700, 450, 300];
  it("원끼리 겹치지 않고 · 상자 안 · 넓이 ∝ 값 · 같은 입력이면 같은 배치", () => {
    const circles = packCircles(VALUES, 480, 320, 3);
    for (let i = 0; i < circles.length; i++) {
      const a = circles[i];
      expect(a.x - a.r).toBeGreaterThanOrEqual(-1e-6);
      expect(a.x + a.r).toBeLessThanOrEqual(480 + 1e-6);
      expect(a.y - a.r).toBeGreaterThanOrEqual(-1e-6);
      expect(a.y + a.r).toBeLessThanOrEqual(320 + 1e-6);
      for (let j = i + 1; j < circles.length; j++) {
        const b = circles[j];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
      }
      // 반지름² 비 = 값 비.
      expect(a.r ** 2 / circles[0].r ** 2).toBeCloseTo(
        VALUES[i] / VALUES[0],
        6,
      );
    }
    expect(packCircles(VALUES, 480, 320, 3)).toEqual(circles);
    // 하나도 상자 가운데에 놓인다 (반지름 = 짧은 변 / 2 에서 틈 배율만큼 작다 — d3 와 같다).
    const one = packCircles([5], 200, 100, 3)[0];
    expect([one.x, one.y]).toEqual([100, 50]);
    expect(one.r).toBeGreaterThan(45);
    expect(one.r).toBeLessThan(50);
  });

  it("scene — 항목마다 원 하나 · 팔레트 색 · 히트 = 그린 원 · 강조 = 그 원", () => {
    const scene = sceneOf("bubble");
    const circles = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> => m.kind === "path",
    );
    expect(circles).toHaveLength(10);
    expect(circles.map((c) => c.fillSeries)).toEqual(
      VALUES.map((_, k) => k % CHART_DEFAULT_METRICS.seriesCount),
    );
    expect(circles.every((c) => c.fillOpacity === 1)).toBe(true);
    const targets = scene.targets ?? [];
    expect(targets.map((t) => t.id)).toEqual(VALUES.map((_, k) => `item-${k}`));
    targets.forEach((t, k) => {
      expect(t.path).toBe(circles[k].d);
      expect(circles[k].brighten).toEqual([t.id]);
    });
    expect(targets[0].title).toBe("United States");
    // 큰 원은 이름 + 값, 글자는 칠 위 대비 (`inkOn` = 그 원의 색).
    const texts = scene.marks.filter((m) => m.kind === "text");
    expect(
      texts.some((t) => t.kind === "text" && t.text === "United States"),
    ).toBe(true);
    for (const t of texts) if (t.kind === "text") expect(t.inkOn).toBeDefined();
  });

  it("reaviz 프로퍼티 — mask (빗금) · glow → fillPattern · glow, 이름은 단어 사이 줄바꿈", () => {
    const paths = (s: ChartScene) =>
      s.marks.filter(
        (m): m is Extract<Mark, { kind: "path" }> => m.kind === "path",
      );
    const striped = sceneOf("bubble", { fillPattern: "stripes" });
    expect(paths(striped).every((p) => p.fillPattern === "stripes")).toBe(true);
    // 빗금 칠은 대부분 비어 있다 — 글자는 바탕 글자색.
    expect(
      striped.marks.every((m) => m.kind !== "text" || m.inkOn === undefined),
    ).toBe(true);
    expect(paths(sceneOf("bubble", { glow: true })).every((p) => p.glow)).toBe(
      true,
    );
    expect(paths(sceneOf("bubble")).some((p) => p.glow || p.fillPattern)).toBe(
      false,
    );
    // 긴 이름 — 큰 원 하나에 단어 사이로 여러 줄 (가운데 정렬 · 줄 간격 같다).
    const scene = sceneOf(
      "bubble",
      {},
      [{ country: "Republic of the Congo and Friends", visitors: 100 }],
      { width: 160, height: 140 },
    );
    const lines = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
    );
    expect(lines.length).toBeGreaterThan(2);
    expect(
      lines
        .slice(0, -1)
        .map((l) => l.text)
        .join(" "),
    ).toBe("Republic of the Congo and Friends");
    expect(lines.at(-1)!.text).toBe("100");
    const gaps = lines.slice(1).map((l, j) => r2(l.y - lines[j].y));
    expect(new Set(gaps).size).toBe(1);
  });

  it("정렬 · 강조 · 0 이하 값", () => {
    const sorted = sceneOf("bubble", { sort: "ascending" });
    expect(sorted.targets?.[0].title).toBe("Mexico");
    const hi = sceneOf("bubble", { highlight: ["Japan"] });
    const fills = hi.marks.flatMap((m) =>
      m.kind === "path" ? [m.fillOpacity] : [],
    );
    expect(fills.filter((o) => o === 1)).toHaveLength(1);
    expect(fills.filter((o) => o === 0.35)).toHaveLength(9);
    const rows = [
      { country: "A", visitors: 5 },
      { country: "B", visitors: 0 },
      { country: "C", visitors: -2 },
    ];
    const scene = sceneOf("bubble", {}, rows);
    expect(scene.targets).toHaveLength(1);
    expect(scene.diagnostics?.map((d) => d.code)).toContain("values.excluded");
  });
});

/**
 * reaviz 프로퍼티 대응 (2026-12-01). 열 정렬 손계산 — 연결 A→B · B→C · A→C · D→C (깊이 A 0 · B 1 · C 2 · D 0,
 * 높이 = 끝까지 가장 긴 경로 A 2 · B 1 · C 0 · D 1, 최대 깊이 2):
 * - justify: 나가는 연결 없는 C 는 마지막 열 → A 0 · B 1 · C 2 · D 0
 * - left = 깊이 → 같다 / right = 2 − 높이 → A 0 · B 1 · C 2 · D 1
 * - center: 들어오는 연결 있으면 깊이, 없으면 (나가는 대상 깊이 최솟값 − 1) → D = 2 − 1 = 1
 */
describe("reaviz 프로퍼티 — sankey · treemap", () => {
  const link = (source: string, target: string, value: number) => ({
    source,
    target,
    value,
    row: 0,
  });
  const links = [
    link("A", "B", 4),
    link("B", "C", 4),
    link("A", "C", 2),
    link("D", "C", 1),
  ];
  const layers = (align: "justify" | "left" | "right" | "center") => {
    const g = sankeyGraph(links, align);
    return Object.fromEntries(g.nodes.map((n) => [n.id, n.layer]));
  };
  it("nodeAlign — justify · left · right · center (d3-sankey 정의)", () => {
    expect(layers("justify")).toEqual({ A: 0, B: 1, C: 2, D: 0 });
    expect(layers("left")).toEqual({ A: 0, B: 1, C: 2, D: 0 });
    expect(layers("right")).toEqual({ A: 0, B: 1, C: 2, D: 1 });
    expect(layers("center")).toEqual({ A: 0, B: 1, C: 2, D: 1 });
    // left 는 끝 노드를 마지막 열로 보내지 않는다 — 짧은 갈래 E 는 깊이 1 그대로.
    const g = sankeyGraph([...links, link("A", "E", 1)], "left");
    expect(g.nodes.find((n) => n.id === "E")!.layer).toBe(1);
    const j = sankeyGraph([...links, link("A", "E", 1)], "justify");
    expect(j.nodes.find((n) => n.id === "E")!.layer).toBe(2);
  });
  it("scene 이 nodeAlign 을 읽는다 (prop → 노드 x)", () => {
    const rows = links.map((l) => ({
      from: l.source,
      to: l.target,
      value: l.value,
    }));
    const p = { sourceField: "from", targetField: "to", metric: "value" };
    const xOf = (scene: ChartScene, id: string) =>
      scene.targets!.find((t) => t.title === id)!.x;
    const justify = sceneOf("sankey", p, rows);
    const right = sceneOf("sankey", { ...p, nodeAlign: "right" }, rows);
    expect(xOf(right, "D")).toBeGreaterThan(xOf(justify, "D"));
  });
  it("nodeLabelPosition inside (기본) — 양 끝 열 자리를 비우지 않고 이름은 그림 안쪽", () => {
    const outside = sceneOf("sankey", { nodeLabelPosition: "outside" });
    // 기본 = inside (reaviz `Sankey` `labelPosition`, 2026-12-01).
    const inside = sceneOf("sankey");
    const nodes = (s: ChartScene) =>
      s.marks.filter((m) => m.kind === "rect") as Extract<
        Mark,
        { kind: "rect" }
      >[];
    const left = (s: ChartScene) => Math.min(...nodes(s).map((m) => m.x));
    const right = (s: ChartScene) =>
      Math.max(...nodes(s).map((m) => m.x + m.w));
    // 바깥 이름표는 양 끝에 자리를 비운다 — 안쪽이면 노드가 그림 끝까지.
    expect(left(inside)).toBeLessThan(left(outside));
    expect(right(inside)).toBeGreaterThan(right(outside));
    // 이름 글자가 그림 영역 안 (첫 열 이름은 노드 오른쪽).
    const texts = inside.marks.filter(
      (m) => m.kind === "text" && m.role === "value",
    ) as Extract<Mark, { kind: "text" }>[];
    const l0 = left(inside);
    const firstCol = texts.filter((t) => t.x > l0 && t.x < l0 + 40);
    expect(firstCol.length).toBeGreaterThan(0);
    expect(firstCol.every((t) => t.anchor === "start")).toBe(true);
  });
  it("treemap tilePadding · tileLabelAlign — 칸 사이 틈 · 글자 가로 자리", () => {
    const rects = (s: ChartScene) => cellsOf(s).map((m) => m.bbox);
    const base = sceneOf("treemap");
    const wide = sceneOf("treemap", { tilePadding: 8 });
    const area = (s: ChartScene) => rects(s).reduce((a, r) => a + r.w * r.h, 0);
    // 틈이 넓으면 칠한 넓이가 준다.
    expect(area(wide)).toBeLessThan(area(base));
    const names = (s: ChartScene) =>
      s.marks.filter(
        (m) => m.kind === "text" && m.inkOn !== undefined && m.weight !== 600,
      ) as Extract<Mark, { kind: "text" }>[];
    expect(names(base).every((t) => t.anchor === "start")).toBe(true);
    expect(
      names(sceneOf("treemap", { tileLabelAlign: "middle" })).every(
        (t) => t.anchor === "middle",
      ),
    ).toBe(true);
    expect(
      names(sceneOf("treemap", { tileLabelAlign: "end" })).every(
        (t) => t.anchor === "end",
      ),
    ).toBe(true);
  });
});
