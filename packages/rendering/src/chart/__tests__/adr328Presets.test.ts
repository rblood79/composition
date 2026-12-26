/**
 * ADR-328 Phase 5 (G5 · Decision 15) — 조합의 편의는 종류가 아니라 프리셋: Bar 「Bar + Line」 · Radial Bar 「Radial HUD」.
 *
 * 프리셋의 patch 가 `layers` 를 싣는다. 레이어의 값 필드는 프리셋이 정하지 못한다 (Chart 마다 다르다) — 고를 때
 * 그 Chart 의 값 필드로 채운다 (`chartPresetPatch`). 판정 (`getChartPresetId`) 은 값 필드를 빼고 본다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DESCRIPTORS,
  chartPresetPatch,
  completeChartCreationPropsSync,
  createChartInitialProps,
  getChartDescriptor,
  getChartPresetId,
} from "../authoring";
import { CHART_DEFAULT_METRICS, computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { resolveChartLayers } from "../layers";
import type { ChartProps, ChartRow } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const preset = (type: "bar" | "radialColumn", id: string) =>
  getChartDescriptor(type).presets.find((p) => p.id === id)!;
const LAYERED = CHART_DESCRIPTORS.flatMap((d) =>
  d.presets
    .filter((p) => p.patch.layers !== undefined)
    .map((p) => [d.chartType, p.id] as const),
);

describe("ADR-328 G5 — 레이어 프리셋", () => {
  it("둘 — Bar 「Bar + Line」 · Radial Bar 「Radial HUD」", () => {
    expect(LAYERED).toEqual([
      ["bar", "bar-line"],
      ["radialColumn", "hud"],
    ]);
    expect(preset("bar", "bar-line").label).toBe("Bar + Line");
    expect(preset("radialColumn", "hud").label).toBe("Radial HUD");
  });

  it("레이어 없는 프리셋은 `layers` 를 지운다 (모든 종류 — 프리셋을 고르면 그 모양이 된다)", () => {
    for (const d of CHART_DESCRIPTORS)
      for (const p of d.presets)
        expect(Object.hasOwn(p.patch, "layers"), `${d.chartType}/${p.id}`).toBe(
          true,
        );
    expect(preset("bar", "default").patch.layers).toBeUndefined();
  });

  it("고를 때 — 레이어의 값 필드를 그 Chart 의 값 필드로 채운다 (없으면 기본 열 `value`)", () => {
    const p = preset("bar", "bar-line");
    expect(p.patch.layers).toEqual([{ id: "L1", type: "line", value: "" }]);
    expect(chartPresetPatch(p, { metric: "#f-sales" }).layers).toEqual([
      { id: "L1", type: "line", value: "#f-sales" },
    ]);
    expect(chartPresetPatch(p, {}).layers).toEqual([
      { id: "L1", type: "line", value: "value" },
    ]);
    // 값 열 여러 개 (columns) 인 Chart 는 `metric` 을 쓰지 않는다 — 첫 값 열 (판독 L1).
    expect(
      chartPresetPatch(p, {
        metric: "value",
        dataMode: "columns",
        valueFields: ["plan", "sales"],
      }).layers,
    ).toEqual([{ id: "L1", type: "line", value: "plan" }]);
    // 레이어 없는 프리셋은 그대로.
    const plain = preset("bar", "stacked");
    expect(chartPresetPatch(plain, { metric: "x" })).toEqual(plain.patch);
  });

  it("판정 — 값 필드를 빼고 같으면 그 프리셋, 레이어를 고쳤으면 Custom, 레이어가 없으면 전과 같다", () => {
    const base = { ...getChartDescriptor("bar").defaults };
    const layers = chartPresetPatch(preset("bar", "bar-line"), {
      metric: "sales",
    }).layers;
    expect(getChartPresetId("bar", { ...base, layers })).toBe("bar-line");
    expect(
      getChartPresetId("bar", {
        ...base,
        layers: [{ ...layers![0]!, value: "other" }],
      }),
    ).toBe("bar-line");
    expect(
      getChartPresetId("bar", {
        ...base,
        layers: [{ ...layers![0]!, curve: "step" }],
      }),
    ).toBe("custom");
    expect(getChartPresetId("bar", base)).toBe("default");
    expect(getChartPresetId("bar", { ...base, layers: [] })).toBe("default");
    expect(getChartPresetId("bar", { ...base, stackType: "stacked" })).toBe(
      "stacked",
    );
    // 다른 종류도 — 레이어가 있으면 레이어 없는 프리셋이 아니다.
    expect(
      getChartPresetId("line", {
        ...getChartDescriptor("line").defaults,
        layers,
      }),
    ).toBe("custom");
  });

  it.each(LAYERED)(
    "%s / %s — 새 차트의 표본에서 레이어가 모두 그려진다 (진단 없음)",
    (type, id) => {
      const d = getChartDescriptor(type);
      const created = completeChartCreationPropsSync(
        createChartInitialProps(type, d.paletteId),
      ) as unknown as ChartProps & { data: ChartRow[] };
      const patch = chartPresetPatch(
        d.presets.find((p) => p.id === id)!,
        created,
      );
      const props = { ...created, ...patch } as ChartProps;
      expect(created.data.length).toBeGreaterThan(0);
      const resolved = resolveChartLayers(props, created.data);
      expect(resolved.diagnostics).toEqual([]);
      expect(resolved.layers).toHaveLength(patch.layers!.length);
      const scene = computeChartScene(
        props,
        created.data,
        { width: 400, height: 300 },
        CHART_DEFAULT_METRICS,
      );
      expect(
        (scene.diagnostics ?? []).filter((x) => x.code.startsWith("layers.")),
      ).toEqual([]);
      expect(getChartPresetId(type, props)).toBe(id);
    },
  );
});
