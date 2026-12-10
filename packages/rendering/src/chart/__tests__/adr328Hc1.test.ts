/**
 * ADR-328 HC1 — 레이어가 없으면 scene 이 그대로다. 변경 전 (HEAD `c29898487`) 의 scene 을 내용 해시로 고정했다
 * (`__snapshots__` — Phase 1 이 radial 세 종류를 좌표 + 표식 함수로 나누기 전에 만들었다):
 * - radial 세 종류 × 옵션 행렬 (범례 자리 · 선택 · 숨김 · 각도 범위 · 안 반지름 · 기준선 · 시리즈 · 묶은 범주 · 좁은 상자).
 * - 44 종류의 표본 scene.
 * 그리고 `layers: []` 는 `layers` 없음과 같은 scene 이다.
 */
import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DESCRIPTORS,
  createChartInitialProps,
  getChartDescriptor,
} from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartFamily, loadChartFamily } from "../families/registry";
import { seriesIdentity } from "../presentation";
import {
  CHART_FAMILY_OF,
  CHART_TYPES,
  chartFamilyOf,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartType,
} from "../types";

beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
});

// 해시는 팔레트가 8 색이던 때의 것이다 — 같은 길이로 잰다 (12 색은 2026-12-10, 9 번째 항목의 색 번호만 다르다).
const METRICS = { ...CHART_DEFAULT_METRICS, seriesCount: 8 };

const hash = (scene: ChartScene) =>
  createHash("sha256").update(JSON.stringify(scene)).digest("hex").slice(0, 16);

const SIZE = { width: 400, height: 400 };
const ROWS: ChartRow[] = Array.from({ length: 24 }, (_, i) => ({
  id: `r${i}`,
  month: `M${(i % 12) + 1}`,
  team: i < 12 ? "a" : "b",
  value: i % 5 === 3 ? null : 10 + ((i * 7) % 23),
  target: 40 - i,
  low: -5 + i,
}));
const MANY: ChartRow[] = Array.from({ length: 900 }, (_, i) => ({
  month: `c${i}`,
  value: (i * 13) % 41,
}));

const RADIAL = ["radialColumn", "radialArea", "radialScatter"] as const;
const VARIANTS: Record<
  string,
  [Partial<ChartProps>, ChartRow[]?, typeof SIZE?]
> = {
  plain: [{}],
  series: [{ color: "team" }],
  "legend-right": [
    { color: "team", showLegend: true, legendPosition: "right" },
  ],
  "legend-top": [{ color: "team", showLegend: true, legendPosition: "top" }],
  "legend-bottom": [
    { color: "team", showLegend: true, legendPosition: "bottom" },
  ],
  selection: [{ color: "team", selectionMode: "multiple", idKey: "id" }],
  selected: [
    {
      selectionMode: "single",
      idKey: "id",
      defaultSelectedKeys: ["r2"],
    },
  ],
  hidden: [
    {
      color: "team",
      showLegend: true,
      defaultHiddenSeries: [seriesIdentity("group", "b")],
    },
  ],
  angles: [{ startAngle: -90, endAngle: 90 }],
  inner: [{ innerRadius: 40 }],
  reference: [
    {
      referenceLines: [
        { value: 20, label: "goal" },
        { value: 30, layer: "back", lineType: "dashed" },
      ],
    } as Partial<ChartProps>,
  ],
  negative: [{ metric: "low" }],
  "no-axis": [{ showAxis: false }],
  "no-tooltip": [{ showTooltip: false }],
  shapes: [
    {
      curve: "linear",
      showDots: true,
      fillArea: false,
      lineWidth: 3,
      dotRadius: 5,
      curvedBars: true,
      shapeGradient: false,
      guideBar: false,
    },
  ],
  many: [{}, MANY],
  small: [
    { color: "team", showLegend: true },
    ROWS,
    { width: 140, height: 120 },
  ],
  empty: [{}, []],
  "no-value": [{ metric: "nope" }],
};

const radial = (
  chartType: (typeof RADIAL)[number],
  patch: Partial<ChartProps>,
): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor(chartType).defaults,
    chartType,
    dimension: "month",
    metric: "value",
    showLegend: false,
    showTooltip: true,
    ...patch,
  }) as ChartProps;

describe("ADR-328 HC1 — radial 세 종류 (좌표 + 표식 분리 전후 같음)", () => {
  for (const type of RADIAL)
    for (const [name, [patch, rows = ROWS, size = SIZE]] of Object.entries(
      VARIANTS,
    ))
      it(`${type} · ${name}`, () => {
        const scene = computeChartScene(
          radial(type, patch),
          rows,
          size,
          METRICS,
        );
        expect(hash(scene)).toMatchSnapshot();
        // `layers: []` = 없음.
        expect(
          computeChartScene(
            radial(type, { ...patch, layers: [] }),
            rows,
            size,
            METRICS,
          ),
        ).toEqual(scene);
      });
});

const SERIES_ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 12 },
  { category: "Mon", series: "b", value: 30 },
  { category: "Tue", series: "a", value: 25 },
  { category: "Tue", series: "b", value: 8 },
  { category: "Wed", series: "a", value: 41 },
  { category: "Wed", series: "b", value: 17 },
];

function sample(type: ChartType): [ChartProps, readonly ChartRow[]] {
  const familyId = chartFamilyOf(type);
  // (스냅샷은 이 입력으로 변경 전에 고정했다 — 호출을 바꾸면 전후 대조가 아니게 된다.)
  const descriptor = CHART_DESCRIPTORS.find(
    (d) => d.paletteId === `chart-${type}`,
  )!;
  const initial = createChartInitialProps(descriptor.paletteId as never);
  if (type === "scatter")
    return [
      {
        ...CHART_DEFAULT_PROPS,
        ...initial,
        chartType: type,
        dimension: "x",
        metric: "y",
        color: "series",
        showTooltip: true,
      } as ChartProps,
      SERIES_ROWS.map((row, i) => ({ ...row, x: i * 3 + 1, y: row.value })),
    ];
  if (!familyId)
    return [
      {
        ...CHART_DEFAULT_PROPS,
        ...initial,
        chartType: type,
        dimension: "category",
        metric: "value",
        color: "series",
        showTooltip: true,
      } as ChartProps,
      SERIES_ROWS,
    ];
  const family = getChartFamily(familyId)!;
  return [
    {
      ...CHART_DEFAULT_PROPS,
      ...initial,
      ...family.sampleProps(type),
      chartType: type,
      showTooltip: true,
    } as ChartProps,
    family.sample(type),
  ];
}

describe("ADR-328 HC1 — 44 종류 표본 scene", () => {
  for (const type of CHART_TYPES)
    it(type, () => {
      const [props, rows] = sample(type);
      const scene = computeChartScene(
        props,
        rows,
        { width: 480, height: 320 },
        METRICS,
      );
      expect(scene.empty).toBe(false);
      expect(hash(scene)).toMatchSnapshot();
    });
});
