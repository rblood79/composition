/**
 * 범례 모양 — reaviz `DiscreteLegend` 값 (사용자 결정 2026-11-30, 대조 6차 7 · 8번): 색 표시 15×3 가로 띠,
 * 띠 ↔ 글자 8, 항목 사이 16, 글자는 축 글자보다 한 단계 큰 범례 글자 (`metrics.legendFontSize`).
 */
import { describe, expect, it } from "vitest";
import {
  buildLegend,
  legendExtent,
  LEGEND_CHART_GAP,
  LEGEND_ITEM_GAP,
  LEGEND_LABEL_GAP,
  LEGEND_ROW_GAP,
  LEGEND_SWATCH_H,
  LEGEND_SWATCH_W,
} from "../legend";
import { approxTextWidth } from "../scales";
import { legendColorsByCategory } from "../layout";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  resolveChartMetrics,
} from "../computeChartScene";

const ENTRIES = [
  { label: "Alpha", colorIndex: 0 },
  { label: "Beta", colorIndex: 1 },
];
const BOX = { x: 10, y: 20, w: 400, h: 40 };

describe("범례 모양 (reaviz DiscreteLegend)", () => {
  it("상수 — 15×3 띠 · 글자 간격 8 · 항목 간격 16", () => {
    expect([LEGEND_SWATCH_W, LEGEND_SWATCH_H]).toEqual([15, 3]);
    expect(LEGEND_LABEL_GAP).toBe(8);
    expect(LEGEND_ITEM_GAP).toBe(16);
  });

  it("가로 범례 — 띠는 글자 줄 가운데, 글자는 띠 끝 + 8, 다음 항목은 폭 + 16", () => {
    const legend = buildLegend({
      entries: ENTRIES,
      box: BOX,
      position: "top",
      fontSize: 11,
      legendFontSize: 12,
    })!;
    const [a, b] = legend.items;
    expect(a.swatch).toMatchObject({ x: 10, w: 15, h: 3 });
    // 띠의 세로 가운데 = 글자 기준선 (middle).
    expect(a.swatch.y + a.swatch.h / 2).toBeCloseTo(a.text.y, 2);
    expect(a.text.x).toBe(10 + 15 + 8);
    const width = 15 + 8 + approxTextWidth("Alpha", 12);
    expect(b.swatch.x).toBeCloseTo(10 + width + 16, 2);
  });

  it("글자 크기 — 범례 글자 / 축 글자 배율을 mark 에 싣는다 (같으면 싣지 않는다)", () => {
    const scaled = buildLegend({
      entries: ENTRIES,
      box: BOX,
      position: "top",
      fontSize: 11,
      legendFontSize: 12,
    })!;
    expect(scaled.items[0].text.fontScale).toBeCloseTo(12 / 11, 6);
    const same = buildLegend({
      entries: ENTRIES,
      box: BOX,
      position: "top",
      fontSize: 11,
      legendFontSize: 11,
    })!;
    expect(same.items[0].text.fontScale).toBeUndefined();
  });

  it("세로 범례 — 줄 높이 = 범례 글자 + 줄 간격, 폭 = 가장 넓은 항목 + 차트 간격", () => {
    const legend = buildLegend({
      entries: ENTRIES,
      box: { x: 0, y: 0, w: 120, h: 200 },
      position: "left",
      fontSize: 11,
      legendFontSize: 12,
    })!;
    expect(legend.items[1].text.y - legend.items[0].text.y).toBe(
      12 + LEGEND_ROW_GAP,
    );
    expect(legendExtent(ENTRIES, "left", 400, 12)).toBeCloseTo(
      15 + 8 + approxTextWidth("Alpha", 12) + LEGEND_CHART_GAP,
      2,
    );
  });

  it("metrics — 범례 글자 크기는 rule 값 (없으면 기본 12)", () => {
    expect(CHART_DEFAULT_METRICS.legendFontSize).toBe(12);
    const channel = {
      series: ["a"],
      axis: "x",
      grid: "y",
      metrics: { padding: 12, fontSize: 11, legendFontSize: 13 },
    };
    expect(resolveChartMetrics(channel).legendFontSize).toBe(13);
    expect(
      resolveChartMetrics({
        ...channel,
        metrics: { padding: 12, fontSize: 11 },
      }).legendFontSize,
    ).toBe(12);
  });

  it("scene — 시리즈 차트 범례가 metrics 의 범례 글자 크기를 쓴다", () => {
    const rows = [
      { category: "Mon", value: 12, series: "A" },
      { category: "Tue", value: 30, series: "A" },
      { category: "Mon", value: 20, series: "B" },
      { category: "Tue", value: 8, series: "B" },
    ];
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "line",
        color: "series",
        showLegend: true,
      },
      rows,
      { width: 480, height: 270 },
      { ...CHART_DEFAULT_METRICS, fontSize: 11, legendFontSize: 12 },
    );
    const item = scene.legend!.items[0];
    expect([item.swatch.w, item.swatch.h]).toEqual([15, 3]);
    expect(item.text.fontScale).toBeCloseTo(12 / 11, 6);
  });
});

describe("범례 hover 흐리기 — 가리키는 영역 · 색 축 (reaviz 대조 6차 9번)", () => {
  it("hit = 띠 왼끝 ~ 글자 끝 · 범례 글자 줄 높이 — 띠 · 글자를 감싸고 다음 항목과 겹치지 않는다", () => {
    const legend = buildLegend({
      entries: ENTRIES,
      box: BOX,
      position: "top",
      fontSize: 11,
      legendFontSize: 12,
    })!;
    const [a, b] = legend.items;
    expect(a.hit).toEqual({
      x: a.swatch.x,
      y: BOX.y,
      w: LEGEND_SWATCH_W + LEGEND_LABEL_GAP + approxTextWidth("Alpha", 12),
      h: 12,
    });
    expect(a.hit.y).toBeLessThanOrEqual(a.swatch.y);
    expect(a.hit.y + a.hit.h).toBeGreaterThanOrEqual(a.swatch.y + a.swatch.h);
    expect(a.hit.x + a.hit.w + LEGEND_ITEM_GAP).toBeCloseTo(b.hit.x, 1);
  });

  it("범주 범례 = pie · radial 단일 시리즈 · bar 범주색 — 나머지는 시리즈", () => {
    expect(legendColorsByCategory({ chartType: "pie" }, 3)).toBe(true);
    expect(legendColorsByCategory({ chartType: "radial" }, 1)).toBe(true);
    expect(legendColorsByCategory({ chartType: "radial" }, 2)).toBe(false);
    expect(
      legendColorsByCategory({ chartType: "bar", colorBy: "category" }, 2),
    ).toBe(true);
    expect(legendColorsByCategory({ chartType: "bar" }, 2)).toBe(false);
    expect(legendColorsByCategory({ chartType: "radar" }, 1)).toBe(false);
  });
});

describe("범례의 표시 영역과 남은 항목", () => {
  const entries = Array.from({ length: 8 }, (_, i) => ({
    label: "Department " + i,
    id: String(i),
    colorIndex: i,
    hidden: i === 7,
  }));

  it.each(["left", "right", "top", "bottom"] as const)(
    "%s — 차트 쪽 간격과 상자 경계를 지키며 모든 항목을 순서대로 복구할 수 있다",
    (position) => {
      const box = { x: 21.5, y: 39, w: 296, h: 62.4 };
      const legend = buildLegend({
        entries,
        box,
        position,
        fontSize: 11,
        legendFontSize: 12,
      })!;
      const more = legend.overflow!;
      expect(more).toBeDefined();
      expect(legend.items.length).toBeGreaterThan(0);
      expect([...legend.items, ...more.entries].map((e) => e.id)).toEqual(
        entries.map((e) => e.id),
      );
      expect(more.entries.at(-1)?.hidden).toBe(true);
      expect(more.text.text).toBe("+" + more.entries.length);
      const hits = [...legend.items, more].map((item) => item.hit);
      for (const [i, a] of hits.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(
          box.x + (position === "right" ? 16 : 0),
        );
        expect(a.y).toBeGreaterThanOrEqual(
          box.y + (position === "bottom" ? 16 : 0),
        );
        expect(a.x + a.w).toBeLessThanOrEqual(
          box.x + box.w - (position === "left" ? 16 : 0),
        );
        expect(a.y + a.h).toBeLessThanOrEqual(
          box.y + box.h - (position === "top" ? 16 : 0),
        );
        expect(
          hits.slice(0, i).some((b) => b.y + b.h > a.y && b.x + b.w > a.x),
        ).toBe(false);
      }
    },
  );

  it("0칸 · 한 줄 · 긴 한글 이름과 표시할 수 없는 너비를 구별한다", () => {
    const draw = (w: number, h: number, label: string) =>
      buildLegend({
        entries: [{ label, colorIndex: 0 }],
        box: { x: 3, y: 7, w, h },
        position: "bottom",
        fontSize: 11,
        legendFontSize: 12,
      });
    expect(draw(0, 0, "A")).toBeNull();
    expect(draw(120, 27, "A")).toBeNull();
    expect(draw(120, 28, "A")?.items).toHaveLength(1);
    expect(draw(120, 28, "A")?.overflow).toBeUndefined();
    expect(draw(90, 28, "가나다라마바사")?.overflow?.entries[0].label).toBe(
      "가나다라마바사",
    );
  });

  it("320×180 막대 — 표시한 항목과 남은 항목이 원래 여덟 계열과 일치한다", () => {
    const scene = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "bar",
        color: "series",
        showLegend: true,
        legendPosition: "bottom",
      },
      entries.map(({ label }, i) => ({
        category: "Jan",
        series: label,
        value: i + 1,
      })),
      { width: 320, height: 180 },
    );
    const legend = scene.legend!;
    expect(legend.items.every(({ hit }) => hit.y + hit.h <= 168)).toBe(true);
    expect(legend.overflow?.text.text).toBe("+4");
    expect(
      [...legend.items, ...legend.overflow!.entries].map((e) => e.label),
    ).toEqual(entries.map((e) => e.label));
  });
});
