import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_DESCRIPTORS,
  computeChartScene,
  createChartInitialProps,
  type ChartProps,
  type SeriesChartType,
  type PathMark,
  type RectMark,
} from "@composition/rendering";
import { RechartsChart } from "./RechartsChart";
import { renderChartWindowTrack } from "./windowTrack";
import { compareBoundaries, expectSeriesPaint } from "./chartBoundaryOracle";

let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});
/**
 * 가운데 구멍 30 % — radar 는 `innerRadius` (격자 안쪽 경계), pie · radial 은 호 두께 70 % (`arcWidth` —
 * 사용자 결정 2026-11-30, `innerRadius` 를 읽지 않는다).
 */
const HOLE_30 = {
  innerRadius: 30,
  arcWidth: "custom",
  arcWidthValue: 70,
} as const;
const size = { width: 320, height: 240 };
const rows = [
  { category: "A", value: 10, series: "one" },
  { category: "B", value: 40, series: "one" },
  { category: "C", value: 20, series: "one" },
  { category: "A", value: 30, series: "two" },
  { category: "B", value: 10, series: "two" },
  { category: "C", value: 20, series: "two" },
];
const selector = {
  bar: ".recharts-bar-rectangle path",
  line: ".recharts-line-curve",
  area: ".recharts-area-area",
  pie: ".recharts-pie-sector path",
  radar: ".recharts-radar-polygon path",
  radial:
    "path.recharts-radial-bar-sector, path.recharts-radial-bar-background-sector",
  // ADR-217 — 산점도 점 (custom shape). 이 스위트의 fixture 는 scatter 를 돌리지 않는다 (P5 browser 테스트).
  scatter: "[data-chart-scatter-series]",
} satisfies Record<SeriesChartType, string>;
async function check(patch: Partial<ChartProps>, source = rows) {
  const props = {
    ...CHART_DEFAULT_PROPS,
    color: "series",
    ...patch,
    isAnimationActive: false,
  };
  host = document.createElement("div");
  const palette = Array.from(
    { length: 12 },
    (_, i) => `rgb(${20 + i * 15}, ${30 + i * 10}, ${180 - i * 10})`,
  );
  palette.forEach((paint, i) =>
    host.style.setProperty(`--chart-series-${i + 1}`, paint),
  );
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <RechartsChart
      renderWindowTrack={renderChartWindowTrack}
      props={props}
      rows={source}
      size={size}
      metrics={CHART_DEFAULT_METRICS}
      label="Test chart"
    />,
  );
  const scene = computeChartScene(props, source, size);
  const expected = scene.marks.filter(
    (mark): mark is PathMark | RectMark =>
      (mark.kind === "path" || mark.kind === "rect") &&
      // 원형 바깥 이름표의 선 (2026-11-30) — 조각 선택자 밖 겹 그림이라 조각 대조에서 뺀다 (글자는 아래에서 맞춘다).
      !(mark.kind === "path" && mark.role === "grid") &&
      !(
        mark.kind === "path" &&
        mark.fillSeries !== undefined &&
        !mark.strokeSeries &&
        mark.d.includes(" A ") &&
        props.showDots
      ),
  );
  const wanted = expected.filter(
    (mark) =>
      !(
        props.showDots &&
        mark.kind === "path" &&
        mark.d.includes(" A ") &&
        ["area", "line", "radar"].includes(props.chartType)
      ),
  );
  await vi.waitFor(() =>
    expect(
      host.querySelectorAll(selector[props.chartType as SeriesChartType])
        .length,
    ).toBe(wanted.length),
  );
  const actual = Array.from(
    host.querySelectorAll<SVGPathElement>(
      selector[props.chartType as SeriesChartType],
    ),
  );
  const actualLabels = Array.from(
    host.querySelectorAll<SVGTextElement>("svg text"),
  ).filter((text) => !text.closest("[data-chart-decoration]"));
  expect(actualLabels.length, `value label count ${props.chartType}`).toBe(
    scene.marks.filter((mark) => mark.kind === "text").length,
  );
  const remainingLabels = [
    ...scene.marks.filter((mark) => mark.kind === "text"),
  ];
  for (const text of actualLabels) {
    const at = remainingLabels.findIndex(
      (label) =>
        label.text === text.textContent &&
        Math.abs(label.x - Number(text.getAttribute("x"))) <= 1 &&
        Math.abs(label.y - Number(text.getAttribute("y"))) <= 1,
    );
    expect(
      at,
      JSON.stringify({
        type: props.chartType,
        text: text.outerHTML,
        expected: remainingLabels,
      }),
    ).toBeGreaterThanOrEqual(0);
    remainingLabels.splice(at, 1);
  }
  const remaining = [...wanted];
  const deltas = actual.map((path) => {
    const distances = remaining.map((mark) => compareBoundaries(path, mark));
    const best = Math.min(...distances);
    const [mark] = remaining.splice(distances.indexOf(best), 1);
    expectSeriesPaint(
      path,
      mark,
      (index) => palette[index % palette.length],
      props.chartType,
    );
    return best;
  });
  expect(
    Math.max(0, ...deltas),
    JSON.stringify({ type: props.chartType, patch, deltas }),
  ).toBeLessThanOrEqual(1);
}

describe("ADR-209 실제 runtime adapter의 최종 기하", () => {
  for (const chartType of [
    "bar",
    "line",
    "area",
    "pie",
    "radar",
    "radial",
  ] as const) {
    const cases: Partial<ChartProps>[] = [
      { showAxis: false, gridLine: "none", showLegend: false },
      { showLegend: true, legendPosition: "top" },
      { showLegend: true, legendPosition: "right" },
      { showLegend: true, legendPosition: "left" },
      { colorBy: "category", showValueLabels: true, labelKey: "category" },
      { stackType: "stacked" },
      { stackType: "expand" },
    ];
    for (const [index, patch] of cases.entries())
      it(`${chartType} 옵션 조합 ${index}`, () =>
        check({ chartType, ...patch }));
  }
  for (const gridType of ["polygon", "circle"] as const)
    for (const fillArea of [false, true])
      it(`radar ${gridType} fillArea=${fillArea}`, () =>
        check({
          chartType: "radar",
          gridType,
          fillArea,
          fillGrid: true,
          showSpokes: false,
          gridRings: 3,
          showDots: true,
          innerRadius: 30,
        }));
  for (const [startAngle, endAngle] of [
    [0, 180],
    [90, 270],
    [270, 90],
    [0, 360],
  ])
    it(`radial angles ${startAngle}/${endAngle}`, () =>
      check({
        chartType: "radial",
        startAngle,
        endAngle,
        arcWidth: "custom",
        arcWidthValue: 60,
        showValueLabels: true,
        showTotal: true,
      }));
  for (const descriptor of CHART_DESCRIPTORS) {
    // ADR-217 — 산점도는 점마다 path (Recharts `Scatter` shape) 라 시리즈당 path 1 인 scene 과 1:1 이
    //   아니다 — 점 중심 대조는 `adr217Scatter.browser.test.tsx` 가 한다.
    if (descriptor.chartType === "scatter") continue;
    for (const preset of descriptor.presets)
      it(`${descriptor.chartType} / ${preset.id}`, async () => {
        await check({
          ...createChartInitialProps(descriptor.chartType),
          ...preset.patch,
        });
      });
  }
  for (const chartType of ["line", "area"] as const)
    for (const orientation of ["vertical", "horizontal"] as const)
      for (const curve of ["linear", "monotone", "step"] as const)
        it(`${chartType} ${orientation} ${curve} 경계`, async () =>
          check({ chartType, orientation, curve }));
  for (const chartType of [
    "bar",
    "line",
    "area",
    "pie",
    "radar",
    "radial",
  ] as const)
    for (const orientation of ["vertical", "horizontal"] as const)
      it(`${chartType} ${orientation} 값 레이블`, async () =>
        check(
          { chartType, orientation, showValueLabels: true, ...HOLE_30 },
          rows.map((row, i) => ({ ...row, value: i === 2 ? -12 : row.value })),
        ));
  for (const chartType of [
    "bar",
    "line",
    "area",
    "pie",
    "radar",
    "radial",
  ] as const)
    it(`${chartType} 한 범주`, async () =>
      check(
        { chartType, showValueLabels: true, showTotal: true, ...HOLE_30 },
        rows.filter((row) => row.category === "A"),
      ));
  // 음수 누적 면 — 선 · 점 · 값 글자가 0 에서 먼 경계 (값이 바뀌는 쪽) 에 놓인다. DOM 은 Recharts 가
  //   range 값의 둘째 값에 곡선 · 점 · 글자를 두므로 [0 쪽, 먼 쪽] 순서로 넘긴다.
  it("area 전체 음수 누적 (선 · 점 · 값 레이블)", async () =>
    check(
      {
        chartType: "area",
        stackType: "stacked",
        showValueLabels: true,
        showDots: true,
      },
      rows.map((row) => ({ ...row, value: -row.value })),
    ));
  // 부호가 바뀌는 누적 면 — scene 이 0 을 지나는 자리에 점을 끼우고 부호별로 쌓는다 (monotone 은 촘촘한
  //   꺾은선). DOM 도 같은 윤곽이어야 한다 — 면 · 위 선 path 의 숫자 · 명령을 그대로 대조한다 (두께 0 에
  //   가까운 띠가 생겨 경계 표본 비교 `compareBoundaries` 는 같은 path 에도 흔들린다).
  const CROSS_ROWS = [
    { category: "A", value: 10, series: "one" },
    { category: "B", value: 10, series: "one" },
    { category: "C", value: -6, series: "one" },
    { category: "A", value: 5, series: "two" },
    { category: "B", value: -5, series: "two" },
    { category: "C", value: 0, series: "two" },
  ];
  const pathTokens = (d: string) =>
    (d.match(/[A-Za-z]|-?\d+(?:\.\d+)?/g) ?? []).map((t) =>
      /[A-Za-z]/.test(t) ? t : Math.round(Number(t) * 10) / 10,
    );
  for (const curve of ["linear", "monotone"] as const)
    for (const stackType of ["stacked", "expand"] as const)
      it(`area 부호가 바뀌는 누적 (${curve} · ${stackType}) — DOM path = scene path`, async () => {
        const props = {
          ...CHART_DEFAULT_PROPS,
          color: "series",
          chartType: "area" as const,
          stackType,
          curve,
          showDots: true,
          isAnimationActive: false,
        };
        host = document.createElement("div");
        document.body.append(host);
        root = createRoot(host);
        root.render(
          <RechartsChart
            renderWindowTrack={renderChartWindowTrack}
            props={props}
            rows={CROSS_ROWS}
            size={size}
            metrics={CHART_DEFAULT_METRICS}
            label="Test chart"
          />,
        );
        const scene = computeChartScene(props, CROSS_ROWS, size);
        const areas = scene.marks.filter(
          (mark): mark is PathMark =>
            mark.kind === "path" && mark.fillGradient !== undefined,
        );
        expect(areas).toHaveLength(2);
        await vi.waitFor(() =>
          expect(host.querySelectorAll(".recharts-area-area").length).toBe(2),
        );
        const fills = Array.from(
          host.querySelectorAll(".recharts-area-area"),
        ).map((p) => pathTokens(p.getAttribute("d") ?? ""));
        const lines = Array.from(
          host.querySelectorAll(".recharts-area-curve"),
        ).map((p) => pathTokens(p.getAttribute("d") ?? ""));
        expect(fills).toEqual(areas.map((m) => pathTokens(m.d)));
        expect(lines).toEqual(areas.map((m) => pathTokens(m.strokeD!)));
        // 점은 범주 점에만 (끼운 점에는 없다) — 시리즈 2 × 범주 3. 자리도 scene 과 같다 — 값 0 인 범주
        //   (two 의 C) 는 이웃 부호로 쌓인 면 위 (0 선이 아니다).
        const domDots = Array.from(
          host.querySelectorAll(".recharts-area-dots circle"),
        )
          .map((c) => [
            Math.round(Number(c.getAttribute("cx"))),
            Math.round(Number(c.getAttribute("cy"))),
          ])
          .sort((p, q) => p[0] - q[0] || p[1] - q[1]);
        const sceneDots = scene.marks
          .filter(
            (mark): mark is PathMark =>
              mark.kind === "path" && mark.d.includes(" A "),
          )
          .flatMap((mark) =>
            [...mark.d.matchAll(/M (-?[\d.]+) (-?[\d.]+) A ([\d.]+)/g)].map(
              (m) => [
                Math.round(Number(m[1]) + Number(m[3])),
                Math.round(Number(m[2])),
              ],
            ),
          )
          .sort((p, q) => p[0] - q[0] || p[1] - q[1]);
        expect(domDots).toHaveLength(6);
        expect(domDots).toEqual(sceneDots);
      });
  for (const chartType of ["radar", "radial"] as const)
    it(`${chartType} 전체 음수`, async () =>
      check(
        { chartType, ...HOLE_30 },
        rows.map((row) => ({ ...row, value: -row.value })),
      ));
  for (const chartType of [
    "bar",
    "line",
    "area",
    "pie",
    "radar",
    "radial",
  ] as const)
    it(`${chartType} 음수·결측·중복`, async () =>
      check({ chartType, ...HOLE_30, stackType: "stacked" }, [
        ...rows.filter(
          (row) => !(row.category === "B" && row.series === "two"),
        ),
        { category: "C", value: -32, series: "two" },
        { category: "A", value: 2, series: "one" },
      ]));
});
