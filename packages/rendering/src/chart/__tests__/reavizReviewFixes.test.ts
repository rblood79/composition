/**
 * reaviz 새 종류 (2026-12-01) 의 Codex 종료 판독 수리 — 각 경우는 판독이 낸 재현 입력이다. 되돌리면 실패한다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { categoryFamily } from "../families/category";
import { networkFamily } from "../families/network";
import { circleOverlap, vennLayout } from "../families/network/venn";
import { loadChartFamily } from "../families/registry";
import type { ChartFamily } from "../families/types";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  FamilyChartType,
  Mark,
} from "../types";

const SIZE = { width: 480, height: 300 };
type PathMark = Extract<Mark, { kind: "path" }>;
type RectMark = Extract<Mark, { kind: "rect" }>;
type TextMark = Extract<Mark, { kind: "text" }>;

const sceneOf = (
  family: ChartFamily,
  type: FamilyChartType,
  rows: readonly ChartRow[] = family.sample(type),
  patch: Partial<ChartProps> = {},
  size = SIZE,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(type).defaults,
      chartType: type,
      ...family.sampleProps(type),
      showTooltip: true,
      ...patch,
    } as ChartProps,
    rows,
    size,
    CHART_DEFAULT_METRICS,
  );
const isEmpty = (s: ChartScene) =>
  s.marks.some((m) => m.kind === "text" && m.role === "empty");

beforeAll(async () => {
  await Promise.all([loadChartFamily("category"), loadChartFamily("network")]);
});

describe("Radial Area", () => {
  it("툴팁 고리 각도 = 라디안 — 범주 k 의 바큇살 위 점은 k 의 대상에만 든다 (FamilySceneHost 판정과 같은 식)", () => {
    const s = sceneOf(categoryFamily, "radialArea");
    const targets = s.targets ?? [];
    expect(targets.length).toBe(24);
    const tau = Math.PI * 2;
    targets.forEach((t, k) => {
      const arc = t.arc!;
      const angle = (tau * k) / targets.length;
      const r = arc.r1 / 2;
      const x = arc.cx + r * Math.sin(angle);
      const y = arc.cy - r * Math.cos(angle);
      const hits = targets.filter((u) => {
        const { cx, cy, r0, r1, a0, a1 } = u.arc!;
        const d = Math.hypot(x - cx, y - cy);
        const a = (Math.atan2(x - cx, cy - y) + tau) % tau;
        const within = (v: number) => v >= a0 && v <= a1;
        return d >= r0 && d <= r1 && (within(a) || within(a - tau));
      });
      expect(hits.map((h) => h.id)).toEqual([`cat-${k}`]);
    });
  });

  it("행마다 다른 범주 · 시리즈 400 행 — 곡선 점은 점 예산 안 (N × N 경로를 만들지 않는다) + 진단", () => {
    const rows = Array.from({ length: 400 }, (_, i) => ({
      hour: `h${i}`,
      device: `d${i}`,
      visits: i + 1,
    }));
    const s = sceneOf(categoryFamily, "radialArea", rows);
    const chars = (s.marks as PathMark[])
      .filter((m) => m.kind === "path")
      .reduce((n, m) => n + m.d.length, 0);
    expect(chars).toBeLessThan(400_000);
    expect(s.diagnostics.some((d) => d.code === "budget.tooManySeries")).toBe(
      true,
    );
  });

  it("값이 전부 결측이면 No data (Radial Area · Sonar)", () => {
    const area = sceneOf(
      categoryFamily,
      "radialArea",
      categoryFamily.sample("radialArea").map((r) => ({ ...r, visits: null })),
    );
    expect(isEmpty(area)).toBe(true);
    const sonar = sceneOf(
      categoryFamily,
      "sonar",
      categoryFamily.sample("sonar").map((r) => ({ ...r, requests: "x" })),
    );
    expect(isEmpty(sonar)).toBe(true);
  });

  it("48 자 범주 이름 하나 — 이름을 줄이고 원 · 점은 그린다 (Radial Area · Radial Scatter)", () => {
    const long = "A".repeat(48);
    const area = sceneOf(
      categoryFamily,
      "radialArea",
      categoryFamily
        .sample("radialArea")
        .map((r, i) => (i === 0 ? { ...r, hour: long } : r)),
    );
    expect(
      (area.marks as PathMark[]).filter(
        (m) => m.kind === "path" && m.fillGradient?.shape === "radial",
      ).length,
    ).toBeGreaterThan(0);
    const scatter = sceneOf(
      categoryFamily,
      "radialScatter",
      categoryFamily.sample("radialScatter").map((r, i) => {
        const dim = categoryFamily.sampleProps("radialScatter")
          .dimension as string;
        return i === 0 ? { ...r, [dim]: long } : r;
      }),
    );
    expect(
      (scatter.marks as PathMark[]).filter(
        (m) => m.kind === "path" && m.fillSeries !== undefined,
      ).length,
    ).toBe(categoryFamily.sample("radialScatter").length);
  });
});

describe("Sonar", () => {
  it("아래 시리즈가 없으면 위 범위만 — 위 최댓값 0.01 막대가 그림 높이를 채운다 (임의의 1 범위 없음)", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({
      minute: `m${i}`,
      direction: "in",
      requests: (i + 1) / 1000,
    }));
    const s = sceneOf(categoryFamily, "sonar", rows);
    const bars = s.marks.filter((m) => m.kind === "rect") as RectMark[];
    const tallest = Math.max(...bars.map((b) => b.h));
    // 그림 높이 (276 근처) 의 대부분 — 고치기 전에는 2.73 px.
    expect(tallest).toBeGreaterThan(200);
  });
});

describe("Venn", () => {
  it("서로소 집합 넷 — 배치가 원을 겹치지 않는다 (교집합 0 은 닿는 거리 이상이면 벌점 없음)", () => {
    const sets = ["A", "B", "C", "D"];
    const c = vennLayout(sets, new Map(sets.map((s) => [s, 100])), new Map());
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++)
        expect(
          circleOverlap(
            c[i].r,
            c[j].r,
            Math.hypot(c[i].x - c[j].x, c[i].y - c[j].y),
          ),
        ).toBeLessThan(0.5);
  });

  it("세 집합 교집합 한 행 — 두 집합 교집합이 적어도 그 크기로 겹치고 그 값의 툴팁 대상이 있다", () => {
    const s = sceneOf(networkFamily, "venn", [{ sets: "A|B|C", users: 10 }]);
    const t = (s.targets ?? []).find((x) => x.title === "A ∩ B ∩ C");
    expect(t).toBeDefined();
    expect(t!.rows).toEqual([0]);
  });

  it("「A|B」 · 「B & A」 는 한 영역 — 값 5 하나 · 대상 하나 (행 둘)", () => {
    const s = sceneOf(networkFamily, "venn", [
      { sets: "A", users: 10 },
      { sets: "B", users: 10 },
      { sets: "A|B", users: 2 },
      { sets: "B & A", users: 3 },
    ]);
    const values = (s.marks as TextMark[])
      .filter((m) => m.kind === "text" && m.role === "value")
      .map((m) => m.text);
    expect(values).toContain("5");
    expect(values).not.toContain("2");
    expect(values).not.toContain("3");
    const both = (s.targets ?? []).filter((x) => x.title === "A ∩ B");
    expect(both).toHaveLength(1);
    expect(both[0].rows).toEqual([2, 3]);
  });

  it("교집합 대상은 채운 모양 (path) 이고 집합 대상 뒤 — 뒤 대상이 이기는 판정에서 교집합 값 위는 교집합", () => {
    const targets = sceneOf(networkFamily, "venn").targets ?? [];
    const lastSet = Math.max(
      ...targets.map((t, i) => (t.id.startsWith("set-") ? i : -1)),
    );
    const pair = targets.findIndex((t) => t.title === "Email ∩ Chat");
    const triple = targets.findIndex((t) => t.title === "Email ∩ Chat ∩ Phone");
    expect(pair).toBeGreaterThan(lastSet);
    expect(triple).toBeGreaterThan(pair);
    expect(targets[pair].path).toBeDefined();
    expect(targets[pair].dotR).toBeUndefined();
  });
});

describe("프리셋 — 기본도 그 축의 값을 싣는다", () => {
  it("Map Natural Earth · Meter Fine 은 Default 로 판정되지 않고, Default 를 다시 고르면 값이 돌아온다", async () => {
    const { getChartPresetId } = await import("../authoring");
    const saved = (type: "map" | "meter", patch: Partial<ChartProps>) => ({
      ...getChartDescriptor(type).presets[0].patch,
      ...patch,
    });
    expect(
      getChartPresetId("map", saved("map", { projection: "naturalEarth" })),
    ).toBe("naturalEarth");
    expect(getChartPresetId("meter", saved("meter", { columns: 20 }))).toBe(
      "fine",
    );
    expect(getChartDescriptor("map").presets[0].patch).toMatchObject({
      projection: "mercator",
    });
    expect(getChartDescriptor("meter").presets[0].patch).toMatchObject({
      columns: 10,
    });
  });
});

describe("Meter", () => {
  it("columns 1 · 범위 11 ~ 19 — 칸이 있고 툴팁 자리가 수다 (d3 의 한 눈금 재시도)", async () => {
    await loadChartFamily("kpi");
    const { kpiFamily } = await import("../families/kpi");
    const s = sceneOf(kpiFamily, "meter", [{ label: "x", value: 15 }], {
      columns: 1,
      valueMin: 11,
      valueMax: 19,
    });
    expect(s.marks.filter((m) => m.kind === "path").length).toBeGreaterThan(0);
    const t = s.targets?.[0];
    expect(Number.isFinite(t?.x)).toBe(true);
  });

  it("툴팁 제목 = 값 필드 이름 (저장된 centerLabel · 다른 종류에서 남은 dimension 을 읽지 않는다)", async () => {
    await loadChartFamily("kpi");
    const { kpiFamily } = await import("../families/kpi");
    expect(kpiFamily.sampleProps("meter").centerLabel).toBeUndefined();
    const s = sceneOf(kpiFamily, "meter", [{ region: "North", revenue: 40 }], {
      dimension: "region",
      metric: "revenue",
      centerLabel: "Storage used",
    });
    expect(s.targets?.[0].title).toBe("revenue");
  });
});

describe("Word Cloud · Bar List", () => {
  it("Share 분모 = 모든 행 — 값 1,000 하나 + 값 10 999 개면 첫 낱말 9.1 %", () => {
    const rows = [
      { word: "Big", count: 1000 },
      ...Array.from({ length: 999 }, (_, i) => ({ word: `w${i}`, count: 10 })),
    ];
    const s = sceneOf(networkFamily, "wordCloud", rows, {
      dimension: "word",
      metric: "count",
    });
    const big = (s.targets ?? []).find((t) => t.title === "Big")!;
    const share = big.entries.find((e) => e.label === "Share")!;
    expect(share.text).toMatch(/^9\.1/);
  });

  it("한글 여덟 자 50px 는 320px 폭 상자에 놓지 않는다 (글자 폭 = 1em)", async () => {
    const { layoutWords } = await import("../families/network/wordCloud");
    const placed = layoutWords(
      [{ row: 0, text: "가나다라마바사아", value: 1 }],
      320,
      200,
      () => 50,
    );
    expect(placed).toHaveLength(0);
  });

  it("강조 둘 — 둘 다 강조 (Word Cloud 글자 · Bar List 막대)", () => {
    const cloud = sceneOf(networkFamily, "wordCloud", undefined, {
      highlight: ["Fast", "Easy"],
    });
    const texts = (cloud.marks as TextMark[]).filter(
      (m) => m.kind === "text" && (m.text === "Fast" || m.text === "Easy"),
    );
    expect(texts.length).toBe(2);
    expect(texts.every((t) => t.paint !== "neutral")).toBe(true);
    const list = sceneOf(categoryFamily, "barList");
    const labels = (list.marks as TextMark[])
      .filter((m) => m.kind === "text" && m.role === "legend")
      .map((m) => m.text);
    const two = labels.slice(0, 2);
    const hl = sceneOf(categoryFamily, "barList", undefined, {
      highlight: two,
    });
    const bars = (hl.marks as RectMark[]).filter(
      (m) => m.kind === "rect" && m.grow === "x",
    );
    const lit = bars.filter((b) => (b.fillOpacity ?? 1) === 1);
    expect(lit.length).toBe(2);
  });
});

// Codex 수리 검증 (2026-12-01) — 수리가 남긴 결함.
describe("수리 검증", () => {
  it("Radial Area — 묶은 구간의 툴팁 제목이 범위 (평균을 첫 범주의 값으로 보이지 않는다)", () => {
    const rows = Array.from({ length: 400 }, (_, i) => ({
      hour: `h${i}`,
      device: "A",
      visits: i % 2 === 0 ? 0 : 100,
    }));
    const s = sceneOf(categoryFamily, "radialArea", rows);
    const first = (s.targets ?? [])[0];
    expect(first.title).toMatch(/^h0 – h\d+ \(avg\)$/);
  });

  it("Radial Area — 시리즈 예산은 묶은 뒤 범주 수로 나눈다 (3,000 범주 · 시리즈 둘 → 둘 다 그린다)", () => {
    const rows = Array.from({ length: 3000 }, (_, i) => [
      { hour: `h${i}`, device: "empty", visits: null },
      { hour: `h${i}`, device: "full", visits: 42 },
    ]).flat();
    const s = sceneOf(categoryFamily, "radialArea", rows);
    expect(isEmpty(s)).toBe(false);
    const first = (s.targets ?? [])[0];
    expect(first.entries).toHaveLength(2);
    expect(first.entries.some((e) => e.text === "42")).toBe(true);
  });

  it("Radial Area — 잘라야 하면 값이 있는 시리즈 먼저 (앞 빈 시리즈 50 개가 값을 밀어내지 않는다)", () => {
    const rows = Array.from({ length: 300 }, (_, i) =>
      Array.from({ length: 60 }, (_, k) => ({
        hour: `h${i}`,
        device: `s${k}`,
        visits: k < 50 ? null : 7,
      })),
    ).flat();
    const s = sceneOf(categoryFamily, "radialArea", rows);
    expect(isEmpty(s)).toBe(false);
    expect(s.diagnostics.some((d) => d.code === "budget.tooManySeries")).toBe(
      true,
    );
    const entries = (s.targets ?? []).flatMap((t) => t.entries);
    expect(entries.some((e) => e.text === "7")).toBe(true);
  });

  it("Radial Area — 그릴 시리즈에 값이 없으면 No data (자르기 전 값으로 판정하지 않는다)", () => {
    const rows = [
      ...Array.from({ length: 6000 }, (_, i) => ({
        hour: `h${i}`,
        device: `s${i}`,
        visits: null,
      })),
    ];
    expect(isEmpty(sceneOf(categoryFamily, "radialArea", rows))).toBe(true);
  });

  it("Venn — 쌍 겹침보다 작은 세 집합 교집합도 값 · 툴팁을 잃지 않고 진단한다", () => {
    const s = sceneOf(networkFamily, "venn", [
      { sets: "A", users: 100 },
      { sets: "B", users: 100 },
      { sets: "C", users: 100 },
      { sets: "A|B|C", users: 1 },
    ]);
    expect((s.targets ?? []).some((t) => t.title === "A ∩ B ∩ C")).toBe(true);
    expect(
      (s.marks as TextMark[]).some(
        (m) => m.kind === "text" && m.role === "value" && m.text === "1",
      ),
    ).toBe(true);
    expect(s.diagnostics.some((d) => d.code === "venn.areaApproximate")).toBe(
      true,
    );
  });

  it("누적 막대 끝 선 — 상자가 0 으로 반올림되는 아주 작은 값에도 선 (DOM 과 같이)", () => {
    const rows = [
      { category: "Mon", value: 1_000_000, series: "A" },
      { category: "Mon", value: 100, series: "B" },
      { category: "Tue", value: 1, series: "A" },
    ];
    const s = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "bar",
        stackType: "stacked",
        dimension: "category",
        metric: "value",
        color: "series",
        isAnimationActive: false,
      } as ChartProps,
      rows,
      { width: 360, height: 260 },
      CHART_DEFAULT_METRICS,
    );
    // 두께 = min(3, 칸 길이) (reaviz `RangeLines` 안쪽 띠 — 3단계 D3a) — 0 으로 반올림된 칸도 선 mark 는 있다.
    const lines = (s.marks as PathMark[]).filter(
      (m) => m.kind === "path" && m.strokeSeries !== undefined && !m.fillSeries,
    );
    expect(lines).toHaveLength(3);
  });
});

// Codex 종료 리뷰 3회째 (2026-12-01) — 수리 검증 수정이 만든 회귀.
describe("수리 검증의 회귀", () => {
  it("Sonar — 첫 시리즈가 비어도 자리 순서 그대로 (A 위 · B 아래, C 는 그리지 않는다)", () => {
    const rows = Array.from({ length: 4 }, (_, i) => [
      { minute: `m${i}`, direction: "A", requests: null },
      { minute: `m${i}`, direction: "B", requests: 5 },
      { minute: `m${i}`, direction: "C", requests: 9 },
    ]).flat();
    const s = sceneOf(categoryFamily, "sonar", rows);
    const labels = (s.targets ?? []).flatMap((t) =>
      t.entries.map((e) => `${e.label}=${e.text}`),
    );
    expect(labels).toContain("B=5");
    expect(labels.some((l) => l.startsWith("C="))).toBe(false);
  });

  it.each([
    [
      "「2」 위에서 「1」",
      [
        { sets: "A", users: 2 },
        { sets: "B", users: 200 },
        { sets: "C", users: 200 },
        { sets: "A|B", users: 2 },
        { sets: "A|B|C", users: 1 },
      ],
    ],
    [
      "1.57 px 떨어진 「8」 · 「1」",
      [
        { sets: "A|B|C", users: 10 },
        { sets: "A|B|D", users: 11 },
        { sets: "A|C|D", users: 8 },
        { sets: "A|B|C|D", users: 1 },
      ],
    ],
  ])(
    "Venn — 교집합 히트 원이 다른 영역의 값 자리를 덮지 않는다 (%s)",
    (_, rows) => {
      const s = sceneOf(networkFamily, "venn", rows);
      const centreOf = (t: { path?: string }) => {
        const n = (t.path ?? "").match(/-?\d+(\.\d+)?/g)!.map(Number);
        return n;
      };
      const areaTargets = (s.targets ?? []).filter((t) =>
        t.id.startsWith("area-"),
      );
      // 각 교집합 히트 원 (circlePath — 가운데 · 반지름) 이 다른 교집합 대상의 기준점을 품지 않는다.
      for (const t of areaTargets)
        for (const u of areaTargets) {
          if (t === u) continue;
          const r = Math.abs(centreOf(t)[0] - t.x);
          // 기준점 (r2) 과 path 숫자 (r2) 의 반올림 차이만 허용.
          expect(Math.hypot(u.x - t.x, u.y - t.y)).toBeGreaterThan(r - 0.01);
          expect(r).toBeLessThanOrEqual(
            Math.hypot(u.x - t.x, u.y - t.y) / 2 + 0.01,
          );
        }
    },
  );

  it("누적 막대 끝 선 — 부동소수로 시작 = 끝인 칸 (10¹⁶ 위의 1) 에는 선이 없다 (DOM 높이 0 과 같이)", () => {
    const s = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "bar",
        stackType: "stacked",
        dimension: "category",
        metric: "value",
        color: "series",
        isAnimationActive: false,
      } as ChartProps,
      [
        { category: "Mon", value: 1e16, series: "A" },
        { category: "Mon", value: 1, series: "B" },
      ],
      { width: 360, height: 260 },
      CHART_DEFAULT_METRICS,
    );
    const lines = (s.marks as PathMark[]).filter(
      (m) => m.kind === "path" && m.strokeWidth === 3 && !m.fillSeries,
    );
    expect(lines).toHaveLength(1);
  });
});

it("Venn — 같은 자리의 두 교집합은 툴팁 하나에 두 값 (둘 다 반지름 0 으로 잡히지 않던 것)", () => {
  const s = sceneOf(networkFamily, "venn", [
    { sets: "A", users: 10 },
    { sets: "B", users: 10 },
    { sets: "C", users: 10 },
    { sets: "A|B", users: 10 },
    { sets: "A|B|C", users: 10 },
  ]);
  const areaTargets = (s.targets ?? []).filter((t) => t.id.startsWith("area-"));
  const merged = areaTargets.find(
    (t) => t.title.includes("A ∩ B ·") || t.title.includes("· A ∩ B"),
  );
  expect(merged).toBeDefined();
  expect(merged!.entries.map((e) => e.label).sort()).toEqual([
    "A ∩ B",
    "A ∩ B ∩ C",
  ]);
  const r = Math.abs(
    Number(merged!.path!.match(/-?\d+(\.\d+)?/)![0]) - merged!.x,
  );
  expect(r).toBeGreaterThan(1);
});

// Codex 종료 리뷰 (/simplify 뒤, 2026-12-01) — 구간 평균을 행 순서 (Map 삽입 순서) 로 더하면 같은 데이터의 행만
//   재배열해도 부동소수 합이 달라져 툴팁 값이 바뀌었다 (0.01 · 0.01 · 0.02 · 0.06 → 0.03 / 0.02). 범주 순서로 더한다.
describe("구간 평균 = 범주 순서 합", () => {
  const PATTERN = [0.01, 0.01, 0.02, 0.06];
  const rowsOf = (
    keys: [string, string, string],
    n: number,
    reverseSecond: boolean,
  ) => {
    const [dim, color, metric] = keys;
    const first = Array.from({ length: n }, (_, k) => ({
      [dim]: `c${k}`,
      [color]: "A",
      [metric]: 1,
    }));
    const second = Array.from({ length: n }, (_, k) => ({
      [dim]: `c${k}`,
      [color]: "B",
      [metric]: PATTERN[k % PATTERN.length],
    }));
    return [...first, ...(reverseSecond ? second.reverse() : second)];
  };
  const shown = (s: ChartScene) =>
    (s.targets ?? []).map((t) => [
      t.title,
      ...t.entries.map((e) => `${e.label}=${e.text}`),
    ]);
  it.each([
    ["stream", ["week", "genre", "hours"]],
    ["radialArea", ["hour", "device", "visits"]],
  ] as const)(
    "%s — 둘째 시리즈 행 순서만 바꿔도 툴팁 값이 같다",
    (type, keys) => {
      const forward = sceneOf(
        categoryFamily,
        type,
        rowsOf([...keys], 880, false),
      );
      const reversed = sceneOf(
        categoryFamily,
        type,
        rowsOf([...keys], 880, true),
      );
      // 880 범주 → 구간 4 개씩 (stream · radial 예산 모두) — 구간 평균 0.025 가 합 순서에 따라 0.03 / 0.02 로 갈린다.
      expect(shown(forward).flat()).toContain("B=0.03");
      expect(shown(reversed)).toEqual(shown(forward));
    },
  );
});
