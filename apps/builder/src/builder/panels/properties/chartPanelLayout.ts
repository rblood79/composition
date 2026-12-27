/**
 * 차트 속성 패널의 7묶음 (사용자 승인 2026-12-11 시안). binding 의 `section` (뜻의 분류) 은 그대로 두고,
 * 패널의 자리만 여기서 정한다 — 모든 차트 종류가 같은 묶음 · 같은 순서를 쓰고, 그 종류에 없는 묶음은
 * 「해당 없음」 으로 남는다. 각 묶음의 key 순서가 그 묶음의 행 순서다.
 */
import { CHART_ROLE_KEYS } from "@composition/rendering";

export type ChartPanelGroup =
  | "chartType"
  | "chartData"
  | "chartLabels"
  | "chartAxis"
  | "chartColor"
  | "chartReference"
  | "chartBehavior";

/**
 * 묶음의 화면 설정. `members` 는 이 묶음으로 모이는 옛 분류 — 패널이 분류 key 로 주입하는 컨트롤
 * (`collection` 의 필터 · `accessibility` 의 ID 등) 이 자리를 따라온다.
 */
export const CHART_PANEL_SECTIONS: readonly {
  key: ChartPanelGroup;
  title: string;
  members: readonly string[];
  /** 표시 칩을 묶음 맨 위에 (칩에 딸린 칸은 그 바로 아래). */
  chipsFirst?: boolean;
}[] = [
  { key: "chartType", title: "Chart", members: ["chartType", "appearance"] },
  { key: "chartData", title: "Data", members: ["chartData", "collection"] },
  {
    key: "chartLabels",
    title: "Labels & Legend",
    members: ["chartLabels"],
    chipsFirst: true,
  },
  {
    key: "chartAxis",
    title: "Axis & Grid",
    members: ["chartAxis"],
    chipsFirst: true,
  },
  {
    key: "chartColor",
    title: "Color & Effects",
    members: ["chartColor", "series"],
  },
  {
    key: "chartReference",
    title: "Reference & Annotations",
    members: ["chartReference"],
  },
  {
    key: "chartBehavior",
    title: "Behavior",
    members: ["chartBehavior", "state", "interaction", "accessibility"],
    chipsFirst: true,
  },
];

/** 데이터 열 칸 (`idKey` = 행 키는 선택에 딸려 동작 묶음). */
const DATA_ROLE_KEYS = CHART_ROLE_KEYS.filter(
  (key) => key !== "idKey" && key !== "valueFields",
);

export const CHART_PANEL_GROUP_KEYS: Readonly<
  Record<ChartPanelGroup, readonly string[]>
> = {
  chartType: [
    "chartType",
    "shape",
    "arcWidth",
    "arcWidthValue",
    "orientation",
    "stackType",
    "curve",
    "funnelOrientation",
    "streamOffset",
    "barListType",
    "vennLayout",
    "calendarView",
    "projection",
    "innerRadius",
    "startAngle",
    "endAngle",
    "barPadding",
    "barGap",
    "groupPadding",
    "barRadius",
    "barRadiusTopLeft",
    "barRadiusTopRight",
    "barRadiusBottomRight",
    "barRadiusBottomLeft",
    "barMinHeight",
    "guideBar",
    "rangeLines",
    "rangeLinePosition",
    "rangeLineWidth",
    "curvedBars",
    "lineWidth",
    "connectNulls",
    "showZeroStroke",
    "showDots",
    "dotPosition",
    "dotRadius",
    "jitter",
    "pieSpan",
    "showLine",
    "fillArea",
    "padAngle",
    "padRadius",
    "cornerRadius",
    "explode",
    "cellPadding",
    "cellRadius",
    "cellWidth",
    "cellGap",
    "weekStart",
    "cells",
    "columns",
    "depth",
    "wall",
    "texture",
    "connectors",
    "reorder",
    "independent",
    "startTotal",
    "endTotal",
    "showExtremes",
    "bins",
    "binWidth",
    "edges",
    "kde",
    "outliers",
    "whiskers",
    "showMedian",
    "overlap",
    "bandwidth",
    "bands",
    "nodeWidth",
    "nodePadding",
    "nodeAlign",
    "nodeSort",
    "linkOpacity",
    "tilePadding",
    "tilePaddingOuter",
    "tilePaddingTop",
    "wordPadding",
  ],
  chartData: [
    "dataBinding",
    "dataMode",
    ...DATA_ROLE_KEYS,
    "valueFields",
    "dataKeys",
    "dimensionScale",
    "dimensionFormat",
    "dimensionLabelFormat",
    "sizeRange",
    "bandFrom",
    "outside",
    "sort",
    "budgetOverflow",
    "budgetAggregate",
    "budgetAxis",
    "budgetOthersLabel",
    "dataNotice",
    "dataFieldRules",
    "data",
  ],
  chartLabels: [
    "showValueLabels",
    "valueLabelEnds",
    "endLabels",
    "displayAllLabels",
    "valueLabelPosition",
    "labelKey",
    "stageLabelPosition",
    "tileLabelAlign",
    "nodeLabelPosition",
    "itemLabelPosition",
    "itemValuePosition",
    "vennLabel",
    "centerLabel",
    "showTotal",
    "showRates",
    "rateBase",
    "rateLabel",
    "frontRate",
    "rankLabels",
    "periodLabels",
    "valueFormat",
    "valueCurrency",
    "valuePercentUnit",
    "valueLocale",
    "valueFractionDigits",
    "showLegend",
    "legendPosition",
    "legendValues",
    "legendBar",
    "gainLabel",
    "lossLabel",
    "legendToggle",
    "legendLabels",
    "hiddenSeries",
    "defaultHiddenSeries",
  ],
  chartAxis: [
    "showAxis",
    "axisLine",
    "tickLines",
    "tickLabels",
    "tickLabelAxis",
    "includeZero",
    "log",
    "valueMin",
    "valueMax",
    "xAxisPosition",
    "yAxisPosition",
    "secondaryAxis",
    "tickDensity",
    "tickSpacing",
    "tickRotation",
    "ellipsisLength",
    "gridLine",
    "gridDirection",
    "gridFade",
    "gridStripes",
    "gridType",
    "gridRings",
    "fillGrid",
    "showSpokes",
  ],
  chartColor: [
    "highlight",
    "palette",
    "colorBy",
    "seriesConfig",
    "lineGradient",
    "edgeFade",
    "shapeGradient",
    "signColors",
    "baseline",
    "fillPattern",
    "glow",
    "glowX",
    "glowY",
    "glowBlur",
    "glowOpacity",
  ],
  chartReference: [
    "fit",
    "referenceLines",
    "annotations",
    "groupEvents",
    "layers",
    "threshold",
    "percentiles",
    "movingAverages",
    "quadrants",
  ],
  chartBehavior: [
    "showTooltip",
    "hoverStyle",
    "tooltipPlacement",
    "guideLine",
    "guideWidth",
    "hoverPoint",
    "axisBadge",
    "centerValue",
    "tooltipCompare",
    "tooltipMotion",
    "tooltipShare",
    "tooltipPin",
    "tooltipFields",
    "hintText",
    "selectionMode",
    "disallowEmptySelection",
    "idKey",
    "selectedKeys",
    "defaultSelectedKeys",
    "brush",
    "zoomControls",
    "rangePresets",
    "syncId",
    "syncRange",
    "isAnimationActive",
    "animationEasing",
    "animationBegin",
    "animationDuration",
  ],
};

const GROUP_OF: ReadonlyMap<string, ChartPanelGroup> = new Map(
  Object.entries(CHART_PANEL_GROUP_KEYS).flatMap(([group, keys]) =>
    keys.map((key) => [key, group as ChartPanelGroup] as const),
  ),
);

export function chartPanelGroupOf(key: string): ChartPanelGroup | undefined {
  return GROUP_OF.get(key);
}

/** 시안의 짝 — 왼쪽 칸. */
const ROW_STARTS = [
  "barGap",
  "padAngle",
  "rangeLinePosition",
  "valueMin",
  "xAxisPosition",
  "tickRotation",
  "gridLine",
  "glowX",
  "glowBlur",
];

/** 렌더러에 넘기는 섹션 표 — 묶음의 행 순서까지. */
export const CHART_PANEL_SECTION_SET = CHART_PANEL_SECTIONS.map((section) => ({
  ...section,
  keys: CHART_PANEL_GROUP_KEYS[section.key],
  rowStarts: ROW_STARTS,
}));
