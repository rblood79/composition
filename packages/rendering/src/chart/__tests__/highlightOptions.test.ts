/**
 * 강조 칸의 선택지 (사용자 결정 2026-12-03 「모드 선택과 항목 고르기」) — 패널이 내는 항목 이름마다 그림이
 * 실제로 달라진다 (그리는 경로가 맞춰 본 이름이라 목록과 그림이 갈리지 않는다).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createChartInitialProps } from "../authoring";
import { chartTypesReading } from "../chartKinds";
import { computeChartScene } from "../computeChartScene";
import { getChartFamily, loadChartFamily } from "../families/registry";
import {
  chartHighlightCandidates,
  chartReadsHighlight,
} from "../highlightOptions";
import { CHART_FAMILY_OF, chartFamilyOf } from "../types";
import type { ChartProps, ChartRow, ChartType } from "../types";

const SIZE = { width: 640, height: 360 };
beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
  await loadChartFamily("art");
});

function sampleOf(type: ChartType): {
  props: Partial<ChartProps>;
  rows: ChartRow[];
} {
  const familyId = chartFamilyOf(type);
  const family = familyId ? getChartFamily(familyId) : undefined;
  if (family)
    return {
      props: { chartType: type, ...family.sampleProps(type as never) },
      rows: family.sample(type as never) as ChartRow[],
    };
  // 팔레트로 놓은 새 Chart 그대로 (표본 행 포함).
  const { data, ...props } = createChartInitialProps(type);
  return { props: props as Partial<ChartProps>, rows: data };
}

const sceneOf = (
  props: Partial<ChartProps>,
  rows: ChartRow[],
  highlight: string[],
) =>
  JSON.stringify(
    computeChartScene({ ...props, highlight } as ChartProps, rows, SIZE),
  );

describe("chartHighlightCandidates", () => {
  it("강조를 읽지 않는 종류는 null", () => {
    expect(chartReadsHighlight("gauge")).toBe(false);
    expect(chartHighlightCandidates({ chartType: "gauge" }, [])).toBeNull();
  });

  for (const type of chartTypesReading("highlight") as ChartType[]) {
    it(`${type} — 항목마다 · max 가 그림을 바꾼다`, () => {
      const { props, rows } = sampleOf(type);
      const candidates = chartHighlightCandidates(props, rows);
      expect(candidates, "후보를 기록하지 않았다").not.toBeNull();
      expect(candidates!.labels.length, "항목이 없다").toBeGreaterThan(0);
      const none = sceneOf(props, rows, ["none"]);
      const labels = candidates!.labels;
      const picks = [...new Set([labels[0], labels[1], labels.at(-1)])].filter(
        (label): label is string => label !== undefined,
      );
      for (const label of picks)
        expect(sceneOf(props, rows, [label]), label).not.toBe(none);
      if (candidates!.ranked)
        expect(sceneOf(props, rows, ["max"]), "max").not.toBe(none);
    });
  }
});
