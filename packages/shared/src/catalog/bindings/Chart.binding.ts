import {
  CHART_ARC_WIDTH_CUSTOM_DEFAULT,
  CHART_ARC_WIDTH_CUSTOM_MAX,
  CHART_ARC_WIDTH_CUSTOM_MIN,
  CHART_ARC_WIDTH_DEFAULT,
  CHART_ARC_WIDTH_TYPES,
  CHART_FAMILY_PROP_KEYS,
  CHART_FORMS,
  CHART_LEGEND_TOGGLE_FAMILY_TYPES,
  CHART_ROLE_DEFS,
  CHART_ROLE_KEYS,
  CHART_KINDS,
  CHART_ZERO_BY_DEFAULT_TYPES,
  SERIES_CHART_TYPES,
  chartTypesReading,
} from "@composition/rendering";
import type { PrimitiveBinding, RuleDefaultRef } from "../types";

/** ADR-306 — 필드 역할을 읽는 종류 (조건은 `computeChartScene` · family 의 실제 소비 — R2). */
const SERIES_TYPES: string[] = [...SERIES_CHART_TYPES];

/**
 * ADR-312 — 역할 칸이 보이는 조건 = 그 역할을 쓰는 형태 (`CHART_FORMS`). 모든 형태가 쓰는 종류는 종류만,
 * 일부 형태만 쓰는 종류는 그 형태의 `dataMode` 까지 본다 (미설정 = binding 기본 `group`).
 */
function roleVisibleWhen(key: string) {
  const always: string[] = [];
  const byMode = new Map<string, string[]>();
  for (const [type, forms] of Object.entries(CHART_FORMS)) {
    const using = forms.filter((form) =>
      form.roles.some((use) => use.role === key),
    );
    if (using.length === 0) continue;
    if (using.length === forms.length) {
      always.push(type);
      continue;
    }
    for (const form of using) {
      // 미설정 `dataMode` = 그 종류의 첫 형태 — 첫 형태는 「값 없음」 도 맞는다.
      const id = form === forms[0] ? `${form.id}|first` : form.id;
      byMode.set(id, [...(byMode.get(id) ?? []), type]);
    }
  }
  return {
    any: [
      { key: "chartType", oneOf: always },
      ...[...byMode].map(([mode, types]) => {
        const [id, first] = mode.split("|");
        return {
          all: [
            { key: "chartType", oneOf: types },
            first
              ? {
                  any: [
                    { key: "dataMode", equals: id },
                    { key: "dataMode", truthy: false },
                  ],
                }
              : { key: "dataMode", equals: id },
          ],
        };
      }),
    ],
  };
}

/** ADR-327 Phase 3 — 표식 선택을 켠 Chart (`selectionMode` single · multiple). */
const CHART_SELECTING = {
  key: "selectionMode",
  oneOf: ["single", "multiple"],
};

/**
 * ADR-312 — 역할 칸 (`valueFields` 는 원천 모드 컨트롤이 편집해 아래에 따로 둔다). `dimension` · `metric` 의
 * binding 기본값 (`category` · `value`) 은 저장 계약이라 Phase 2 (기본 열 이름) 까지 그대로 둔다.
 */
const CHART_ROLE_ACCEPTS = Object.fromEntries(
  CHART_ROLE_DEFS.filter((def) => def.key !== "valueFields").map((def) => [
    def.key,
    {
      kind:
        def.kind === "fields" ? ("string-array" as const) : ("string" as const),
      label: def.label,
      section: "collection",
      ...(def.key === "dimension"
        ? { default: "category" }
        : def.key === "metric"
          ? { default: "value" }
          : {}),
      // ADR-327 Phase 3 — 행 key 열은 어느 형태의 역할도 아니라 선택을 켠 Chart 에만 보인다 (Phase 1 이 넘긴 것).
      visibleWhen:
        def.key === "idKey" ? CHART_SELECTING : roleVisibleWhen(def.key),
    },
  ]),
);
/** ADR-306 — descriptor 역할 · 옵션 표에서 그 prop 을 읽는 family 종류 (손으로 적은 목록을 두지 않는다). */
const reading = (prop: Parameters<typeof chartTypesReading>[0]): string[] =>
  chartTypesReading(prop);
/** 격자선을 그릴 때만 — `gridLine` 이 None 이 아니다 (격자에 딸린 칸의 표시 조건). */
const gridShown = { key: "gridLine", oneOf: ["dashed", "solid"] };
const readingIs = (prop: Parameters<typeof chartTypesReading>[0]) => ({
  key: "chartType",
  oneOf: reading(prop),
});
/** 툴팁을 켠 차트 · 그 가운데 이 prop 을 읽는 종류 (ADR-352 Phase 2). */
const TOOLTIP_ON = { key: "showTooltip", truthy: true };
const tooltipReading = (prop: Parameters<typeof chartTypesReading>[0]) => ({
  all: [readingIs(prop), TOOLTIP_ON],
});
/** 안내선이 서는 차트 — 산점도는 날짜로 묶어 가리킬 때만 (`chartPointGroupsOn`). */
const GUIDE_SHOWN = {
  all: [
    TOOLTIP_ON,
    {
      any: [
        {
          key: "chartType",
          oneOf: ["line", "area", "sparkline", "candlestick"],
        },
        {
          all: [
            { key: "chartType", equals: "scatter" },
            { key: "dimensionScale", equals: "time" },
            { key: "hoverStyle", equals: "spotlight" },
            { key: "layers.length", truthy: false },
          ],
        },
      ],
    },
  ],
};
/** 범례를 그리는 차트 — 계층은 가지 범례를 켰을 때. */
const LEGEND_SHOWN = {
  any: [
    { key: "showLegend", truthy: true },
    {
      all: [readingIs("branchLegend"), { key: "branchLegend", truthy: true }],
    },
  ],
};
/** 손익 범례 이름이 쓰이는 차트 — 손익 색과 범례를 켠 선 · 면. */
const SIGN_LEGEND_SHOWN = {
  all: [
    readingIs("gainLabel"),
    { key: "signColors", truthy: true },
    { key: "showLegend", truthy: true },
  ],
};
const VERTICAL = {
  any: [
    { key: "orientation", equals: "vertical" },
    { key: "orientation", truthy: false },
  ],
};
// buildSeriesGrid 는 두 경계 목록이 모두 비어 있지 않을 때만 띠를 읽는다.
const BAND_DEFINED = {
  all: [
    { key: "lowerFields.length", truthy: true },
    { key: "upperFields.length", truthy: true },
  ],
};
/**
 * pie 가 아니거나, 가운데 구멍이 있는 pie (donut) — pie 는 구멍이 있을 때만 가운데 글자 · 합계를 그린다.
 * 구멍 = 호 두께 (`arcWidth`) 가 「Full」 이 아닐 때 (값이 없으면 pie 의 기준값 Full). 「Custom」 은 100 % 일
 * 때만 구멍이 없다 — 조건이 수를 비교하지 못해 Custom 이면 보인다.
 */
const NOT_PIE_OR_HOLE = {
  any: [
    {
      key: "chartType",
      oneOf: CHART_KINDS.map((d) => d.chartType).filter(
        (type) => type !== "pie",
      ),
    },
    { key: "arcWidth", oneOf: ["thin", "medium", "thick", "custom"] },
  ],
};
const GAUGE = { key: "chartType", equals: "gauge" };
/** 값 끝 선이 켜짐 — 켰거나, 값이 없어도 켜지는 누적 막대 (`chartBarStyle`). */
const RANGE_LINES_ON = {
  any: [
    { key: "rangeLines", truthy: true },
    { key: "stackType", oneOf: ["stacked", "expand"] },
    { key: "chartType", equals: "marimekko" },
  ],
};
/**
 * 막대 모양 옵션 (모서리 · 최소 길이 · 빗금 · 번짐 · 배경 막대) — histogram 은 막대 모양 (`shape` bar) 일 때만 막대를
 * 그린다 (3단계 D3c). 나머지 종류는 읽는 종류면 보인다.
 */
const barShaped = (prop: Parameters<typeof chartTypesReading>[0]) => ({
  all: [
    readingIs(prop),
    {
      any: [
        {
          key: "chartType",
          oneOf: reading(prop).filter((t) => t !== "histogram"),
        },
        { key: "shape", equals: "bar" },
        { key: "shape", truthy: false },
      ],
    },
  ],
});
const notBar = (types: string[]): string[] => types.filter((t) => t !== "bar");
/** 나란히 막대 (누적 · 100 % 누적이 아님). */
const DODGED = {
  any: [
    { key: "stackType", equals: "dodged" },
    { key: "stackType", truthy: false },
  ],
};
/** ring 모양이 아닌 gauge 또는 gauge 가 아닌 차트 — ring 은 끝 값 글자가 없다 (모양 없는 gauge = ring). */
const NOT_GAUGE_RING = {
  any: [
    {
      key: "chartType",
      oneOf: CHART_KINDS.map((d) => d.chartType).filter(
        (type) => type !== "gauge",
      ),
    },
    { key: "shape", oneOf: ["arc", "semi", "ticks"] },
  ],
};
/** gauge 의 눈금 모양 (`shape` ticks · semi) 이 아닌 차트 — 눈금은 호 두께를 읽지 않는다. */
const NOT_GAUGE_TICKS = {
  any: [
    {
      key: "chartType",
      oneOf: CHART_KINDS.map((d) => d.chartType).filter(
        (type) => type !== "gauge",
      ),
    },
    { key: "shape", oneOf: ["arc", "ring"] },
    { key: "shape", truthy: false },
  ],
};
const SEGMENTED = { key: "chartType", equals: "segmented" };
const SPARKLINE = { key: "chartType", equals: "sparkline" };
const HISTOGRAM = { key: "chartType", equals: "histogram" };
const BOX = { key: "chartType", equals: "box" };

/**
 * Chart — 데이터 시각화 leaf (ADR-194).
 *
 * **D1 = internal source**: RAC 에 chart primitive 가 없다. `kind:"internal"` 탈출구는
 *   옛 표 컨테이너(@tanstack/react-table)·Icon(Lucide) 선례와 같은 자리다. ARIA 부여처가
 *   없으므로 `staticAttrs.role = "img"` 로 D1 을 데이터로 메운다 (InlineAlert 선례 —
 *   본 ADR 의 유일한 ARIA 수동 작성 1건).
 *
 * **D2 = React Spectrum Charts prop 명 참조**: RSP v3 자체에는 chart 가 없어 RSC 를
 *   참조 원천으로 둔다. RSC 는 `<Chart><Bar/><Axis/><Legend/></Chart>` 조합 모델인데
 *   본 binding 은 노코드 팔레트용 **단일 leaf 로 평탄화** 했다 (`chartType` enum +
 *   `showAxis`/`showLegend` boolean). prop 명은 RSC 를 그대로 쓴다 —
 *   `dimension`/`metric`/`color`/`orientation`, `stackType`←`Bar.type`,
 *   `legendPosition`←`Legend.position`.
 *
 *   평탄화 근거 (ADR-194 R5): 팔레트에서 끌어다 놓는 노코드 사용자에게 "Chart 를 놓고
 *   그 안에 Bar 를 놓고 Axis 를 놓는다" 는 조합은 3단계 조작이고, 조합 트리를 canonical
 *   에 실으면 자식 순서가 시각 의미를 갖는 새 계약이 생긴다. chartType 추가 비용은 마크
 *   파일 1개(`packages/rendering/src/chart/marks/*`)이므로 평탄화가 확장을 막지 않는다.
 *   scatter/이중 축처럼 조합이 정말 필요해지면 reusable(조합) 경로로 승격 판정.
 *
 * **D3 = catalog rule**: `COMPONENT_RULES_TABLE.Chart` (variant default 하나 · size 축 없음 —
 *   ADR-306, 상자 크기는 Layout · `chart` 채널의 시리즈 팔레트·축·grid·기하 metric). generate-css 가
 *   `.react-aria-Chart { --chart-series-N; --chart-axis; --chart-grid }` 를 emit 하고
 *   Skia 는 같은 rule 을 읽는다 — scene 에는 색 인덱스만 실린다.
 *
 * **propPassthrough 전량**: 차트 prop 은 SVG 기하의 **입력**이지 CSS selector 부가속성이
 *   아니다. 기본 라우팅(`data-orientation` 등)으로는 렌더러가 값을 못 받아 전부 기본값
 *   차트가 그려진다 (StatusLight 선례 — `feedback-boolean-visual-prop-falls-through-toracprops`).
 */
export const chartBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "chart",
  },
  props: {
    accepts: {
      // ── content — 차트 종류. 데이터 (원천 · 축에 쓸 필드 · 모드 · 표본 행) 는 collection — 목록과 같은
      //   Collection 섹션 (사용자 결정 2026-11-12 「Property 탭 섹션 병합」 5단계: Data 섹션 없음) ──
      chartType: {
        kind: "enum",
        label: "Chart Type",
        editorHidden: true,
        section: "content",
        default: "bar",
        options: [
          { value: "bar", label: "Bar" },
          { value: "line", label: "Line" },
          { value: "area", label: "Area" },
          { value: "pie", label: "Pie" },
          { value: "radar", label: "Radar" },
          { value: "radial", label: "Radial" },
          { value: "scatter", label: "Scatter" },
          // ADR-306 kpi family (Phase 2).
          { value: "gauge", label: "Gauge" },
          { value: "bullet", label: "Bullet" },
          { value: "dumbbell", label: "Dumbbell" },
          // ADR-306 category family (Phase 3).
          { value: "lollipop", label: "Lollipop" },
          { value: "segmented", label: "Segmented Bar" },
          { value: "waffle", label: "Waffle" },
          { value: "funnel", label: "Funnel" },
          { value: "pareto", label: "Pareto" },
          { value: "waterfall", label: "Waterfall" },
          { value: "sparkline", label: "Sparkline" },
          { value: "marimekko", label: "Marimekko" },
          { value: "stream", label: "Streamgraph" },
          { value: "bump", label: "Bump" },
          { value: "slope", label: "Slope" },
          { value: "skyline", label: "Skyline" },
          // ADR-306 distribution · matrix family (Phase 4).
          { value: "histogram", label: "Histogram" },
          { value: "box", label: "Box Plot" },
          { value: "beeswarm", label: "Beeswarm" },
          { value: "ridgeline", label: "Ridgeline" },
          { value: "heatmap", label: "Heatmap" },
          { value: "calendar", label: "Calendar Heatmap" },
          { value: "candlestick", label: "Candlestick" },
          { value: "parallel", label: "Parallel Coordinates" },
          // ADR-306 network family (Phase 5).
          { value: "treemap", label: "Treemap" },
          { value: "sunburst", label: "Sunburst" },
          { value: "sankey", label: "Sankey" },
          { value: "chord", label: "Chord" },
          // 원 채우기 (reaviz `BubbleChart` — 2026-12-01).
          { value: "bubble", label: "Bubble" },
          // reaviz 에만 있던 종류 (사용자 「새 종류 추가」 2026-12-01).
          { value: "barList", label: "Bar List" },
          { value: "meter", label: "Meter" },
          { value: "sonar", label: "Sonar" },
          { value: "radialArea", label: "Radial Area" },
          { value: "radialScatter", label: "Radial Scatter" },
          // 5단계 D6 — reaviz `RadialBarChart` (범주 = 원 둘레 칸, 값 = 바깥으로 뻗는 막대).
          { value: "radialColumn", label: "Radial Bar" },
          { value: "venn", label: "Venn" },
          { value: "wordCloud", label: "Word Cloud" },
          { value: "map", label: "Map" },
          // ADR-352 Phase 6.
          { value: "ecdf", label: "ECDF" },
          { value: "hexbin", label: "Hexbin" },
          { value: "density2d", label: "2D Density" },
          { value: "vectorField", label: "Vector Field" },
          { value: "nodeTree", label: "Tree" },
          { value: "nodeLink", label: "Network" },
          { value: "choropleth", label: "Choropleth" },
          { value: "bubbleMap", label: "Bubble Map" },
          { value: "routeMap", label: "Route Map" },
          { value: "globe", label: "Globe" },
        ],
      },
      // ADR-312 — 데이터 역할 칸 전부 (36 종 · 기존 9 항목 포함) 은 역할 표 (`CHART_ROLE_DEFS`) 에서 만든다.
      //   패널은 field 역할을 컬럼 Select 로 승격한다 (`CHART_FIELD_ROLE_KEYS`).
      ...CHART_ROLE_ACCEPTS,
      // 기본값을 두지 않는다 — gauge 는 비면 0 (`kpi.ts`), candlestick 은 비면 자동 범위다. 0 을 기본값으로
      //   적으면 Library 표본 · 패널이 candlestick 가격 축을 0 부터 그린다 (ADR-306 Phase 4 live).
      // bar (3단계 D3a): 하한은 나란히 막대만, 상한은 100 % 누적이 아닐 때만 (`chartValueTicks`).
      valueMin: {
        kind: "number",
        label: "Min Value",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("valueMin"),
            {
              any: [
                { key: "chartType", oneOf: notBar(reading("valueMin")) },
                { key: "stackType", equals: "dodged" },
                { key: "stackType", truthy: false },
              ],
            },
          ],
        },
      },
      valueMax: {
        kind: "number",
        label: "Max Value",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("valueMax"),
            {
              any: [
                { key: "chartType", oneOf: notBar(reading("valueMax")) },
                { key: "stackType", oneOf: ["dodged", "stacked"] },
                { key: "stackType", truthy: false },
              ],
            },
          ],
        },
      },
      centerLabel: {
        kind: "string",
        label: "Center Label",
        section: "appearance",
        // pie 는 가운데 구멍 (innerRadius) 이 있을 때만 가운데 글자를 그린다 — 다른 종류는 늘 읽는다.
        visibleWhen: {
          all: [readingIs("centerLabel"), NOT_PIE_OR_HOLE],
        },
      },
      facetColumns: {
        kind: "number",
        label: "Split Columns",
        section: "layout",
        min: 1,
        max: 12,
        step: 1,
        visibleWhen: {
          all: [readingIs("facetColumns"), { key: "facetField", truthy: true }],
        },
      },
      centerNote: {
        kind: "string",
        label: "Center Note",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("centerNote"),
            { key: "showTotal", equals: true },
            NOT_PIE_OR_HOLE,
          ],
        },
      },
      shape: {
        kind: "enum",
        label: "Shape",
        section: "appearance",
        // 값 집합은 종류마다 다르다 (breakdown §2.2) — 항목마다 `visibleWhen` 으로 그 종류의 값만 패널에
        //   낸다 (ADR-306 Phase 3 — PropContract option 조건). 기본값은 종류의 descriptor defaults.
        options: [
          { value: "arc", label: "Arc", visibleWhen: GAUGE },
          { value: "semi", label: "Semicircle", visibleWhen: GAUGE },
          { value: "ring", label: "Ring", visibleWhen: GAUGE },
          { value: "ticks", label: "Ticks", visibleWhen: GAUGE },
          // 자유 각도 (reaviz `RadialGauge` `startAngle` · `endAngle`, 4단계 D4d) — Start · End Angle 칸.
          { value: "custom", label: "Custom Angle", visibleWhen: GAUGE },
          { value: "none", label: "No Arc", visibleWhen: GAUGE },
          { value: "tall", label: "Tall", visibleWhen: SEGMENTED },
          { value: "thin", label: "Thin", visibleWhen: SEGMENTED },
          {
            value: "area",
            label: "Area",
            // funnel 은 단계를 한 면으로 (2026-11-30).
            visibleWhen: { key: "chartType", oneOf: ["sparkline", "funnel"] },
          },
          { value: "line", label: "Line", visibleWhen: SPARKLINE },
          {
            value: "bar",
            label: "Bars",
            visibleWhen: {
              key: "chartType",
              oneOf: ["sparkline", "histogram", "radialColumn"],
            },
          },
          {
            value: "dots",
            label: "Dots",
            visibleWhen: {
              key: "chartType",
              oneOf: ["histogram", "radialColumn"],
            },
          },
          { value: "step", label: "Step", visibleWhen: HISTOGRAM },
          { value: "box", label: "Box", visibleWhen: BOX },
          { value: "violin", label: "Violin", visibleWhen: BOX },
          { value: "both", label: "Box + Violin", visibleWhen: BOX },
          // funnel — 깔때기 셋을 겹친다 (reaviz `FunnelArc` `variant: "layered"`, 2026-12-01).
          {
            value: "layered",
            label: "Layered",
            visibleWhen: { key: "chartType", oneOf: ["funnel"] },
          },
        ],
        visibleWhen: readingIs("shape"),
      },
      // 호 두께 (사용자 결정 2026-11-30 — `arcWidth.ts`): 호를 그리는 종류 (gauge · pie · radial · sunburst ·
      //   chord) 가 같은 선택을 낸다. 기준값은 종류마다 다르다 (`CHART_ARC_WIDTH_DEFAULT` — 해석 props 에
      //   넣지 않는다, scene 이 같은 표를 읽는다). 다섯 값 모두 다섯 종류가 받는다 — 종류를 바꿔도 (값은
      //   남는다 — `chartTypeChangePatch`) 고를 수 없는 값이 남지 않는다. gauge 의 눈금 모양은 읽지 않는다.
      arcWidth: {
        kind: "enum",
        label: "Arc Width",
        section: "appearance",
        defaultWhen: CHART_ARC_WIDTH_TYPES.map((type) => ({
          when: { key: "chartType", equals: type },
          value: CHART_ARC_WIDTH_DEFAULT[type],
        })),
        options: [
          { value: "full", label: "Full" },
          { value: "thin", label: "Thin" },
          { value: "medium", label: "Medium" },
          { value: "thick", label: "Thick" },
          { value: "custom", label: "Custom" },
        ],
        visibleWhen: { all: [readingIs("arcWidth"), NOT_GAUGE_TICKS] },
      },
      // 「Custom」 의 두께 — 반지름의 % (종류 공통).
      arcWidthValue: {
        kind: "number",
        label: "Arc Width (%)",
        section: "appearance",
        default: CHART_ARC_WIDTH_CUSTOM_DEFAULT,
        min: CHART_ARC_WIDTH_CUSTOM_MIN,
        max: CHART_ARC_WIDTH_CUSTOM_MAX,
        step: 1,
        unit: "%",
        visibleWhen: {
          all: [
            readingIs("arcWidthValue"),
            { key: "arcWidth", equals: "custom" },
            NOT_GAUGE_TICKS,
          ],
        },
      },
      bands: {
        kind: "string-array",
        label: "Bands",
        section: "appearance",
        visibleWhen: readingIs("bands"),
      },
      bandColors: {
        kind: "enum",
        label: "Band Colors",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "rising", label: "High Is Bad" },
          { value: "falling", label: "Low Is Bad" },
        ],
        visibleWhen: readingIs("bandColors"),
      },
      independent: {
        kind: "boolean",
        label: "Independent Scale",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("independent"),
      },
      // 기본값을 두지 않는다 — 정의 기본값은 모든 종류의 해석 props 에 들어간다 (ADR-306 Phase 5 부터
      //   bar · pie 도 읽는다: 기본값 descending 이면 기존 막대 · 원이 전부 정렬된다). 종류마다 비었을 때의
      //   순서는 코드가 정한다 (`sortOf(props, fallback)` — dumbbell · lollipop · treemap 큰 순서 …).
      sort: {
        kind: "enum",
        label: "Sort",
        section: "appearance",
        options: [
          { value: "none", label: "Data Order" },
          { value: "descending", label: "Descending" },
          { value: "ascending", label: "Ascending" },
        ],
        visibleWhen: readingIs("sort"),
      },
      // 해석 기본값 없음 — line · area · scatter 는 비면 0 포함 (Phase 5 전의 축), dumbbell · box 는 비면 0
      //   미포함. 패널 기준값은 그 뜻을 따른다 (`defaultWhen`) — 칩이 그림과 같게 보이고 끄면 `false` 를 쓴다.
      includeZero: {
        kind: "boolean",
        label: "Include Zero",
        section: "appearance",
        defaultWhen: [
          {
            when: { key: "chartType", oneOf: [...CHART_ZERO_BY_DEFAULT_TYPES] },
            value: true,
          },
        ],
        visibleWhen: readingIs("includeZero"),
      },
      // ── ADR-306 Phase 3 — category family 의 역할 · 옵션 ──
      cells: {
        kind: "number",
        label: "Cells",
        section: "appearance",
        default: 100,
        min: 1,
        max: 400,
        step: 1,
        visibleWhen: readingIs("cells"),
      },
      columns: {
        kind: "number",
        label: "Columns",
        section: "appearance",
        default: 10,
        min: 1,
        max: 40,
        step: 1,
        visibleWhen: readingIs("columns"),
      },
      showRates: {
        kind: "boolean",
        label: "Show Rates",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("showRates"),
      },
      rateBase: {
        kind: "enum",
        label: "Rate Base",
        section: "appearance",
        default: "previous",
        options: [
          { value: "previous", label: "Previous Step" },
          { value: "first", label: "First Step" },
        ],
        visibleWhen: readingIs("rateBase"),
      },
      rateLabel: {
        kind: "string",
        label: "Rate Label",
        section: "appearance",
        visibleWhen: readingIs("rateLabel"),
      },
      // funnel 방향 (사용자 2026-12-01 「layered 도 분리해서 양쪽 다」 — 가로 = reaviz, 세로 = 역삼각형). 기본값을
      //   두지 않는다 — 값이 없는 저장본은 모양으로 정한다 (`funnelFlowScene`). 패널 기준값은 같은 뜻 (`defaultWhen`).
      funnelOrientation: {
        kind: "enum",
        label: "Direction",
        section: "appearance",
        defaultWhen: [
          {
            when: { key: "shape", oneOf: ["area", "layered"] },
            value: "horizontal",
          },
          { when: readingIs("funnelOrientation"), value: "vertical" },
        ],
        options: [
          { value: "horizontal", label: "Horizontal" },
          { value: "vertical", label: "Vertical" },
        ],
        visibleWhen: readingIs("funnelOrientation"),
      },
      // funnel 글자 묶음의 자리 (reaviz `FunnelAxisLabel` `position`, 2026-12-01) — 가로 깔때기는 열 안 세로 자리,
      //   세로 깔때기는 단계 줄 안 세로 자리.
      stageLabelPosition: {
        kind: "enum",
        label: "Label Position",
        section: "appearance",
        default: "middle",
        options: [
          { value: "top", label: "Top" },
          { value: "middle", label: "Middle" },
          { value: "bottom", label: "Bottom" },
          // 값 위 · 전환율 가운데 · 이름 아래 (참조 funnel).
          { value: "split", label: "Split" },
          // 셋을 단계 가운데에 모은다 (참조 `funnel-grouped`).
          { value: "center", label: "Center" },
        ],
        visibleWhen: readingIs("stageLabelPosition"),
      },
      // pareto 의 누적 기준 % 와 histogram 의 기준값이 같은 키다 — 값 범위가 종류마다 달라 슬라이더 범위를
      //   두지 않고, 기본값도 두지 않는다 (정의 기본값은 모든 종류의 해석 props 에 들어가 histogram 이 늘
      //   80 을 기준으로 칠한다 — pareto 는 비면 80, `paretoModel`).
      threshold: {
        kind: "number",
        label: "Threshold",
        section: "appearance",
        visibleWhen: readingIs("threshold"),
      },
      rankLabels: {
        kind: "boolean",
        label: "Rank Labels",
        section: "appearance",
        default: false,
        visibleWhen: readingIs("rankLabels"),
      },
      startTotal: {
        kind: "boolean",
        label: "Start Total",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("startTotal"),
      },
      endTotal: {
        kind: "boolean",
        label: "End Total",
        section: "appearance",
        default: false,
        visibleWhen: readingIs("endTotal"),
      },
      connectors: {
        kind: "boolean",
        label: "Connectors",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("connectors"),
      },
      showExtremes: {
        kind: "boolean",
        label: "Show Extremes",
        section: "appearance",
        default: false,
        visibleWhen: readingIs("showExtremes"),
      },
      streamOffset: {
        kind: "enum",
        label: "Offset",
        section: "appearance",
        default: "wiggle",
        options: [
          { value: "wiggle", label: "Wiggle" },
          { value: "silhouette", label: "Silhouette" },
        ],
        visibleWhen: readingIs("streamOffset"),
      },
      reorder: {
        kind: "boolean",
        label: "Reorder",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("reorder"),
      },
      periodLabels: {
        kind: "string-array",
        label: "Period Labels",
        section: "appearance",
        visibleWhen: readingIs("periodLabels"),
      },
      depth: {
        kind: "number",
        label: "Depth",
        section: "appearance",
        default: 0.32,
        min: 0.1,
        max: 0.32,
        step: 0.01,
        visibleWhen: readingIs("depth"),
      },
      wall: {
        kind: "boolean",
        label: "Wall",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("wall"),
      },
      texture: {
        kind: "enum",
        label: "Texture",
        section: "appearance",
        default: "front",
        options: [
          { value: "front", label: "Front Row" },
          { value: "all", label: "All" },
          { value: "none", label: "None" },
        ],
        visibleWhen: readingIs("texture"),
      },
      frontRate: {
        kind: "enum",
        label: "Front Rate",
        section: "appearance",
        default: "label",
        options: [
          { value: "label", label: "Label" },
          { value: "strip", label: "Strip" },
          { value: "none", label: "None" },
        ],
        visibleWhen: readingIs("frontRate"),
      },
      // ── ADR-306 Phase 4 — distribution · matrix family 의 역할 · 옵션 ──
      percentiles: {
        kind: "string-array",
        label: "Percentiles",
        section: "appearance",
        visibleWhen: readingIs("percentiles"),
      },
      edges: {
        kind: "string-array",
        label: "Bin Edges",
        section: "appearance",
        visibleWhen: readingIs("edges"),
      },
      binWidth: {
        kind: "number",
        label: "Bin Width",
        section: "appearance",
        visibleWhen: readingIs("binWidth"),
      },
      // 비우면 자동 (Freedman-Diaconis · Sturges) — 슬라이더는 빈 값을 최솟값으로 보여 숫자 칸으로 둔다.
      bins: {
        kind: "number",
        label: "Bins",
        section: "appearance",
        visibleWhen: readingIs("bins"),
      },
      log: {
        kind: "boolean",
        label: "Log Scale",
        section: "appearance",
        default: false,
        visibleWhen: readingIs("log"),
      },
      kde: {
        kind: "boolean",
        label: "Density Curve",
        section: "appearance",
        default: false,
        visibleWhen: readingIs("kde"),
      },
      outliers: {
        kind: "boolean",
        label: "Outliers",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("outliers"),
      },
      whiskers: {
        kind: "string-array",
        label: "Whisker Percentiles",
        section: "appearance",
        visibleWhen: readingIs("whiskers"),
      },
      // 비우면 점 개수에 맞춘다 — bins 와 같은 이유로 숫자 칸.
      dotRadius: {
        kind: "number",
        label: "Dot Radius",
        section: "appearance",
        // 산점도 = 점 반지름 (rule `chart.pointRadius` 4 — reaviz `ScatterPoint` `size`, 2026-12-01).
        defaultWhen: [
          { when: { key: "chartType", equals: "scatter" }, value: 4 },
          // 지도 표시점 (reaviz `MapMarker` `size` 3 — 2026-12-01).
          { when: { key: "chartType", equals: "map" }, value: 3 },
          // radial scatter 점 (reaviz `RadialScatterPoint` `size` 3 — 4단계 D4c).
          { when: { key: "chartType", equals: "radialScatter" }, value: 3 },
          { when: { key: "chartType", equals: "choropleth" }, value: 4 },
          { when: { key: "chartType", equals: "globe" }, value: 4 },
          { when: { key: "chartType", equals: "routeMap" }, value: 2.5 },
          { when: { key: "chartType", equals: "density2d" }, value: 2 },
        ],
        visibleWhen: readingIs("dotRadius"),
      },
      dotRing: {
        kind: "boolean",
        label: "Dot Ring",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("dotRing"),
      },
      showMedian: {
        kind: "boolean",
        label: "Show Median",
        section: "appearance",
        default: true,
        visibleWhen: readingIs("showMedian"),
      },
      overlap: {
        kind: "number",
        label: "Overlap",
        section: "appearance",
        default: 1.5,
        min: 0.5,
        max: 4,
        step: 0.1,
        visibleWhen: readingIs("overlap"),
      },
      bandwidth: {
        kind: "number",
        label: "Bandwidth",
        section: "appearance",
        visibleWhen: readingIs("bandwidth"),
      },
      legendLabels: {
        kind: "string-array",
        label: "Legend Labels",
        section: "appearance",
        // (달력은 범례를 켰을 때만 — heatmap 의 띠는 늘 있다.)
        visibleWhen: {
          all: [
            readingIs("legendLabels"),
            {
              any: [
                { key: "chartType", equals: "heatmap" },
                { key: "showLegend", truthy: true },
              ],
            },
          ],
        },
      },
      // 0 = 일요일 · 1 = 월요일 (ztd `weekStart` 숫자 그대로 — enum options 는 글자 값만 받는다).
      weekStart: {
        kind: "number",
        label: "Week Start",
        section: "appearance",
        default: 0,
        min: 0,
        max: 1,
        step: 1,
        visibleWhen: readingIs("weekStart"),
      },
      // reaviz `CalendarHeatmap` `view` (7단계 D7) — `view` 는 뜻이 넓어 종류 이름을 붙인 키.
      calendarView: {
        kind: "enum",
        label: "Calendar View",
        section: "appearance",
        options: [
          { value: "year", label: "Year" },
          { value: "month", label: "Month" },
        ],
        defaultWhen: [{ when: readingIs("calendarView"), value: "year" }],
        visibleWhen: readingIs("calendarView"),
      },
      cellGap: {
        kind: "number",
        label: "Cell Gap",
        section: "appearance",
        // 2026-12-01 — calendar 간격은 `cellPadding` (%) 로 옮겼다. 그전 px 값은 그리지도 보이지도 않는다 — 저장된
        //   문서가 열리도록 받는 키로만 남긴다 (사용자 결정).
        editorHidden: true,
        min: 0,
        max: 12,
        step: 0.5,
      },
      movingAverages: {
        kind: "string-array",
        label: "Moving Averages",
        section: "appearance",
        visibleWhen: readingIs("movingAverages"),
      },
      // ── ADR-306 Phase 5 — network family 의 역할 · 옵션 ──
      nodeWidth: {
        kind: "number",
        label: "Node Width",
        section: "appearance",
        min: 2,
        max: 40,
        step: 1,
        unit: "px",
        visibleWhen: readingIs("nodeWidth"),
      },
      nodePadding: {
        kind: "number",
        label: "Node Gap",
        section: "appearance",
        min: 0,
        max: 60,
        step: 1,
        unit: "px",
        visibleWhen: readingIs("nodePadding"),
      },
      padAngle: {
        kind: "number",
        // chord 마디 · pie 조각 사이 틈 (pie = reaviz `PieArcSeries` `padAngle`, 2026-12-01).
        label: "Gap Angle (deg)",
        section: "appearance",
        min: 0,
        max: 20,
        step: 0.5,
        visibleWhen: readingIs("padAngle"),
      },
      // pie 조각 틈의 반지름 (reaviz `PieArcSeries` `padRadius`, 3단계 D4a) — 0 보다 크면 틈 너비가 고정되고 조각 변이
      //   나란하다. 틈 각도가 있어야 뜻이 있다 (d3 `arc` — 너비 = 2 × 반지름 × sin(각도 / 2)).
      padRadius: {
        kind: "number",
        label: "Gap Radius",
        section: "appearance",
        min: 0,
        max: 1000,
        step: 10,
        defaultWhen: [{ when: readingIs("padRadius"), value: 0 }],
        visibleWhen: {
          all: [readingIs("padRadius"), { key: "padAngle", truthy: true }],
        },
      },
      // ── reaviz 프로퍼티 대응 (2026-12-01). 기본값을 두지 않는다 — 종류마다 그리는 쪽 `??` 가 기본을 준다 (binding
      //   기본값은 모든 종류의 해석 props 에 들어간다). 패널 기준값은 `defaultWhen`.
      cornerRadius: {
        kind: "number",
        label: "Corner Radius",
        section: "appearance",
        min: 0,
        max: 100,
        step: 1,
        // (radial 은 적지 않으면 둥근 끝이다 — `radialCap`.)
        defaultWhen: [
          {
            when: {
              key: "chartType",
              oneOf: reading("cornerRadius").filter((t) => t !== "radial"),
            },
            value: 0,
          },
        ],
        visibleWhen: { all: [readingIs("cornerRadius"), NOT_GAUGE_TICKS] },
      },
      cellPadding: {
        kind: "number",
        label: "Cell Padding (%)",
        section: "appearance",
        min: 0,
        max: 50,
        step: 1,
        defaultWhen: [{ when: readingIs("cellPadding"), value: 30 }],
        visibleWhen: readingIs("cellPadding"),
      },
      cellRadius: {
        kind: "number",
        label: "Cell Radius",
        section: "appearance",
        min: 0,
        max: 20,
        step: 0.5,
        defaultWhen: [{ when: readingIs("cellRadius"), value: 2 }],
        visibleWhen: readingIs("cellRadius"),
      },
      nodeAlign: {
        kind: "enum",
        label: "Node Alignment",
        section: "appearance",
        options: [
          { value: "justify", label: "Justify" },
          { value: "left", label: "Left" },
          { value: "center", label: "Center" },
          { value: "right", label: "Right" },
        ],
        defaultWhen: [{ when: readingIs("nodeAlign"), value: "justify" }],
        visibleWhen: readingIs("nodeAlign"),
      },
      // reaviz `Map` `projection` (2026-12-01 — mercator 는 위도 35° 가운데, natural earth 는 적도 가운데).
      projection: {
        kind: "enum",
        label: "Projection",
        section: "appearance",
        options: [
          { value: "mercator", label: "Mercator" },
          { value: "naturalEarth", label: "Natural Earth" },
        ],
        defaultWhen: [{ when: readingIs("projection"), value: "mercator" }],
        visibleWhen: readingIs("projection"),
      },
      // reaviz `SankeyLink` `opacity` · `Sankey` `nodeSort` (2026-12-01 2번 묶음 — d3-sankey `nodeSort`: 미지정 =
      //   위치 순, null = 입력 순서, 함수 = 그 순서).
      linkOpacity: {
        kind: "number",
        label: "Link Opacity (%)",
        section: "appearance",
        min: 5,
        max: 100,
        step: 1,
        defaultWhen: [{ when: readingIs("linkOpacity"), value: 32 }],
        visibleWhen: readingIs("linkOpacity"),
      },
      nodeSort: {
        kind: "enum",
        label: "Node Order",
        section: "appearance",
        options: [
          { value: "auto", label: "Auto" },
          { value: "input", label: "Data Order" },
          { value: "value", label: "Largest First" },
        ],
        defaultWhen: [{ when: readingIs("nodeSort"), value: "auto" }],
        visibleWhen: readingIs("nodeSort"),
      },
      nodeLabelPosition: {
        kind: "enum",
        label: "Node Label Position",
        section: "appearance",
        options: [
          { value: "outside", label: "Outside" },
          { value: "inside", label: "Inside" },
        ],
        defaultWhen: [
          { when: readingIs("nodeLabelPosition"), value: "inside" },
        ],
        visibleWhen: readingIs("nodeLabelPosition"),
      },
      tilePadding: {
        kind: "number",
        label: "Tile Padding",
        section: "appearance",
        min: 0,
        max: 20,
        step: 1,
        defaultWhen: [{ when: readingIs("tilePadding"), value: 5 }],
        visibleWhen: readingIs("tilePadding"),
      },
      // reaviz `TreeMap` `paddingTop` · `paddingOuter` (2026-12-01 2번 묶음 · 기본값 맞추기 30 · 5). 머리글이
      //   글자보다 낮으면 머리글 이름을 쓰지 않는다.
      tilePaddingTop: {
        kind: "number",
        label: "Group Header Height",
        section: "appearance",
        min: 0,
        max: 60,
        step: 1,
        defaultWhen: [{ when: readingIs("tilePaddingTop"), value: 30 }],
        visibleWhen: readingIs("tilePaddingTop"),
      },
      tilePaddingOuter: {
        kind: "number",
        label: "Group Padding",
        section: "appearance",
        min: 0,
        max: 20,
        step: 1,
        defaultWhen: [{ when: readingIs("tilePaddingOuter"), value: 5 }],
        visibleWhen: readingIs("tilePaddingOuter"),
      },
      tileLabelAlign: {
        kind: "enum",
        label: "Tile Label Alignment",
        section: "appearance",
        options: [
          { value: "start", label: "Start" },
          { value: "middle", label: "Middle" },
          { value: "end", label: "End" },
        ],
        defaultWhen: [{ when: readingIs("tileLabelAlign"), value: "start" }],
        visibleWhen: readingIs("tileLabelAlign"),
      },
      barRadius: {
        kind: "number",
        label: "Bar Radius",
        section: "appearance",
        min: 0,
        max: 50,
        step: 1,
        // 기준값 = 활성 rule 의 `chart.barRadius` (radius 토큰 — 테마의 모서리 단계를 따른다, 사용자 결정 2026-12-25).
        //   그리는 쪽이 같은 값을 읽는다 (`ChartMetrics.barRadius` → `chartBarStyle`).
        defaultWhen: [
          {
            when: readingIs("barRadius"),
            value: { ruleValue: "chart.barRadius" } satisfies RuleDefaultRef,
          },
        ],
        visibleWhen: barShaped("barRadius"),
      },
      // 네 방향 — 있는 방향만 `barRadius` 를 이긴다 (`chartBarStyle`).
      barRadiusTopLeft: {
        kind: "number",
        label: "Top left radius",
        section: "appearance",
        min: 0,
        max: 50,
        step: 1,
        visibleWhen: barShaped("barRadius"),
      },
      barRadiusTopRight: {
        kind: "number",
        label: "Top right radius",
        section: "appearance",
        min: 0,
        max: 50,
        step: 1,
        visibleWhen: barShaped("barRadius"),
      },
      barRadiusBottomRight: {
        kind: "number",
        label: "Bottom right radius",
        section: "appearance",
        min: 0,
        max: 50,
        step: 1,
        visibleWhen: barShaped("barRadius"),
      },
      barRadiusBottomLeft: {
        kind: "number",
        label: "Bottom left radius",
        section: "appearance",
        min: 0,
        max: 50,
        step: 1,
        visibleWhen: barShaped("barRadius"),
      },
      barPadding: {
        kind: "number",
        label: "Bar Padding (%)",
        section: "appearance",
        min: 0,
        max: 90,
        step: 1,
        defaultWhen: [{ when: readingIs("barPadding"), value: 10 }],
        visibleWhen: readingIs("barPadding"),
      },
      // 묶음 안 막대 사이 — 나란히 막대만 (누적은 한 막대).
      barGap: {
        kind: "number",
        label: "Bar Gap",
        section: "appearance",
        min: 0,
        max: 40,
        step: 1,
        // meter 칸 사이 기본 15 (reaviz `Meter` `gap`) · marimekko 열 사이 10 (reaviz `MarimekkoBarSeries` `padding`,
        //   3단계 D3c) · 막대는 0.
        defaultWhen: [
          { when: { key: "chartType", equals: "meter" }, value: 15 },
          { when: { key: "chartType", equals: "marimekko" }, value: 10 },
          { when: readingIs("barGap"), value: 0 },
        ],
        // 쌓기 조건은 막대에만 — meter 는 `stackType` 을 읽지 않는다 (누적 막대에서 바꾸면 남은 `stacked` 가
        //   meter 의 간격 칸을 숨겼다 — Codex 판독 2026-12-01).
        visibleWhen: {
          all: [
            readingIs("barGap"),
            {
              any: [
                { key: "chartType", oneOf: ["meter", "marimekko"] },
                { key: "stackType", equals: "dodged" },
                { key: "stackType", truthy: false },
              ],
            },
          ],
        },
      },
      guideBar: {
        kind: "boolean",
        label: "Guide Bar",
        section: "appearance",
        // radial column 은 기본 켬 (reaviz `RadialBar` `guide` — 가리킬 때만 보이는 안내 막대, 5단계 D6). 코드가
        //   `!== false` 로 읽으니 패널 기준값도 그 종류에서만 true — binding `default` 는 모든 종류에 샌다.
        defaultWhen: [
          { when: { key: "chartType", equals: "radialColumn" }, value: true },
        ],
        // (dumbbell 은 세로로 세웠을 때만 — ADR-352 Phase 7-B.)
        visibleWhen: {
          any: [
            {
              all: [
                barShaped("guideBar"),
                { key: "chartType", notEquals: "dumbbell" },
              ],
            },
            {
              all: [
                { key: "chartType", equals: "dumbbell" },
                { key: "itemLayout", equals: "columns" },
              ],
            },
          ],
        },
      },
      rangeLines: {
        kind: "boolean",
        label: "Range Lines",
        section: "appearance",
        // 누적 막대는 값이 없으면 켜져 그린다 (reaviz 누적 막대 기본 — `chartBarStyle`).
        defaultWhen: [
          { when: { key: "chartType", equals: "marimekko" }, value: true },
          {
            when: {
              all: [
                { key: "chartType", equals: "bar" },
                { key: "stackType", oneOf: ["stacked", "expand"] },
              ],
            },
            value: true,
          },
        ],
        visibleWhen: readingIs("rangeLines"),
      },
      // 값 끝 선 두께 · 자리 (3단계 D3a — reaviz `RangeLines` `strokeWidth` · `position`). 선이 켜졌을 때 — 누적은
      //   값이 없어도 켜져 있다 (`chartBarStyle`).
      rangeLineWidth: {
        kind: "number",
        label: "Range Line Width",
        section: "appearance",
        min: 1,
        max: 10,
        step: 1,
        defaultWhen: [
          {
            when: {
              all: [
                { key: "chartType", equals: "bar" },
                { key: "stackType", oneOf: ["stacked", "expand"] },
              ],
            },
            value: 3,
          },
          // marimekko 칸 위 끝 선 3 (reaviz `MarimekkoBarSeries` `RangeLines strokeWidth={3}`).
          { when: { key: "chartType", equals: "marimekko" }, value: 3 },
          { when: readingIs("rangeLineWidth"), value: 1 },
        ],
        visibleWhen: { all: [readingIs("rangeLineWidth"), RANGE_LINES_ON] },
      },
      rangeLinePosition: {
        kind: "enum",
        label: "Range Line Position",
        section: "appearance",
        options: [
          { value: "top", label: "Top" },
          { value: "bottom", label: "Bottom" },
        ],
        defaultWhen: [{ when: readingIs("rangeLinePosition"), value: "top" }],
        visibleWhen: { all: [readingIs("rangeLinePosition"), RANGE_LINES_ON] },
      },
      // 묶음 사이 px (3단계 D3a — reaviz `BarSeries` `groupPadding`, 칸 이름은 treemap 「Group Padding」 과 겹치지 않게
      //   「Group Gap」). 기본값 없음 — 비면 Bar Padding (%) 이 정한다.
      //   나란히 막대에 시리즈가 둘 이상일 때만 읽는다 (시리즈 수는 조건이 볼 수 없다).
      groupPadding: {
        kind: "number",
        label: "Group Gap",
        section: "appearance",
        min: 0,
        max: 100,
        step: 1,
        visibleWhen: { all: [readingIs("groupPadding"), DODGED] },
      },
      // Bar List (reaviz `BarList` `type` · `BarListSeries` `labelPosition` · `valuePosition`, 3단계 D4a).
      barListType: {
        kind: "enum",
        label: "Bar Length",
        section: "appearance",
        options: [
          { value: "count", label: "Relative to Max" },
          { value: "percent", label: "Value as Percent" },
        ],
        defaultWhen: [{ when: readingIs("barListType"), value: "count" }],
        visibleWhen: readingIs("barListType"),
      },
      itemLabelPosition: {
        kind: "enum",
        label: "Name Position",
        section: "appearance",
        options: [
          { value: "top", label: "Top" },
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
          { value: "bottom", label: "Bottom" },
          { value: "none", label: "None" },
        ],
        defaultWhen: [{ when: readingIs("itemLabelPosition"), value: "top" }],
        visibleWhen: readingIs("itemLabelPosition"),
      },
      itemValuePosition: {
        kind: "enum",
        label: "Value Position",
        section: "appearance",
        options: [
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
          { value: "bottom", label: "Bottom" },
        ],
        defaultWhen: [{ when: readingIs("itemValuePosition"), value: "end" }],
        visibleWhen: {
          all: [
            readingIs("itemValuePosition"),
            { key: "showValueLabels", truthy: true },
          ],
        },
      },
      valueLabelPosition: {
        kind: "enum",
        label: "Value Label Position",
        section: "appearance",
        options: [
          { value: "top", label: "Top" },
          { value: "center", label: "Center" },
          { value: "bottom", label: "Bottom" },
        ],
        defaultWhen: [{ when: readingIs("valueLabelPosition"), value: "top" }],
        visibleWhen: {
          all: [
            readingIs("valueLabelPosition"),
            { key: "showValueLabels", truthy: true },
          ],
        },
      },
      explode: {
        kind: "boolean",
        label: "Explode",
        section: "appearance",
        visibleWhen: readingIs("explode"),
      },
      // reaviz `PieArcSeries` `displayAllLabels` · `Bar` `minHeight` (2026-12-01 2번 묶음).
      // Venn (reaviz `VennDiagram` `type` · `VennLabel` `labelType`, 4단계 D4b).
      vennLayout: {
        kind: "enum",
        label: "Venn Layout",
        section: "appearance",
        options: [
          { value: "size", label: "By Size" },
          { value: "fixed", label: "Fixed Shapes" },
        ],
        defaultWhen: [{ when: readingIs("vennLayout"), value: "size" }],
        visibleWhen: readingIs("vennLayout"),
      },
      vennLabel: {
        kind: "enum",
        label: "Area Label",
        section: "appearance",
        options: [
          { value: "value", label: "Value" },
          { value: "sets", label: "Set Names" },
        ],
        defaultWhen: [{ when: readingIs("vennLabel"), value: "value" }],
        visibleWhen: {
          all: [
            readingIs("vennLabel"),
            { key: "showValueLabels", equals: true },
          ],
        },
      },
      displayAllLabels: {
        kind: "boolean",
        label: "All Labels",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("displayAllLabels"),
            { key: "showValueLabels", equals: true },
          ],
        },
      },
      barMinHeight: {
        kind: "number",
        label: "Bar Min Length",
        section: "appearance",
        min: 0,
        max: 100,
        step: 1,
        defaultWhen: [{ when: readingIs("barMinHeight"), value: 0 }],
        visibleWhen: barShaped("barMinHeight"),
      },
      lineWidth: {
        kind: "number",
        label: "Line Width",
        section: "appearance",
        min: 0.5,
        max: 12,
        step: 0.5,
        // radial area 의 선은 비면 2 (reaviz `RadialLine` `strokeWidth` — `radial.ts`), 그 밖은 rule 의 3.
        defaultWhen: [
          { when: { key: "chartType", equals: "radialArea" }, value: 2 },
          { when: readingIs("lineWidth"), value: 3 },
        ],
        visibleWhen: readingIs("lineWidth"),
      },
      // 점 자리 (reaviz `PointSeries` `show` — first · last, 2026-12-01). 점을 켰을 때만 (`hover` 는 점 끄기와 같다).
      dotPosition: {
        kind: "enum",
        label: "Dot Position",
        section: "appearance",
        options: [
          { value: "all", label: "All" },
          { value: "first", label: "First" },
          { value: "last", label: "Last" },
          { value: "ends", label: "First & Last" },
        ],
        defaultWhen: [{ when: readingIs("dotPosition"), value: "all" }],
        visibleWhen: {
          all: [readingIs("dotPosition"), { key: "showDots", equals: true }],
        },
      },
      // ── ADR-306 Phase 5 — 기존 종류 보강 (breakdown §2.1) ──
      endLabels: {
        kind: "boolean",
        label: "End Labels",
        section: "appearance",
        visibleWhen: { all: [readingIs("endLabels"), VERTICAL] },
      },
      // ADR-352 Phase 4 — 마지막 값 · 증감 색 · 바탕 무늬.
      currentValue: {
        kind: "boolean",
        label: "Current Value",
        section: "appearance",
        visibleWhen: { all: [readingIs("currentValue"), VERTICAL] },
      },
      trendColor: {
        kind: "boolean",
        label: "Trend Color",
        section: "appearance",
        visibleWhen: readingIs("trendColor"),
      },
      plotPattern: {
        kind: "enum",
        label: "Plot Pattern",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "lines", label: "Stripes" },
          { value: "dots", label: "Dots" },
        ],
        visibleWhen: readingIs("plotPattern"),
      },
      // 막대 · 면 · 선 효과 (reaviz `Stripes` · `Glow` — 사용자 결정 2026-11-30, `marks/effects.ts`).
      fillPattern: {
        kind: "enum",
        label: "Fill Pattern",
        section: "appearance",
        options: [
          { value: "solid", label: "Solid Fill" },
          { value: "stripes", label: "Stripes" },
          { value: "lines", label: "Horizontal Lines" },
          { value: "dots", label: "Dots" },
          { value: "grid", label: "Grid" },
          { value: "checks", label: "Checks" },
          { value: "crosses", label: "Crosses" },
          { value: "waves", label: "Waves" },
          { value: "dashes", label: "Dashes" },
        ],
        // 기본값을 두지 않는다 (binding 기본값은 모든 종류의 해석 props 에 들어간다) — 모든 종류가 단색으로 시작한다.
        defaultWhen: [{ when: readingIs("fillPattern"), value: "solid" }],
        visibleWhen: barShaped("fillPattern"),
      },
      glow: {
        kind: "boolean",
        label: "Glow",
        section: "appearance",
        default: false,
        visibleWhen: barShaped("glow"),
      },
      // 번짐 세기 · 자리 · 불투명도 (reaviz `Glow` `blur` 5 · `x` · `y` 0 · `opacity` 1, 5단계 D5b) — 번짐을 켰을 때만.
      //   기본값은 그리는 쪽 `chartGlow` 의 `??` (binding 기본값은 모든 종류의 해석 props 에 들어간다).
      glowBlur: {
        kind: "number",
        label: "Glow Blur",
        section: "appearance",
        min: 0,
        max: 20,
        step: 1,
        defaultWhen: [{ when: readingIs("glowBlur"), value: 5 }],
        visibleWhen: {
          all: [barShaped("glowBlur"), { key: "glow", truthy: true }],
        },
      },
      glowX: {
        kind: "number",
        label: "Glow X",
        section: "appearance",
        min: -20,
        max: 20,
        step: 1,
        defaultWhen: [{ when: readingIs("glowX"), value: 0 }],
        visibleWhen: {
          all: [barShaped("glowX"), { key: "glow", truthy: true }],
        },
      },
      glowY: {
        kind: "number",
        label: "Glow Y",
        section: "appearance",
        min: -20,
        max: 20,
        step: 1,
        defaultWhen: [{ when: readingIs("glowY"), value: 0 }],
        visibleWhen: {
          all: [barShaped("glowY"), { key: "glow", truthy: true }],
        },
      },
      glowOpacity: {
        kind: "number",
        label: "Glow Opacity (%)",
        section: "appearance",
        min: 0,
        max: 100,
        step: 5,
        defaultWhen: [{ when: readingIs("glowOpacity"), value: 100 }],
        visibleWhen: {
          all: [barShaped("glowOpacity"), { key: "glow", truthy: true }],
        },
      },
      connectNulls: {
        kind: "boolean",
        label: "Connect Gaps",
        section: "appearance",
        visibleWhen: readingIs("connectNulls"),
      },
      // 선 gradient · 값 0 구간 끊기 (reaviz `Line` `gradient` · `showZeroStroke`, 5단계 D5c — line · area 의 선).
      lineGradient: {
        kind: "boolean",
        label: "Line Gradient",
        section: "appearance",
        visibleWhen: readingIs("lineGradient"),
      },
      // 선 · 면의 진행축 끝 흐림 (ADR-352 Phase 1-C — 저장 키 `edgeFade`, 미지정 = 없음). 구간 비율은 rule
      //   `chart.edgeFade`. 새로 넣는 line · area 는 `both` 로 시작한다 (`initial` — 사용자 결정 2026-12-25).
      edgeFade: {
        kind: "enum",
        label: "Edge Fade",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "start", label: "Start" },
          { value: "end", label: "End" },
          { value: "both", label: "Both" },
        ],
        defaultWhen: [{ when: readingIs("edgeFade"), value: "none" }],
        visibleWhen: readingIs("edgeFade"),
      },
      // 모양 채우기 gradient · 낱말 여백 (reaviz `SunburstArc` · `Bubble` `gradient`, `WordCloud` `padding` — 5단계 D5d).
      shapeGradient: {
        kind: "boolean",
        label: "Gradient Fill",
        section: "appearance",
        // radial column 은 기본 켬 (reaviz `RadialBar` `gradient`, 5단계 D6) — sunburst · bubble 은 기본 끔.
        //   bar · area · radar 도 기본 켬이다 (ADR-352 Phase 1-B — 미지정 = 지금 명암, 끄면 균일 채움).
        defaultWhen: [
          {
            when: {
              key: "chartType",
              oneOf: ["radialColumn", "bar", "area", "radar", "radialArea"],
            },
            value: true,
          },
        ],
        visibleWhen: readingIs("shapeGradient"),
      },
      // radial column 막대 모양 (reaviz `RadialBar` `curved` — 끄면 폭이 일정한 바큇살, 켜면 고리 조각, 5단계 D6).
      curvedBars: {
        kind: "boolean",
        label: "Curved Bars",
        section: "appearance",
        // 점열은 막대 옆선이 없다.
        visibleWhen: {
          all: [
            readingIs("curvedBars"),
            {
              any: [
                { key: "shape", equals: "bar" },
                { key: "shape", truthy: false },
              ],
            },
          ],
        },
      },
      wordPadding: {
        kind: "number",
        label: "Word Spacing",
        section: "appearance",
        min: 0,
        max: 20,
        step: 1,
        defaultWhen: [{ when: readingIs("wordPadding"), value: 3 }],
        visibleWhen: readingIs("wordPadding"),
      },
      showZeroStroke: {
        kind: "boolean",
        label: "Line Through Zeros",
        section: "appearance",
        defaultWhen: [{ when: readingIs("showZeroStroke"), value: true }],
        visibleWhen: readingIs("showZeroStroke"),
      },
      sizeRange: {
        kind: "string-array",
        label: "Size Range (px)",
        section: "appearance",
        // 점 크기 필드가 있을 때만 점 크기가 갈린다 (bubble).
        visibleWhen: {
          all: [readingIs("sizeRange"), { key: "sizeField", truthy: true }],
        },
      },
      fit: {
        kind: "enum",
        label: "Trend Line",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "linear", label: "Linear" },
        ],
        visibleWhen: readingIs("fit"),
      },
      quadrants: {
        kind: "string-array",
        label: "Quadrant Names",
        section: "appearance",
        visibleWhen: readingIs("quadrants"),
      },
      // ── ADR-306 Phase 6 — 공통 상호작용 (사용자 결정 1). 기본값 없음 — 비면 지금 그림 그대로.
      //   주석 목록은 `ChartAnnotationControls` (Content) — generic 편집기는 숨긴다.
      annotations: {
        kind: "items-manager",
        label: "Annotations",
        section: "content",
        editorHidden: true,
        visibleWhen: readingIs("annotations"),
        itemsManager: {
          itemsKey: "annotations",
          itemTypeName: "ChartAnnotation",
          defaultItem: { type: "event" },
          itemSchema: [
            { key: "type", type: "string", label: "Type" },
            { key: "x", type: "string", label: "X" },
            { key: "xEnd", type: "string", label: "X End" },
            { key: "y", type: "string", label: "Value" },
            { key: "yEnd", type: "string", label: "Value End" },
            { key: "label", type: "string", label: "Label" },
          ],
          labelKey: "label",
        },
      },
      signColors: {
        kind: "boolean",
        label: "Sign Colors",
        section: "appearance",
        visibleWhen: readingIs("signColors"),
      },
      // 손익 색을 켰을 때만 읽는다 — 끈 채로 보이면 아무것도 하지 않는 칸이 된다.
      baseline: {
        kind: "number",
        label: "Baseline",
        section: "appearance",
        visibleWhen: {
          all: [readingIs("baseline"), { key: "signColors", truthy: true }],
        },
      },
      bandFrom: {
        kind: "enum",
        label: "Band From",
        section: "appearance",
        options: [
          { value: "start", label: "Start" },
          { value: "forecast", label: "Forecast" },
        ],
        visibleWhen: { all: [readingIs("bandFrom"), BAND_DEFINED] },
      },
      outside: {
        kind: "boolean",
        label: "Outside Points",
        section: "appearance",
        visibleWhen: { all: [readingIs("outside"), BAND_DEFINED] },
      },
      // 강조 — 모드 (max · min · first · last · none) 또는 항목 이름. 비면 종류의 기본 강조. 패널 칸은 규칙 · 항목을
      //   고르는 목록이다 (`ChartHighlightField` — 사용자 결정 2026-12-03, 항목은 그리는 경로가 맞춰 보는 이름).
      highlight: {
        kind: "string-array",
        label: "Highlight",
        section: "appearance",
        visibleWhen: readingIs("highlight"),
        editorHidden: true,
      },
      // 범위 선택 · 동기화 — Preview · Publish 의 실행 상태 (저장하지 않는 뷰 상태를 켜는 설정).
      brush: {
        kind: "enum",
        label: "Range Select",
        section: "interaction",
        options: [
          { value: "none", label: "None" },
          { value: "select", label: "Select" },
          { value: "zoom", label: "Zoom" },
        ],
        visibleWhen: readingIs("brush"),
      },
      syncId: {
        kind: "string",
        label: "Sync Group",
        section: "interaction",
        visibleWhen: readingIs("syncId"),
      },
      // ADR-352 Phase 3 — 구간 연동 · 확대 도구 (Preview · Publish 의 뷰 상태를 켜는 설정).
      syncRange: {
        kind: "enum",
        label: "Shared Range",
        section: "interaction",
        options: [
          { value: "none", label: "None" },
          { value: "detail", label: "Show Range" },
          { value: "overview", label: "Overview" },
        ],
        visibleWhen: {
          all: [readingIs("syncRange"), { key: "syncId", truthy: true }],
        },
      },
      zoomControls: {
        kind: "boolean",
        label: "Zoom Controls",
        section: "interaction",
        visibleWhen: readingIs("zoomControls"),
      },
      rangePresets: {
        kind: "string-array",
        label: "Range Buttons",
        section: "interaction",
        visibleWhen: readingIs("rangePresets"),
      },
      // ADR-352 Phase 4 — 실시간 (연결한 데이터의 주기 갱신을 어떻게 보일지 — 읽기는 collection 의 것).
      liveMode: {
        kind: "enum",
        label: "Live Data",
        section: "interaction",
        options: [
          { value: "none", label: "None" },
          { value: "latest", label: "Latest Result" },
          { value: "history", label: "Recent History" },
        ],
        visibleWhen: readingIs("liveMode"),
      },
      liveCount: {
        kind: "number",
        label: "History Count",
        section: "interaction",
        min: 2,
        max: 100000,
        visibleWhen: {
          all: [readingIs("liveCount"), { key: "liveMode", equals: "history" }],
        },
      },
      liveSeconds: {
        kind: "number",
        label: "History Seconds",
        section: "interaction",
        min: 1,
        max: 86400,
        visibleWhen: {
          all: [
            readingIs("liveSeconds"),
            { key: "liveMode", equals: "history" },
          ],
        },
      },
      livePause: {
        kind: "boolean",
        label: "Pause Button",
        section: "interaction",
        visibleWhen: {
          all: [
            readingIs("livePause"),
            { key: "liveMode", oneOf: ["latest", "history"] },
          ],
        },
      },
      // ADR-352 Phase 5 — 드릴다운 · 표 · 내려받기.
      drillDown: {
        kind: "boolean",
        label: "Drill Down",
        section: "interaction",
        visibleWhen: readingIs("drillDown"),
      },
      drillDepth: {
        kind: "number",
        label: "Visible Levels",
        section: "interaction",
        min: 1,
        max: 8,
        visibleWhen: {
          all: [readingIs("drillDepth"), { key: "drillDown", truthy: true }],
        },
      },
      branchLegend: {
        kind: "boolean",
        label: "Branch Legend",
        section: "appearance",
        visibleWhen: readingIs("branchLegend"),
      },
      tableView: {
        kind: "boolean",
        label: "Table Button",
        section: "interaction",
      },
      exportAs: {
        kind: "enum",
        label: "Download Buttons",
        section: "interaction",
        options: [
          { value: "none", label: "None" },
          { value: "svg", label: "SVG" },
          { value: "png", label: "PNG" },
          { value: "both", label: "SVG + PNG" },
        ],
      },
      exportScale: {
        kind: "number",
        label: "PNG Scale",
        section: "interaction",
        min: 1,
        max: 4,
        visibleWhen: { key: "exportAs", oneOf: ["png", "both"] },
      },
      // ADR-352 Phase 6 — 새 종류 10.
      cellStat: {
        kind: "enum",
        label: "Cell Value",
        section: "appearance",
        options: [
          { value: "count", label: "Count" },
          { value: "sum", label: "Sum" },
          { value: "mean", label: "Mean" },
        ],
        defaultWhen: [{ when: readingIs("cellStat"), value: "count" }],
        visibleWhen: readingIs("cellStat"),
      },
      hexSize: {
        kind: "number",
        label: "Hexagon Size",
        section: "appearance",
        min: 4,
        max: 60,
        visibleWhen: readingIs("hexSize"),
      },
      colorSteps: {
        kind: "number",
        label: "Steps",
        section: "appearance",
        min: 2,
        // 종류마다 상한이 다르다 (`chartColorStepsMax`) — 패널이 줄인다.
        max: 16,
        defaultWhen: [
          { when: { key: "chartType", equals: "density2d" }, value: 6 },
          { when: readingIs("colorSteps"), value: 4 },
        ],
        visibleWhen: readingIs("colorSteps"),
      },
      colorEdges: {
        kind: "string-array",
        label: "Step Edges",
        section: "appearance",
        visibleWhen: readingIs("colorEdges"),
      },
      bandwidthY: {
        kind: "number",
        label: "Vertical Bandwidth",
        section: "appearance",
        min: 0,
        max: 1000000,
        visibleWhen: readingIs("bandwidthY"),
      },
      treeLayout: {
        kind: "enum",
        label: "Tree Layout",
        section: "appearance",
        options: [
          { value: "horizontal", label: "Horizontal" },
          { value: "vertical", label: "Vertical" },
          { value: "radial", label: "Radial Tree" },
        ],
        defaultWhen: [{ when: readingIs("treeLayout"), value: "horizontal" }],
        visibleWhen: readingIs("treeLayout"),
      },
      openDepth: {
        kind: "number",
        label: "Open Levels",
        section: "appearance",
        min: 0,
        max: 12,
        visibleWhen: readingIs("openDepth"),
      },
      collapsedNodes: {
        kind: "string-array",
        label: "Collapsed Nodes",
        section: "appearance",
        visibleWhen: readingIs("collapsedNodes"),
      },
      nodeToggle: {
        kind: "boolean",
        label: "Collapse Branches",
        section: "interaction",
        visibleWhen: readingIs("nodeToggle"),
      },
      moveNodes: {
        kind: "boolean",
        label: "Move Nodes",
        section: "interaction",
        visibleWhen: readingIs("moveNodes"),
      },
      mapRegion: {
        kind: "enum",
        label: "Region",
        section: "appearance",
        options: [
          { value: "world", label: "World" },
          { value: "data", label: "Fit to Data" },
          { value: "africa", label: "Africa" },
          { value: "asia", label: "Asia" },
          { value: "europe", label: "Europe" },
          { value: "northAmerica", label: "North America" },
          { value: "southAmerica", label: "South America" },
          { value: "oceania", label: "Oceania" },
        ],
        defaultWhen: [{ when: readingIs("mapRegion"), value: "world" }],
        visibleWhen: readingIs("mapRegion"),
      },
      graticule: {
        kind: "enum",
        label: "Graticule",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "10", label: "10°" },
          { value: "20", label: "20°" },
          { value: "30", label: "30°" },
        ],
        defaultWhen: [{ when: readingIs("graticule"), value: "none" }],
        visibleWhen: readingIs("graticule"),
      },
      landDots: {
        kind: "boolean",
        label: "Dot Grid",
        section: "appearance",
        visibleWhen: readingIs("landDots"),
      },
      mapZoom: {
        kind: "boolean",
        label: "Map Zoom",
        section: "interaction",
        visibleWhen: readingIs("mapZoom"),
      },
      pointerTilt: {
        kind: "boolean",
        label: "Follow Pointer",
        section: "interaction",
        visibleWhen: readingIs("pointerTilt"),
      },
      stripedSeries: {
        kind: "string-array",
        label: "Striped Status",
        section: "appearance",
        visibleWhen: {
          all: [readingIs("stripedSeries"), { key: "color", truthy: true }],
        },
      },
      markerShape: {
        kind: "enum",
        label: "Marker Shape",
        section: "appearance",
        options: [
          { value: "circle", label: "Circle" },
          { value: "pin", label: "Pin" },
          { value: "square", label: "Square" },
          { value: "diamond", label: "Diamond" },
          { value: "triangle", label: "Triangle" },
          { value: "auto", label: "By Status" },
        ],
        defaultWhen: [{ when: readingIs("markerShape"), value: "circle" }],
        visibleWhen: {
          all: [
            readingIs("markerShape"),
            { key: "longitudeField", truthy: true },
          ],
        },
      },
      markerPulse: {
        kind: "boolean",
        label: "Marker Pulse",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("markerPulse"),
            { key: "longitudeField", truthy: true },
          ],
        },
      },
      globeTurn: {
        kind: "boolean",
        label: "Turn Globe",
        section: "interaction",
        visibleWhen: readingIs("globeTurn"),
      },
      centerLongitude: {
        kind: "number",
        label: "Center Longitude",
        section: "appearance",
        min: -180,
        max: 180,
        defaultWhen: [{ when: readingIs("centerLongitude"), value: 0 }],
        visibleWhen: readingIs("centerLongitude"),
      },
      centerLatitude: {
        kind: "number",
        label: "Center Latitude",
        section: "appearance",
        min: -90,
        max: 90,
        defaultWhen: [{ when: readingIs("centerLatitude"), value: 0 }],
        visibleWhen: readingIs("centerLatitude"),
      },
      coordinates: {
        kind: "enum",
        label: "Coordinates",
        section: "appearance",
        options: [
          { value: "plain", label: "X · Y" },
          { value: "geographic", label: "Geographic" },
        ],
        defaultWhen: [{ when: readingIs("coordinates"), value: "plain" }],
        visibleWhen: readingIs("coordinates"),
      },
      arrowLength: {
        kind: "number",
        label: "Arrow Length",
        section: "appearance",
        min: 4,
        max: 80,
        visibleWhen: readingIs("arrowLength"),
      },
      cellWidth: {
        kind: "number",
        label: "Cell Width",
        section: "appearance",
        min: 0,
        max: 400,
        visibleWhen: readingIs("cellWidth"),
      },
      // ADR-327 Phase 3 (사용자 결정 4 = listbox) — 표식 선택 (RAC ListBox 이름 · 값 — `RacPropsOf.Chart`). 기본 none.
      //   고른 key 는 표식 key (`selection.ts`) 라 패널 칸이 없다 — 실행 값 · 기본값은 규칙 · 코드 뷰가 쓴다.
      selectionMode: {
        kind: "enum",
        label: "Selection Mode",
        section: "state",
        default: "none",
        options: [
          { value: "none", label: "None" },
          { value: "single", label: "Single" },
          { value: "multiple", label: "Multiple" },
        ],
      },
      disallowEmptySelection: {
        kind: "boolean",
        label: "Disallow Empty Selection",
        section: "state",
        visibleWhen: CHART_SELECTING,
      },
      selectedKeys: {
        kind: "string-array",
        label: "Selected Marks",
        section: "state",
        editorHidden: true,
      },
      defaultSelectedKeys: {
        kind: "string-array",
        label: "Selected Marks",
        section: "state",
        editorHidden: true,
      },
      // ADR-327 Phase 2-d · 4 — 숨긴 범례 항목 (React Spectrum Charts `hiddenSeries`). 값은 범례 항목 identity 라
      //   generic 칸이 없다 — 기본값은 Chart 전용 칸 (범례 항목 목록), 실행 값은 범례 토글 · 규칙이 쓴다.
      hiddenSeries: {
        kind: "string-array",
        label: "Hidden Series",
        section: "state",
        editorHidden: true,
      },
      defaultHiddenSeries: {
        kind: "string-array",
        label: "Hidden Series",
        section: "state",
        editorHidden: true,
      },
      // ADR-327 Phase 4 — 범례 항목을 눌러 숨기기 · 보이기 (React Spectrum Charts `Legend` `isToggleable`). 숨길 수 있는
      //   범례를 그리는 종류 (`chartHasToggleLegend`) 에서 범례를 켰을 때만.
      legendToggle: {
        kind: "boolean",
        label: "Legend Toggle",
        section: "interaction",
        visibleWhen: {
          all: [
            { key: "showLegend", truthy: true },
            {
              key: "chartType",
              oneOf: [...SERIES_TYPES, ...CHART_LEGEND_TOGGLE_FAMILY_TYPES],
            },
          ],
        },
      },
      /**
       * ── ADR-210 — 다중 수치 컬럼·시리즈 표시·숫자 형식 ──
       *
       * 전부 **선택적**이고 catalog default 는 투영/편집 화면의 읽기 기본값일 뿐 canonical
       * 에 쓰지 않는다 (`CHART_DEFAULT_PROPS` 에도 없다). 여기 선언하는 것이 DOM 투영의
       * 통과 조건이다 (`toRacProps` 는 accepts 키만 투영 — 위 `data` 주석의 같은 함정).
       * 복합 편집 (모드 전환 popover · 시리즈 목록 · 형식 묶음 Apply) 은 Chart 전용
       * 컨트롤 (`ChartDataMappingControls` 등) 이 맡으므로 generic 필드는 `editorHidden`.
       * 검증·정규화는 specs `resolveChartPresentation` 한 곳이다.
       */
      dataMode: {
        kind: "enum",
        label: "Data Mode",
        section: "collection",
        // ADR-312 — 기본값을 두지 않는다: 미설정 = 그 종류의 첫 형태 (bump 는 ranked). binding 기본값은 모든
        //   종류의 해석 props 에 실려 bump 를 group 형태로 읽게 했다.
        editorHidden: true,
        // ADR-312 — 형태 (`CHART_FORMS`) 의 id 전부. 종류마다 받는 값은 형태 표가 정한다.
        options: [
          { value: "group", label: "Group Field" },
          { value: "columns", label: "Value Columns" },
          { value: "binned", label: "Binned Counts" },
          { value: "ranked", label: "Rank Field" },
          { value: "pair", label: "Start · End" },
          { value: "bearing", label: "Direction · Speed" },
        ],
      },
      valueFields: {
        kind: "string-array",
        label: "Value Fields",
        section: "collection",
        editorHidden: true,
      },
      seriesConfig: {
        kind: "items-manager",
        label: "Series",
        section: "series",
        editorHidden: true,
        itemsManager: {
          itemsKey: "seriesConfig",
          itemTypeName: "ChartSeriesConfig",
          defaultItem: { key: "" },
          itemSchema: [
            { key: "key", type: "string", label: "Series" },
            { key: "label", type: "string", label: "Display Name" },
            { key: "colorToken", type: "string", label: "Palette Color" },
            { key: "colorToken2", type: "string", label: "Second Color" },
            { key: "colorToken3", type: "string", label: "Third Color" },
            { key: "pattern", type: "string", label: "Fill Pattern" },
          ],
          labelKey: "label",
        },
      },
      valueFormat: {
        kind: "enum",
        label: "Number Format",
        section: "appearance",
        default: "auto",
        editorHidden: true,
        options: [
          { value: "auto", label: "Auto (default)" },
          { value: "decimal", label: "Decimal" },
          { value: "currency", label: "Currency" },
          { value: "percent", label: "Percent" },
        ],
      },
      valueLocale: {
        kind: "enum",
        label: "Number Locale",
        section: "appearance",
        editorHidden: true,
        options: [
          { value: "en-US", label: "en-US" },
          { value: "ko-KR", label: "ko-KR" },
        ],
      },
      valueFractionDigits: {
        kind: "number",
        label: "Fraction Digits",
        section: "appearance",
        editorHidden: true,
        min: 0,
        max: 6,
        step: 1,
      },
      valueCurrency: {
        kind: "string",
        label: "Currency Code",
        section: "appearance",
        editorHidden: true,
      },
      valuePercentUnit: {
        kind: "enum",
        label: "Percent Unit",
        section: "appearance",
        editorHidden: true,
        options: [
          { value: "ratio", label: "Ratio (0.25 = 25%)" },
          { value: "percentagePoints", label: "Points (25 = 25%)" },
        ],
      },
      /**
       * ADR-211 — 표시 예산 4 키 (breakdown §2.4 · §2.6). 평면 키 · 전부 선택적 (미설정 = `auto`
       * / `sum` / `auto` / 영문 상수 "Other"). 지원표 밖 조합 (pie + window 등) 은 specs validator
       * 가 거부한다 (`presentation.ok=false`). 편집은 Chart 전용 컨트롤 (`ChartBudgetControls`).
       */
      budgetOverflow: {
        kind: "enum",
        label: "When Categories Overflow",
        section: "interaction",
        default: "auto",
        editorHidden: true,
        options: [
          { value: "auto", label: "Auto (by chart & axis)" },
          { value: "window", label: "Window" },
          { value: "aggregate", label: "Aggregate buckets" },
          { value: "extrema", label: "Keep extrema" },
          { value: "others", label: "Group the rest" },
        ],
      },
      budgetAggregate: {
        kind: "enum",
        label: "Aggregate",
        section: "interaction",
        default: "sum",
        editorHidden: true,
        options: [
          { value: "sum", label: "Sum" },
          { value: "mean", label: "Mean" },
          { value: "median", label: "Median" },
          { value: "max", label: "Maximum" },
          { value: "min", label: "Minimum" },
        ],
      },
      budgetAxis: {
        kind: "enum",
        label: "Category Axis",
        section: "interaction",
        default: "auto",
        editorHidden: true,
        options: [
          { value: "auto", label: "Auto (detect dates)" },
          { value: "category", label: "Category" },
          { value: "ordinal", label: "Ordinal (time / sequence)" },
        ],
      },
      budgetOthersLabel: {
        kind: "string",
        label: "Group Label",
        section: "interaction",
        editorHidden: true,
      },
      // ADR-216 — 시간축 3 키 (line/area opt-in). 패널은 ChartTimeAxisControls (dimension 옆),
      //   generic 렌더는 숨긴다. accepts 선언이 DOM 경로 (toRacProps) 의 통과 조건이다.
      dimensionScale: {
        kind: "enum",
        label: "Category Spacing",
        section: "collection",
        default: "category",
        editorHidden: true,
        options: [
          { value: "category", label: "Even" },
          { value: "time", label: "Time (date spacing)" },
        ],
      },
      dimensionFormat: {
        kind: "string",
        label: "Date Input Format",
        section: "collection",
        editorHidden: true,
      },
      dimensionLabelFormat: {
        kind: "string",
        label: "Axis Label Format",
        section: "collection",
        editorHidden: true,
      },
      // ADR-217 — 값 축 기준선 (RSC ReferenceLine: value · label · lineType · layer). bar/line/area, ≤ 4.
      //   패널은 `ChartReferenceLineControls` (Content) — generic 편집기는 숨긴다.
      referenceLines: {
        kind: "items-manager",
        label: "Reference Lines",
        section: "content",
        editorHidden: true,
        itemsManager: {
          itemsKey: "referenceLines",
          itemTypeName: "ChartReferenceLine",
          defaultItem: { value: 0 },
          itemSchema: [
            { key: "value", type: "string", label: "Value" },
            { key: "label", type: "string", label: "Label" },
            { key: "lineType", type: "string", label: "Line Style" },
            { key: "layer", type: "string", label: "Layer" },
          ],
          labelKey: "label",
        },
      },
      // ADR-328 — 표식 레이어 (한 좌표계에 여러 종류의 표식 — 항목 = 종류 · 값 필드 · 그 종류의 모양 옵션). 값 종류
      //   `chartLayers` 는 저장 모양만 본다 (항목이 `radius` 수 둘 · `derive` 객체를 품는다) — 뜻의 검증은 rendering
      //   `resolveChartLayers` 의 진단. 패널은 일반 칸으로 내지 않고 (`editorHidden`) Series 구획의 레이어 컨트롤 (`ChartLayerControls`) 이 쓴다. accepts
      //   선언이 DOM 경로 (toRacProps) 의 통과 조건이다.
      layers: {
        kind: "chart-layers",
        label: "Layers",
        section: "content",
        editorHidden: true,
      },
      // collection items 데이터 — canonical 이 아니라 collections root 소유 (ListBox 동형).
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      /**
       * 샘플/정적 rows. **accepts 에 선언하는 것이 통과 조건이다** — `toRacProps` 는
       * accepts 에 있는 키만 투영하므로, 선언을 빠뜨리면 DOM 경로에서 `data` 가 조용히
       * 사라지고 Preview 가 "No data" 만 그린다 (2026-09-08 live 에서 실제로 그랬다.
       * Skia 는 scene-node props 를 직접 읽어 멀쩡했던 **한쪽만 깨지는** 형태).
       */
      // ADR-327 Decision 4 · 9 — 실행 전용: resolver 가 연결된 행과 나란히 싣는 행 key (Table 과 같은 기본 순서)
      //   와 「전부 아님」 알림. `toRacProps` 가 accepts 키만 DOM 에 넘겨 여기 둔다 (`data` 와 같은 함정) — 패널 칸 ·
      //   Do 는 없다 (`editorHidden`).
      dataKeys: {
        kind: "string-array",
        label: "Row Keys",
        section: "collection",
        editorHidden: true,
      },
      dataFieldRules: {
        kind: "string-array",
        label: "Field Rules",
        section: "collection",
        editorHidden: true,
      },
      dataSource: {
        kind: "string",
        label: "Data State",
        section: "collection",
        editorHidden: true,
      },
      dataNotice: {
        kind: "string",
        label: "Data Notice",
        section: "collection",
        editorHidden: true,
      },
      dataRetry: {
        kind: "string",
        label: "Data Retry",
        section: "collection",
        editorHidden: true,
      },
      // ADR-352 Phase 4 — 저장한 데이터 파일 (`asset:sha256-…`). 있으면 표본 행 · 연결을 읽지 않는다. 패널은
      //   `ChartDataFileControl`, 연결은 `chartDataFileCommand` (한 명령 — 연결 · 표본을 함께 뗀다).
      dataAsset: {
        kind: "asset-ref",
        label: "Data File",
        section: "collection",
        editorHidden: true,
        visibleWhen: { key: "chartType", oneOf: ["line", "scatter"] },
      },
      data: {
        kind: "items-manager",
        label: "Sample Rows",
        section: "collection",
        itemsManager: {
          itemsKey: "data",
          itemTypeName: "ChartRow",
          itemLabel: "Sample Row",
          defaultItem: { category: "New", value: 0, series: "A" },
          itemSchema: [
            { key: "category", type: "string", label: "Category" },
            { key: "value", type: "string", label: "Value" },
            { key: "series", type: "string", label: "Series" },
          ],
          labelKey: "category",
        },
      },

      /**
       * ── appearance ──
       *
       * **차트 종류 전용 prop 은 `visibleWhen` 으로 가른다** (ADR-208 P1ⓑ). 조건의 근거는
       * `computeChartScene` 의 실제 소비뿐이다 — 어떤 종류가 그 값을 읽는가. 읽는데 숨기면
       * 사용자가 편집 수단 자체를 못 찾으므로(R2), 조건 표는 소비 경로와 1:1 이어야 하고
       * 그 정합은 `chartVisibleWhen.test.ts` 가 값 변화로 확인한다 (선언 대조 아님).
       *
       * 조건을 **달지 않는 것**: `palette`·`showTooltip` 과 애니메이션 — 36 종 전부가 읽는다.
       * **Why (2026-11-16 /fix)**: 범례 · 값 이름표 · 범례 자리도 「전 종류 공통」 으로 두었는데, ADR-306
       * family 가 들어온 뒤 21 종은 범례를 · 12 종은 값 이름표를 그리지 않고 범례 자리는 아무 종류도 읽지
       * 않아 (위에 고정) 패널에만 있는 칸이 됐다. 오라클의 「보이는데 안 읽힘」 검사가 조건 없는 prop 을
       * 건너뛰어 잡지 못했다 — 이제 조건 없는 prop 도 검사한다.
       */
      orientation: {
        kind: "enum",
        label: "Orientation",
        section: "appearance",
        default: "vertical",
        options: [
          { value: "vertical", label: "Vertical" },
          { value: "horizontal", label: "Horizontal" },
        ],
        // 극좌표·pie 는 읽지 않는다 (computeChartScene.ts:417,487,502). ADR-217 scatter 도 읽는다.
        visibleWhen: {
          key: "chartType",
          oneOf: ["bar", "line", "area", "scatter", ...reading("orientation")],
        },
      },
      stackType: {
        kind: "enum",
        label: "Stack Type",
        section: "appearance",
        default: "dodged",
        options: [
          // radial 은 여러 계열의 호를 늘 쌓아 `dodged` 와 `stacked` 가 같은 그림이다 — 고를 수 있는 것은 뒤 하나
          //   (사용자 결정 2026-12-26). 저장값 `dodged` 는 `Stacked` 로 읽힌다 (`aliases`).
          {
            value: "dodged",
            label: "Dodged",
            visibleWhen: { key: "chartType", notEquals: "radial" },
          },
          { value: "stacked", label: "Stacked", aliases: ["dodged"] },
          {
            value: "expand",
            label: "Stacked 100%",
            visibleWhen: {
              key: "chartType",
              oneOf: ["bar", "area", "pie", "radial"],
            },
          },
          {
            value: "centered",
            label: "Centered 100%",
            visibleWhen: { key: "chartType", equals: "bar" },
          },
        ],
        // radar (ADR-207 R8) · line 은 무시한다 — line 은 값을 쌓지 않아 축만 누적 범위가 되면 선이
        //   plot 밖에 놓였다 (layout.ts 누적 모드, 사용자 결정 2026-11-29). pie 도 읽는다 —
        //   값 축이 없어 링 분할을 따로 판정하는 자리가 있다. cartesian 은 bar · area.
        //   histogram 은 막대 모양일 때만 쌓는다 (ADR-352 Phase 7-B).
        visibleWhen: {
          any: [
            {
              key: "chartType",
              oneOf: ["bar", "area", "pie", "radial", "radialColumn"],
            },
            {
              all: [
                HISTOGRAM,
                {
                  any: [
                    { key: "shape", equals: "bar" },
                    { key: "shape", truthy: false },
                  ],
                },
              ],
            },
          ],
        },
      },
      // ADR-352 Phase 2 — 같은 x 의 점을 벌린다.
      jitter: {
        kind: "number",
        label: "Jitter",
        section: "appearance",
        min: 0,
        max: 60,
        step: 1,
        unit: "px",
        visibleWhen: readingIs("jitter"),
      },
      curve: {
        kind: "enum",
        label: "Curve",
        section: "appearance",
        default: "linear",
        options: [
          { value: "linear", label: "Linear" },
          { value: "monotone", label: "Monotone" },
          { value: "step", label: "Step" },
        ],
        // computeChartScene.ts:505,519.
        visibleWhen: {
          key: "chartType",
          oneOf: ["line", "area", ...reading("curve")],
        },
      },
      showDots: {
        kind: "boolean",
        label: "Show Dots",
        section: "appearance",
        default: false,
        // computeChartScene.ts:184,510,525 (radar 는 꼭짓점에 찍는다). radial area 는 reaviz `RadialPointSeries`
        //   `show` (4단계 D4c).
        visibleWhen: {
          key: "chartType",
          oneOf: ["line", "area", "radar", "radialArea", "density2d"],
        },
      },
      showValueLabels: {
        kind: "boolean",
        label: "Show Value Labels",
        section: "appearance",
        default: false,
        visibleWhen: {
          all: [
            {
              key: "chartType",
              oneOf: [...SERIES_TYPES, ...reading("showValueLabels")],
            },
            // ring gauge 는 끝 값 글자 (min · max) 자리가 없다 — 모양 없는 gauge 도 ring (2026-12-01 기본값 맞추기).
            NOT_GAUGE_RING,
          ],
        },
      },
      /**
       * 레이블 **내용** (ADR-208 P4) — 켜는 스위치는 `showValueLabels` 가 그대로 갖고
       * 여기서는 무엇을 적을지만 가른다. 스위치를 하나 더 만들면 "값도 이름도 안 나오는"
       * 조합이 생긴다. 조건 축이 `chartType` 이 아닌 첫 사례 — 레이블을 끈 상태에서는
       * 내용 선택이 아무 일도 안 하므로 그때는 숨긴다.
       */
      labelKey: {
        kind: "enum",
        label: "Label Content",
        section: "appearance",
        default: "value",
        options: [
          { value: "value", label: "Value" },
          { value: "category", label: "Category Name" },
        ],
        // ADR-306 — family 종류는 값 라벨 내용을 고르지 않는다 (값만 적는다) — treemap 만 이름 · 비율을 고른다.
        visibleWhen: {
          all: [
            { key: "showValueLabels", truthy: true },
            {
              key: "chartType",
              oneOf: [...SERIES_TYPES, ...reading("labelKey")],
            },
          ],
        },
      },
      // ADR-215 — 시리즈 팔레트 (RSC `Chart.colors` 팔레트 이름 참조). 상자 시각 ·
      //   `colorBy` (데이터→색 매핑) 와 다른 축 — 색 관련 두 필드가 패널에서 이웃하도록 colorBy 바로 앞에 둔다. 값은 rule `chart.series` / `chart.palettes` 가 푼다.
      palette: {
        kind: "enum",
        label: "Palette",
        section: "appearance",
        default: "categorical",
        options: [
          { value: "categorical", label: "Categorical" },
          { value: "mono", label: "Mono" },
        ],
      },
      colorBy: {
        kind: "enum",
        label: "Color By",
        section: "appearance",
        default: "series",
        options: [
          { value: "series", label: "Series" },
          { value: "category", label: "Category" },
        ],
        // ADR-210 — columns 는 시리즈 색뿐이다 (범주색 조합 미지원, breakdown §3). 미설정
        //   dataMode 는 bar 의 첫 형태 (group) 다 (ADR-312 — dataMode 기본값 없음).
        //   bar 조건은 오라클 (`chartVisibleWhen.test.ts` "조건을 단 prop 은 읽힌다") 의
        //   요구다 — `colorBy` 는 bar 만 읽는다 (computeChartScene legend/buildBarMarks).
        visibleWhen: {
          all: [
            // (ridgeline 은 행마다 팔레트 차례 — ADR-352 Phase 7-B.)
            { key: "chartType", oneOf: ["bar", "ridgeline"] },
            {
              any: [
                { key: "dataMode", equals: "group" },
                { key: "dataMode", truthy: false },
              ],
            },
          ],
        },
      },
      innerRadius: {
        kind: "number",
        label: "Inner Radius (%)",
        section: "appearance",
        default: 0,
        min: 0,
        max: 100,
        step: 1,
        unit: "%",
        // computeChartScene.ts:152,358. radar 도 읽는다 — center.inner 가 결측 꼭짓점을
        //   접는 반지름이자 격자 안쪽 경계다.
        //   ADR-306 — sunburst 는 가운데 구멍.
        //   pie · radial · sunburst 의 구멍은 호 두께 (`arcWidth`) 가 정한다 (사용자 결정 2026-11-30) —
        //   이 칸은 radar 와 radial area · scatter (reaviz `innerRadius`, 4단계 D4c) 가 낸다.
        visibleWhen: {
          key: "chartType",
          oneOf: ["radar", "radialArea", "radialScatter", "radialColumn"],
        },
      },
      gridType: {
        kind: "enum",
        label: "Grid Type",
        section: "appearance",
        default: "polygon",
        options: [
          { value: "polygon", label: "Polygon" },
          { value: "circle", label: "Circle" },
        ],
        // computeChartScene.ts:219 — ADR-207:190 이 지목한 항목.
        visibleWhen: {
          all: [{ key: "chartType", equals: "radar" }, gridShown],
        },
      },
      /**
       * 극좌표 각도 범위 (ADR-208 P3) — 도, **12시=0 시계**. Recharts 는 3시=0 반시계라
       * 같은 그림이라도 숫자가 다르다. **radial 만 읽는다** (`computeChartScene.ts:211-212`)
       * — radar·pie 에 열어 두면 "바꿔도 아무 일이 안 일어나는 값" 이 되어 본 ADR 이
       * 없애려던 바로 그 혼란을 만든다.
       */
      startAngle: {
        kind: "number",
        label: "Start Angle (deg)",
        section: "appearance",
        default: 0,
        min: 0,
        max: 360,
        step: 1,
        unit: "°",
        // radial area — 범주가 도는 각도 범위 (reaviz `RadialAreaChart` `startAngle` · `endAngle`, 4단계 D4c), gauge 는
        //   모양 Custom Angle 일 때 (reaviz `RadialGauge` — 4단계 D4d).
        visibleWhen: {
          any: [
            {
              key: "chartType",
              oneOf: ["radial", "radialArea", "radialColumn"],
            },
            {
              all: [
                { key: "chartType", equals: "gauge" },
                { key: "shape", oneOf: ["custom", "none"] },
              ],
            },
          ],
        },
      },
      endAngle: {
        kind: "number",
        label: "End Angle (deg)",
        section: "appearance",
        default: 360,
        min: 0,
        max: 360,
        step: 1,
        unit: "°",
        // radial area — 범주가 도는 각도 범위 (reaviz `RadialAreaChart` `startAngle` · `endAngle`, 4단계 D4c), gauge 는
        //   모양 Custom Angle 일 때 (reaviz `RadialGauge` — 4단계 D4d).
        visibleWhen: {
          any: [
            {
              key: "chartType",
              oneOf: ["radial", "radialArea", "radialColumn"],
            },
            {
              all: [
                { key: "chartType", equals: "gauge" },
                { key: "shape", oneOf: ["custom", "none"] },
              ],
            },
          ],
        },
      },
      showTotal: {
        kind: "boolean",
        label: "Show Total",
        section: "appearance",
        default: false,
        // computeChartScene.ts:359 + radial 확장 (P3 — centerTotalLabels 공유). pie 는 구멍이 있을 때만.
        visibleWhen: {
          all: [
            {
              key: "chartType",
              oneOf: ["pie", "radial", ...reading("showTotal")],
            },
            NOT_PIE_OR_HOLE,
          ],
        },
      },
      /**
       * radar 격자·선 제어 (ADR-208 P2). 넷 다 radar 전용이라 조건을 단다 — 조건이
       * 소비와 어긋나면 `chartVisibleWhen.test.ts` 의 차등 오라클이 잡는다.
       */
      showSpokes: {
        kind: "boolean",
        label: "Show Spokes",
        section: "appearance",
        default: true,
        visibleWhen: {
          all: [
            { key: "chartType", equals: "radar" },
            { key: "showAxis", truthy: true },
          ],
        },
      },
      gridRings: {
        kind: "number",
        label: "Grid Rings (0=auto)",
        section: "appearance",
        default: 0,
        min: 0,
        max: 10,
        step: 1,
        visibleWhen: {
          all: [{ key: "chartType", equals: "radar" }, gridShown],
        },
      },
      fillGrid: {
        kind: "boolean",
        label: "Fill Grid",
        section: "appearance",
        default: false,
        visibleWhen: {
          all: [{ key: "chartType", equals: "radar" }, gridShown],
        },
      },
      // radial area 의 선 끄기 (reaviz `RadialAreaSeries` `line={null}`, 4단계 D4c).
      showLine: {
        kind: "boolean",
        // 칩 글자 「Outline」 — 「Line」 은 번역 표에서 차트 종류 「Line chart」 다.
        label: "Show Outline",
        section: "appearance",
        defaultWhen: [{ when: readingIs("showLine"), value: true }],
        visibleWhen: readingIs("showLine"),
      },
      fillArea: {
        kind: "boolean",
        // 칩 글자 「Shape」 — 「Area」 는 번역 표에서 차트 종류 「Area chart」 다.
        label: "Fill Shape",
        section: "appearance",
        default: true,
        // radial area 의 면 끄기 (reaviz `RadialAreaSeries` `area={null}`, 4단계 D4c).
        visibleWhen: {
          key: "chartType",
          oneOf: ["radar", "radialArea", "ecdf"],
        },
      },
      showTooltip: {
        kind: "boolean",
        label: "Show Tooltip",
        section: "interaction",
        default: false,
      },
      // 가리킴 표시 · 툴팁 자리 (ADR-352 Phase 1-C — 저장 키, 미지정 = 지금 표시). 수치는 rule `chart.spotlight`.
      //   새로 넣는 line · area · bar · pie · scatter 는 강조 (· 위쪽 고정) 로 시작한다 (`initial`).
      hoverStyle: {
        kind: "enum",
        label: "Hover Style",
        section: "interaction",
        options: [
          { value: "default", label: "Default" },
          {
            value: "spotlight",
            label: "Spotlight",
            visibleWhen: {
              all: [
                { key: "chartType", notEquals: "calendar" },
                { key: "chartType", notEquals: "heatmap" },
              ],
            },
          },
          {
            value: "grow",
            label: "Grow",
            visibleWhen: {
              key: "chartType",
              oneOf: ["pie", "calendar", "heatmap"],
            },
          },
        ],
        defaultWhen: [{ when: readingIs("hoverStyle"), value: "default" }],
        visibleWhen: readingIs("hoverStyle"),
      },
      tooltipPlacement: {
        kind: "enum",
        label: "Tooltip Placement",
        section: "interaction",
        options: [
          { value: "pointer", label: "Pointer" },
          { value: "top", label: "Top" },
        ],
        defaultWhen: [
          { when: readingIs("tooltipPlacement"), value: "pointer" },
        ],
        // 가로 방향 차트는 범주가 세로로 놓여 위쪽에 고정할 수 없다 (`chartTooltipOnTop`) — 효과 없는 칸을 내지 않는다.
        //   산점도는 날짜로 묶어 가리킬 때만 (시간축 + Spotlight + 레이어 없음 — `chartPointGroupsOn`): 점 하나를 가리키는
        //   툴팁은 그 점 옆에 선다 (레이어를 얹은 산점도는 묶지 않는다).
        visibleWhen: {
          all: [
            readingIs("tooltipPlacement"),
            VERTICAL,
            {
              any: [
                {
                  key: "chartType",
                  oneOf: reading("tooltipPlacement").filter(
                    (type) => type !== "scatter",
                  ),
                },
                {
                  all: [
                    { key: "dimensionScale", equals: "time" },
                    { key: "hoverStyle", equals: "spotlight" },
                    { key: "layers.length", truthy: false },
                  ],
                },
              ],
            },
          ],
        },
      },
      // ADR-352 Phase 2 (contract 113) — 가리킴 표시의 독립 설정 · 상세 툴팁 · 고정. 미지정 = 지금 표시. 출처 =
      //   composition (S2 · React Spectrum Charts 에 없는 축). 툴팁을 켠 차트에서만 보인다.
      guideLine: {
        kind: "enum",
        label: "Guide Line",
        section: "interaction",
        options: [
          { value: "auto", label: "Auto" },
          { value: "none", label: "None" },
          { value: "solid", label: "Solid" },
          { value: "plain", label: "Plain" },
          { value: "dashed", label: "Dashed" },
          { value: "point", label: "To Point" },
        ],
        defaultWhen: [{ when: readingIs("guideLine"), value: "auto" }],
        visibleWhen: GUIDE_SHOWN,
      },
      guideWidth: {
        kind: "number",
        label: "Guide Width",
        section: "interaction",
        min: 1,
        max: 40,
        step: 1,
        unit: "px",
        visibleWhen: {
          all: [
            GUIDE_SHOWN,
            {
              any: [
                { key: "guideLine", truthy: false },
                {
                  key: "guideLine",
                  oneOf: ["auto", "solid", "plain", "dashed", "point"],
                },
              ],
            },
          ],
        },
      },
      hoverPoint: {
        kind: "enum",
        label: "Hover Point",
        section: "interaction",
        options: [
          { value: "auto", label: "Auto" },
          { value: "none", label: "None" },
          { value: "dot", label: "Dot" },
          { value: "ring", label: "Ring" },
        ],
        defaultWhen: [{ when: readingIs("hoverPoint"), value: "auto" }],
        visibleWhen: tooltipReading("hoverPoint"),
      },
      axisBadge: {
        kind: "enum",
        label: "Axis Badge",
        section: "interaction",
        options: [
          { value: "auto", label: "Auto" },
          { value: "none", label: "None" },
          { value: "category", label: "Category" },
          { value: "value", label: "Value" },
          { value: "both", label: "Both" },
        ],
        defaultWhen: [{ when: readingIs("axisBadge"), value: "auto" }],
        visibleWhen: tooltipReading("axisBadge"),
      },
      tooltipCompare: {
        kind: "enum",
        label: "Tooltip Compare",
        section: "interaction",
        options: [
          { value: "none", label: "None" },
          { value: "previous", label: "Previous" },
          { value: "previousDay", label: "Previous Day" },
        ],
        defaultWhen: [{ when: readingIs("tooltipCompare"), value: "none" }],
        visibleWhen: tooltipReading("tooltipCompare"),
      },
      tooltipShare: {
        kind: "boolean",
        label: "Tooltip Share",
        section: "interaction",
        visibleWhen: tooltipReading("tooltipShare"),
      },
      // 상세 행 목록 — 값 종류 `chartTooltipFields` 가 닫힌 key 로 검사한다. 패널은 `ChartTooltipFieldControls`.
      tooltipFields: {
        kind: "chart-tooltip-fields",
        label: "Tooltip Fields",
        section: "interaction",
        editorHidden: true,
        visibleWhen: TOOLTIP_ON,
      },
      tooltipPin: {
        kind: "boolean",
        label: "Pin Details",
        section: "interaction",
        visibleWhen: TOOLTIP_ON,
      },
      tooltipMotion: {
        kind: "enum",
        label: "Tooltip Motion",
        section: "interaction",
        options: [
          { value: "instant", label: "Instant" },
          { value: "eased", label: "Eased" },
          { value: "spring", label: "Spring" },
        ],
        defaultWhen: [{ when: TOOLTIP_ON, value: "instant" }],
        visibleWhen: TOOLTIP_ON,
      },
      centerValue: {
        kind: "enum",
        label: "Center Value",
        section: "interaction",
        options: [
          { value: "total", label: "Total" },
          { value: "active", label: "Hovered Value" },
          { value: "share", label: "Hovered Share" },
        ],
        defaultWhen: [{ when: readingIs("centerValue"), value: "total" }],
        visibleWhen: {
          all: [tooltipReading("centerValue"), NOT_PIE_OR_HOLE],
        },
      },
      showAxis: {
        kind: "boolean",
        label: "Show Axis",
        section: "appearance",
        default: true,
        // 산점도도 직교 축을 그린다 (2026-12-01 — 그전 칸이 없어 끌 수 없었다).
        // 누적 반원 radial 은 고리의 이름이다 (ADR-352 Phase 7 — `radialNamesRings`).
        visibleWhen: {
          any: [
            {
              all: [
                { key: "chartType", equals: "radial" },
                { key: "stackType", equals: "stacked" },
                { key: "startAngle", equals: -90 },
                { key: "endAngle", equals: 90 },
              ],
            },
            {
              key: "chartType",
              // radialArea · radialScatter — 원 둘레 축 (reaviz `RadialAxis` 고리 · 눈금 · 이름, 2026-12-01).
              oneOf: [
                "bar",
                "line",
                "area",
                "radar",
                "scatter",
                "radialArea",
                "radialScatter",
                "radialColumn",
                "ecdf",
                "hexbin",
                "density2d",
                "vectorField",
              ],
            },
          ],
        },
      },
      // 격자선 — 없음 · 점선 · 실선 한 칸 (사용자 결정 2026-12-03 — 그전 「Show Grid」 스위치, 선 모양은 공용 축만
      //   점선이고 나머지 종류는 실선이었다). 점선 배열은 rule `gridDash`. 격자를 그리는 종류 전부가 읽는다.
      gridLine: {
        kind: "enum",
        label: "Grid Lines",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "dashed", label: "Dashed" },
          { value: "solid", label: "Solid" },
        ],
        default: "none",
        // funnel = 단계 경계 세로선 (reaviz `FunnelAxis` `line`, 2026-12-01).
        visibleWhen: {
          key: "chartType",
          oneOf: [
            "bar",
            "line",
            "area",
            "radar",
            "scatter",
            ...reading("gridLine"),
          ],
        },
      },
      // ── 직교 축 · 격자 (2단계 D2a 2026-12-01 — reaviz `LinearAxis` · `LinearAxisTickSeries` · `GridlineSeries`).
      //   공용 축을 쓰는 bar · line · area · scatter 만 (descriptor `AXIS_OPTIONS`). 기본값은 종류마다 같지만
      //   다른 종류가 나눠 쓰지 않게 `defaultWhen` 으로 둔다 (메모리 shared-prop-key-binding-default).
      axisLine: {
        kind: "boolean",
        label: "Axis Line",
        section: "appearance",
        defaultWhen: [{ when: readingIs("axisLine"), value: true }],
        visibleWhen: {
          all: [readingIs("axisLine"), { key: "showAxis", truthy: true }],
        },
      },
      tickLines: {
        kind: "boolean",
        label: "Tick Lines",
        section: "appearance",
        defaultWhen: [{ when: readingIs("tickLines"), value: true }],
        visibleWhen: {
          all: [readingIs("tickLines"), { key: "showAxis", truthy: true }],
        },
      },
      tickLabels: {
        kind: "boolean",
        label: "Tick Labels",
        section: "appearance",
        defaultWhen: [{ when: readingIs("tickLabels"), value: true }],
        visibleWhen: {
          all: [readingIs("tickLabels"), { key: "showAxis", truthy: true }],
        },
      },
      // 눈금 글자를 한쪽 화면 축에만 (ADR-352 — 저장 키 `tickLabelAxis`, 미지정 = 두 축).
      tickLabelAxis: {
        kind: "enum",
        label: "Tick Label Axis",
        section: "appearance",
        options: [
          { value: "both", label: "Both" },
          { value: "x", label: "X" },
          { value: "y", label: "Y" },
        ],
        defaultWhen: [{ when: readingIs("tickLabelAxis"), value: "both" }],
        visibleWhen: {
          all: [
            readingIs("tickLabelAxis"),
            { key: "showAxis", truthy: true },
            // 값이 없으면 켬이다 — 끈 것만 가린다.
            { key: "tickLabels", notEquals: false },
          ],
        },
      },
      // 범주 글자만 줄인다 (숫자 · 시간 눈금은 그대로 — axes.ts `tickLabel`). 0 = 줄이지 않음.
      ellipsisLength: {
        kind: "number",
        label: "Label Max Length",
        section: "appearance",
        min: 0,
        max: 60,
        step: 1,
        defaultWhen: [{ when: readingIs("ellipsisLength"), value: 18 }],
        visibleWhen: {
          all: [readingIs("ellipsisLength"), { key: "showAxis", truthy: true }],
        },
      },
      xAxisPosition: {
        kind: "enum",
        label: "X Axis Position",
        section: "appearance",
        options: [
          { value: "end", label: "Bottom" },
          { value: "start", label: "Top" },
          { value: "center", label: "Center" },
        ],
        defaultWhen: [{ when: readingIs("xAxisPosition"), value: "end" }],
        visibleWhen: {
          all: [readingIs("xAxisPosition"), { key: "showAxis", truthy: true }],
        },
      },
      yAxisPosition: {
        kind: "enum",
        label: "Y Axis Position",
        section: "appearance",
        options: [
          { value: "start", label: "Left" },
          { value: "end", label: "Right" },
          {
            value: "center",
            label: "Center",
            visibleWhen: { key: "chartType", notEquals: "candlestick" },
          },
        ],
        // (캔들의 가격 축은 오른쪽이 기본이다.)
        defaultWhen: [
          {
            when: { key: "chartType", equals: "candlestick" },
            value: "end",
          },
          { when: readingIs("yAxisPosition"), value: "start" },
        ],
        visibleWhen: {
          all: [readingIs("yAxisPosition"), { key: "showAxis", truthy: true }],
        },
      },
      // 범주 X 축 글자 회전 (2단계 D2b — reaviz `LinearAxisTickLabel` `rotation`). Auto = 가장 넓은 글자가 칸을
      //   넘으면 -30° 씩, None = 솎기만, 각도 = 늘 그만큼. 가로 방향은 X 가 값 축이라 읽지 않는다.
      tickRotation: {
        kind: "enum",
        label: "Label Rotation",
        section: "appearance",
        options: [
          { value: "auto", label: "Auto" },
          { value: "none", label: "None" },
          { value: "30", label: "30°" },
          { value: "45", label: "45°" },
          { value: "60", label: "60°" },
          { value: "90", label: "90°" },
        ],
        defaultWhen: [{ when: readingIs("tickRotation"), value: "auto" }],
        visibleWhen: {
          all: [
            readingIs("tickRotation"),
            { key: "showAxis", truthy: true },
            VERTICAL,
            // 범주 축 — 시간축 (line · area `dimensionScale: time`) 은 눈금 수가 축 길이로 정해져 돌리지 않는다.
            {
              any: [
                { key: "dimensionScale", equals: "category" },
                { key: "dimensionScale", truthy: false },
              ],
            },
          ],
        },
      },
      // 보조 축 (2단계 D2c — reaviz `secondaryAxis`) — 같은 축을 반대쪽 변에 하나 더 (격자 없음). 축 자리가 Center 면
      //   반대쪽이 없어 그리지 않는다.
      secondaryAxis: {
        kind: "enum",
        label: "Secondary Axis",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "x", label: "X" },
          { value: "y", label: "Y" },
          { value: "both", label: "Both" },
        ],
        defaultWhen: [{ when: readingIs("secondaryAxis"), value: "none" }],
        visibleWhen: {
          all: [readingIs("secondaryAxis"), { key: "showAxis", truthy: true }],
        },
      },
      // 값 축 눈금 하나당 px — 0 = reaviz 기본 (세로 축 30 · 가로 축 75). 눈금 수와 격자선 수가 같이 바뀐다.
      tickSpacing: {
        kind: "number",
        label: "Tick Spacing",
        section: "appearance",
        min: 0,
        max: 300,
        step: 5,
        defaultWhen: [{ when: readingIs("tickSpacing"), value: 0 }],
        visibleWhen: {
          all: [
            readingIs("tickSpacing"),
            {
              any: [{ key: "showAxis", truthy: true }, gridShown],
            },
          ],
        },
      },
      // 값 눈금 수 (ADR-352 — 저장 키 `tickDensity`, 미지정 = 눈금 간격 px 로만). `few` 의 상한은 rule
      //   `chart.valueTickLimit`. 새로 넣는 line · area · bar · scatter 는 `few` 로 시작한다 (사용자 결정 2026-12-26).
      tickDensity: {
        kind: "enum",
        label: "Value Ticks",
        section: "appearance",
        default: "auto",
        options: [
          { value: "auto", label: "Auto" },
          { value: "few", label: "Few" },
        ],
        visibleWhen: {
          all: [
            readingIs("tickDensity"),
            { key: "tickSpacing", truthy: false },
            {
              any: [{ key: "showAxis", truthy: true }, gridShown],
            },
          ],
        },
      },
      gridDirection: {
        kind: "enum",
        label: "Grid Direction",
        section: "appearance",
        options: [
          { value: "all", label: "All" },
          { value: "x", label: "X" },
          { value: "y", label: "Y" },
        ],
        defaultWhen: [{ when: readingIs("gridDirection"), value: "all" }],
        visibleWhen: {
          all: [readingIs("gridDirection"), gridShown],
        },
      },
      // 가로 격자선의 좌우 끝 흐림 (ADR-352 Phase 1-C — 저장 키 `gridFade`, 미지정 = 없음). 구간 비율은 rule
      //   `chart.gridFade`. 새로 넣는 line · area · bar · scatter · 가로 격자 family 는 켜고 시작한다 (`initial` — 사용자 결정 2026-12-25).
      //   가로선이 없는 방향 (`gridDirection: x`) 에서는 효과가 없어 칸을 내지 않는다.
      gridFade: {
        kind: "boolean",
        label: "Grid Fade",
        section: "appearance",
        defaultWhen: [{ when: readingIs("gridFade"), value: false }],
        visibleWhen: {
          all: [
            readingIs("gridFade"),
            gridShown,
            // 격자 방향은 직교 4 종만 읽는다 — `x` 는 세로선뿐이라 효과가 없다.
            {
              any: [
                {
                  key: "chartType",
                  oneOf: [
                    "lollipop",
                    "pareto",
                    "waterfall",
                    "marimekko",
                    "histogram",
                    "box",
                    "candlestick",
                  ],
                },
                { key: "gridDirection", oneOf: ["all", "y"] },
                { key: "gridDirection", truthy: false },
              ],
            },
            // 가로 방향 lollipop · waterfall 은 값 격자가 세로선이라 효과가 없다.
            {
              any: [
                { key: "orientation", notEquals: "horizontal" },
                {
                  key: "chartType",
                  oneOf: [
                    "bar",
                    "line",
                    "area",
                    "scatter",
                    "pareto",
                    "marimekko",
                    "histogram",
                    "box",
                    "candlestick",
                  ],
                },
              ],
            },
          ],
        },
      },
      // 범주 칸 하나 걸러 칠한 띠 — 칸 폭이 있는 bar 만 (격자선 켬과 따로).
      gridStripes: {
        kind: "boolean",
        label: "Grid Stripes",
        section: "appearance",
        defaultWhen: [{ when: readingIs("gridStripes"), value: false }],
        visibleWhen: readingIs("gridStripes"),
      },
      // 시리즈 7 종 + 범례를 그리는 family 종류 (descriptor 옵션 — 나머지 family 는 범례가 없다).
      showLegend: {
        kind: "boolean",
        label: "Show Legend",
        section: "appearance",
        default: false,
        visibleWhen: {
          all: [
            {
              key: "chartType",
              oneOf: [...SERIES_TYPES, ...reading("showLegend")],
            },
            // 히스토그램 · 상자 · 벌떼의 범례는 묶음의 이름이다 — 묶음이 없으면 낼 것이 없다.
            {
              any: [
                { key: "color", truthy: true },
                {
                  key: "chartType",
                  oneOf: [...SERIES_TYPES, ...reading("showLegend")].filter(
                    (t) => !/^(?:histogram|box|beeswarm)$/.test(t),
                  ),
                },
              ],
            },
          ],
        },
      },
      legendPosition: {
        kind: "enum",
        label: "Legend Position",
        visibleWhen: {
          all: [
            LEGEND_SHOWN,
            {
              key: "chartType",
              oneOf: [...SERIES_TYPES, ...reading("legendPosition")],
            },
          ],
        },
        section: "appearance",
        default: "bottom",
        options: [
          { value: "bottom", label: "Bottom" },
          { value: "top", label: "Top" },
          { value: "left", label: "Left" },
          { value: "right", label: "Right" },
        ],
      },
      // ADR-352 Phase 2 — 범례 항목 옆의 합계 · 점유율 (두 화면이 같은 범례 mark 를 그린다).
      legendValues: {
        kind: "enum",
        label: "Legend Values",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "value", label: "Value" },
          { value: "share", label: "Share" },
          { value: "both", label: "Value + Share" },
        ],
        defaultWhen: [{ when: readingIs("legendValues"), value: "none" }],
        visibleWhen: {
          all: [readingIs("legendValues"), LEGEND_SHOWN],
        },
      },
      legendBar: {
        kind: "boolean",
        label: "Legend Bars",
        section: "appearance",
        visibleWhen: {
          all: [readingIs("legendBar"), { key: "showLegend", truthy: true }],
        },
      },
      gainLabel: {
        kind: "string",
        label: "Gain Label",
        section: "appearance",
        visibleWhen: SIGN_LEGEND_SHOWN,
      },
      lossLabel: {
        kind: "string",
        label: "Loss Label",
        section: "appearance",
        visibleWhen: SIGN_LEGEND_SHOWN,
      },
      groupEvents: {
        kind: "boolean",
        label: "Group Events",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("groupEvents"),
            { key: "annotations.length", truthy: true },
          ],
        },
      },
      valueLabelEnds: {
        kind: "enum",
        label: "Value Label Ends",
        section: "appearance",
        options: [
          { value: "end", label: "End" },
          { value: "both", label: "Both" },
        ],
        defaultWhen: [{ when: readingIs("valueLabelEnds"), value: "end" }],
        visibleWhen: {
          all: [
            readingIs("valueLabelEnds"),
            { key: "showValueLabels", truthy: true },
          ],
        },
      },
      pieSpan: {
        kind: "enum",
        label: "Span",
        section: "appearance",
        options: [
          { value: "full", label: "Full Circle" },
          { value: "half", label: "Half Circle" },
        ],
        defaultWhen: [{ when: readingIs("pieSpan"), value: "full" }],
        visibleWhen: readingIs("pieSpan"),
      },
      // ADR-352 Phase 7-B — P1 로 배정한 예제의 모양 (모두 선택값, 비면 지금 그림).
      areaFade: {
        kind: "number",
        label: "Fade Start (%)",
        section: "appearance",
        min: 0,
        max: 100,
        step: 5,
        visibleWhen: readingIs("areaFade"),
      },
      areaPeak: {
        kind: "number",
        label: "Fill Opacity (%)",
        section: "appearance",
        min: 0,
        max: 100,
        step: 5,
        visibleWhen: readingIs("areaPeak"),
      },
      areaBase: {
        kind: "number",
        label: "Base Opacity (%)",
        section: "appearance",
        min: 0,
        max: 100,
        step: 5,
        visibleWhen: readingIs("areaBase"),
      },
      fillAbove: {
        kind: "boolean",
        label: "Fill Above",
        section: "appearance",
        visibleWhen: readingIs("fillAbove"),
      },
      valueLabelFit: {
        kind: "enum",
        label: "Value Label Fit",
        section: "appearance",
        options: [
          { value: "all", label: "All" },
          { value: "auto", label: "Avoid Overlap" },
        ],
        defaultWhen: [{ when: readingIs("valueLabelFit"), value: "all" }],
        visibleWhen: {
          all: [
            readingIs("valueLabelFit"),
            { key: "showValueLabels", truthy: true },
          ],
        },
      },
      barShape: {
        kind: "enum",
        label: "Bar Shape",
        section: "appearance",
        options: [
          { value: "solid", label: "Solid Fill" },
          { value: "blocks", label: "Blocks" },
        ],
        defaultWhen: [{ when: readingIs("barShape"), value: "solid" }],
        visibleWhen: readingIs("barShape"),
      },
      barTrack: {
        kind: "boolean",
        label: "Bar Track",
        section: "appearance",
        visibleWhen: readingIs("barTrack"),
      },
      colorRamp: {
        kind: "boolean",
        label: "Color Ramp",
        section: "appearance",
        visibleWhen: readingIs("colorRamp"),
      },
      dotBorder: {
        kind: "number",
        label: "Dot Border",
        section: "appearance",
        min: 0,
        max: 8,
        step: 0.5,
        visibleWhen: readingIs("dotBorder"),
      },
      ringGap: {
        kind: "number",
        label: "Ring Gap",
        section: "appearance",
        min: 0,
        max: 20,
        step: 0.5,
        visibleWhen: {
          all: [readingIs("ringGap"), { key: "dotRing", notEquals: false }],
        },
      },
      ringWidth: {
        kind: "number",
        label: "Ring Width",
        section: "appearance",
        min: 0.5,
        max: 8,
        step: 0.5,
        visibleWhen: {
          all: [readingIs("ringWidth"), { key: "dotRing", notEquals: false }],
        },
      },
      bandSource: {
        kind: "enum",
        label: "Band Source",
        section: "appearance",
        options: [
          { value: "fields", label: "Fields" },
          { value: "bollinger", label: "Bollinger" },
          { value: "confidence", label: "Confidence" },
        ],
        defaultWhen: [{ when: readingIs("bandSource"), value: "fields" }],
        visibleWhen: readingIs("bandSource"),
      },
      bandPeriod: {
        kind: "number",
        label: "Band Period",
        section: "appearance",
        min: 2,
        max: 200,
        step: 1,
        visibleWhen: {
          all: [
            readingIs("bandPeriod"),
            { key: "bandSource", equals: "bollinger" },
          ],
        },
      },
      bandWidth: {
        kind: "number",
        label: "Band Deviations",
        section: "appearance",
        min: 0.5,
        max: 5,
        step: 0.5,
        visibleWhen: {
          all: [
            readingIs("bandWidth"),
            { key: "bandSource", equals: "bollinger" },
          ],
        },
      },
      confidenceLevels: {
        kind: "string-array",
        label: "Confidence Levels (%)",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("confidenceLevels"),
            { key: "bandSource", equals: "confidence" },
          ],
        },
      },
      bandShape: {
        kind: "enum",
        label: "Band Shape",
        section: "appearance",
        options: [
          { value: "area", label: "Area" },
          { value: "whiskers", label: "Error Bars" },
        ],
        defaultWhen: [{ when: readingIs("bandShape"), value: "area" }],
        visibleWhen: {
          all: [
            readingIs("bandShape"),
            {
              any: [BAND_DEFINED, { key: "bandSource", equals: "confidence" }],
            },
          ],
        },
      },
      bandFill: {
        kind: "enum",
        label: "Band Fill",
        section: "appearance",
        options: [
          { value: "solid", label: "Solid Fill" },
          { value: "gradient", label: "Gradient" },
          { value: "stripes", label: "Stripes" },
        ],
        defaultWhen: [{ when: readingIs("bandFill"), value: "solid" }],
        visibleWhen: {
          all: [
            readingIs("bandFill"),
            {
              all: [
                {
                  any: [
                    BAND_DEFINED,
                    { key: "bandSource", oneOf: ["bollinger", "confidence"] },
                  ],
                },
                { key: "bandShape", notEquals: "whiskers" },
              ],
            },
          ],
        },
      },
      bandUpperLine: {
        kind: "enum",
        label: "Band Upper Line",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "solid", label: "Solid" },
          { value: "dashed", label: "Dashed" },
          { value: "dotted", label: "Dotted" },
        ],
        defaultWhen: [{ when: readingIs("bandUpperLine"), value: "none" }],
        visibleWhen: {
          all: [
            readingIs("bandUpperLine"),
            {
              all: [
                {
                  any: [
                    BAND_DEFINED,
                    { key: "bandSource", oneOf: ["bollinger", "confidence"] },
                  ],
                },
                { key: "bandShape", notEquals: "whiskers" },
              ],
            },
          ],
        },
      },
      bandLowerLine: {
        kind: "enum",
        label: "Band Lower Line",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "solid", label: "Solid" },
          { value: "dashed", label: "Dashed" },
          { value: "dotted", label: "Dotted" },
        ],
        defaultWhen: [{ when: readingIs("bandLowerLine"), value: "none" }],
        visibleWhen: {
          all: [
            readingIs("bandLowerLine"),
            {
              all: [
                {
                  any: [
                    BAND_DEFINED,
                    { key: "bandSource", oneOf: ["bollinger", "confidence"] },
                  ],
                },
                { key: "bandShape", notEquals: "whiskers" },
              ],
            },
          ],
        },
      },
      bandCenterLine: {
        kind: "enum",
        label: "Band Center Line",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "solid", label: "Solid" },
          { value: "dashed", label: "Dashed" },
          { value: "dotted", label: "Dotted" },
        ],
        defaultWhen: [{ when: readingIs("bandCenterLine"), value: "dashed" }],
        visibleWhen: {
          all: [
            readingIs("bandCenterLine"),
            { key: "bandSource", equals: "bollinger" },
          ],
        },
      },
      secondaryMin: {
        kind: "number",
        label: "Secondary Min",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("secondaryMin"),
            { key: "layers.length", truthy: true },
          ],
        },
      },
      secondaryMax: {
        kind: "number",
        label: "Secondary Max",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("secondaryMax"),
            { key: "layers.length", truthy: true },
          ],
        },
      },
      itemLayout: {
        kind: "enum",
        label: "Item Layout",
        section: "appearance",
        options: [
          { value: "rows", label: "Rows" },
          { value: "columns", label: "Columns" },
        ],
        defaultWhen: [{ when: readingIs("itemLayout"), value: "rows" }],
        visibleWhen: readingIs("itemLayout"),
      },
      rankOrder: {
        kind: "enum",
        label: "Rank Order",
        section: "appearance",
        options: [
          { value: "descending", label: "Highest First" },
          { value: "ascending", label: "Lowest First" },
        ],
        defaultWhen: [{ when: readingIs("rankOrder"), value: "descending" }],
        // (순위 필드가 있으면 그 순위를 그대로 쓴다.)
        visibleWhen: {
          all: [readingIs("rankOrder"), { key: "rankField", truthy: false }],
        },
      },
      betterWhen: {
        kind: "enum",
        label: "Better When",
        section: "appearance",
        options: [
          { value: "higher", label: "Higher" },
          { value: "lower", label: "Lower" },
        ],
        defaultWhen: [{ when: readingIs("betterWhen"), value: "higher" }],
        // (slope 는 늘 부호로 읽고, 나머지는 증감 색을 켰을 때만.)
        visibleWhen: {
          all: [
            readingIs("betterWhen"),
            {
              any: [
                { key: "chartType", equals: "slope" },
                { key: "trendColor", truthy: true },
              ],
            },
          ],
        },
      },
      needle: {
        kind: "enum",
        label: "Needle",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          // (「Line」 은 패널에서 차트 종류의 이름으로 번역된다.)
          { value: "line", label: "Straight Needle" },
          { value: "gradient", label: "Gradient" },
          { value: "triangle", label: "Triangle" },
          { value: "polygon", label: "Polygon" },
        ],
        defaultWhen: [{ when: readingIs("needle"), value: "none" }],
        visibleWhen: readingIs("needle"),
      },
      needleTip: {
        kind: "enum",
        label: "Needle Tip",
        section: "appearance",
        options: [
          { value: "inner", label: "Inside Arc" },
          { value: "outer", label: "On Arc" },
          { value: "edge", label: "Outer Edge" },
        ],
        defaultWhen: [{ when: readingIs("needleTip"), value: "inner" }],
        visibleWhen: {
          all: [
            readingIs("needleTip"),
            {
              key: "needle",
              oneOf: ["line", "gradient", "triangle", "polygon"],
            },
          ],
        },
      },
      needleLength: {
        kind: "number",
        label: "Needle Length (%)",
        section: "appearance",
        min: 5,
        max: 100,
        step: 5,
        visibleWhen: {
          all: [
            readingIs("needleLength"),
            {
              key: "needle",
              oneOf: ["line", "gradient", "triangle", "polygon"],
            },
          ],
        },
      },
      gaugeScale: {
        kind: "enum",
        label: "Ruler",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "inside", label: "Inside" },
          { value: "outside", label: "Outside" },
        ],
        defaultWhen: [{ when: readingIs("gaugeScale"), value: "none" }],
        visibleWhen: readingIs("gaugeScale"),
      },
      scaleLabels: {
        kind: "enum",
        label: "Ruler Labels",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "ends", label: "Ends" },
          { value: "all", label: "All" },
        ],
        defaultWhen: [{ when: readingIs("scaleLabels"), value: "ends" }],
        // (눈금자가 없으면 호의 끝 글자 — 한 바퀴 도는 고리에는 끝이 없다.)
        visibleWhen: {
          all: [
            readingIs("scaleLabels"),
            {
              any: [
                { key: "shape", notEquals: "ring" },
                { key: "gaugeScale", oneOf: ["inside", "outside"] },
              ],
            },
          ],
        },
      },
      sectorFill: {
        kind: "enum",
        label: "Sector Fill",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "conic", label: "Along Arc" },
          { value: "radial", label: "Outward" },
          { value: "stripes", label: "Stripes" },
        ],
        defaultWhen: [{ when: readingIs("sectorFill"), value: "none" }],
        visibleWhen: readingIs("sectorFill"),
      },
      outerRing: {
        kind: "boolean",
        label: "Outer Ring",
        section: "appearance",
        visibleWhen: readingIs("outerRing"),
      },
      dotRings: {
        kind: "number",
        label: "Dot Rings",
        section: "appearance",
        min: 0,
        max: 8,
        step: 1,
        visibleWhen: readingIs("dotRings"),
      },
      centerDisc: {
        kind: "boolean",
        label: "Center Disc",
        section: "appearance",
        visibleWhen: readingIs("centerDisc"),
      },
      bandArc: {
        kind: "boolean",
        label: "Alert Arc",
        section: "appearance",
        visibleWhen: {
          all: [readingIs("bandArc"), { key: "bands.length", truthy: true }],
        },
      },
      angleTicks: {
        kind: "boolean",
        label: "Percent Ticks",
        section: "appearance",
        visibleWhen: readingIs("angleTicks"),
      },
      ringLabels: {
        kind: "boolean",
        label: "Ring Labels",
        section: "appearance",
        visibleWhen: {
          all: [readingIs("ringLabels"), { key: "showAxis", truthy: true }],
        },
      },
      previousPattern: {
        kind: "enum",
        label: "Comparison Pattern",
        section: "appearance",
        options: [
          { value: "solid", label: "Solid Fill" },
          { value: "stripes", label: "Stripes" },
          { value: "lines", label: "Horizontal Lines" },
          { value: "dots", label: "Dots" },
          { value: "grid", label: "Grid" },
          { value: "checks", label: "Checks" },
          { value: "crosses", label: "Crosses" },
          { value: "waves", label: "Waves" },
          { value: "dashes", label: "Dashes" },
        ],
        defaultWhen: [{ when: readingIs("previousPattern"), value: "solid" }],
        visibleWhen: {
          all: [
            readingIs("previousPattern"),
            { key: "previousField", truthy: true },
          ],
        },
      },
      quarterSplit: {
        kind: "enum",
        label: "Quarter Split",
        section: "appearance",
        options: [
          { value: "none", label: "None" },
          { value: "gap", label: "Gap" },
          { value: "solid", label: "Solid Line" },
          { value: "dashed", label: "Dashed Line" },
        ],
        defaultWhen: [{ when: readingIs("quarterSplit"), value: "none" }],
        visibleWhen: readingIs("quarterSplit"),
      },
      weekdayLabels: {
        kind: "enum",
        label: "Weekday Labels",
        section: "appearance",
        options: [
          { value: "short", label: "Short" },
          { value: "narrow", label: "One Letter" },
          { value: "none", label: "None" },
        ],
        defaultWhen: [{ when: readingIs("weekdayLabels"), value: "short" }],
        visibleWhen: readingIs("weekdayLabels"),
      },
      labelAmount: {
        kind: "boolean",
        label: "Label Amounts",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("labelAmount"),
            { key: "showValueLabels", notEquals: false },
          ],
        },
      },
      labelInside: {
        kind: "boolean",
        label: "Labels Inside",
        section: "appearance",
        visibleWhen: {
          all: [
            readingIs("labelInside"),
            { key: "showValueLabels", notEquals: false },
          ],
        },
      },
      legendStyle: {
        kind: "enum",
        label: "Legend Style",
        section: "appearance",
        options: [
          { value: "steps", label: "Steps" },
          { value: "gradient", label: "Gradient" },
        ],
        defaultWhen: [{ when: readingIs("legendStyle"), value: "steps" }],
        visibleWhen: {
          all: [readingIs("legendStyle"), { key: "showLegend", truthy: true }],
        },
      },
      linkColor: {
        kind: "enum",
        label: "Link Color",
        section: "appearance",
        options: [
          { value: "gradient", label: "Source to Target" },
          { value: "source", label: "Source" },
          { value: "target", label: "Target Node" },
          { value: "single", label: "Single Color" },
        ],
        defaultWhen: [{ when: readingIs("linkColor"), value: "gradient" }],
        visibleWhen: readingIs("linkColor"),
      },
      nodeLabelAngle: {
        kind: "enum",
        label: "Node Label Direction",
        section: "appearance",
        options: [
          { value: "horizontal", label: "Horizontal" },
          { value: "vertical", label: "Vertical" },
        ],
        defaultWhen: [
          { when: readingIs("nodeLabelAngle"), value: "horizontal" },
        ],
        visibleWhen: {
          all: [
            readingIs("nodeLabelAngle"),
            { key: "showValueLabels", notEquals: false },
          ],
        },
      },
      tileLayout: {
        kind: "enum",
        label: "Tile Layout",
        section: "appearance",
        options: [
          { value: "squarify", label: "Squarish" },
          { value: "binary", label: "Halves" },
          { value: "slice", label: "Slices" },
        ],
        defaultWhen: [{ when: readingIs("tileLayout"), value: "squarify" }],
        visibleWhen: readingIs("tileLayout"),
      },
      cellShape: {
        kind: "enum",
        label: "Cell Shape",
        section: "appearance",
        options: [
          { value: "square", label: "Square" },
          { value: "circle", label: "Circle" },
        ],
        defaultWhen: [{ when: readingIs("cellShape"), value: "square" }],
        visibleWhen: readingIs("cellShape"),
      },
      hintText: {
        kind: "string",
        label: "Hint Text",
        section: "interaction",
      },
      isAnimationActive: {
        kind: "boolean",
        label: "Animation",
        section: "interaction",
        default: false,
      },
      animationBegin: {
        kind: "number",
        label: "Animation Delay (ms)",
        section: "interaction",
        default: 0,
        min: 0,
        max: 3000,
        step: 50,
        unit: "ms",
        visibleWhen: { key: "isAnimationActive", truthy: true },
      },
      animationDuration: {
        kind: "number",
        label: "Animation Duration (ms)",
        section: "interaction",
        default: 600,
        min: 0,
        max: 3000,
        step: 50,
        unit: "ms",
        visibleWhen: { key: "isAnimationActive", truthy: true },
      },
      animationEasing: {
        kind: "enum",
        label: "Animation Easing",
        section: "interaction",
        default: "ease-out",
        options: ["linear", "ease", "ease-in", "ease-out", "ease-in-out"].map(
          (value) => ({ value, label: value }),
        ),
        visibleWhen: { key: "isAnimationActive", truthy: true },
      },
    },
    toRacProps: "default",
    // 중복 없이 — 시리즈 종류의 prop 을 family 종류도 옵션으로 읽으면 (radial area · scatter 의 `referenceLines` —
    //   4단계 D4c) 두 목록에 같이 있다.
    propPassthrough: [
      ...new Set([
        "chartType",
        // ADR-312 — 역할 prop 전부 (역할 표 — 손 목록 없음).
        ...CHART_ROLE_KEYS,
        "dataMode",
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
        "orientation",
        "stackType",
        "curve",
        "showDots",
        "showValueLabels",
        "labelKey",
        "colorBy",
        "innerRadius",
        "gridType",
        "showTotal",
        "startAngle",
        "endAngle",
        "showSpokes",
        "gridRings",
        "fillGrid",
        "fillArea",
        "showTooltip",
        "hoverStyle",
        "tooltipPlacement",
        "showAxis",
        "gridLine",
        "showLegend",
        "legendPosition",
        "isAnimationActive",
        "animationBegin",
        "animationDuration",
        "animationEasing",
        "palette",
        // ADR-306 — family 역할 · 옵션 (목록 하나 — DOM · Skia 와 같은 `CHART_FAMILY_PROP_KEYS`).
        ...CHART_FAMILY_PROP_KEYS.filter(
          (key) => !CHART_ROLE_KEYS.includes(key),
        ),
      ]),
    ],
  },
  skiaPrimitive: "chart_scene",
  staticAttrs: {},
};
