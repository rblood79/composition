/**
 * ADR-306 G4 — kpi family 손계산 fixture (breakdown §7.1 · 외부 oracle) + 예산 · 진단.
 *
 * 수치는 ztd-charts 0.5.0 (`3c4376c`) 식을 손으로 푼 값이다 — 코드 출력으로 만들지 않았다:
 * - gauge: `frac = (value - min) / (max - min)` (자동 domain 이 아니다 — 42 / [0, 100] = 0.42, 자동
 *   domain `[0, 50]` 이면 0.84 — 원복 RED).
 * - bullet `niceDomain(0, m, 4)[1]`: m = 34 → step 10 → 40 · m = 5 → step 1 → 5 · m = 18 → step 5 → 20.
 * - dumbbell `fitDomain(1.6, 4.6, 4, { zero: false, pad: 0.08 })`: span 3 → step 1 → 끝까지 0.6 · 0.4 >
 *   0.3 step 이라 여유 0.24 → [1.36, 4.84] (step 다시 1 — 고정).
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
} from "../../computeChartScene";
import {
  createChartInitialProps,
  getChartDescriptor,
  getChartPresetId,
} from "../../authoring";
import { areaFillGradient } from "../../marks/area";
import { arcSlicePath, roundedSlicePath } from "../../marks/pie";
import type { ChartProps, ChartRow, ChartScene } from "../../types";
import {
  bulletModel,
  dumbbellModel,
  gaugeGeometry,
  gaugeModel,
  kpiFamily,
} from "../kpi";
import { fitDomain, niceDomain, ticksFor } from "../niceScale";

const size = { width: 480, height: 270 };
const props = (patch: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  ...patch,
});
const sampled = (
  type: "gauge" | "bullet" | "dumbbell",
  patch: Partial<ChartProps> = {},
) => ({
  // 팔레트 생성과 같은 순서 — descriptor 기본값 (dumbbell 범례 on …) 위에 family 의 역할 이름. gauge 의 호
  //   기하 테스트는 240° Arc 로 잰다 (새 gauge 기본은 Ring — 2026-12-01, 아래 「새 gauge 는 Ring」).
  props: props({
    ...getChartDescriptor(type).defaults,
    chartType: type,
    ...kpiFamily.sampleProps(type),
    ...(type === "gauge" ? { shape: "arc" as const } : {}),
    ...patch,
  }),
  rows: kpiFamily.sample(type),
});

describe("ADR-306 G4 — ztd 축 범위 함수 (손계산)", () => {
  it("niceDomain · fitDomain · ticksFor", () => {
    expect(niceDomain(0, 34, 4)).toEqual([0, 40]);
    expect(niceDomain(0, 5, 4)).toEqual([0, 5]);
    expect(niceDomain(0, 18, 4)).toEqual([0, 20]);
    const [lo, hi] = fitDomain(1.6, 4.6, 4, { zero: false, pad: 0.08 });
    expect(lo).toBeCloseTo(1.36, 10);
    expect(hi).toBeCloseTo(4.84, 10);
    expect(ticksFor(1.36, 4.84, 4)).toEqual([2, 3, 4]);
    expect(ticksFor(0, 40, 4)).toEqual([0, 10, 20, 30, 40]);
  });
});

describe("ADR-306 G4 — gauge", () => {
  it("새 gauge 는 Ring (한 바퀴 — reaviz `RadialGauge` 0 ~ 2π, 2026-12-01) · 모양 없는 gauge 도 Ring", () => {
    const fresh = {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("gauge").defaults,
      chartType: "gauge" as const,
      ...kpiFamily.sampleProps("gauge"),
    } as ChartProps;
    expect(fresh.shape).toBe("ring");
    expect(getChartPresetId("gauge", fresh)).toBe("default");
    expect(
      gaugeModel({ ...fresh, shape: undefined }, [{ value: 42 }]),
    ).toMatchObject({
      shape: "ring",
    });
  });

  it("값 42 · valueMax 100 → 42 % (자동 domain 이면 84 %)", () => {
    const { props: p } = sampled("gauge", { goalField: undefined });
    const model = gaugeModel(p, [{ value: 42 }]);
    expect(model).not.toBeNull();
    if (!model || model === "empty") throw new Error("model");
    expect(model.frac).toBeCloseTo(0.42, 10);
    expect(Number.isNaN(model.targetFrac)).toBe(true);
    // scene 의 값 호 = 시작각부터 sweep × 0.42.
    const scene = kpiFamily.buildScene(
      p,
      [{ value: 42 }],
      size,
      CHART_DEFAULT_METRICS,
    );
    const g = gaugeGeometry("arc", scene.plot, CHART_DEFAULT_METRICS.fontSize);
    const valueArc = scene.marks.find(
      (m) => m.kind === "path" && m.fillPaint === "accent",
    );
    expect(valueArc && valueArc.kind === "path" && valueArc.d).toBe(
      arcSlicePath(
        g.cx,
        g.cy,
        g.radius,
        g.radius - g.thickness,
        g.start,
        g.sweep * 0.42,
      ),
    );
    expect(g.sweep).toBe(240);
  });

  it("가운데 숫자 = 최솟값 → 값으로 세는 표시 (`count` — 7차 3번), 글자는 마지막 값", () => {
    const { props: p, rows } = sampled("gauge", { valueMin: 10 });
    const scene = kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
    const counted = scene.marks.filter(
      (m) => m.kind === "text" && m.count !== undefined,
    );
    expect(counted).toHaveLength(1);
    const mark = counted[0];
    if (mark.kind !== "text") throw new Error("text");
    expect(mark.count).toEqual({ from: 10, to: 73 });
    expect(mark.role).toBe("value");
    expect(mark.text).toBe("73");
  });

  it("목표 · 범위 밖 · 구간 · 설정 오류", () => {
    const { props: p, rows } = sampled("gauge");
    const model = gaugeModel(p, rows);
    if (!model || model === "empty") throw new Error("model");
    expect(model.value).toBe(73);
    expect(model.targetFrac).toBeCloseTo(0.85, 10);
    // 범위 밖은 끝에 붙는다.
    const over = gaugeModel(p, [{ value: 150 }]);
    expect(over !== null && over !== "empty" && over.frac).toBe(1);
    // 패널 목록 칸의 숫자 글자도 구간으로 · 범위 밖 구간은 버린다.
    const banded = gaugeModel({ ...p, bands: ["50", 80, 120] }, rows);
    expect(banded !== null && banded !== "empty" && banded.bands).toEqual([
      50, 80,
    ]);
    const broken = kpiFamily.buildScene(
      { ...p, bands: ["x"] },
      rows,
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(broken.diagnostics?.map((d) => d.code)).toContain("bands.invalid");
    const inverted = kpiFamily.buildScene(
      { ...p, valueMin: 10, valueMax: 10 },
      rows,
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(inverted.empty).toBe(true);
    expect(inverted.diagnostics?.map((d) => d.code)).toContain(
      "valueRange.invalid",
    );
    const missing = kpiFamily.buildScene(
      { ...p, metric: "" },
      rows,
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(missing.diagnostics?.map((d) => d.code)).toContain("role.missing");
    expect(kpiFamily.buildScene(p, [], size, CHART_DEFAULT_METRICS).empty).toBe(
      true,
    );
  });

  it("모양 4 — sweep · ring 은 끝 글자 없음 · semi · ticks 는 선 눈금", () => {
    const { props: p, rows } = sampled("gauge");
    for (const [shape, sweep] of [
      ["arc", 240],
      ["semi", 180],
      ["ring", 360],
      ["ticks", 240],
    ] as const) {
      const scene = kpiFamily.buildScene(
        { ...p, shape },
        rows,
        size,
        CHART_DEFAULT_METRICS,
      );
      const g = gaugeGeometry(
        shape,
        scene.plot,
        CHART_DEFAULT_METRICS.fontSize,
      );
      expect(g.sweep).toBe(sweep);
      // 상자 안 (plot) 에 호가 들어간다.
      expect(g.cx - g.radius).toBeGreaterThanOrEqual(scene.plot.x - 0.01);
      expect(g.cx + g.radius).toBeLessThanOrEqual(
        scene.plot.x + scene.plot.w + 0.01,
      );
      expect(g.cy - g.radius).toBeGreaterThanOrEqual(scene.plot.y - 0.01);
      const ticks = scene.marks.filter(
        (m) => m.kind === "line" && m.role === "grid",
      );
      if (shape === "ticks" || shape === "semi")
        expect(ticks.length).toBeGreaterThanOrEqual(24);
      else expect(ticks).toHaveLength(0);
    }
  });
});

describe("gauge 호 두께 — arcWidth (사용자 결정 2026-11-30, reaviz `arcWidth`)", () => {
  const arcOf = (patch: Partial<ChartProps>) => {
    const { props: p, rows } = sampled("gauge", patch);
    const scene = kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
    const g = gaugeGeometry(
      p.shape ?? "arc",
      scene.plot,
      CHART_DEFAULT_METRICS.fontSize,
      p.arcWidth,
      p.arcWidthValue,
    );
    return { p, scene, g };
  };

  it("Thin 5 (기본 — reaviz 기본값) · Medium 10 · Thick 은 전의 식 (반지름 17 %, 상한 20 · ring 16)", () => {
    // prop 이 없는 게이지 (옛 문서 포함) 는 Thin 으로 읽는다.
    expect(arcOf({}).p.arcWidth).toBeUndefined();
    expect(arcOf({}).g.thickness).toBe(5);
    expect(arcOf({ arcWidth: "thin" }).g.thickness).toBe(5);
    expect(arcOf({ arcWidth: "medium" }).g.thickness).toBe(10);
    const thick = arcOf({ arcWidth: "thick" }).g;
    expect(thick.thickness).toBe(
      Math.min(20, Math.round(thick.radius * 17) / 100),
    );
    expect(thick.thickness).toBeGreaterThan(10);
    const ring = arcOf({ arcWidth: "thick", shape: "ring" }).g;
    expect(ring.thickness).toBe(16);
  });

  it("바탕 호 · 값 호가 같은 두께로 그려진다 — 바탕은 전체 범위", () => {
    for (const arcWidth of ["thin", "medium", "thick"] as const) {
      const { scene, g } = arcOf({ arcWidth });
      const inner = g.radius - g.thickness;
      const track = scene.marks.find(
        (m) => m.kind === "path" && m.fillRole === "grid",
      );
      expect(track && track.kind === "path" && track.d).toBe(
        arcSlicePath(g.cx, g.cy, g.radius, inner, g.start, g.sweep),
      );
      const value = scene.marks.find(
        (m) => m.kind === "path" && m.fillPaint === "accent",
      );
      expect(value && value.kind === "path" && value.d).toBe(
        arcSlicePath(g.cx, g.cy, g.radius, inner, g.start, g.sweep * 0.73),
      );
    }
  });

  it("Custom · Full = 바깥 절반의 % (가운데 숫자 자리는 남는다)", () => {
    const g = arcOf({ arcWidth: "custom", arcWidthValue: 20 }).g;
    expect(g.thickness).toBeCloseTo(g.radius * 0.1, 1);
    const wide = arcOf({ arcWidth: "custom", arcWidthValue: 90 }).g;
    expect(wide.thickness).toBeCloseTo(wide.radius * 0.45, 1);
    expect(arcOf({ arcWidth: "full" }).g.thickness).toBeCloseTo(
      wide.radius / 2,
      1,
    );
  });

  it("끝 글자 (min · max) 는 어느 두께 · 모양에서도 상자 안", () => {
    for (const shape of ["arc", "semi"] as const)
      for (const patch of [
        {},
        { arcWidth: "thick" as const },
        { arcWidth: "full" as const },
        { arcWidth: "custom" as const, arcWidthValue: 100 },
      ]) {
        const { scene } = arcOf({ shape, ...patch });
        const ends = scene.marks.filter(
          (m) =>
            m.kind === "text" && m.role === "tick" && /^(0|100)$/.test(m.text),
        );
        const label = `${shape} ${JSON.stringify(patch)}`;
        expect(ends, label).toHaveLength(2);
        for (const m of ends)
          if (m.kind === "text")
            expect(m.y, label).toBeLessThanOrEqual(scene.plot.y + scene.plot.h);
      }
  });

  it("작은 게이지 — 두께는 반지름의 절반을 넘지 않는다", () => {
    const outer = { x: 0, y: 0, w: 12, h: 40 };
    for (const arcWidth of ["thin", "medium", "thick"] as const) {
      const g = gaugeGeometry("ring", outer, 11, arcWidth);
      expect(g.radius).toBe(6);
      expect(g.thickness).toBeLessThanOrEqual(3);
      expect(g.thickness).toBeGreaterThan(0);
    }
  });

  it("어느 크기에서도 Thin ≤ Medium ≤ Thick — 작은 게이지에서 순서가 뒤집히지 않는다", () => {
    for (const shape of ["arc", "semi", "ring"] as const)
      for (let side = 8; side <= 640; side += 4) {
        const outer = { x: 0, y: 0, w: side, h: side };
        const [thin, medium, thick] = (
          ["thin", "medium", "thick"] as const
        ).map((arcWidth) => gaugeGeometry(shape, outer, 11, arcWidth));
        expect(thin.thickness).toBeLessThanOrEqual(medium.thickness);
        expect(medium.thickness).toBeLessThanOrEqual(thick.thickness);
      }
    // 반지름 40 — 전의 식은 8 이라 Medium (10) 이 Thick 보다 두꺼워지던 자리.
    const small = { x: 0, y: 0, w: 80, h: 80 };
    expect(gaugeGeometry("ring", small, 11, "thick").thickness).toBe(8);
    expect(gaugeGeometry("ring", small, 11, "medium").thickness).toBe(8);
    expect(gaugeGeometry("ring", small, 11, "thin").thickness).toBe(5);
  });

  it("프리셋 판정은 arcWidth 와 무관하다 — 두께를 골라도 「Custom」 이 되지 않는다", () => {
    const { props: p } = sampled("gauge", { shape: "ring" });
    expect(getChartPresetId("gauge", p)).toBe("default");
    for (const arcWidth of ["thin", "medium", "thick"] as const)
      expect(getChartPresetId("gauge", { ...p, arcWidth })).toBe("default");
    for (const preset of getChartDescriptor("gauge").presets)
      expect(Object.keys(preset.patch)).not.toContain("arcWidth");
  });

  it("Ticks 모양은 arcWidth 를 읽지 않는다 — 눈금 길이 그대로", () => {
    const lines = (arcWidth: ChartProps["arcWidth"]) =>
      arcOf({ shape: "ticks", arcWidth }).scene.marks.filter(
        (m) => m.kind === "line" && m.role === "grid",
      );
    expect(lines("thin")).toEqual(lines("thick"));
    expect(lines("medium")).toEqual(lines("thick"));
  });
});

describe("ADR-306 G4 — bullet", () => {
  it("행 상한 = niceDomain(0, max(값 · 목표 · 구간), 4)[1]", () => {
    const { props: p, rows } = sampled("bullet");
    const model = bulletModel(p, rows);
    expect(model?.rows.map((r) => r.max)).toEqual([40, 5, 20, 5]);
    expect(model?.globalMax).toBe(40);
    expect(model?.rows[0].ranges).toEqual([18, 25, 34]);
  });

  it("마크 — 행마다 구간 띠 (중립) · 값 막대 (accent) · 목표선 (reference)", () => {
    const { props: p, rows } = sampled("bullet");
    const scene = kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
    const rects = scene.marks.filter((m) => m.kind === "rect");
    expect(
      rects.filter((m) => m.kind === "rect" && m.fillPaint === "accent"),
    ).toHaveLength(4);
    // 경계 [0, …구간, 상한] 중 앞보다 큰 것만 — 상한과 같은 마지막 구간 (5 · 5) 은 띠가 없다: 4 + 3 + 4 + 3.
    expect(
      rects.filter((m) => m.kind === "rect" && m.fillPaint === "neutral"),
    ).toHaveLength(14);
    expect(
      scene.marks.filter((m) => m.kind === "line" && m.role === "reference"),
    ).toHaveLength(4);
    // 첫 행: 값 27.4 / 상한 40 → 막대 폭 = (x1 - x0) × 0.685.
    const bar = rects.find(
      (m) => m.kind === "rect" && m.fillPaint === "accent",
    );
    const band = rects
      .filter((m) => m.kind === "rect" && m.fillPaint === "neutral")
      .slice(0, 4);
    const x0 = band[0].kind === "rect" ? band[0].x : 0;
    const last = band[3];
    const x1 = last.kind === "rect" ? last.x + last.w : 0;
    expect(bar && bar.kind === "rect" && bar.w).toBeCloseTo(
      (x1 - x0) * (27.4 / 40),
      1,
    );
  });

  it("예산 — 줄이 넘치면 앞 줄만 + 진단, 공용 축은 잘리기 전 전체의 최댓값", () => {
    const rows: ChartRow[] = Array.from({ length: 40 }, (_, i) => ({
      kpi: `K${i}`,
      actual: i === 39 ? 900 : 10,
      target: 12,
    }));
    const p = props({
      chartType: "bullet",
      dimension: "kpi",
      metric: "actual",
      goalField: "target",
      independent: false,
    });
    const scene = kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
    expect(scene.diagnostics?.map((d) => d.code)).toContain(
      "budget.rowsTruncated",
    );
    const ticks = scene.axes[0]?.ticks.map((t) => t.text) ?? [];
    // 마지막 행 (900) 은 보이지 않아도 공용 축 상한은 1000 이다 (잘린 표본으로 축을 만들지 않는다).
    expect(ticks.at(-1)).toBe("1,000");
  });
});

describe("ADR-306 G4 — dumbbell", () => {
  it("이후 값 내림차순 · fitDomain 범위", () => {
    const { props: p, rows } = sampled("dumbbell");
    const model = dumbbellModel(p, rows);
    expect(model?.rows.map((r) => r.label)).toEqual([
      "Seoul",
      "Gyeonggi",
      "Incheon",
      "Busan",
      "Daejeon",
      "Daegu",
      "Gwangju",
    ]);
    expect(model?.domain[0]).toBeCloseTo(1.36, 10);
    expect(model?.domain[1]).toBeCloseTo(4.84, 10);
    const none = dumbbellModel({ ...p, sort: "none" }, rows);
    expect(none?.rows[0].label).toBe("Seoul");
    expect(none?.rows[1].label).toBe("Gyeonggi");
    expect(none?.rows[2].label).toBe("Busan");
    // includeZero 는 0 을 넣는다.
    expect(dumbbellModel({ ...p, includeZero: true }, rows)?.domain[0]).toBe(0);
  });

  it("마크 — 연결선 · 끝 점 (계열 색) · 시작 점 (neutral) · 범례 2 · 결측 행 제외", () => {
    const { props: p, rows } = sampled("dumbbell");
    const withHole = [...rows, { region: "Ulsan", before: null, after: 2 }];
    const scene = kpiFamily.buildScene(
      p,
      withHole,
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(
      scene.marks.filter((m) => m.kind === "rect" && m.seriesIndex === 0),
    ).toHaveLength(7);
    expect(
      scene.marks.filter((m) => m.kind === "path" && m.fillPaint === "neutral"),
    ).toHaveLength(7);
    expect(
      scene.marks.filter((m) => m.kind === "path" && m.fillSeries === 0),
    ).toHaveLength(7);
    expect(scene.legend?.items.map((i) => i.label)).toEqual([
      "before",
      "after",
    ]);
    // 판독 LOW — 범례는 showLegend 를 따른다 (패널 토글).
    expect(
      kpiFamily.buildScene(
        { ...p, showLegend: false },
        rows,
        size,
        CHART_DEFAULT_METRICS,
      ).legend,
    ).toBeNull();
    const missing = kpiFamily.buildScene(
      { ...p, startField: undefined },
      rows,
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(missing.diagnostics?.map((d) => d.code)).toContain("role.missing");
  });
});

describe("ADR-306 — targets (hover · 키보드 순서)", () => {
  it("showTooltip 이면 행마다 하나 (원본 행 인덱스), 아니면 없음", () => {
    const { props: p, rows } = sampled("dumbbell", {
      showTooltip: true,
      sort: "none",
    });
    const scene = kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
    expect(scene.targets?.map((t) => t.rows[0])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(
      kpiFamily.buildScene(
        { ...p, showTooltip: false },
        rows,
        size,
        CHART_DEFAULT_METRICS,
      ).targets,
    ).toEqual([]);
  });
});

// reaviz 대조 8차 2번 (사용자 결정 2026-11-30 「후보 3 가지 다」) — reaviz `BarTargetMarker` · `Bar`:
//   목표선 2 px · 트랙 (구간 띠) 높이만큼, 값 ↔ 목표 차이 띠 1 px (막대 가운데), 값 막대는 진입 때 왼쪽 끝에서 자란다.
//   차이 띠 색은 reaviz 와 반대 — 못 미치면 negative · 넘거나 같으면 positive (reaviz 는 목표가 오른쪽이면 초록).
describe("bullet 목표선 · 차이 띠 · 막대 자라기 (reaviz 대조 8차 2번)", () => {
  const scene = () => {
    const { props: p, rows } = sampled("bullet");
    return kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
  };
  type R = Extract<ChartScene["marks"][number], { kind: "rect" }>;
  type L = Extract<ChartScene["marks"][number], { kind: "line" }>;

  it("목표선 = 폭 2 · 구간 띠 위아래 끝까지 (넘치지 않는다)", () => {
    const s = scene();
    const lines = s.marks.filter(
      (m): m is L => m.kind === "line" && m.role === "reference",
    );
    const bands = s.marks.filter(
      (m): m is R => m.kind === "rect" && m.fillPaint === "neutral",
    );
    expect(lines).toHaveLength(4);
    const band = bands[0];
    expect(lines[0].width).toBe(2);
    expect(lines[0].y1).toBeCloseTo(band.y, 1);
    expect(lines[0].y2).toBeCloseTo(band.y + band.h, 1);
  });

  it("차이 띠 — 값 ↔ 목표, 높이 1 · 막대 가운데, 못 미치면 negative · 넘으면 positive", () => {
    const s = scene();
    const bars = s.marks.filter(
      (m): m is R => m.kind === "rect" && m.fillPaint === "accent",
    );
    const deltas = s.marks.filter(
      (m): m is R =>
        m.kind === "rect" &&
        (m.fillPaint === "positive" || m.fillPaint === "negative"),
    );
    // 표본: Revenue 27.4 / 30 (못 미침) · Profit 4.1 / 3.6 (넘음) · New customers 12.8 / 15 · Satisfaction 4.3 / 4.5.
    expect(deltas.map((d) => d.fillPaint)).toEqual([
      "negative",
      "positive",
      "negative",
      "negative",
    ]);
    const lines = s.marks.filter(
      (m): m is L => m.kind === "line" && m.role === "reference",
    );
    deltas.forEach((d, k) => {
      const bar = bars[k];
      const end = bar.x + bar.w;
      const tx = lines[k].x1;
      expect(d.h).toBe(1);
      expect(d.y + 0.5).toBeCloseTo(bar.y + bar.h / 2, 1);
      expect(d.x).toBeCloseTo(Math.min(end, tx), 1);
      expect(d.x + d.w).toBeCloseTo(Math.max(end, tx), 1);
      // 막대 위에 그린다 (넘은 몫이 막대 밑에 숨지 않게), 목표선은 그 위.
      expect(s.marks.indexOf(d)).toBeGreaterThan(s.marks.indexOf(bar));
      expect(s.marks.indexOf(lines[k])).toBeGreaterThan(s.marks.indexOf(d));
    });
  });

  // Codex 판독 — 음수 값은 막대 끝이 0 자리에 붙는데 목표는 0 왼쪽에 남아, 값 = 목표 (−5) 에도 긴 초록 띠가 생겼다.
  it("차이 띠 — 값 = 목표면 없고, 0 아래 값 · 목표는 막대와 같은 자리 (0) 로 읽는다", () => {
    const deltasOf = (rows: ChartRow[]) =>
      kpiFamily
        .buildScene(
          props({
            chartType: "bullet",
            dimension: "kpi",
            metric: "value",
            goalField: "target",
          }),
          rows,
          size,
          CHART_DEFAULT_METRICS,
        )
        .marks.filter(
          (m) =>
            m.kind === "rect" &&
            (m.fillPaint === "positive" || m.fillPaint === "negative"),
        );
    expect(deltasOf([{ kpi: "A", value: -5, target: -5 }])).toHaveLength(0);
    expect(deltasOf([{ kpi: "A", value: -5, target: -3 }])).toHaveLength(0);
    expect(deltasOf([{ kpi: "A", value: 7, target: 7 }])).toHaveLength(0);
    // 음수 값 · 양수 목표 — 띠는 0 자리 (막대 끝) 에서 목표까지.
    const [d] = deltasOf([{ kpi: "A", value: -5, target: 10 }]);
    expect(d?.fillPaint).toBe("negative");
  });

  // Codex 판독 — 음수 목표의 목표선은 0 왼쪽 (차트 밖) 에 남아 0 자리에서 멈춘 차이 띠와 떨어졌다.
  it("0 아래 목표 — 목표선도 0 자리 (값 막대 시작) 에 서고 차이 띠가 그 선에 닿는다", () => {
    const s = kpiFamily.buildScene(
      props({
        chartType: "bullet",
        dimension: "kpi",
        metric: "value",
        goalField: "target",
      }),
      [{ kpi: "A", value: 5, target: -3 }],
      size,
      CHART_DEFAULT_METRICS,
    );
    const bar = s.marks.find(
      (m): m is R => m.kind === "rect" && m.fillPaint === "accent",
    )!;
    const line = s.marks.find(
      (m): m is L => m.kind === "line" && m.role === "reference",
    )!;
    const delta = s.marks.find(
      (m): m is R => m.kind === "rect" && m.fillPaint === "positive",
    )!;
    expect(line.x1).toBeCloseTo(bar.x, 1);
    expect(delta.x).toBeCloseTo(line.x1, 1);
    expect(delta.x + delta.w).toBeCloseTo(bar.x + bar.w, 1);
  });

  it('값 막대만 진입 때 자란다 (`grow: "x"`) — 구간 띠 · 차이 띠는 아니다', () => {
    const s = scene();
    for (const m of s.marks)
      if (m.kind === "rect")
        expect(m.grow).toBe(m.fillPaint === "accent" ? "x" : undefined);
  });
});

describe("bullet 값 막대 gradient (family gradient — 사용자 결정 2026-11-30)", () => {
  it("값 막대는 시작 쪽 0.3 → 80 % 지점 1 · 구간 띠는 그대로", () => {
    const { props: p, rows } = sampled("bullet");
    const scene = kpiFamily.buildScene(p, rows, size, CHART_DEFAULT_METRICS);
    const bars = scene.marks.filter(
      (m): m is Extract<(typeof scene.marks)[number], { kind: "rect" }> =>
        m.kind === "rect" && m.fillPaint === "accent",
    );
    expect(bars).toHaveLength(4);
    for (const b of bars)
      expect(b.fillGradient).toEqual(
        areaFillGradient({ x: b.x, y: b.y, w: b.w, h: b.h }, "horizontal", b.x),
      );
    for (const m of scene.marks)
      if (m.kind === "rect" && m.fillPaint === "neutral" && m.fillOpacity)
        expect(m.fillGradient).toBeUndefined();
  });
});

describe("gauge 숫자 세기 시간 (reaviz `Count` `duration` 1 초 — 사용자 결정 2026-12-01)", () => {
  it("새 gauge 는 animation 1000 ms — 세기가 그 시간을 따른다. 다른 종류는 600 그대로", () => {
    expect(createChartInitialProps("gauge").animationDuration).toBe(1000);
    expect(createChartInitialProps("bullet").animationDuration).toBe(600);
    expect(createChartInitialProps("bar").animationDuration).toBe(600);
  });

  it("게이지 프리셋은 새 차트와 600ms 저장본 모두 모양으로 판정한다", () => {
    const fresh = createChartInitialProps("gauge");
    const stored = { ...fresh, animationDuration: 600 };
    expect(getChartPresetId("gauge", fresh)).toBe("default");
    expect(getChartPresetId("gauge", stored)).toBe("default");
    expect(getChartPresetId("gauge", { ...stored, shape: "arc" })).toBe("arc");
  });

  it("새 차트 전용 값 (`initial`) 이 공통 animation 값 뒤에 실린다 — sparkline 곡선도 그대로", () => {
    expect(createChartInitialProps("sparkline").curve).toBe("monotone");
    expect(createChartInitialProps("sparkline").isAnimationActive).toBe(true);
  });
});

describe("reaviz 프로퍼티 — gauge cornerRadius (RadialGaugeArc)", () => {
  it("모서리 0 = 각진 조각 그대로 · 한 바퀴는 모서리 없음", () => {
    expect(roundedSlicePath(100, 100, 80, 60, 0, 120, 0)).toBe(
      arcSlicePath(100, 100, 80, 60, 0, 120),
    );
    expect(roundedSlicePath(100, 100, 80, 60, 0, 360, 6)).toBe(
      arcSlicePath(100, 100, 80, 60, 0, 360),
    );
  });
  it("둥근 모서리 4 개 (반지름 = cornerRadius) · 바깥 · 안쪽 호의 끝점은 원 위 · 두께의 반이 상한", () => {
    const d = roundedSlicePath(100, 100, 80, 60, -90, 180, 6);
    const arcs = [...d.matchAll(/A (\S+) (\S+) 0 (\d) (\d) (\S+) (\S+)/g)];
    expect(arcs).toHaveLength(6);
    expect(arcs.filter((a) => a[1] === "6")).toHaveLength(4);
    const big = arcs.filter((a) => a[1] === "80");
    const small = arcs.filter((a) => a[1] === "60");
    expect(big).toHaveLength(1);
    expect(small).toHaveLength(1);
    const dist = (a: RegExpMatchArray) =>
      Math.hypot(Number(a[5]) - 100, Number(a[6]) - 100);
    expect(dist(big[0])).toBeCloseTo(80, 1);
    expect(dist(small[0])).toBeCloseTo(60, 1);
    // 두께 20 — 모서리 50 을 줘도 10 으로 묶인다.
    expect(roundedSlicePath(100, 100, 80, 60, -90, 180, 50)).toBe(
      roundedSlicePath(100, 100, 80, 60, -90, 180, 10),
    );
  });
  it("scene — 트랙 · 값 호 둘 다 둥근 모서리 (기본 0 은 그대로)", () => {
    const s = sampled("gauge", { arcWidth: "thick" });
    const plain = kpiFamily.buildScene(
      s.props,
      s.rows,
      size,
      CHART_DEFAULT_METRICS,
    );
    const s2 = sampled("gauge", { arcWidth: "thick", cornerRadius: 6 });
    const round = kpiFamily.buildScene(
      s2.props,
      s2.rows,
      size,
      CHART_DEFAULT_METRICS,
    );
    const arcs = (scene: ChartScene) =>
      scene.marks.filter(
        (m) =>
          m.kind === "path" &&
          (m.fillRole === "grid" || m.fillPaint === "accent"),
      ) as { d: string }[];
    expect(arcs(plain)).toHaveLength(2);
    expect(arcs(round)).toHaveLength(2);
    for (const [k, a] of arcs(round).entries()) {
      expect(a.d).not.toBe(arcs(plain)[k].d);
      expect(a.d.match(/A 6 6 /g)?.length).toBe(4);
    }
  });
});
