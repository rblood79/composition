/**
 * ADR-352 Phase 7 — 프리셋 전환의 전수 검사: 어느 프리셋에서 어느 프리셋으로 가도 (모든 순서쌍) 도착한 프리셋으로 읽히고,
 * 그림은 처음부터 그 프리셋을 고른 것과 같으며, 데이터 · 관계없는 설정은 남는다. 프리셋이 정하는 값을 고치면 Custom 이다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  chartPresetPatch,
  completeChartCreationPropsSync,
  createChartInitialProps,
  getChartPresetId,
} from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DESCRIPTORS,
  CHART_FAMILY_OF,
  computeChartScene,
  loadChartFamily,
  type ChartFamilyId,
  type ChartPreset,
  type ChartProps,
  type ChartRow,
} from "../index";

beforeAll(async () => {
  for (const id of [
    ...new Set(Object.values(CHART_FAMILY_OF)),
    "layers",
    "look",
    "art",
  ])
    await loadChartFamily(id as ChartFamilyId);
});

const SIZE = { width: 480, height: 270 };
/** 사용자가 정한 것 — 프리셋이 정하는 키가 아니다. */
const OWN = {
  "aria-label": "가동률",
  valueLocale: "ko-KR",
  tooltipShare: true,
  syncId: "fleet",
};

describe("프리셋 순서쌍", () => {
  let pairs = 0;
  for (const row of CHART_DESCRIPTORS) {
    if (row.presets.length < 2) continue;
    it(`${row.paletteId} (${row.presets.length})`, () => {
      const made = completeChartCreationPropsSync(
        createChartInitialProps(row.chartType, row.paletteId),
      ) as unknown as ChartProps & { data: ChartRow[] };
      const { data, ...props } = { ...made, ...OWN };
      const apply = (from: ChartProps, preset: ChartPreset) =>
        ({ ...from, ...chartPresetPatch(preset, from) }) as ChartProps;
      const scene = (own: ChartProps) =>
        computeChartScene(own, data, SIZE, CHART_DEFAULT_METRICS);
      for (const a of row.presets)
        for (const b of row.presets) {
          pairs += 1;
          const at = `${a.id} → ${b.id}`;
          const moved = apply(apply(props, a), b);
          expect(getChartPresetId(row.chartType, moved), at).toBe(b.id);
          expect(scene(moved), at).toEqual(scene(apply(props, b)));
          for (const [key, value] of Object.entries(OWN))
            expect(moved[key as keyof ChartProps], `${at} ${key}`).toBe(value);
          expect(scene(moved).empty, at).toBe(false);
        }
      // 프리셋이 정하는 값 하나를 고치면 그 프리셋이 아니다.
      for (const preset of row.presets)
        for (const [key, value] of Object.entries(preset.patch)) {
          if (key === "layers") continue;
          const next =
            typeof value === "boolean"
              ? !value
              : typeof value === "number"
                ? value + 1
                : "__other";
          expect(
            getChartPresetId(row.chartType, {
              ...apply(props, preset),
              [key]: next,
            }),
            `${preset.id} ${key}`,
          ).not.toBe(preset.id);
        }
    });
  }
  it("빠짐없이 돌았다", () => {
    expect(pairs).toBe(
      CHART_DESCRIPTORS.filter((d) => d.presets.length > 1).reduce(
        (n, d) => n + d.presets.length ** 2,
        0,
      ),
    );
    expect(pairs).toBeGreaterThan(200);
  });
});
