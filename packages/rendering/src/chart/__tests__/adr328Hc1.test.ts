/**
 * ADR-328 HC1 — 레이어가 없으면 scene 이 그대로다. 변경 전 (HEAD `c29898487`) 의 scene 을 내용 해시로 고정했다
 * (`__snapshots__` — Phase 1 이 radial 세 종류를 좌표 + 표식 함수로 나누기 전에 만들었다):
 * - radial 세 종류 × 옵션 행렬 (범례 자리 · 선택 · 숨김 · 각도 범위 · 안 반지름 · 기준선 · 시리즈 · 묶은 범주 · 좁은 상자).
 * - 54 종류의 표본 scene.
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
  // `tickDensity` 는 새 차트만 싣는 키 (ADR-352) — 빼면 기존 문서의 scene 이고 스냅샷 · 전후 대조가 그대로다. 새
  //   차트의 눈금은 `adr352TickDensity` 가 본다.
  const { tickDensity: _newChartOnly, ...created } = createChartInitialProps(
    descriptor.paletteId as never,
  );
  // (ADR-352 Phase 7 — 미터의 이름 · 값, 마리메코 칸의 백분율, 달력의 범위 범례도 새 차트만 켠다.)
  const initial = {
    ...created,
    ...(type === "meter" || type === "marimekko"
      ? { showValueLabels: false }
      : {}),
    ...(type === "calendar"
      ? { showLegend: false, legendLabels: undefined }
      : {}),
  };
  if (type === "scatter")
    return [
      {
        ...CHART_DEFAULT_PROPS,
        ...initial,
        chartType: type,
        dimension: "x",
        metric: "y",
        // 이 대조의 행은 숫자 x 다 — 새 Scatter 의 표본이 날짜가 되며 실린 시간 스케일은 여기서 뺀다.
        dimensionScale: undefined,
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

// ADR-352 Phase 0R — 선 · 면의 범주 대상에 `points` (DOM 이 그리는 활성점 자리 — scene mark 가 아니다) 가 더해졌다.
//   그 필드를 뺀 scene 은 더하기 전 해시 그대로다 (표식 · 축 · 범례 · 대상의 나머지는 바뀌지 않았다).
//   area 는 대조하지 않는다 — 채움 명암이 rule 값으로 바뀌었다 (ADR-352, 사용자 결정 2026-12-25: 값 쪽 끝 0.3 →
//   바닥선 0. 그전 해시 `8b1d626b36a2b094` 는 reaviz 명암 0.3 → 1 의 것). 기하 · 선 · 점 자리는 아래 검사가 본다.
const BEFORE_ACTIVE_POINTS: Partial<Record<ChartType, string>> = {
  line: "d39766a062b8170d",
};
const ACTIVE_POINT_TYPES: ReadonlySet<ChartType> = new Set(["line", "area"]);
// ADR-352 Phase 1-C — 새 line · area 는 양끝 흐림으로 시작한다 (`initial` 의 `edgeFade: "both"`): 계열 path 에 `fade`
//   가 더해졌다. 그 필드도 뺀 scene 이 더하기 전 해시 그대로다 (기하 · 칠 · 순서는 바뀌지 않았다).
const withoutActivePoints = (scene: ChartScene): ChartScene => ({
  ...scene,
  marks: scene.marks.map((mark) => {
    if (mark.kind !== "path" || !mark.fade) return mark;
    const { fade: _fade, ...rest } = mark;
    return rest;
  }),
  ...(scene.targets
    ? {
        targets: scene.targets.map(({ points: _points, ...target }) => target),
      }
    : {}),
});

// ADR-352 Phase 1-C — 새 line · area · bar · pie · scatter 는 가리킴 강조로 시작한다 (`initial` 의 `hoverStyle:
//   "spotlight"`). scene 에 더해지는 것은 DOM 전용 값뿐이다 — 선 · 면의 `hoverLines` (가리킨 구간을 다시 긋는 계열 선),
//   흐릴 표식의 자리 `hoverDim`, 막대 · 산점도 대상의 `points` (값 끝 점 · 가리킨 점의 자리). 그 셋을 뺀 scene 은 더하기
//   전 해시 그대로다 (표식 · 축 · 범례는 바뀌지 않았다 — Canvas 불변). scatter 의 해시는 격자 끝 흐림을 넣기 전의 것이다.
const BEFORE_SPOTLIGHT: Partial<Record<ChartType, string>> = {
  line: "bbde3544c8610dd0",
  area: "7d83d6ddeda23d8d",
  bar: "57be6e3bfbd013b6",
  // (2026-12-26: 시간 눈금의 달 이름을 첫 눈금 · 달이 바뀐 눈금에 적고 끝 글자를 상자 안으로 밀었다 — 그 둘을 되돌리면
  //   옛 해시 `430da2a9f87c2e36` 그대로.)
  scatter: "953a9c56db5f63dd",
};
const POINT_TARGET_TYPES: ReadonlySet<ChartType> = new Set([
  "bar",
  "scatter",
  "ecdf",
  "density2d",
]);
const withoutSpotlight = (scene: ChartScene, type: ChartType): ChartScene => {
  const { hoverLines: _lines, hoverDim: _dim, ...rest } = scene;
  return POINT_TARGET_TYPES.has(type) && rest.targets
    ? {
        ...rest,
        targets: rest.targets.map(({ points: _points, ...target }) => target),
      }
    : rest;
};

// ADR-352 Phase 1-C — 새 line · area · bar · scatter 는 격자 끝 흐림으로 시작한다 (`initial` 의 `gridFade: true`): 가로
//   격자선에 `fade` 가 더해졌다. 그 필드를 뺀 scene 은 더하기 전 해시 그대로다 (격자선의 자리 · 파선 · 순서는 바뀌지
//   않았다) — 네 종류 모두 위의 해시 대조 (`BEFORE_SPOTLIGHT`) 에 같이 물린다.
const GRID_FADE_TYPES: ReadonlySet<ChartType> = new Set([
  "line",
  "area",
  "bar",
  "scatter",
  // ADR-352 Phase 6 — 처음부터 켜져 있다.
  "ecdf",
  "hexbin",
  "density2d",
  "vectorField",
]);
const withoutGridFade = (scene: ChartScene): ChartScene => ({
  ...scene,
  axes: scene.axes.map((axis) => ({
    ...axis,
    grid: axis.grid.map((mark) => {
      if (mark.kind !== "line" || !mark.fade) return mark;
      const { fade: _fade, ...rest } = mark;
      return rest;
    }),
  })),
});

// ADR-352 — 가로 격자선을 그리는 family 도 새 차트는 `gridFade` 로 시작한다. `fade` 를 빼면 넣기 전 해시 그대로다.
const BEFORE_GRID_FADE: Partial<Record<ChartType, string>> = {
  pareto: "6d4250bd5c8a1ebb",
  waterfall: "2351230db71ac713",
  marimekko: "c55208125fc27b29",
  histogram: "972888b21cf2fcd2",
  // (2026-12-26: 상자 왼쪽에서 잘리던 첫 날짜 라벨을 안으로 밀어 범주 라벨만 달라졌다 — 밀기를 끄면 옛 해시 그대로.)
  candlestick: "3309164efb72a644",
};

// ADR-352 — 누적 막대의 값 끝 선이 평평한 끝 (`strokeCap: "butt"`) 을 싣는다. 그 필드를 빼면 그 밖은 그대로다.
const withoutStrokeCap = (scene: ChartScene): ChartScene => ({
  ...scene,
  marks: scene.marks.map((mark) => {
    if (mark.kind !== "path" || !mark.strokeCap) return mark;
    const { strokeCap: _cap, ...rest } = mark;
    return rest;
  }),
});

// ADR-352 Phase 6 — 지도에 나라 경계선 · 표식 테두리 (`on-fill`) 가 생겼고 새 지도는 표식 이름을 적는다. 둘을 빼면 넣기 전
//   해시 그대로다 (경계 데이터를 다시 묶었어도 자리는 같다).
const BEFORE_BORDER = "ffed628d71c78740";
const withoutBorder = (scene: ChartScene): ChartScene => ({
  ...scene,
  marks: scene.marks.flatMap((mark) => {
    if (mark.kind === "text") return [];
    if (mark.kind !== "path" || mark.strokePaint !== "on-fill") return [mark];
    const { strokePaint: _paint, strokeWidth: _width, ...rest } = mark;
    return [rest];
  }),
});

describe("ADR-328 HC1 — 54 종류 표본 scene", () => {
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
      if (type === "map")
        expect(hash(withoutBorder(scene))).toBe(BEFORE_BORDER);
      const faded = scene.axes.some((axis) =>
        axis.grid.some((mark) => mark.kind === "line" && mark.fade),
      );
      const beforeFade = BEFORE_GRID_FADE[type];
      expect(faded).toBe(GRID_FADE_TYPES.has(type) || beforeFade !== undefined);
      if (beforeFade)
        expect(hash(withoutStrokeCap(withoutGridFade(scene)))).toBe(beforeFade);
      const before = BEFORE_ACTIVE_POINTS[type];
      if (ACTIVE_POINT_TYPES.has(type)) {
        expect(scene.targets?.some((t) => t.points)).toBe(true);
        expect(
          scene.marks.some((mark) => mark.kind === "path" && mark.fade),
        ).toBe(true);
        expect(scene.hoverLines?.length).toBeGreaterThan(0);
        if (before)
          expect(
            hash(
              withoutActivePoints(
                withoutSpotlight(withoutGridFade(scene), type),
              ),
            ),
          ).toBe(before);
      } else if (POINT_TARGET_TYPES.has(type))
        // (막대의 점은 가리킴 강조의 값 끝 점, 산점도의 점은 가리킨 점의 표식 자리뿐이다.)
        expect(scene.targets?.every((t) => t.points)).toBe(true);
      else expect(scene.targets?.some((t) => t.points) ?? false).toBe(false);
      const unlit = BEFORE_SPOTLIGHT[type];
      if (unlit)
        expect(hash(withoutSpotlight(withoutGridFade(scene), type))).toBe(
          unlit,
        );
      else expect(scene.hoverLines).toBeUndefined();
      if (!ACTIVE_POINT_TYPES.has(type))
        expect(scene.hoverLines).toBeUndefined();
    });
});
