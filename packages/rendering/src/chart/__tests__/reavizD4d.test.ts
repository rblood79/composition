/**
 * reaviz 옵션 4단계 D4d (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — gauge 자유 각도 (reaviz `RadialGauge` `startAngle` ·
 * `endAngle` → 모양 Custom Angle), 여러 게이지 (data 배열 → 범주마다 하나, `RadialGaugeSeries` `minGaugeWidth` 50 ·
 * `padding` 20), 아래 이름표 (`RadialGaugeLabel`). 기대값은 리터럴로 둔다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import {
  gaugeAngles,
  gaugeCells,
  gaugeGeometry,
  GAUGE_MAX_COUNT,
} from "../families/kpi";
import { loadChartFamily } from "../families/registry";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

type TextMark = Extract<Mark, { kind: "text" }>;
type PathMark = Extract<Mark, { kind: "path" }>;

beforeAll(async () => {
  await loadChartFamily("kpi");
});

const SIZE = { width: 480, height: 300 };
const scene = (patch: Partial<ChartProps>, rows: ChartRow[]): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType: "gauge",
      metric: "value",
      valueMin: 0,
      valueMax: 100,
      shape: "ring",
      showTooltip: true,
      isAnimationActive: false,
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const tracks = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "path" && (m as PathMark).fillRole === "grid",
  ) as PathMark[];
const names = (s: ChartScene) =>
  s.marks.filter(
    (m) =>
      m.kind === "text" &&
      (m as TextMark).role === "tick" &&
      (m as TextMark).baseline === "bottom",
  ) as TextMark[];

const RECT = { x: 0, y: 0, w: 400, h: 300 };

describe("D4d — 자유 각도 (Custom Angle)", () => {
  it("gaugeAngles — 끝이 시작보다 작으면 한 바퀴를 더한다 · 같으면 한 바퀴", () => {
    expect(gaugeAngles({})).toEqual({ start: 0, sweep: 360 });
    expect(gaugeAngles({ startAngle: 240, endAngle: 120 })).toEqual({
      start: 240,
      sweep: 240,
    });
    expect(gaugeAngles({ startAngle: 90, endAngle: 270 })).toEqual({
      start: 90,
      sweep: 180,
    });
    expect(gaugeAngles({ startAngle: 100, endAngle: 100 })).toEqual({
      start: 100,
      sweep: 360,
    });
  });

  it("270° → 90° = 위 반원 — Semicircle 과 같은 반지름 · 중심", () => {
    const custom = gaugeGeometry("custom", RECT, 12, undefined, undefined, {
      start: 270,
      sweep: 180,
    });
    const semi = gaugeGeometry("semi", RECT, 12);
    expect(custom.radius).toBeCloseTo(semi.radius, 2);
    expect(custom.cx).toBeCloseTo(semi.cx, 2);
    expect(custom.cy).toBeCloseTo(semi.cy, 2);
    expect(custom.sweep).toBe(180);
  });

  it("0° → 360° = Ring 과 같은 기하", () => {
    const custom = gaugeGeometry("custom", RECT, 12, undefined, undefined, {
      start: 0,
      sweep: 360,
    });
    const ring = gaugeGeometry("ring", RECT, 12);
    expect([custom.radius, custom.cx, custom.cy]).toEqual([
      ring.radius,
      ring.cx,
      ring.cy,
    ]);
  });

  it("오른쪽 4 분의 1 (0° → 90°) — 중심이 상자 왼쪽 아래 쪽 · 반지름이 상자를 거의 채운다", () => {
    const g = gaugeGeometry("custom", RECT, 12, undefined, undefined, {
      start: 0,
      sweep: 90,
    });
    // 단위 상자 x 0 ~ 1 · y −1 ~ 0 → 반지름 = min(400, 300 − 24) = 276.
    expect(g.radius).toBeCloseTo(276, 1);
    expect(g.cx).toBeCloseTo(200 - 138, 1);
  });

  it("scene — Custom Angle 이면 끝 글자 (min · max) 가 있고 Ring 이면 없다", () => {
    const rows = [{ value: 40 }];
    const custom = scene(
      { shape: "custom", startAngle: 240, endAngle: 120 },
      rows,
    );
    const texts = custom.marks
      .filter((m) => m.kind === "text")
      .map((m) => (m as TextMark).text);
    expect(texts).toEqual(expect.arrayContaining(["0", "100", "40"]));
    const ring = scene({}, rows)
      .marks.filter((m) => m.kind === "text")
      .map((m) => (m as TextMark).text);
    expect(ring).not.toContain("100");
  });
});

describe("D4d — 여러 게이지 · 이름표", () => {
  const ABC: ChartRow[] = [
    { category: "A", value: 30 },
    { category: "B", value: 60 },
    { category: "C", value: 90 },
  ];

  it("gaugeCells — 한 줄, 칸이 50 보다 좁으면 줄을 늘린다", () => {
    const three = gaugeCells(3, { x: 0, y: 0, w: 480, h: 300 });
    expect(three.map((c) => [c.x, c.y, c.w, c.h])).toEqual([
      [0, 0, 160, 300],
      [160, 0, 160, 300],
      [320, 0, 160, 300],
    ]);
    const twelve = gaugeCells(12, { x: 0, y: 0, w: 300, h: 200 });
    expect(twelve[0].w).toBe(50);
    expect(twelve[0].h).toBe(100);
    expect(twelve[6]).toMatchObject({ x: 0, y: 100 });
  });

  it("범주마다 게이지 하나 — 트랙 셋 · 대상 셋 (제목 = 범주) · 아래 이름 셋", () => {
    const s = scene({ dimension: "category" }, ABC);
    expect(tracks(s)).toHaveLength(3);
    expect(s.targets!.map((t) => [t.id, t.title])).toEqual([
      ["value-0", "A"],
      ["value-1", "B"],
      ["value-2", "C"],
    ]);
    const n = names(s);
    expect(n.map((t) => t.text)).toEqual(["A", "B", "C"]);
    // 이름은 칸 아래 끝 − 여백 20, 칸 가운데 (칸 = 그림 영역 폭의 3 등분).
    const { x, y, w, h } = s.plot;
    expect(n[0].y).toBeCloseTo(y + h - 20, 0);
    const cw = Math.floor(w / 3);
    n.forEach((t, i) =>
      expect(t.x).toBeCloseTo(
        x + Math.round((w - cw * 3) / 2) + cw * i + cw / 2,
        1,
      ),
    );
  });

  it("여럿이면 가운데 설명 (centerLabel) 을 게이지마다 싣지 않는다 — 하나면 그대로", () => {
    const text = (sc: ChartScene) =>
      sc.marks
        .filter((m) => m.kind === "text")
        .map((m) => (m as TextMark).text);
    expect(
      text(scene({ dimension: "category", centerLabel: "Cap" }, ABC)),
    ).not.toContain("Cap");
    expect(text(scene({ dimension: "", centerLabel: "Cap" }, ABC))).toContain(
      "Cap",
    );
  });

  it("범주 하나 · 범주 없음 — 게이지 하나, 이름표 없음, 대상 id value", () => {
    const one = scene({ dimension: "category" }, [{ category: "A", value: 5 }]);
    expect(tracks(one)).toHaveLength(1);
    expect(names(one)).toEqual([]);
    expect(one.targets![0].id).toBe("value");
    const none = scene({ dimension: "" }, ABC);
    expect(tracks(none)).toHaveLength(1);
    expect(none.targets![0].entries[0].text).toBe("180");
    // 범주 열이 없는 행 (역할 기본 열 `category` 가 없어 범주 역할이 비었다) — 그전처럼 모든 행 합 (사용자 결정 4).
    const plain = scene({ dimension: undefined }, [
      { value: 10 },
      { value: 20 },
    ]);
    expect(tracks(plain)).toHaveLength(1);
    expect(plain.targets![0].entries[0].text).toBe("30");
  });

  it("첫 범주의 값이 비어도 뒤 범주는 그린다 (Codex 종료 판독)", () => {
    const s = scene({ dimension: "category" }, [
      { category: "A", value: null },
      { category: "B", value: 60 },
      { category: "C", value: 90 },
    ]);
    expect(s.empty).toBe(false);
    expect(s.targets!.map((t) => t.title)).toEqual(["B", "C"]);
    expect(names(s).map((t) => t.text)).toEqual(["B", "C"]);
    // 모두 비면 빈 화면.
    expect(
      scene({ dimension: "category" }, [{ category: "A", value: null }]).empty,
    ).toBe(true);
  });

  it("빈 범주는 한도를 세지 않는다 — 빈 범주 30 개 뒤의 값도 그린다 (Codex 종료 판독)", () => {
    const rows: ChartRow[] = [
      ...Array.from({ length: 30 }, (_, i) => ({
        category: `e${i}`,
        value: null,
      })),
      { category: "X", value: 40 },
      { category: "Y", value: 70 },
    ];
    const s = scene({ dimension: "category" }, rows);
    expect(s.empty).toBe(false);
    expect(s.targets!.map((t) => t.title)).toEqual(["X", "Y"]);
    expect(
      s.diagnostics?.some((d) => d.code === "budget.rowsTruncated") ?? false,
    ).toBe(false);
  });

  it(`${GAUGE_MAX_COUNT} 개 넘으면 앞만 · 진단`, () => {
    const rows = Array.from({ length: GAUGE_MAX_COUNT + 3 }, (_, i) => ({
      category: `k${i}`,
      value: i,
    }));
    const s = scene({ dimension: "category" }, rows);
    expect(tracks(s)).toHaveLength(GAUGE_MAX_COUNT);
    expect(s.diagnostics?.some((d) => d.code === "budget.rowsTruncated")).toBe(
      true,
    );
  });
});
