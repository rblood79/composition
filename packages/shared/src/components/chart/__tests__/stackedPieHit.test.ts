/**
 * ADR-327 Phase 2 (Codex 종료 판독 2026-12-02) — 누적 pie 는 어느 고리의 조각을 가리켜도 그 범주의 대상이다.
 * 그전엔 대상 히트가 고리 하나뿐이라 안쪽 고리 조각 (바깥 고리에 없는 범주의 두 번째 고리 포함) 을 가리킬 수 없었다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  hitTooltipBand,
  type ChartRow,
} from "@composition/rendering";
import { hitChartTarget } from "../chartTargets";

const ROWS: ChartRow[] = [];
for (const [ci, category] of ["Mon", "Tue", "Wed", "Thu"].entries())
  for (const [si, series] of ["a", "b", "c"].entries())
    // Thu 는 바깥 고리 (a) 에 없다 — b · c 두 안쪽 고리에만.
    if (!(category === "Thu" && series === "a"))
      ROWS.push({ category, series, value: 1 + si + ci * 2 });

describe("stacked pie — every drawn slice hits its category target", () => {
  const sceneOf = (explode: boolean) =>
    computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "pie",
        dimension: "category",
        metric: "value",
        color: "series",
        stackType: "stacked",
        showTooltip: true,
        selectionMode: "multiple",
        explode,
      } as never,
      ROWS,
      { width: 400, height: 400 },
      CHART_DEFAULT_METRICS,
    );
  const at = (arc: { cx: number; cy: number }, r: number, a: number) =>
    [arc.cx + r * Math.sin(a), arc.cy - r * Math.cos(a)] as const;

  for (const explode of [false, true])
    it(`each ring slice (selection parts give the drawn shapes) → that category${explode ? " (explode)" : ""}`, () => {
      const scene = sceneOf(explode);
      const targets = scene.targets ?? [];
      expect(targets).toHaveLength(4);
      let slices = 0;
      for (const [i, target] of targets.entries())
        for (const part of target.parts ?? []) {
          const { cx, cy, r0, r1, a0, a1 } = part.arc!;
          const r = (r0 + r1) / 2;
          const a = (a0 + a1) / 2;
          const hit = hitChartTarget(
            targets,
            cx + r * Math.sin(a),
            cy - r * Math.cos(a),
          );
          expect(hit, `${target.title} ${part.selectKey}`).toBe(i);
          // (공개 `hitTooltipBand` — 범주마다 밴드 하나 (대상의 `arc` 조각) 라 그 조각은 그 범주, 다른 고리 조각은
          //  없음 — 다른 범주를 내지 않는다.)
          const band = hitTooltipBand(
            scene.tooltip ?? null,
            cx + r * Math.sin(a),
            cy - r * Math.cos(a),
          );
          if (part.arc!.r0 === target.arc!.r0)
            expect(band?.label, `band ${part.selectKey}`).toBe(target.title);
          else expect(band, `band ${part.selectKey}`).toBeNull();
          slices++;
        }
      expect(slices).toBe(11);
    });

  it("explode — the empty room past a shorter slice hits nothing", () => {
    const scene = sceneOf(true);
    const targets = scene.targets ?? [];
    const parts = targets.flatMap((t) => t.parts ?? []);
    let gaps = 0;
    for (const part of parts) {
      const arc = part.arc!;
      const ringOuter = Math.max(
        ...parts.filter((p) => p.arc!.r0 === arc.r0).map((p) => p.arc!.r1),
      );
      if (arc.r1 > ringOuter - 2) continue;
      const [x, y] = at(arc, arc.r1 + 1, (arc.a0 + arc.a1) / 2);
      expect(hitChartTarget(targets, x, y), part.selectKey).toBe(-1);
      expect(
        hitTooltipBand(scene.tooltip ?? null, x, y),
        part.selectKey,
      ).toBeNull();
      gaps++;
    }
    expect(gaps).toBeGreaterThan(0);
  });

  it("explode, one series — the room past a shorter slice is no band (the last full slice does not catch it)", () => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "pie",
        dimension: "category",
        metric: "value",
        showTooltip: true,
        explode: true,
      } as never,
      // 마지막 범주가 가장 크다 — 고리 끝까지 그려 반지름 밴드가 없는 조각.
      [1, 2, 3, 6].map((value, i) => ({ category: `c${i}`, value })),
      { width: 400, height: 400 },
      CHART_DEFAULT_METRICS,
    );
    const targets = scene.targets ?? [];
    let gaps = 0;
    for (const target of targets) {
      const arc = target.arc!;
      const ringOuter = Math.max(...targets.map((t) => t.arc!.r1));
      if (arc.r1 > ringOuter - 2) continue;
      const [x, y] = at(arc, arc.r1 + 1, (arc.a0 + arc.a1) / 2);
      expect(hitChartTarget(targets, x, y), target.title).toBe(-1);
      expect(
        hitTooltipBand(scene.tooltip ?? null, x, y),
        target.title,
      ).toBeNull();
      gaps++;
    }
    expect(gaps).toBe(3);
  });
});
