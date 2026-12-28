/** ADR-352 Phase 7-B — gauge 부품 · meter 의 이어지는 색 · dumbbell 의 세로 값 축. */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS as METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { gaugeGeometry } from "../families/kpi";
import { approxTextWidth } from "../scales";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  Mark,
  PathMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("kpi");
  await loadChartFamily("look");
  await loadChartFamily("dial");
});

const scene = (
  patch: Partial<ChartProps>,
  rows: readonly ChartRow[],
  [width, height]: readonly [number, number] = [400, 240],
): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, interactive: true, ...patch },
    rows,
    { width, height },
    METRICS,
  );
const gauge = (
  patch: Partial<ChartProps>,
  value = 60,
  size?: readonly [number, number],
) =>
  scene(
    { chartType: "gauge", metric: "v", shape: "arc", ...patch },
    [{ v: value, g: 85 }],
    size,
  );
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const texts = (s: ChartScene) =>
  s.marks.flatMap((m) => (m.kind === "text" ? [m] : []));
const outer = { x: 12, y: 12, w: 376, h: 216 };
const arc = gaugeGeometry("arc", outer, METRICS.fontSize);

/** 그린 점 (선의 끝 · path 의 명령 끝점 · 글자 상자) 의 끝. */
function extent(marks: readonly Mark[]) {
  const xs: number[] = [];
  const ys: number[] = [];
  const push = (x: number, y: number) => {
    xs.push(x);
    ys.push(y);
  };
  for (const m of marks) {
    if (m.kind === "line") {
      push(m.x1, m.y1);
      push(m.x2, m.y2);
    } else if (m.kind === "text") {
      const size = METRICS.fontSize * (m.fontScale ?? 1);
      const w = approxTextWidth(m.text, size);
      const left = m.anchor === "middle" ? w / 2 : m.anchor === "end" ? w : 0;
      push(m.x - left, m.y - size / 2);
      push(m.x - left + w, m.y + size / 2);
    } else if (m.kind === "path")
      for (const c of m.d.match(/[A-Z][^A-Z]*/g) ?? []) {
        const n = (c.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
        if (n.length >= 2) push(n[n.length - 2], n[n.length - 1]);
      }
  }
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
}

const ALL: Partial<ChartProps> = {
  needle: "polygon",
  gaugeScale: "outside",
  scaleLabels: "all",
  sectorFill: "conic",
  outerRing: true,
  dotRings: 4,
  centerDisc: true,
  bands: [80],
  bandArc: true,
  glow: true,
  colorRamp: true,
  goalField: "g",
  showValueLabels: true,
  centerLabel: "이번 달 정비 목표 달성률",
};

describe("gauge 부품 — 끈 값은 적지 않은 것과 같다", () => {
  it.each(["arc", "semi", "ring", "ticks", "custom"] as const)(
    "%s",
    (shape) => {
      const base = { shape, bands: [40, 80], goalField: "g" };
      expect(
        gauge({
          ...base,
          needle: "none",
          needleTip: "outer",
          needleLength: 30,
          gaugeScale: "none",
          scaleLabels: "ends",
          sectorFill: "none",
          outerRing: false,
          dotRings: 0,
          centerDisc: false,
          bandArc: false,
          glow: false,
          colorRamp: false,
        }),
      ).toEqual(gauge(base));
    },
  );

  it("구간이 없는 `bandArc` 도 같다", () => {
    expect(gauge({ bandArc: true })).toEqual(gauge({}));
  });
});

describe("바늘", () => {
  const line = (patch: Partial<ChartProps>, value = 50) =>
    gauge({ needle: "line", ...patch }, value).marks.flatMap((m) =>
      m.kind === "line" && m.role === "reference" ? [m] : [],
    )[0];

  it("값을 가리키고, 끝은 호의 안쪽 < 호 위 < 바깥 끝, 길이는 반지름의 %", () => {
    // 50 % = 12 시.
    const inner = line({});
    expect(inner.x1).toBe(inner.x2);
    expect(inner.x1).toBe(arc.cx);
    expect(arc.cy - inner.y2).toBeLessThan(arc.radius - arc.thickness);
    expect(inner.y1 - inner.y2).toBeCloseTo(arc.radius * 0.4, 0);
    const long = line({ needleLength: 20 });
    expect(long.y1 - long.y2).toBeCloseTo(arc.radius * 0.2, 0);
    const outerTip = line({ needleTip: "outer" });
    expect(outerTip.y2).toBeLessThan(inner.y2);
    const ruled = { gaugeScale: "outside", scaleLabels: "none" } as const;
    expect(line({ ...ruled, needleTip: "edge" }).y2).toBeLessThan(
      line({ ...ruled, needleTip: "outer" }).y2,
    );
  });

  it("gradient 는 뿌리 쪽이 투명, triangle · polygon 은 글자 색 path 하나", () => {
    expect(line({ needle: "gradient" }).fade?.stops).toEqual([
      { offset: 0, opacity: 0 },
      { offset: 1, opacity: 1 },
    ]);
    for (const needle of ["triangle", "polygon"] as const)
      expect(
        paths(gauge({ needle })).filter((m) => m.role === "reference"),
      ).toHaveLength(1);
  });
});

describe("눈금자", () => {
  it("값까지의 눈금은 진하고, 바깥이면 호가 줄고, 숫자는 끝 글자를 대신한다", () => {
    const s = gauge({ gaugeScale: "outside", scaleLabels: "all" }, 50);
    const count = (m: PathMark | undefined) => m?.d.match(/M/g)?.length ?? 0;
    const major = paths(s).filter((m) => m.role && (m.strokeWidth ?? 0) >= 1.5);
    const lit = major.find((m) => m.role === "reference");
    const rest = major.find((m) => m.strokeOpacity !== undefined);
    // 0 · 20 · 40 | 60 · 80 · 100
    expect([count(lit), count(rest)]).toEqual([3, 3]);
    expect(
      texts(s)
        .filter((m) => m.role === "tick")
        .map((m) => m.text),
    ).toEqual(["0", "20", "40", "60", "80", "100"]);
    const value = paths(s).find((m) => m.fillPaint === "accent");
    expect(value!.bbox.w / 2).toBeLessThan(arc.radius);
    expect(
      texts(gauge({ gaugeScale: "inside" })).filter((m) => m.role === "tick"),
    ).toHaveLength(2);
    expect(
      texts(gauge({ gaugeScale: "inside", scaleLabels: "none" })).filter(
        (m) => m.role === "tick",
      ),
    ).toHaveLength(0);
  });

  it("안쪽 눈금자는 호를 줄이지 않는다", () => {
    const value = paths(gauge({ gaugeScale: "inside", needle: "line" })).find(
      (m) => m.fillPaint === "accent",
    );
    expect(value!.bbox.w / 2).toBeGreaterThanOrEqual(arc.radius);
  });

  it("좁은 곳에서는 숫자가 겹치지 않게 솎는다", () => {
    const shown = texts(
      gauge(
        { gaugeScale: "outside", scaleLabels: "all", valueMax: 8_000_000 },
        10,
        [200, 130],
      ),
    ).filter((m) => m.role === "tick");
    shown.forEach((a, i) =>
      shown.slice(i + 1).forEach((b) => {
        const apart =
          (approxTextWidth(a.text, METRICS.fontSize) +
            approxTextWidth(b.text, METRICS.fontSize)) /
          2;
        expect(
          Math.abs(a.x - b.x) >= apart ||
            Math.abs(a.y - b.y) >= METRICS.fontSize,
        ).toBe(true);
      }),
    );
  });
});

describe("채움 · 고리 · 점열 · 원판", () => {
  it("conic 은 끝을 맞춘 옅은 호 여럿, radial 은 둥근 gradient, stripes 는 무늬", () => {
    const conic = paths(gauge({ sectorFill: "conic" })).filter(
      (m) => m.fillOpacity !== undefined && m.fillOpacity < 0.1,
    );
    // 240° × 60 % = 144° 를 6° 마다.
    expect(conic).toHaveLength(24);
    expect(
      paths(gauge({ sectorFill: "radial" })).find((m) => m.fillGradient)
        ?.fillGradient,
    ).toMatchObject({ shape: "radial", x1: arc.cx, y1: arc.cy });
    expect(
      paths(gauge({ sectorFill: "stripes" })).filter(
        (m) => m.fillPattern === "stripes",
      ),
    ).toHaveLength(1);
    expect(paths(gauge({ sectorFill: "conic" }, 0))).toHaveLength(1);
  });

  it("고리는 호의 바깥, 점열은 줄마다 켜진 점 · 꺼진 점", () => {
    const ring = paths(gauge({ outerRing: true }));
    expect(ring.filter((m) => m.fillRole === "axis")).toHaveLength(1);
    const [value, lit] = ring.filter((m) => m.fillPaint === "accent");
    expect(lit.bbox.w).toBeGreaterThan(value.bbox.w);
    const dots = paths(gauge({ dotRings: 3 }, 50)).filter(
      (m) => m.fillOpacity !== undefined,
    );
    expect(dots).toHaveLength(6);
    const n = (m: PathMark) => m.d.match(/M/g)!.length;
    expect(Math.abs(n(dots[0]) - n(dots[1]))).toBeLessThanOrEqual(1);
    // 켜진 점만 밝아진다.
    expect(dots.map((m) => m.brighten !== undefined)).toEqual([
      false,
      true,
      false,
      true,
      false,
      true,
    ]);
    // 안쪽 줄일수록 옅다.
    expect(dots[1].fillOpacity).toBeGreaterThan(dots[5].fillOpacity!);
  });

  it("원판은 호가 있으면 값의 색, 없으면 글자 색", () => {
    expect(
      paths(gauge({ centerDisc: true })).some(
        (m) => m.strokePaint === "accent",
      ),
    ).toBe(true);
    expect(
      paths(gauge({ shape: "none", centerDisc: true })).map((m) => m.role),
    ).toEqual(["reference"]);
  });
});

describe("경고 구간 · 번짐 · 이어지는 색", () => {
  it("호 모양은 바깥에 negative 호 — 마지막 경계부터 상한까지", () => {
    const alert = paths(gauge({ bands: [40, 80], bandArc: true })).filter(
      (m) => m.fillPaint === "negative",
    );
    expect(alert).toHaveLength(1);
    const value = paths(gauge({ bands: [40, 80], bandArc: true })).find(
      (m) => m.fillPaint === "accent",
    )!;
    const r = alert[0].bbox.w / 2;
    expect(r).toBeGreaterThan(value.bbox.w / 2);
    // 240° 호의 80 % = 12 시에서 72°.
    const [x, y] = alert[0].d.match(/-?[\d.]+/g)!.map(Number);
    const angle = Math.atan2(
      x - (alert[0].bbox.x + r),
      alert[0].bbox.y + r - y,
    );
    expect((angle * 180) / Math.PI).toBeCloseTo(72, 0);
  });

  it("눈금 모양은 눈금이 제 자리의 색을 갖는다 — 앞은 accent, 경계부터 negative", () => {
    const s = gauge({ shape: "ticks", bands: [80], bandArc: true }, 90);
    const ticks = s.marks.flatMap((m) =>
      m.kind === "line" && m.brighten ? [m] : [],
    );
    expect(new Set(ticks.map((m) => m.paint))).toEqual(
      new Set(["accent", "negative"]),
    );
    const glowing = paths(
      gauge({ shape: "ticks", bands: [80], bandArc: true, glow: true }, 90),
    ).filter((m) => m.glow);
    expect(glowing.map((m) => m.strokePaint)).toEqual(["accent", "negative"]);
  });

  it("번짐은 값 호 하나에, 이어지는 색은 앞 색에서 뒤 색까지 조각으로", () => {
    expect(paths(gauge({ glow: true })).filter((m) => m.glow)).toHaveLength(1);
    const ramp = paths(gauge({ colorRamp: true, glow: true }));
    expect(ramp.filter((m) => m.glow)).toHaveLength(1);
    const slices = ramp.filter((m) => m.fillGradient);
    expect(slices[0].fillGradient!.stops[0].series).toBe(0);
    expect(slices.at(-1)!.fillGradient!.stops.at(-1)!.series).toBe(2);
    const lit = paths(gauge({ shape: "ticks", colorRamp: true }, 100)).filter(
      (m) => m.strokeGradient,
    );
    // 눈금은 조각 어디에도 빠지거나 겹치지 않는다.
    const total = gauge({ shape: "ticks" }, 100).marks.filter(
      (m) => m.kind === "line",
    ).length;
    expect(lit.reduce((sum, m) => sum + m.d.match(/M/g)!.length, 0)).toBe(
      total,
    );
  });
});

describe("shape none", () => {
  it("호가 없고, 가리킴 자리는 값을 보이는 부품이다", () => {
    const s = gauge({ shape: "none", outerRing: true }, 50);
    expect(paths(s).filter((m) => m.fillRole === "grid")).toHaveLength(0);
    const hit = s.targets![0].arc!;
    const ring = paths(s).find((m) => m.fillPaint === "accent")!;
    expect(hit.r1).toBeCloseTo(ring.bbox.w / 2, 1);
    expect(hit.r1 - hit.r0).toBeLessThan(6);
    expect(((hit.a1 - hit.a0) * 180) / Math.PI).toBeCloseTo(120, 3);
    expect(ring.brighten).toEqual(["value"]);
  });
});

describe("섞어 켜도 상자 안", () => {
  const rows = [
    { n: "서울 북부 정비 창", v: 12, g: 50 },
    { n: "Busan", v: 88, g: 60 },
    { n: "C", v: -20 },
    { n: "D", v: 300, g: 40 },
  ];
  it.each(["arc", "semi", "ring", "ticks", "custom", "none"] as const)(
    "%s",
    (shape) => {
      for (const gaugeScale of ["inside", "outside"] as const)
        for (const [w, h] of [
          [320, 180],
          [640, 360],
          [1920, 1080],
        ] as const) {
          const look = {
            ...ALL,
            shape,
            gaugeScale,
            startAngle: 300,
            endAngle: 60,
          };
          for (const s of [
            ...[0, 62, -40, 400].map((v) => gauge(look, v, [w, h])),
            scene(
              { chartType: "gauge", metric: "v", dimension: "n", ...look },
              rows,
              [w, h],
            ),
          ]) {
            expect(JSON.stringify(s.marks)).not.toContain("NaN");
            const e = extent(s.marks);
            expect(e.x0).toBeGreaterThanOrEqual(0);
            expect(e.y0).toBeGreaterThanOrEqual(0);
            expect(e.x1).toBeLessThanOrEqual(w);
            expect(e.y1).toBeLessThanOrEqual(h);
          }
        }
    },
  );

  it("게이지마다 부품을 갖는다", () => {
    const s = scene(
      {
        chartType: "gauge",
        metric: "v",
        dimension: "n",
        shape: "ring",
        outerRing: true,
      },
      rows,
      [640, 240],
    );
    expect(paths(s).filter((m) => m.fillRole === "axis")).toHaveLength(4);
    expect(s.targets).toHaveLength(4);
  });
});

describe("meter `colorRamp`", () => {
  it("켜진 칸마다 왼쪽에서 오른쪽으로 앞 색 → 뒤 색", () => {
    const base = { chartType: "meter", metric: "v" } as const;
    const cells = paths(scene({ ...base, colorRamp: true }, [{ v: 50 }]));
    const lit = cells.filter((m) => m.fillGradient);
    expect(lit).toHaveLength(6);
    for (const m of lit) {
      expect(m.fillGradient!.x1).toBe(m.bbox.x);
      expect(m.fillGradient!.x2).toBeCloseTo(m.bbox.x + m.bbox.w, 1);
      expect(m.fillGradient!.stops.map((stop) => stop.series)).toEqual([
        0, 1, 2,
      ]);
    }
    expect(scene({ ...base, colorRamp: false }, [{ v: 50 }])).toEqual(
      scene(base, [{ v: 50 }]),
    );
  });
});

describe("dumbbell `itemLayout`", () => {
  const rows = [
    { p: "아주 긴 한국어 항목 이름", a: 110, b: -95 },
    { p: "Team", a: 345, b: 285 },
    { p: "Scale", a: 1150, b: 1430 },
  ];
  const draw = (
    patch: Partial<ChartProps> = {},
    data: readonly ChartRow[] = rows,
    size?: readonly [number, number],
  ) =>
    scene(
      {
        chartType: "dumbbell",
        dimension: "p",
        startField: "a",
        endField: "b",
        sort: "none",
        ...patch,
      },
      data,
      size,
    );

  it("`rows` 는 적지 않은 것과 같다", () => {
    expect(draw({ itemLayout: "rows" })).toEqual(draw());
  });

  it("`columns` — 값 축은 왼쪽 · 가로 격자, 항목은 가로로, 이름은 아래", () => {
    const s = draw({
      itemLayout: "columns",
      showValueLabels: true,
      valueLabelEnds: "both",
    });
    const [axis] = s.axes;
    expect(axis.axis).toBe("y");
    expect(axis.grid.every((l) => l.y1 === l.y2)).toBe(true);
    // 값이 클수록 위.
    expect(axis.ticks[0].y).toBeGreaterThan(axis.ticks.at(-1)!.y);
    // 항목마다 점 둘 (시작 · 끝) 이 같은 세로줄에.
    const dots = s.marks.flatMap((m) =>
      m.kind === "path"
        ? [{ x: m.bbox.x + m.bbox.w / 2, y: m.bbox.y + m.bbox.h / 2 }]
        : [],
    );
    const pairs = [0, 1, 2].map((k) => dots.slice(k * 2, k * 2 + 2));
    expect(dots).toHaveLength(6);
    for (const [from, to] of pairs) expect(from.x).toBe(to.x);
    expect(pairs[0][0].x).toBeLessThan(pairs[1][0].x);
    // (두 점이 붙은 항목은 연결선이 없다.)
    const links = s.marks.filter((m) => m.kind === "rect");
    expect(links.length).toBeGreaterThan(0);
    expect(links.every((l) => l.h > l.w)).toBe(true);
    const names = texts(s).filter((m) => m.weight === undefined);
    names.forEach((m, k) => expect(m.x).toBeCloseTo(pairs[k][0].x, 1));
    // 내린 항목은 끝 값이 점 아래, 오른 항목은 위.
    const value = (text: string) =>
      texts(s).find((m) => m.weight === 500 && m.text === text)!;
    expect(value("285").y).toBeGreaterThan(pairs[1][1].y);
    expect(value("345").y).toBeLessThan(pairs[1][0].y);
    expect(value("1,430").y).toBeLessThan(pairs[2][1].y);
    // 가리킴 — 열 전체와 세로 안내선.
    expect(s.targets!.map((t) => t.x)).toEqual(names.map((m) => m.x));
    expect(s.targets![0].rect!.h).toBeGreaterThan(s.targets![0].rect!.w);
    expect(s.targets![0].guide).toMatchObject({ solid: true });
  });

  it("`guideBar` 는 가리킨 열의 값 축 전체", () => {
    const [target] = draw({ itemLayout: "columns", guideBar: true }).targets!;
    expect(target.guideBar!.bbox).toMatchObject({
      x: target.rect!.x,
      w: target.rect!.w,
      y: target.guide!.y0,
    });
    expect(
      draw({ itemLayout: "columns" }).targets![0].guideBar,
    ).toBeUndefined();
  });

  it("아주 낮은 상자에서도 큰 값이 아래로 가지 않는다", () => {
    for (const h of [50, 60, 70, 90]) {
      const s = draw(
        {
          itemLayout: "columns",
          showValueLabels: true,
          valueLabelEnds: "both",
        },
        [{ p: "T", a: 10, b: 90 }],
        [120, h],
      );
      for (const m of s.marks)
        if (m.kind === "line") expect(m.y2).toBeLessThanOrEqual(m.y1);
    }
  });

  it("작은 상자 · 많은 항목에서도 상자 안, 넘친 수를 적는다", () => {
    for (const legendPosition of ["top", "bottom", "left", "right"] as const) {
      const s = draw(
        {
          itemLayout: "columns",
          showLegend: true,
          legendPosition,
          showValueLabels: true,
          valueLabelEnds: "both",
        },
        Array.from({ length: 30 }, (_, i) => ({
          p: `항목${i}`,
          a: i,
          b: i * 2 - 9,
        })),
        [320, 180],
      );
      const e = extent([...s.marks, ...s.axes.flatMap((a) => a.ticks)]);
      expect(e.x0).toBeGreaterThanOrEqual(0);
      expect(e.y0).toBeGreaterThanOrEqual(0);
      expect(e.x1).toBeLessThanOrEqual(320);
      expect(e.y1).toBeLessThanOrEqual(180);
      expect(texts(s).some((m) => /^\+\d+$/.test(m.text))).toBe(true);
    }
  });
});
