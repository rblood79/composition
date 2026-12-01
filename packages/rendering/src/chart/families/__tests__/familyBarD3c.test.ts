/**
 * reaviz 막대 옵션 3단계 D3c (사용자 2026-12-01 「기본값과 옵션까지 둘다」 — 전수 대조 항목 13) — family 막대 종류
 * (pareto · waterfall · histogram · marimekko) 의 공용 Bar 옵션: 모서리 · 범주 틈 · 최소 길이 · 빗금 · 번짐 · 배경 막대 ·
 * 값 글자 자리 (waterfall) · 열 사이 (marimekko `barGap`) · 끝 선 두께 · 자리 (marimekko). 기대값은 리터럴.
 */
import { describe, expect, it } from "vitest";

import { getChartDescriptor } from "../../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
} from "../../computeChartScene";
import type { ChartProps, ChartScene, Mark } from "../../types";
import { approxTextWidth } from "../../scales";
import { categoryFamily } from "../category";
import { categoryContext, valueAxisX } from "../category/common";
import { distributionFamily } from "../distribution";

type BarKind = "pareto" | "waterfall" | "histogram" | "marimekko";
const SIZE = { width: 640, height: 360 };
const familyOf = (t: BarKind) =>
  t === "histogram" ? distributionFamily : categoryFamily;
const scene = (t: BarKind, patch: Partial<ChartProps> = {}): ChartScene => {
  const family = familyOf(t);
  return family.buildScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(t).defaults,
      chartType: t,
      showTooltip: true,
      ...family.sampleProps(t),
      ...patch,
    } as ChartProps,
    family.sample(t),
    SIZE,
    CHART_DEFAULT_METRICS,
  );
};
type PathMark = Extract<Mark, { kind: "path" }>;
type RectMark = Extract<Mark, { kind: "rect" }>;
/** 막대 (gradient 를 실은 path · rect — 끝 선 · 누적선 · 점 제외). */
const bars = (s: ChartScene) =>
  s.marks.filter(
    (m) => (m.kind === "path" || m.kind === "rect") && m.fillGradient,
  ) as (PathMark | RectMark)[];
const boxOf = (m: PathMark | RectMark) =>
  m.kind === "rect" ? { x: m.x, y: m.y, w: m.w, h: m.h } : m.bbox;

const KINDS: BarKind[] = ["pareto", "waterfall", "histogram", "marimekko"];

describe("D3c — 값이 없으면 그전 그림", () => {
  for (const t of KINDS)
    it(`${t} — 공용 옵션이 비면 모서리 0 · 효과 · 배경 막대 없음`, () => {
      const s = scene(t);
      expect(bars(s).length).toBeGreaterThan(0);
      for (const m of bars(s)) {
        expect(m.fillPattern).toBeUndefined();
        expect(m.glow).toBeUndefined();
        if (m.kind === "rect") expect(m.radius).toBeUndefined();
        else expect(m.d).not.toMatch(/[aAQq]/);
      }
      expect((s.targets ?? []).every((x) => x.guideBar === undefined)).toBe(
        true,
      );
    });
});

describe("D3c — 모서리 · 빗금 · 번짐 · 배경 막대", () => {
  for (const t of KINDS)
    it(`${t} — barRadius 6 · stripes · glow · guideBar`, () => {
      const s = scene(t, {
        barRadius: 6,
        fillPattern: "stripes",
        glow: true,
        guideBar: true,
      });
      const b = bars(s);
      expect(b.length).toBeGreaterThan(0);
      for (const m of b) {
        expect(m.fillPattern).toBe("stripes");
        expect(m.glow).toBe(true);
        if (m.kind === "rect") expect(m.radius).toBe(6);
      }
      // path 막대는 둥근 모서리 (arc 명령) — 높이 · 폭이 12 보다 큰 막대.
      const tall = b.filter(
        (m) => m.kind === "path" && boxOf(m).w > 12 && boxOf(m).h > 12,
      ) as PathMark[];
      if (t !== "marimekko") {
        expect(tall.length).toBeGreaterThan(0);
        for (const m of tall) expect(m.d).toMatch(/[aAQqCc]/);
      }
      // 배경 막대 = 막대 자리의 값 축 전체 (그림 위 끝 ~ 바닥) — 모든 대상에.
      const targets = s.targets ?? [];
      expect(targets.length).toBeGreaterThan(0);
      for (const x of targets) {
        expect(x.guideBar).toBeDefined();
        expect(x.guideBar!.bbox.h).toBeGreaterThan(100);
      }
    });
});

describe("D3c — 종류별", () => {
  it("pareto · waterfall — barPadding 60 이면 막대가 좁다", () => {
    for (const t of ["pareto", "waterfall"] as const) {
      const base = boxOf(bars(scene(t))[0]).w;
      const wide = boxOf(bars(scene(t, { barPadding: 60 }))[0]).w;
      expect(wide).toBeLessThan(base * 0.6);
    }
  });

  it("pareto — barMinHeight 100 (상한) 이면 짧은 막대가 바닥에서 100 으로", () => {
    const base = bars(scene("pareto"));
    const b = bars(scene("pareto", { barMinHeight: 100 }));
    const bottoms = b.map((m) => boxOf(m).y + boxOf(m).h);
    expect(new Set(bottoms.map((v) => Math.round(v))).size).toBe(1);
    expect(base.some((m) => boxOf(m).h < 100)).toBe(true);
    b.forEach((m, k) =>
      expect(boxOf(m).h).toBe(Math.max(100, boxOf(base[k]).h)),
    );
  });

  it("waterfall — 최소 길이는 출발 값에서 값 쪽으로 (감소 막대는 아래로) · 그림 영역 안까지", () => {
    const base = bars(scene("waterfall"));
    const grown = bars(scene("waterfall", { barMinHeight: 100 }));
    expect(base.some((m) => boxOf(m).h < 100)).toBe(true);
    let full = 0;
    grown.forEach((m, k) => {
      const b0 = boxOf(base[k]);
      const b1 = boxOf(m);
      if (b0.h >= 100) return expect(b1).toEqual(b0);
      // 늘어나되 100 을 넘지 않는다 (그림 끝에 닿으면 거기까지).
      expect(b1.h).toBeGreaterThan(b0.h);
      expect(b1.h).toBeLessThanOrEqual(100);
      if (b1.h === 100) full++;
      // 증가 · 합계 = 아래 끝 (출발) 고정, 감소 (negative 칠) = 위 끝 (출발) 고정.
      if (m.fillPaint === "negative") expect(b1.y).toBeCloseTo(b0.y, 1);
      else expect(b1.y + b1.h).toBeCloseTo(b0.y + b0.h, 1);
    });
    expect(full).toBeGreaterThan(0);
  });

  it("waterfall — 값 글자 자리 center 는 막대 가운데", () => {
    const s = scene("waterfall", {
      showValueLabels: true,
      valueLabelPosition: "center",
    });
    const b = bars(s);
    const texts = s.marks.filter(
      (m) => m.kind === "text" && (m.role === "value" || m.role === "tick"),
    ) as Extract<Mark, { kind: "text" }>[];
    for (const m of b) {
      const box = boxOf(m);
      const cx = box.x + box.w / 2;
      const label = texts.find((t) => Math.abs(t.x - cx) < 0.6);
      expect(label).toBeDefined();
      expect(label!.y).toBeCloseTo(box.y + box.h / 2, 0);
    }
  });

  it("histogram — 막대 모양이 아니면 (점) 읽지 않는다 · 0 개 구간도 최소 길이면 그린다", () => {
    const dots = scene("histogram", { shape: "dots" });
    expect(
      JSON.stringify(
        scene("histogram", { shape: "dots", barRadius: 6, barMinHeight: 50 })
          .marks,
      ),
    ).toBe(JSON.stringify(dots.marks));
    const a = bars(scene("histogram")).length;
    const b = bars(scene("histogram", { barMinHeight: 4, bins: 40 })).length;
    const c = bars(scene("histogram", { bins: 40 })).length;
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(c);
  });

  it("marimekko — barGap 0 이면 열이 붙고, 값이 없으면 10", () => {
    const cols = (s: ChartScene) => {
      const xs = new Map<number, number>();
      for (const m of bars(s)) {
        const box = boxOf(m);
        xs.set(Math.round(box.x * 10) / 10, box.x + box.w);
      }
      return [...xs.entries()].sort((p, q) => p[0] - q[0]);
    };
    const gapOf = (s: ChartScene) => {
      const c = cols(s);
      return c[1][0] - c[0][1];
    };
    expect(gapOf(scene("marimekko"))).toBeCloseTo(10, 1);
    expect(gapOf(scene("marimekko", { barGap: 0 }))).toBeCloseTo(0, 1);
  });

  it("marimekko — 둥근 칸은 히트도 둥근 path · 끝 선 두께 · 자리", () => {
    const s = scene("marimekko", { barRadius: 6 });
    expect((s.targets ?? []).every((x) => /a /.test(x.path ?? ""))).toBe(true);
    const lines = (s2: ChartScene) =>
      s2.marks.filter(
        (m) => m.kind === "path" && m.strokeSeries !== undefined,
      ) as PathMark[];
    expect(lines(scene("marimekko")).every((m) => m.strokeWidth === 3)).toBe(
      true,
    );
    const thick = lines(
      scene("marimekko", { rangeLineWidth: 6, rangeLinePosition: "bottom" }),
    );
    expect(thick.length).toBeGreaterThan(0);
    expect(thick.some((m) => m.strokeWidth === 6)).toBe(true);
    // bottom = 칸 아래 변 안쪽 (가운데 = 아래 − 두께 / 2).
    for (const m of thick) {
      const y = Number(m.d.split(" ")[2]);
      expect(y).toBeCloseTo(m.bbox.y + m.bbox.h - (m.strokeWidth ?? 0) / 2, 1);
    }
  });
});

describe("D3d — waterfall 가로 방향 (orientation horizontal)", () => {
  const h = (patch: Partial<ChartProps> = {}) =>
    scene("waterfall", { orientation: "horizontal", ...patch });

  it("값 축은 아래 (x), 단계는 위에서 아래로, 막대는 가로", () => {
    const s = h();
    expect(s.axes.map((a) => a.axis)).toEqual(["x"]);
    const b = bars(s).map(boxOf);
    expect(b.length).toBeGreaterThan(2);
    // 단계 순서 = 위 → 아래, 모든 막대 높이가 같다 (band).
    for (let k = 1; k < b.length; k++)
      expect(b[k].y).toBeGreaterThan(b[k - 1].y);
    expect(new Set(b.map((x) => Math.round(x.h))).size).toBe(1);
    // 세로와 같은 단계 수.
    expect(b.length).toBe(bars(scene("waterfall")).length);
  });

  it("연결선 — 앞 단계의 끝 값에서 세로 점선, 다음 막대의 출발 변과 같은 x", () => {
    const s = h();
    const b = bars(s);
    const conn = s.marks.filter(
      (m) => m.kind === "line" && m.dash !== undefined,
    ) as Extract<Mark, { kind: "line" }>[];
    expect(conn.length).toBe(b.length - 1);
    conn.forEach((c, k) => {
      expect(c.x1).toBe(c.x2);
      const next = boxOf(b[k + 1]);
      const startEdge =
        b[k + 1].fillPaint === "negative" ? next.x + next.w : next.x;
      // 합계 막대는 0 에서 출발 — 그 앞 연결선은 건너뛴다.
      if (b[k + 1].fillPaint === "accent") return;
      expect(Math.abs(c.x1 - startEdge)).toBeLessThan(1.1);
    });
  });

  it("감소 막대는 왼쪽으로 · 값 글자 Top 은 끝 밖 (증가 오른쪽 · 감소 왼쪽)", () => {
    const s = h({ showValueLabels: true });
    const b = bars(s);
    const texts = s.marks.filter(
      (m) => m.kind === "text" && (m.role === "value" || m.role === "tick"),
    ) as Extract<Mark, { kind: "text" }>[];
    const neg = b.find((m) => m.fillPaint === "negative")!;
    const pos = b.find((m) => m.fillPaint === "positive")!;
    const at = (m: typeof neg) =>
      texts.find((t) => Math.abs(t.y - (boxOf(m).y + boxOf(m).h / 2)) < 0.6)!;
    expect(at(pos).anchor).toBe("start");
    expect(at(pos).x).toBeGreaterThan(boxOf(pos).x + boxOf(pos).w);
    expect(at(neg).anchor).toBe("end");
    expect(at(neg).x).toBeLessThan(boxOf(neg).x);
  });

  it("최소 길이 — 출발 값에서 값 쪽 (증가 왼쪽 끝 · 감소 오른쪽 끝 고정) · 값 축 범위 안까지", () => {
    const base = bars(h());
    const grown = bars(h({ barMinHeight: 100 }));
    expect(base.some((m) => boxOf(m).w < 100)).toBe(true);
    let full = 0;
    grown.forEach((m, k) => {
      const b0 = boxOf(base[k]);
      const b1 = boxOf(m);
      if (b0.w >= 100) return;
      expect(b1.w).toBeGreaterThan(b0.w);
      expect(b1.w).toBeLessThanOrEqual(100);
      if (b1.w === 100) full++;
      if (m.fillPaint === "negative")
        expect(b1.x + b1.w).toBeCloseTo(b0.x + b0.w, 1);
      else expect(b1.x).toBeCloseTo(b0.x, 1);
    });
    expect(full).toBeGreaterThan(0);
  });

  it("배경 막대 = 그 줄의 값 축 전체 (가로)", () => {
    const s = h({ guideBar: true });
    const g = (s.targets ?? []).map((t) => t.guideBar!.bbox);
    const b = bars(s).map(boxOf);
    g.forEach((box, k) => {
      expect(box.y).toBeCloseTo(b[k].y, 1);
      expect(box.h).toBeCloseTo(b[k].h, 1);
      expect(box.w).toBeGreaterThan(b[k].w);
    });
  });
});

// Codex 종료 판독 (2026-12-01) — 음수 합계의 값 글자는 그 막대의 값 끝 (0 아래 · 왼쪽) 밖.
describe("waterfall 음수 합계 — 값 글자 자리", () => {
  const rows = [
    { item: "Start", amount: -100, kind: "total" },
    { item: "Loss", amount: -80, kind: "delta" },
    { item: "Fee", amount: -40, kind: "delta" },
  ];
  const at = (patch: Partial<ChartProps>) => {
    const s = categoryFamily.buildScene(
      {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor("waterfall").defaults,
        chartType: "waterfall",
        ...categoryFamily.sampleProps("waterfall"),
        showValueLabels: true,
        endTotal: true,
        ...patch,
      } as ChartProps,
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const b = bars(s);
    const total = boxOf(b[b.length - 1]);
    const label = (
      s.marks.filter((m) => m.kind === "text" && m.role === "value") as Extract<
        Mark,
        { kind: "text" }
      >[]
    ).at(-1)!;
    return { total, label };
  };

  it("세로 — 끝 합계 (−220) 글자는 막대 아래", () => {
    const { total, label } = at({});
    expect(label.y).toBeGreaterThan(total.y + total.h);
  });

  it("가로 — 끝 합계 (−220) 글자는 막대 왼쪽 (끝 정렬)", () => {
    const { total, label } = at({ orientation: "horizontal" });
    expect(label.anchor).toBe("end");
    expect(label.x).toBeLessThan(total.x);
  });
});

describe("waterfall 음수 합계가 값 축 최솟값 — 글자가 범주 이름과 겹치지 않는다 (Codex 판독)", () => {
  for (const [amounts, barMinHeight] of [
    [[-100, -100], undefined],
    [[-50, -150], undefined],
    [[-1000, -250], undefined],
    // 최소 길이로 늘린 막대도 그림 안 — 늘린 끝이 바닥을 넘어 글자 · 막대가 이름 줄에 닿았다 (Codex 판독).
    [[-1000, -10], 100],
    [[-100, -100], 100],
  ] as const)
    it(`${amounts.join(" · ")}${barMinHeight ? ` · min ${barMinHeight}` : ""}`, () => {
      const rows = [
        { item: "Start", amount: amounts[0], kind: "total" },
        { item: "Loss", amount: amounts[1], kind: "delta" },
      ];
      const s = categoryFamily.buildScene(
        {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor("waterfall").defaults,
          chartType: "waterfall",
          ...categoryFamily.sampleProps("waterfall"),
          showValueLabels: true,
          endTotal: true,
          ...(barMinHeight ? { barMinHeight } : {}),
        } as ChartProps,
        rows,
        SIZE,
        CHART_DEFAULT_METRICS,
      );
      const fs = CHART_DEFAULT_METRICS.fontSize;
      const texts = s.marks.filter((m) => m.kind === "text") as Extract<
        Mark,
        { kind: "text" }
      >[];
      const values = texts.filter(
        (t) => t.role === "value" || t.role === "tick",
      );
      const names = s.axes
        .flatMap((a) => a.ticks)
        .filter((t) => t.kind === "text") as Extract<Mark, { kind: "text" }>[];
      const cats = names.filter((t) =>
        ["Start", "Loss", "Total"].includes(t.text),
      );
      expect(cats.length).toBe(3);
      // 막대도 이름 줄에 닿지 않는다.
      const nameTop = Math.min(...cats.map((c) => c.y)) - fs / 2;
      for (const b of bars(s))
        expect(boxOf(b).y + boxOf(b).h).toBeLessThanOrEqual(nameTop);
      for (const v of values)
        for (const c of cats)
          if (Math.abs(v.x - c.x) < 40)
            expect(
              Math.abs(v.y - c.y),
              `${v.text} vs ${c.text}`,
            ).toBeGreaterThanOrEqual(fs);
    });
});

describe("가로 waterfall 최소 길이로 늘린 막대 — 값 글자가 이름 열에 닿지 않는다 (Codex 판독)", () => {
  for (const amounts of [
    [-1000, -10],
    [1000, 10],
    [-100, -100],
  ])
    it(`${amounts.join(" · ")}`, () => {
      const rows = [
        { item: "Start", amount: amounts[0], kind: "total" },
        { item: "Loss", amount: amounts[1], kind: "delta" },
      ];
      const s = categoryFamily.buildScene(
        {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor("waterfall").defaults,
          chartType: "waterfall",
          ...categoryFamily.sampleProps("waterfall"),
          orientation: "horizontal",
          showValueLabels: true,
          endTotal: true,
          barMinHeight: 100,
        } as ChartProps,
        rows,
        SIZE,
        CHART_DEFAULT_METRICS,
      );
      const fs = CHART_DEFAULT_METRICS.fontSize;
      const texts = s.marks.filter((m) => m.kind === "text") as Extract<
        Mark,
        { kind: "text" }
      >[];
      const names = texts.filter((t) => t.role === "legend");
      const values = texts.filter(
        (t) => t.role === "value" || t.role === "tick",
      );
      expect(names.length).toBe(3);
      // 이름 열의 오른쪽 끝 (끝 정렬 x) — 값 글자의 왼쪽 끝 (끝 정렬이면 x − 폭) 이 그보다 오른쪽.
      const nameRight = Math.max(...names.map((t) => t.x));
      for (const v of values) {
        const w = approxTextWidth(v.text, fs);
        const leftEdge =
          v.anchor === "end"
            ? v.x - w
            : v.anchor === "middle"
              ? v.x - w / 2
              : v.x;
        expect(leftEdge, v.text).toBeGreaterThan(nameRight);
        const rightEdge =
          v.anchor === "start"
            ? v.x + w
            : v.anchor === "middle"
              ? v.x + w / 2
              : v.x;
        expect(rightEdge, v.text).toBeLessThanOrEqual(SIZE.width);
      }
      for (const b of bars(s)) expect(boxOf(b).x).toBeGreaterThan(nameRight);
    });
});

describe("가로 waterfall 좁은 폭 — 막대가 차트 안 (Codex 판독)", () => {
  for (const width of [100, 120, 160, 240])
    for (const amounts of [
      [-100, -80],
      [300, 120],
      // 샘플과 같은 크기 (합계 3,200 · 증감 수백) — 좁은 폭에서 범위가 뒤집혔던 경우.
      [3200, 1100],
    ])
      for (const barMinHeight of [undefined, 30])
        it(`폭 ${width} · ${amounts.join(" · ")} · min ${barMinHeight ?? 0}`, () => {
          const rows = [
            { item: "Start", amount: amounts[0], kind: "total" },
            { item: "Loss", amount: amounts[1], kind: "delta" },
          ];
          const s = categoryFamily.buildScene(
            {
              ...CHART_DEFAULT_PROPS,
              ...getChartDescriptor("waterfall").defaults,
              chartType: "waterfall",
              ...categoryFamily.sampleProps("waterfall"),
              orientation: "horizontal",
              showValueLabels: true,
              endTotal: true,
              ...(barMinHeight ? { barMinHeight } : {}),
            } as ChartProps,
            rows,
            { width, height: 200 },
            CHART_DEFAULT_METRICS,
          );
          const b = bars(s);
          expect(b.length).toBe(3);
          for (const m of b) {
            const box = boxOf(m);
            expect(box.w).toBeGreaterThan(0);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.w).toBeLessThanOrEqual(width + 0.01);
          }
        });
});

it("가로 waterfall 좁은 폭 · 표본 데이터 · 최소 길이 30 — 막대가 차트 안 (Codex 판독 재현 조합)", () => {
  for (const width of [100, 120])
    for (const endTotal of [true, false]) {
      const s = categoryFamily.buildScene(
        {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor("waterfall").defaults,
          chartType: "waterfall",
          ...categoryFamily.sampleProps("waterfall"),
          orientation: "horizontal",
          showValueLabels: true,
          endTotal,
          barMinHeight: 30,
        } as ChartProps,
        categoryFamily.sample("waterfall"),
        { width, height: 220 },
        CHART_DEFAULT_METRICS,
      );
      for (const m of bars(s)) {
        const box = boxOf(m);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w, `${width} ${endTotal}`).toBeLessThanOrEqual(
          width + 0.01,
        );
      }
    }
});

it("가로 waterfall — 끝 밖 값 글자는 폭 60 ~ 400 어디서나 차트 · 이름 열 안 (Codex 판독)", () => {
  const sets = [
    categoryFamily.sample("waterfall"),
    [
      { item: "Start", amount: -100, kind: "total" },
      { item: "Loss", amount: -80, kind: "delta" },
    ],
    [
      { item: "Start", amount: 50, kind: "total" },
      { item: "Loss", amount: -300, kind: "delta" },
    ],
  ];
  const fs = CHART_DEFAULT_METRICS.fontSize;
  let seen = 0;
  for (const rows of sets)
    for (let width = 60; width <= 400; width += 10)
      for (const barMinHeight of [undefined, 30]) {
        const s = categoryFamily.buildScene(
          {
            ...CHART_DEFAULT_PROPS,
            ...getChartDescriptor("waterfall").defaults,
            chartType: "waterfall",
            ...categoryFamily.sampleProps("waterfall"),
            orientation: "horizontal",
            showValueLabels: true,
            endTotal: true,
            ...(barMinHeight ? { barMinHeight } : {}),
          } as ChartProps,
          rows as never,
          { width, height: 220 },
          CHART_DEFAULT_METRICS,
        );
        const texts = s.marks.filter((m) => m.kind === "text") as Extract<
          Mark,
          { kind: "text" }
        >[];
        const nameRight = Math.max(
          ...texts.filter((t) => t.role === "legend").map((t) => t.x),
        );
        for (const v of texts.filter(
          (t) => t.role === "value" || t.role === "tick",
        )) {
          seen++;
          const w = approxTextWidth(v.text, fs);
          const l = v.anchor === "end" ? v.x - w : v.x;
          const r = v.anchor === "end" ? v.x : v.x + w;
          expect(r, `${width} ${v.text}`).toBeLessThanOrEqual(width + 0.01);
          expect(l, `${width} ${v.text}`).toBeGreaterThan(nameRight);
        }
      }
  expect(seen).toBeGreaterThan(100);
});

it("가로 waterfall · lollipop — 값 축 눈금 글자가 폭 60 ~ 400 어디서나 겹치지 않는다 (Codex 판독)", () => {
  const fs = CHART_DEFAULT_METRICS.fontSize;
  let seen = 0;
  for (const type of ["waterfall", "lollipop"] as const)
    for (let width = 60; width <= 400; width += 10)
      for (const showValueLabels of [true, false]) {
        const s = categoryFamily.buildScene(
          {
            ...CHART_DEFAULT_PROPS,
            ...getChartDescriptor(type).defaults,
            chartType: type,
            ...categoryFamily.sampleProps(type),
            orientation: "horizontal",
            showValueLabels,
          } as ChartProps,
          categoryFamily.sample(type),
          { width, height: 220 },
          CHART_DEFAULT_METRICS,
        );
        const ticks = s.axes
          .filter((a) => a.axis === "x")
          .flatMap((a) => a.ticks)
          .filter((t) => t.kind === "text")
          .sort((p, q) => p.x - q.x) as Extract<Mark, { kind: "text" }>[];
        for (let k = 1; k < ticks.length; k++) {
          seen++;
          const a = ticks[k - 1];
          const b = ticks[k];
          const gap =
            b.x -
            approxTextWidth(b.text, fs) / 2 -
            (a.x + approxTextWidth(a.text, fs) / 2);
          // 시리즈 축과 같은 0.5 자 띄움 (어림 폭의 오차 여유).
          expect(
            gap,
            `${type} ${width} ${a.text} ${b.text}`,
          ).toBeGreaterThanOrEqual(fs * 0.5 - 0.02);
        }
      }
  expect(seen).toBeGreaterThan(50);
});

it("valueAxisX — 솎아도 서로 겹치지 않는 양 끝 눈금은 둘 다 남는다 (Codex 판독)", () => {
  const ctx = categoryContext(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("lollipop").defaults,
      chartType: "lollipop",
      ...categoryFamily.sampleProps("lollipop"),
    } as ChartProps,
    categoryFamily.sample("lollipop"),
    SIZE,
    CHART_DEFAULT_METRICS,
  );
  // 0 ~ 100 을 폭 50 ~ 90 에 — 가운데가 끝을 밀어내던 폭. 폭 19 는 두 끝 글자 사이가 0.5 자를 겨우 넘는 폭.
  for (const span of [19, 50, 60, 70, 80, 90]) {
    const axis = valueAxisX(
      ctx,
      [0, 100],
      (v) => 10 + (v / 100) * span,
      0,
      100,
      6,
    );
    const texts = axis.ticks.map((t) => (t as { text: string }).text);
    expect(texts[0], `${span}`).toBe("0");
    expect(texts[texts.length - 1], `${span}`).toBe("100");
  }
});

it("valueAxisX — 두 끝 글자 사이가 0.5 자보다 좁으면 끝 하나만 (어림 폭 오차 여유 — Codex 판독)", () => {
  const ctx = categoryContext(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("lollipop").defaults,
      chartType: "lollipop",
      ...categoryFamily.sampleProps("lollipop"),
    } as ChartProps,
    categoryFamily.sample("lollipop"),
    SIZE,
    CHART_DEFAULT_METRICS,
  );
  // 「0」 · 「100」 사이 약 2 px — 어림으로는 안 겹치지만 실제 글자는 겹칠 수 있다.
  const axis = valueAxisX(ctx, [0, 100], (v) => 10 + (v / 100) * 15, 0, 100, 2);
  expect(axis.ticks.map((t) => (t as { text: string }).text)).toEqual(["0"]);
});
