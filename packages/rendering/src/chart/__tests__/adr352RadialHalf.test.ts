// ADR-352 G-Visual — radial Half 는 위쪽 반원이고 양 끝 · 꼭대기에 눈금이 있다.
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { chartPresetPatch, getChartDescriptor } from "../authoring";
import { CHART_DEFAULT_METRICS } from "../metrics";
import type { PathMark, TextMark } from "../types";

describe("radial Half", () => {
  it("호가 중심 위에만 있고 0 · 50 · 100 이 적힌다", () => {
    const row = getChartDescriptor("radial");
    const base = { ...row.defaults, ...row.initial, chartType: "radial" };
    const half = row.presets.find((p) => p.id === "half")!;
    const scene = computeChartScene(
      { ...base, ...chartPresetPatch(half, base) } as never,
      [
        { category: "a", value: 40 },
        { category: "b", value: 70 },
      ] as never,
      { width: 640, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    const texts = scene.marks.filter((m): m is TextMark => m.kind === "text");
    expect(texts.map((t) => t.text)).toEqual(
      expect.arrayContaining(["0", "50", "100"]),
    );
    const zero = texts.find((t) => t.text === "0")!;
    const top = texts.find((t) => t.text === "50")!;
    const arcs = scene.marks.filter((m): m is PathMark => m.kind === "path");
    const cy = arcs[0]!.bbox.y + arcs[0]!.bbox.h / 2;
    const outer = Math.max(...arcs.map((m) => m.bbox.h / 2));
    // 끝 눈금은 호 아래, 가운데 값은 꼭대기 위 — 모두 상자 안.
    expect(zero.y).toBeGreaterThan(cy);
    expect(top.y).toBeLessThan(cy - outer);
    for (const t of texts) {
      expect(t.y).toBeGreaterThan(0);
      expect(t.y).toBeLessThan(360);
    }
    // 원 (높이의 절반) 보다 크게 그려진다.
    expect(outer).toBeGreaterThan(180);
  });
});
