/** ADR-352 Phase 7 — 자리 모양: 모든 종류가 빈 화면 없이 모양을 내고, 글자 · 수치 · 대상 · 범례 · 팔레트 색이 남지 않는다. */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DESCRIPTORS,
  CHART_FAMILY_OF,
  chartUnconnected,
  computeChartSkeletonScene,
  createChartInitialProps,
  loadChartFamily,
  type ChartFamilyId,
  type ChartProps,
} from "../index";

beforeAll(async () => {
  for (const id of [...new Set(Object.values(CHART_FAMILY_OF)), "skeleton"])
    await loadChartFamily(id as ChartFamilyId);
});

const props = (d: (typeof CHART_DESCRIPTORS)[number]) =>
  createChartInitialProps(d.chartType, d.paletteId) as unknown as ChartProps;

describe("chart skeleton", () => {
  for (const d of CHART_DESCRIPTORS)
    for (const preset of d.presets)
      it(`${d.paletteId}/${preset.id}`, () => {
        for (const size of [
          { width: 640, height: 360 },
          { width: 320, height: 180 },
        ]) {
          const scene = computeChartSkeletonScene(
            { ...props(d), ...preset.patch } as ChartProps,
            size,
            CHART_DEFAULT_METRICS,
          );
          expect(scene.empty).toBe(false);
          expect(scene.marks.length).toBeGreaterThan(0);
          expect(scene.legend).toBeNull();
          expect(scene.tooltip).toBeNull();
          expect(scene.targets).toBeUndefined();
          expect(scene.axes.every((a) => a.ticks.length === 0)).toBe(true);
          const text = JSON.stringify(scene);
          expect(text).not.toMatch(/NaN|Infinity|null,null/);
          for (const mark of scene.marks) {
            expect(mark.kind).not.toBe("text");
            if (mark.kind === "path") {
              expect(mark.fillSeries).toBeUndefined();
              expect(mark.strokeSeries).toBeUndefined();
              for (const g of [mark.fillGradient, mark.strokeGradient])
                expect(
                  g?.stops.some((s) => s.series !== undefined || s.paint) ??
                    false,
                ).toBe(false);
            }
            if (mark.kind === "rect") {
              expect(mark.fillPaint).toBe("neutral");
              expect(mark.w).toBeGreaterThanOrEqual(0);
            }
          }
        }
      });

  it("그 차트의 필드 · 레이어 · 서식은 읽지 않는다", () => {
    const base = props(CHART_DESCRIPTORS.find((d) => d.chartType === "bar")!);
    const size = { width: 640, height: 360 };
    const plain = computeChartSkeletonScene(base, size, CHART_DEFAULT_METRICS);
    const mapped = computeChartSkeletonScene(
      {
        ...base,
        dimension: "sortie",
        metric: "#f-hours",
        color: "wing",
        valueFormat: "currency",
        dataKeys: ["a"],
        selectionMode: "single",
        defaultSelectedKeys: ["a"],
        annotations: [{ type: "band", y: 1, yEnd: 2 }],
      } as ChartProps,
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(mapped).toEqual(plain);
  });

  it("연결 전은 연결된 빈 결과와 다르다", () => {
    expect(chartUnconnected({}, [])).toBe(true);
    expect(chartUnconnected({ dataKeys: [] }, [])).toBe(false);
    expect(chartUnconnected({ dataNotice: "loading" }, [])).toBe(false);
    expect(chartUnconnected({ dataAsset: "asset:sha256-1" }, [])).toBe(false);
    expect(chartUnconnected({}, [{ value: 1 }])).toBe(false);
  });
});
