import { beforeAll, describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { createChartInitialProps, getChartDescriptor } from "../authoring";
import { loadChartFamily } from "../families/registry";
import type { ChartFamilyModule } from "../families/registry";
import { CHART_DEFAULT_METRICS } from "../metrics";

/**
 * venn 의 원 · 겹친 넓이가 값에 비례하는가 (ADR-352 G-Visual — 눈으로 판정하지 못한 두 행). 그려진 원의 상자만 읽고
 * 넓이는 격자 점을 세어 잰다 — 배치 코드의 넓이 공식 (`circleOverlap`) 을 다시 부르지 않는다.
 */
type Circle = { x: number; y: number; r: number };
let family: ChartFamilyModule;
beforeAll(async () => {
  family = await loadChartFamily("network");
});

const circlesOf = (preset: "default" | "plain"): Circle[] => {
  const { patch } = getChartDescriptor("venn").presets.find(
    (p) => p.id === preset,
  ) as { patch?: object };
  const scene = computeChartScene(
    {
      ...createChartInitialProps("venn"),
      ...family.sampleProps?.("venn"),
      ...patch,
      chartType: "venn",
    } as never,
    family.sample("venn") as never,
    { width: 640, height: 360 },
    CHART_DEFAULT_METRICS,
  );
  const circles = scene.marks.flatMap((m) =>
    m.kind === "path" && m.bbox && m.fillSeries !== undefined
      ? [
          {
            x: m.bbox.x + m.bbox.w / 2,
            y: m.bbox.y + m.bbox.h / 2,
            r: m.bbox.w / 2,
          },
        ]
      : [],
  );
  return circles.filter(
    (c, i) =>
      circles.findIndex((o) => Math.hypot(o.x - c.x, o.y - c.y) < 0.5) === i,
  );
};
/** 모든 원 안에 든 점의 넓이 (px²) — 0.25 px 격자. */
const sharedArea = (circles: readonly Circle[]): number => {
  const step = 0.25;
  const [first] = circles;
  let n = 0;
  for (let x = first.x - first.r; x <= first.x + first.r; x += step)
    for (let y = first.y - first.r; y <= first.y + first.r; y += step)
      if (circles.every((c) => (c.x - x) ** 2 + (c.y - y) ** 2 <= c.r ** 2))
        n++;
  return n * step * step;
};

describe.each(["default", "plain"] as const)("venn %s", (preset) => {
  it("원의 넓이 · 두 집합의 겹친 넓이가 값의 비율과 같다 (1 % 안)", () => {
    const [email, chat, phone] = circlesOf(preset);
    const unit = sharedArea([email]) / 120;
    const value = (...c: Circle[]) => sharedArea(c) / unit;
    expect(value(chat) / 90).toBeCloseTo(1, 2);
    expect(value(phone) / 60).toBeCloseTo(1, 2);
    for (const [pair, want] of [
      [[email, chat], 35],
      [[email, phone], 20],
      [[chat, phone], 15],
    ] as const)
      expect(Math.abs(value(...pair) / want - 1)).toBeLessThan(0.01);
    expect(value(email, chat, phone)).toBeGreaterThan(0);
    console.info(
      `세 집합 공통 — 값 8, 그린 넓이 ${value(email, chat, phone).toFixed(2)}`,
    );
  });
});
