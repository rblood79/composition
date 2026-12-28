/**
 * ADR-306 G3 (R2) — family 종류의 새 prop 이 세 소비자에 같은 목록 하나로 닿는다
 * (binding `accepts` · `propPassthrough` · DOM destructure · Skia allowlist — breakdown §4.5).
 * 정적 검사: `accepts` 의 Chart key 집합 = 기존 목록 ∪ `CHART_FAMILY_PROP_KEYS`.
 */
import { readFileSync } from "node:fs";
import {
  CHART_DESCRIPTORS,
  CHART_FAMILY_PROP_KEYS,
  CHART_ROLE_DEFS,
  CHART_ROLE_KEYS,
  pickChartFamilyProps,
} from "@composition/rendering";
import { describe, expect, it } from "vitest";
import { chartBinding } from "../../bindings/Chart.binding";

/** Phase 1 뒤의 Chart accepts (ADR-306 전 목록 — 이 위에 family 키만 더해진다). */
const BEFORE = [
  "chartType",
  "dimension",
  "metric",
  "color",
  "dataMode",
  "valueFields",
  "seriesConfig",
  "valueFormat",
  "valueLocale",
  "valueFractionDigits",
  "valueCurrency",
  "valuePercentUnit",
  "budgetOverflow",
  "budgetAggregate",
  "budgetAxis",
  "budgetOthersLabel",
  "dimensionScale",
  "dimensionFormat",
  "dimensionLabelFormat",
  "referenceLines",
  "dataBinding",
  // ADR-327 Decision 4 · 9 — 실행 전용 (resolver 가 싣는 행 key · 「전부 아님」 알림, `editorHidden`).
  "dataKeys",
  "dataNotice",
  "dataRetry",
  "dataFieldRules",
  "data",
  // ADR-352 Phase 4 — 데이터 파일 (contract 115).
  "dataAsset",
  "dataSource",
  "orientation",
  "stackType",
  "curve",
  "showDots",
  "showValueLabels",
  "labelKey",
  "palette",
  "colorBy",
  "innerRadius",
  "gridType",
  "startAngle",
  "endAngle",
  "showTotal",
  "showSpokes",
  "gridRings",
  "fillGrid",
  "fillArea",
  "showTooltip",
  "showAxis",
  "gridLine",
  "showLegend",
  "legendPosition",
  "isAnimationActive",
  "animationBegin",
  "animationDuration",
  "animationEasing",
  // ADR-327 Phase 3 — 표식 선택 (RAC ListBox 이름) · Phase 4 — 숨긴 범례 항목 · 범례 토글 (React Spectrum Charts).
  "selectionMode",
  "disallowEmptySelection",
  "selectedKeys",
  "defaultSelectedKeys",
  "hiddenSeries",
  "defaultHiddenSeries",
  "legendToggle",
];

describe("ADR-306 G3 — family prop 전달 목록 하나 (R2)", () => {
  it("kpi · category · distribution · matrix · network · 보강 역할 · 옵션 키 목록", () => {
    expect([...CHART_FAMILY_PROP_KEYS].sort()).toEqual(
      [
        "goalField",
        "rangeFields",
        "startField",
        "endField",
        "valueMin",
        "valueMax",
        "centerLabel",
        "shape",
        "arcWidth",
        "arcWidthValue",
        "bands",
        "bandColors",
        "independent",
        "sort",
        "includeZero",
        // Phase 3 — category family.
        "kindField",
        "rankField",
        "frontFields",
        "cells",
        "columns",
        "showRates",
        "rateBase",
        "rateLabel",
        "threshold",
        "rankLabels",
        "startTotal",
        "endTotal",
        "connectors",
        "showExtremes",
        "streamOffset",
        "reorder",
        "periodLabels",
        "depth",
        "wall",
        "texture",
        "frontRate",
        // Phase 4 — distribution · matrix family.
        "binStartField",
        "binEndField",
        "countField",
        "percentiles",
        "edges",
        "binWidth",
        "bins",
        "log",
        "kde",
        "outliers",
        "whiskers",
        "labelField",
        "dotRadius",
        "dotRing",
        "edgeFade",
        "gridFade",
        "tickLabelAxis",
        "tickDensity",
        "showMedian",
        "overlap",
        "bandwidth",
        "rowField",
        "legendLabels",
        "weekStart",
        "cellGap",
        "openField",
        "highField",
        "lowField",
        "hoverStyle",
        "tooltipPlacement",
        // ADR-352 Phase 2 — 가리킴 표시의 독립 설정 · 상세 툴팁 (contract 113).
        "guideLine",
        "guideWidth",
        "hoverPoint",
        "axisBadge",
        "tooltipFields",
        "tooltipCompare",
        "tooltipShare",
        "tooltipPin",
        "tooltipMotion",
        "centerValue",
        "legendValues",
        "jitter",
        "previousField",
        "legendBar",
        "gainLabel",
        "lossLabel",
        "groupEvents",
        "valueLabelEnds",
        "pieSpan",
        "hintText",
        // ADR-312 Phase 2 — closeField 는 없앴다 (종가 = metric)
        "volumeField",
        "movingAverages",
        "invertFields",
        // Phase 5 — network family · 기존 종류 보강 (§2.1).
        "pathFields",
        "sourceField",
        "targetField",
        "nodeWidth",
        "nodePadding",
        "padAngle",
        "lowerFields",
        "upperFields",
        "endLabels",
        "connectNulls",
        "sizeField",
        // ADR-327 Decision 4 — 행 key 열 (역할 표의 마지막 칸).
        "idKey",
        "sizeRange",
        "fit",
        "quadrants",
        // Phase 6 — 공통 상호작용 (주석 · 손익 색 · 띠 시작 · 띠 밖 점).
        "annotations",
        "signColors",
        "baseline",
        "bandFrom",
        "outside",
        "highlight",
        "brush",
        "syncId",
        // ADR-352 Phase 3 — 구간 연동 · 확대 도구 · 고정 칸 폭 (contract 114).
        "syncRange",
        "zoomControls",
        "rangePresets",
        "cellWidth",
        // ADR-352 Phase 4 — 실시간 · 마지막 값 · 바탕 무늬 (contract 115).
        "liveMode",
        "liveCount",
        "liveSeconds",
        "livePause",
        "currentValue",
        "trendColor",
        "plotPattern",
        // ADR-352 Phase 5 — 드릴다운 · 표 · 내려받기 (contract 117).
        "drillDown",
        "drillDepth",
        "branchLegend",
        "tableView",
        "exportAs",
        "exportScale",
        // ADR-352 Phase 7 — 필드로 나눈 차트 · 가운데 둘째 줄 (contract 119).
        "facetField",
        "facetColumns",
        "centerNote",
        // 막대 · 면 · 선 효과 (reaviz `Stripes` · `Glow` — 사용자 결정 2026-11-30).
        "fillPattern",
        "glow",
        "glowBlur",
        "glowOpacity",
        "glowX",
        "glowY",
        "shapeGradient",
        "lineGradient",
        "showZeroStroke",
        "wordPadding",
        // 2026-12-01 — reaviz 프로퍼티 대응 (funnel · gauge · heatmap · sankey · treemap · 시리즈 종류 옵션 —
        //   시리즈 종류 키도 descriptor `options` 라 이 목록에 든다) · 기본 그리기 대조 (점 자리).
        "stageLabelPosition",
        "funnelOrientation",
        "cornerRadius",
        "cellPadding",
        "cellRadius",
        "nodeAlign",
        "nodeLabelPosition",
        "tilePadding",
        "tileLabelAlign",
        "barRadius",
        "barRadiusTopLeft",
        "barRadiusTopRight",
        "barRadiusBottomRight",
        "barRadiusBottomLeft",
        "barPadding",
        "barGap",
        "guideBar",
        "rangeLines",
        "valueLabelPosition",
        "explode",
        "lineWidth",
        "dotPosition",
        // 2번 묶음 (2026-12-01).
        "displayAllLabels",
        "barMinHeight",
        "linkOpacity",
        "nodeSort",
        "tilePaddingTop",
        "tilePaddingOuter",
        // 3번 묶음 — Map 투영 (reaviz `Map` `projection`).
        "projection",
        // 2단계 D2a — 직교 축 · 격자 (reaviz `LinearAxis` · `GridlineSeries`, 2026-12-01).
        "ellipsisLength",
        "axisLine",
        "tickLines",
        "tickLabels",
        "gridDirection",
        "gridStripes",
        "xAxisPosition",
        "yAxisPosition",
        "tickSpacing",
        "tickRotation",
        "secondaryAxis",
        // 3단계 D3a — 막대 (reaviz `BarSeries` `groupPadding` · `RangeLines` `strokeWidth` · `position`).
        "groupPadding",
        "rangeLineWidth",
        "rangeLinePosition",
        // 4단계 D4a — pie 틈 반지름 (reaviz `PieArcSeries` `padRadius`) · Bar List (reaviz `BarList` `type` ·
        //   `BarListSeries` `labelPosition` · `valuePosition`).
        "padRadius",
        "barListType",
        "itemLabelPosition",
        "itemValuePosition",
        // 4단계 D4b — Venn (reaviz `VennDiagram` `type` · `VennLabel` `labelType`).
        "vennLayout",
        "vennLabel",
        // 6단계 D6 — Radial Bar 둥근 막대 (reaviz `RadialBar` `curved`).
        "curvedBars",
        // 7단계 D7 — Calendar 월 보기 (reaviz `CalendarHeatmap` `view`).
        "calendarView",
        // 4단계 D4c — Radial Area 선 끄기 (reaviz `RadialAreaSeries` `line`) · radial 기준선 (`RadialValueMarker`).
        "showLine",
        "referenceLines",
        // ADR-328 — 표식 레이어 목록.
        "layers",
        // ADR-352 Phase 7-B — P1 예제의 모양 · 계산 설정.
        "angleTicks",
        "areaBase",
        "areaFade",
        "areaPeak",
        "bandArc",
        "bandCenterLine",
        "bandFill",
        "bandLowerLine",
        "bandPeriod",
        "bandShape",
        "bandSource",
        "bandUpperLine",
        "bandWidth",
        "barShape",
        "barTrack",
        "betterWhen",
        "cellShape",
        "centerDisc",
        "colorRamp",
        "confidenceLevels",
        "dotBorder",
        "dotRings",
        "errorField",
        "fillAbove",
        "gaugeScale",
        "itemLayout",
        "labelAmount",
        "labelInside",
        "legendStyle",
        "linkColor",
        "needle",
        "needleLength",
        "needleTip",
        "nodeLabelAngle",
        "outerRing",
        "previousPattern",
        "quarterSplit",
        "rankOrder",
        "ringGap",
        "ringLabels",
        "ringWidth",
        "scaleLabels",
        "secondaryMax",
        "secondaryMin",
        "sectorFill",
        "tileLayout",
        "valueLabelFit",
        "weekdayLabels",
        // ADR-352 Phase 6 — 통계 · 관계 · 공간 10 종의 역할 · 옵션.
        "arrowLength",
        "bandwidthY",
        "cellStat",
        "centerLatitude",
        "centerLongitude",
        "collapsedNodes",
        "colorEdges",
        "colorSteps",
        "coordinates",
        "directionField",
        "globeTurn",
        "graticule",
        "hexSize",
        "landDots",
        "latitudeField",
        "longitudeField",
        "mapRegion",
        "mapZoom",
        "markerPulse",
        "markerShape",
        "moveNodes",
        "nodeToggle",
        "openDepth",
        "pointerTilt",
        "stripedSeries",
        "treeLayout",
        "uField",
        "vField",
      ].sort(),
    );
  });

  it("accepts 의 Chart key 집합 = 기존 목록 ∪ CHART_FAMILY_PROP_KEYS", () => {
    expect(Object.keys(chartBinding.props.accepts).sort()).toEqual(
      [...new Set([...BEFORE, ...CHART_FAMILY_PROP_KEYS])].sort(),
    );
  });

  it("chartType 선택지 = descriptor 의 종류 전부 (Phase 마다 빠지지 않게 — 판독 Phase 4)", () => {
    const options = (chartBinding.props.accepts.chartType.options ?? []).map(
      (o) => o.value,
    );
    expect([...options].sort()).toEqual(
      [...new Set(CHART_DESCRIPTORS.map((d) => d.chartType))].sort(),
    );
  });

  it("종류마다 뜻이 다른 공유 키는 binding 기본값이 없다 (정의 기본값은 모든 종류의 해석 props 에 들어간다)", () => {
    for (const key of ["threshold", "valueMin", "sort", "includeZero"])
      expect(chartBinding.props.accepts[key]?.default, key).toBeUndefined();
  });

  it("propPassthrough 가 같은 목록을 싣는다", () => {
    for (const key of CHART_FAMILY_PROP_KEYS)
      expect(chartBinding.props.propPassthrough ?? []).toContain(key);
  });

  it("DOM · Skia 는 같은 목록 (상수) 을 읽는다 — 손으로 적은 사본이 없다", () => {
    const dom = readFileSync(
      new URL("../../../components/Chart.tsx", import.meta.url),
      "utf8",
    );
    expect(dom).toMatch(/CHART_FAMILY_PROP_KEYS/);
    expect(dom).toMatch(/pickChartFamilyProps\(rest\)/);
    const skia = readFileSync(
      new URL(
        "../../../../../rendering/src/renderers/skiaPrimitives.ts",
        import.meta.url,
      ),
      "utf8",
    );
    expect(skia).toMatch(/\.\.\.pickChartFamilyProps\(props\)/);
    // 미설정 키는 싣지 않는다.
    expect(
      pickChartFamilyProps({ goalField: "t", startField: undefined }),
    ).toEqual({ goalField: "t" });
  });

  it("ADR-312 G2 — accepts 의 역할 칸 = 역할 표 (`CHART_ROLE_DEFS`) · 형태가 쓰는 역할은 전부 칸이 있다", () => {
    for (const def of CHART_ROLE_DEFS) {
      const contract = chartBinding.props.accepts[def.key];
      expect(contract, def.key).toBeTruthy();
      expect(contract.section, def.key).toBe("collection");
      expect(contract.kind, def.key).toBe(
        def.kind === "fields" ? "string-array" : "string",
      );
      // valueFields 는 원천 모드 컨트롤이 편집한다 (generic 칸 아님)
      if (def.key !== "valueFields") expect(contract.label).toBe(def.label);
    }
    for (const d of CHART_DESCRIPTORS)
      for (const form of d.forms)
        for (const use of form.roles)
          expect(
            chartBinding.props.accepts[use.role],
            `${d.chartType}.${use.role}`,
          ).toBeTruthy();
    // 역할 prop 전부가 전달 목록에 있다 (손 목록 없음)
    for (const key of CHART_ROLE_KEYS)
      expect(chartBinding.props.propPassthrough ?? []).toContain(key);
    const passthrough = chartBinding.props.propPassthrough ?? [];
    expect(new Set(passthrough).size).toBe(passthrough.length);
  });
});
