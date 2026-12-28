/**
 * ADR-194 Phase 4 G3 — DOM SVG leg ↔ Skia Shape leg 좌표 대칭.
 *
 * **무엇을 재는가**: 같은 props/rows/size 에서 두 consumer 가 낸 좌표가 **문자·숫자 단위로
 * 같은지**. path 는 `d` 문자열 byte 동일, rect 는 x/y/w/h 동일, line 은 양 끝점 동일,
 * text 는 위치·문자열 동일.
 *
 * **왜 이 형태인가**: 스크린샷 비교는 폰트 래스터화 차이 때문에 항상 Δ가 있어 임계값
 * 논쟁이 되고, 그 임계값 아래로 진짜 좌표 오차가 숨는다. 두 leg 이 같은 기하 함수를
 * 쓴다는 것이 본 ADR 의 구조적 주장이므로, 그 주장을 **숫자 동일성** 으로 직접 검증한다.
 * (픽셀 층은 Phase 1 의 CanvasKit 테스트와 ADR-198 visual-parity 게이트가 본다.)
 *
 * 두 leg 이 같은 `computeChartScene` 을 부르므로 "당연히 같다" 로 보일 수 있지만, 이
 * 테스트가 잡는 것은 그 다음 단계다 — **scene → 화면 표현으로 옮기는 과정에서 좌표를
 * 흘리거나 재계산하는 것**. 실제로 두 파일 모두 offset/bbox/순서를 각자 다루므로
 * 여기서 갈릴 수 있다.
 *
 * **측정 조건 (중요)**: shared 는 `@composition/rendering` 를 **dist** 로 해석한다. 그래서 이
 * 테스트는 src 가 아니라 **빌드된 specs** 를 잰다 — production 이 쓰는 것과 같은 산출물이라
 * 옳은 대상이지만, dist 가 stale 하면 이 테스트는 조용히 vacuous 해진다. 실제로 falsify
 * 시도(Skia leg 좌표 +1)를 rebuild 없이 돌렸을 때 28건이 그대로 통과했고, rebuild 후에야
 * 4건이 RED 로 반응했다(2026-09-08). specs 를 고쳤으면 `pnpm -F @composition/rendering build`
 * 를 먼저 돌린다 (cross-check skill §5.0 dist 신선도 게이트와 같은 규율).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  loadChartFamily,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  resolveChartMetrics,
  skiaTextAnchorX,
} from "@composition/rendering";
import type { ChartProps, ChartRow, Shape } from "@composition/rendering";
import { SKIA_PRIMITIVES } from "@composition/rendering/renderers";
import { renderChartScene } from "../chart/svgDecorations";
import { COMPONENT_RULES_TABLE } from "../../catalog/generated/componentRulesTable";

const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
  { category: "Wed", value: 25, series: "B" },
];

const SIZE = { width: 360, height: 260 };
const CHART_RULE = COMPONENT_RULES_TABLE.Chart;

function props(overrides: Partial<ChartProps> = {}): ChartProps {
  return { ...CHART_DEFAULT_PROPS, color: "series", ...overrides };
}

/** Skia leg — `chart_scene` primitive 를 실제 dispatch 계약대로 부른다. */
/** 막대의 채우기 shape — gradient 막대는 path (2026-11-29), 단색 막대는 rect. */
function barFillShape(s: Shape): boolean {
  return (
    s.type === "rect" || (s.type === "path" && s.fillGradient !== undefined)
  );
}

function skiaShapes(chartProps: ChartProps, rows: ChartRow[] = ROWS): Shape[] {
  const draw = SKIA_PRIMITIVES.chart_scene;
  expect(draw, "chart_scene primitive 가 등록돼 있다").toBeTypeOf("function");
  const shapes = draw({
    props: {
      ...chartProps,
      size: "M",
      data: rows,
      _containerWidth: SIZE.width,
      _containerHeight: SIZE.height,
      _chartRule: CHART_RULE.chart,
    },
    size: CHART_RULE.sizes.M as never,
    visual: undefined,
    paint: {
      backgroundColor: "{color.layer-1}",
      color: "{color.neutral}",
      borderColor: "{color.border}",
      backgroundAlpha: 1,
      staticTrackWash: false,
      hasVisibleBoxPaint: true,
      hasOpaqueCatalogBackground: true,
    },
    style: undefined,
  });
  expect(shapes, "chart_scene 은 null 을 반환하지 않는다").not.toBeNull();
  return shapes!;
}

/** DOM leg — 서버 렌더한 SVG 마크업에서 좌표를 뽑는다. */
function domMarkup(chartProps: ChartProps): string {
  const metrics = resolveChartMetrics(CHART_RULE.chart);
  const scene = computeChartScene(chartProps, ROWS, SIZE, metrics);
  // 범례의 가리키는 상자 (`data-chart-legend-hit` — hover 흐리기, 그림 아님) 는 Skia 에 없다 — 비교에서 뺀다.
  return renderToStaticMarkup(<svg>{renderChartScene(scene)}</svg>).replace(
    /<rect data-chart-legend-hit=""[^>]*>(<\/rect>)?/g,
    "",
  );
}

function attr(markup: string, tag: string, name: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*\\b${name}="([^"]*)"`, "g");
  return [...markup.matchAll(re)].map((m) => m[1]);
}

const CASES: Array<[string, ChartProps]> = [
  ["bar / vertical / dodged", props()],
  // 2단계 D2b — 돌린 범주 X 축 글자 (고른 각도는 짧은 글자도 돌린다).
  ["bar / rotated x labels", props({ tickRotation: "60" })],
  // 2단계 D2c — 보조 축 (위 X · 오른쪽 Y — 돌린 글자도 위로).
  [
    "bar / secondary axes + rotated",
    props({ secondaryAxis: "both", tickRotation: "60" }),
  ],
  [
    "bar / horizontal / secondary axes",
    props({ orientation: "horizontal", secondaryAxis: "both" }),
  ],
  // 3단계 D3a — 값 축 범위 · 묶음 사이 px · 값 끝 선 두께 · 자리.
  [
    "bar / value range + group padding + range line",
    props({
      valueMin: -10,
      valueMax: 60,
      groupPadding: 20,
      rangeLines: true,
      rangeLineWidth: 4,
      rangeLinePosition: "bottom",
    }),
  ],
  [
    "bar / horizontal / stacked",
    props({ orientation: "horizontal", stackType: "stacked" }),
  ],
  [
    "line / grid + legend",
    props({ chartType: "line", gridLine: "dashed", showLegend: true }),
  ],
  ["area / vertical", props({ chartType: "area" })],
  [
    "line / monotone + dots",
    props({ chartType: "line", curve: "monotone", showDots: true }),
  ],
  [
    "area / stacked 100% + step",
    props({ chartType: "area", stackType: "expand", curve: "step" }),
  ],
  [
    "bar / mixed + value labels",
    props({ colorBy: "category", showValueLabels: true }),
  ],
  [
    "pie / value labels + legend",
    props({ chartType: "pie", showValueLabels: true, showLegend: true }),
  ],
  [
    "pie / donut + total",
    props({ chartType: "pie", arcWidth: "medium", showTotal: true }),
  ],
  [
    "pie / stacked rings",
    props({
      chartType: "pie",
      stackType: "stacked",
      arcWidth: "custom",
      arcWidthValue: 70,
    }),
  ],
  // 툴팁은 DOM 전용 축이다 (Skia 는 showTooltip=false 로 고정). 이 케이스가
  //   GREEN 이라는 것은 툴팁이 **정적 마크를 건드리지 않는다**는 뜻이다.
  ["bar / tooltip on", props({ showTooltip: true })],
  [
    "pie / legend right",
    props({ chartType: "pie", showLegend: true, legendPosition: "right" }),
  ],
  // ADR-207 극좌표 — 격자가 `PathMark` 로 오는 유일한 자리다 (`AxisScene.grid` 유니온
  //   확장이 두 leg 을 실제로 지나는지 여기서 확인한다).
  [
    "radar / polygon grid",
    props({ chartType: "radar", gridLine: "dashed", gridType: "polygon" }),
  ],
  [
    "radar / circle grid + legend",
    props({
      chartType: "radar",
      gridLine: "dashed",
      gridType: "circle",
      showLegend: true,
    }),
  ],
  ["radial / 단일 시리즈", props({ chartType: "radial", color: "" })],
  [
    "radial / 누적 + 값 레이블",
    props({ chartType: "radial", stackType: "stacked", showValueLabels: true }),
  ],
  // shadcn 대조 후속 #1 — radar 격자·선 제어. 격자 링에 `fillRole` 이 실리는
  //   유일한 자리이고, `fillArea:false` 는 `fillSeries` 자체를 빼는 자리다.
  [
    "radar / lines-only (fillArea off, 스포크 off)",
    props({
      chartType: "radar",
      gridLine: "dashed",
      showSpokes: false,
      fillArea: false,
    }),
  ],
  [
    "radar / 격자 채우기 + 링 1개",
    props({
      chartType: "radar",
      gridLine: "dashed",
      fillGrid: true,
      gridRings: 1,
      gridType: "circle",
    }),
  ],
  // 후속 #5 — 극좌표 각도 범위. 트랙·값 호가 같은 부분 범위만 도는지, 중앙 합계가
  //   두 leg 에 같은 자리로 오는지 (fontScale 1.8 채널 포함).
  [
    "radial / 반원 게이지 + 중앙 합계",
    props({
      chartType: "radial",
      color: "",
      startAngle: 0,
      endAngle: 180,
      arcWidth: "medium",
      showTotal: true,
    }),
  ],
  // 후속 #7 — 레이블 내용 축. 좌표는 그대로고 **글자만** 바뀌는 자리라, text 대칭
  //   검사가 내용까지 보는지 여기서 확인된다.
  [
    "pie / 조각 안 범주명 (label-list)",
    props({ chartType: "pie", showValueLabels: true, labelKey: "category" }),
  ],
  [
    "bar / 막대 위 범주명 (negative 계열)",
    props({ showValueLabels: true, labelKey: "category" }),
  ],
];

describe("ADR-194 G3 — DOM SVG ↔ Skia Shape 좌표 대칭", () => {
  for (const [name, chartProps] of CASES) {
    describe(name, () => {
      it("path `d` 문자열이 byte 동일하다", () => {
        const markup = domMarkup(chartProps);
        const domPaths = attr(markup, "path", "d");
        const skiaPaths = skiaShapes(chartProps)
          .filter(
            (s): s is Extract<Shape, { type: "path" }> => s.type === "path",
          )
          .map((s) => s.d);
        expect(skiaPaths).toEqual(domPaths);
      });

      it("rect 좌표가 동일하다 (컨테이너 box 제외 — DOM 은 CSS 가 그린다)", () => {
        const markup = domMarkup(chartProps);
        const domRects = attr(markup, "rect", "x").map((x, i) => [
          x,
          attr(markup, "rect", "y")[i],
          attr(markup, "rect", "width")[i],
          attr(markup, "rect", "height")[i],
        ]);
        const skiaRects = skiaShapes(chartProps)
          .filter(
            (s): s is Extract<Shape, { type: "rect" }> => s.type === "rect",
          )
          .map((s) => [
            String(s.x),
            String(s.y),
            String(s.width),
            String(s.height),
          ]);
        expect(skiaRects).toEqual(domRects);
      });

      it("line 양 끝점이 동일하다", () => {
        const markup = domMarkup(chartProps);
        const x1 = attr(markup, "line", "x1");
        const domLines = x1.map((v, i) => [
          v,
          attr(markup, "line", "y1")[i],
          attr(markup, "line", "x2")[i],
          attr(markup, "line", "y2")[i],
        ]);
        const skiaLines = skiaShapes(chartProps)
          .filter(
            (s): s is Extract<Shape, { type: "line" }> => s.type === "line",
          )
          .map((s) => [String(s.x1), String(s.y1), String(s.x2), String(s.y2)]);
        expect(skiaLines).toEqual(domLines);
      });

      it("text 앵커 점·문자열이 동일하다 (좌표 raw 비교 금지 — 앵커 의미가 다르다)", () => {
        const markup = domMarkup(chartProps);
        const domX = attr(markup, "text", "x");
        const domY = attr(markup, "text", "y");
        const domContent = [
          ...markup.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g),
        ].map((m) => m[1]);
        const skiaTexts = skiaShapes(chartProps).filter(
          (s): s is Extract<Shape, { type: "text" }> => s.type === "text",
        );
        // Skia 의 x 는 문단 **박스 좌측**, DOM 의 x 는 **앵커 점** 이다. 같은 숫자를 비교하면
        //   중앙 정렬 레이블이 상자 한가운데로 몰리는 결함이 통과한다 (2026-09-08 live 실측).
        //   박스에서 앵커를 되돌려 비교한다.
        expect(
          skiaTexts.map((s) =>
            String(
              skiaTextAnchorX({
                x: s.x,
                align: s.align as "left" | "center" | "right",
                maxWidth: s.maxWidth,
              }),
            ),
          ),
        ).toEqual(domX);
        expect(skiaTexts.map((s) => String(s.y))).toEqual(domY);
        expect(skiaTexts.map((s) => s.text)).toEqual(domContent);
      });

      /**
       * **색 채널 대칭** — 좌표만 비교하면 "같은 자리에 다른 색" 이 통과한다.
       * ADR-207 P5 live 1차가 잡은 radial 트랙 결함이 정확히 그 형태였다 (좌표는
       * 옳고 채우기만 빠짐 — 두꺼운 링 하나가 동심원 둘로 읽혔다). 토큰 표현이 leg
       * 마다 달라(`var(--chart-grid)` vs `{color.border}`) 문자열을 직접 못 대므로
       * **역할로 분류해 개수를 맞춘다**.
       */
      it("축 토큰으로 칠/그은 path 개수가 두 leg 에서 같다", () => {
        const markup = domMarkup(chartProps);
        const domPaths = [...markup.matchAll(/<path\b[^>]*>/g)].map(
          (m) => m[0],
        );
        const domGridFilled = domPaths.filter((p) =>
          /fill="var\(--chart-(grid|axis)/.test(p),
        ).length;
        const domGridStroked = domPaths.filter((p) =>
          /stroke="var\(--chart-(grid|axis)/.test(p),
        ).length;

        const axisTokens = new Set([
          CHART_RULE.chart?.grid,
          CHART_RULE.chart?.axis,
        ]);
        const skiaPaths = skiaShapes(chartProps).filter(
          (s): s is Extract<Shape, { type: "path" }> => s.type === "path",
        );
        const skiaGridFilled = skiaPaths.filter(
          (s) => s.fill !== undefined && axisTokens.has(s.fill as string),
        ).length;
        const skiaGridStroked = skiaPaths.filter(
          (s) => s.stroke !== undefined && axisTokens.has(s.stroke as string),
        ).length;

        expect({ filled: skiaGridFilled, stroked: skiaGridStroked }).toEqual({
          filled: domGridFilled,
          stroked: domGridStroked,
        });
      });

      it("시리즈 팔레트로 칠한 path 개수가 두 leg 에서 같다", () => {
        const markup = domMarkup(chartProps);
        const domPaths = [...markup.matchAll(/<path\b[^>]*>/g)].map(
          (m) => m[0],
        );
        // 면 (gradient 채우기 — 2026-11-29) 은 `fill="url(#…)"` 이고 색은 gradient stop 에 있다 (radar 는 둥근
        //   gradient — 2026-11-30).
        const domSeriesFilled =
          domPaths.filter((p) => /fill="var\(--chart-series-/.test(p)).length +
          [
            ...markup.matchAll(
              /<(linear|radial)Gradient\b[^>]*>.*?<\/(linear|radial)Gradient>/g,
            ),
          ]
            .map((m) => m[0])
            .filter((g) => /stop-color:var\(--chart-series-/.test(g)).length;
        const seriesTokens = new Set(CHART_RULE.chart?.series ?? []);
        const skiaSeriesFilled = skiaShapes(chartProps)
          .filter(
            (s): s is Extract<Shape, { type: "path" }> => s.type === "path",
          )
          .filter(
            (s) => s.fill !== undefined && seriesTokens.has(s.fill as string),
          ).length;
        expect(skiaSeriesFilled).toBe(domSeriesFilled);
      });

      it("면의 gradient · 위 경계선이 두 leg 에서 같다 (두 점 · stop · 선 path)", () => {
        const markup = domMarkup(chartProps);
        // 직선 gradient = 두 점, 둥근 gradient (radar — 2026-11-30) = 중심 · 반지름.
        const gradients = [
          ...markup.matchAll(
            /<(linear|radial)Gradient\b([^>]*)>(.*?)<\/(?:linear|radial)Gradient>/g,
          ),
        ].map((m) => ({
          points: (m[1] === "radial"
            ? ["cx", "cy", "r"]
            : ["x1", "y1", "x2", "y2"]
          ).map((name) =>
            Number(new RegExp(`\\b${name}="([^"]*)"`).exec(m[2])?.[1]),
          ),
          stops: [...m[3].matchAll(/<stop\b[^>]*>/g)].map((stop) => ({
            offset: Number(/offset="([^"]*)"/.exec(stop[0])?.[1]),
            alpha: Number(/stop-opacity:([0-9.]+)/.exec(stop[0])?.[1]),
          })),
        }));
        const skiaPaths = skiaShapes(chartProps).filter(
          (s): s is Extract<Shape, { type: "path" }> => s.type === "path",
        );
        const skiaGradients = skiaPaths
          .filter((s) => s.fillGradient)
          .map((s) => {
            const g = s.fillGradient!;
            return {
              points:
                g.shape === "radial"
                  ? [g.x1, g.y1, Math.hypot(g.x2 - g.x1, g.y2 - g.y1)]
                  : [g.x1, g.y1, g.x2, g.y2],
              stops: g.stops,
            };
          });
        expect(skiaGradients).toEqual(gradients);
        // 막대 (2026-11-29) — 막대마다 같은 gradient · 채우기만 (불투명도는 stop).
        if (chartProps.chartType === "bar") {
          expect(gradients.length).toBeGreaterThan(0);
          for (const shape of skiaPaths.filter((s) => s.fillGradient)) {
            expect(shape.stroke).toBeUndefined();
            expect(shape.fillAlpha).toBe(1);
          }
          return;
        }
        // radar (2026-11-30) — 채우면 시리즈마다 둥근 gradient, 선은 같은 path (Recharts `Radar` shape).
        if (chartProps.chartType === "radar") {
          expect(gradients.length).toBe(
            chartProps.fillArea === false ? 0 : skiaGradients.length,
          );
          return;
        }
        if (chartProps.chartType !== "area") {
          expect(gradients).toHaveLength(0);
          return;
        }
        expect(gradients.length).toBeGreaterThan(0);
        // gradient 를 실은 shape 는 채우기만 (불투명도는 stop 이 준다), 선은 닫히지 않은 path 로 따로.
        for (const shape of skiaPaths.filter((s) => s.fillGradient)) {
          expect(shape.stroke).toBeUndefined();
          expect(shape.fillAlpha).toBe(1);
        }
        const seriesTokens = new Set(CHART_RULE.chart?.series ?? []);
        const skiaLines = skiaPaths
          .filter(
            (s) =>
              s.stroke !== undefined &&
              seriesTokens.has(s.stroke as string) &&
              s.fill === undefined,
          )
          .map((s) => ({ d: s.d, width: s.strokeWidth }));
        const domLines = [...markup.matchAll(/<path\b[^>]*>/g)]
          .map((m) => m[0])
          .filter(
            (p) =>
              /fill="none"/.test(p) && /stroke="var\(--chart-series-/.test(p),
          )
          .map((p) => ({
            d: /\bd="([^"]*)"/.exec(p)?.[1],
            width: Number(/stroke-width="([^"]*)"/.exec(p)?.[1]),
          }));
        expect(skiaLines).toEqual(domLines);
        expect(skiaLines.length).toBe(gradients.length);
        for (const line of skiaLines) {
          expect(line.d).not.toContain("Z");
          expect(line.width).toBe(CHART_RULE.chart?.lineWidth);
        }
      });

      it("마크 개수가 0 이 아니다 (빈 비교로 통과하는 것 차단)", () => {
        const shapes = skiaShapes(chartProps);
        const drawn = shapes.filter(
          (s) => s.type !== "roundRect" && s.type !== "border",
        );
        expect(drawn.length).toBeGreaterThan(0);
      });
    });
  }

  it("Skia leg 만 컨테이너 box 를 그린다 (DOM 은 .react-aria-Chart CSS 가 그린다)", () => {
    const shapes = skiaShapes(props());
    expect(shapes[0]).toMatchObject({ type: "roundRect", id: "chart-bg" });
    expect(shapes[1]).toMatchObject({ type: "border", target: "chart-bg" });
    // DOM SVG 에는 컨테이너 배경이 없다 — 있으면 이중으로 칠해진다.
    expect(domMarkup(props())).not.toContain('id="chart-bg"');
  });

  it("fontScale 은 DOM em 배율과 Skia fontSize 곱이 같은 값이다", () => {
    const chartProps = props({
      chartType: "pie",
      arcWidth: "medium",
      showTotal: true,
    });
    const metrics = resolveChartMetrics(CHART_RULE.chart);
    const scene = computeChartScene(chartProps, ROWS, SIZE, metrics);
    const scaled = scene.marks.filter(
      (m) => m.kind === "text" && m.fontScale !== undefined,
    );
    expect(scaled.length, "배율 텍스트가 실제로 있다").toBeGreaterThan(0);
    const scale = (scaled[0] as { fontScale: number }).fontScale;

    // DOM: 부모 svg 의 font-size 기준 em
    expect(domMarkup(chartProps)).toContain(`font-size="${scale}em"`);
    // Skia: 같은 기준 크기의 곱
    const skiaSizes = skiaShapes(chartProps)
      .filter((s): s is Extract<Shape, { type: "text" }> => s.type === "text")
      .map((s) => s.fontSize);
    expect(skiaSizes).toContain(metrics.fontSize * scale);
    expect(skiaSizes).toContain(metrics.fontSize);
  });

  it("색은 양쪽 다 인덱스로 해소된다 — scene 에 hex 가 없다", () => {
    const skiaFills = skiaShapes(props())
      .filter(barFillShape)
      .map((s) => (s as { fill?: unknown }).fill);
    // Skia 는 TokenRef 를 싣는다 (converter 가 theme 과 함께 푼다).
    for (const fill of skiaFills) {
      expect(String(fill)).toMatch(/^\{color\./);
    }
    // DOM 은 CSS 변수를 싣는다 (같은 rule 이 emit 한 --chart-series-N).
    expect(domMarkup(props())).toContain("var(--chart-series-1");
  });

  it("팔레트 순서가 rule 과 같다 — 시리즈 1·2 = Theme Accent 1·2", () => {
    const skiaFills = skiaShapes(props())
      .filter(barFillShape)
      .map((s) => String((s as { fill?: unknown }).fill));
    expect(new Set(skiaFills)).toEqual(
      new Set(["{color.chart-categorical-1}", "{color.chart-categorical-2}"]),
    );
  });

  it("palette=mono — Skia 는 accent 사다리 토큰, DOM 은 data-palette 로 같은 CSS 블록을 고른다 (ADR-215)", () => {
    const mono = { ...props(), palette: "mono" as const };
    const skiaFills = skiaShapes(mono)
      .filter(barFillShape)
      .map((s) => String((s as { fill?: unknown }).fill));
    expect(new Set(skiaFills)).toEqual(
      new Set(["{color.chart-accent-1}", "{color.chart-accent-2}"]),
    );
    // DOM 은 scene 이 아니라 wrapper 의 `data-palette` 로 블록을 고른다 — scene markup 은 팔레트 무관
    //   (`var(--chart-series-N)` 그대로). wrapper 속성은 chartPalette.browser.test 가 본다.
    expect(domMarkup(mono)).toBe(domMarkup(props()));
  });
});

describe("2단계 D2b — 돌린 범주 X 축 글자 두 leg", () => {
  it("Skia 글자의 `rotate` 가 DOM `transform` 의 각도 · 점과 같다", () => {
    for (const rotation of ["60", "90"] as const) {
      const chartProps = props({ tickRotation: rotation });
      const dom = attr(domMarkup(chartProps), "text", "transform");
      const skia = skiaShapes(chartProps)
        .filter(
          (s): s is Extract<Shape, { type: "text" }> =>
            s.type === "text" && s.rotate !== undefined,
        )
        .map((s) => `rotate(${s.rotate!.angle} ${s.rotate!.x} ${s.rotate!.y})`);
      expect(dom.length).toBe(3);
      expect(skia).toEqual(dom);
    }
  });

  it("돌린 글자의 Skia 문단 상자는 앵커 왼쪽에 글자보다 넓다 — 축 왼쪽 끝 근처 글자가 줄바꿈되지 않는다", () => {
    // 긴 첫 범주 (앵커 x ≈ 60) — 기본 「end」 상자 (폭 = 앵커 x) 는 글자 (≈ 100 px) 보다 좁아 두 줄이 된다.
    const rows: ChartRow[] = [
      { category: "Quarterly revenue", value: 12, series: "A" },
      { category: "Tue", value: 30, series: "A" },
      { category: "Wed", value: 18, series: "A" },
    ];
    const shapes = skiaShapes(props({ tickRotation: "60" }), rows);
    const rotated = shapes.filter(
      (s): s is Extract<Shape, { type: "text" }> =>
        s.type === "text" && s.rotate !== undefined,
    );
    expect(rotated.length).toBe(3);
    for (const s of rotated) {
      expect(s.align).toBe("right");
      expect(s.x + (s.maxWidth ?? 0)).toBeCloseTo(s.rotate!.x, 1);
      expect(s.maxWidth ?? 0).toBeGreaterThan(s.text.length * 11 * 0.55);
    }
  });
});

describe("면을 나눠 칠할 때 (손익 색 · 예측) 두 leg 의 gradient", () => {
  // (예측 주석의 그림은 주석을 단 차트만 받는 묶음이다.)
  beforeAll(async () => {
    await loadChartFamily("look");
  });
  it.each([
    ["signColors", { signColors: true, baseline: 15 }],
    ["forecast", { annotations: [{ type: "forecast" as const, x: "Wed" }] }],
  ])(
    "area + %s — gradient 는 채우기 mark 에만, 색 없는 gradient 는 없다",
    (_n, patch) => {
      const chartProps = props({ chartType: "area", ...patch });
      const markup = domMarkup(chartProps);
      const gradients = [
        ...markup.matchAll(/<linearGradient\b[^>]*>.*?<\/linearGradient>/g),
      ].map((m) => m[0]);
      // 색 없는 stop 은 검정으로 칠해진다 (선만 남긴 mark 에 gradient 가 따라간 경우).
      for (const gradient of gradients)
        expect(gradient).not.toMatch(/stop-color:none/);
      const skiaPaths = skiaShapes(chartProps).filter(
        (s): s is Extract<Shape, { type: "path" }> => s.type === "path",
      );
      const skiaGradients = skiaPaths.filter((s) => s.fillGradient);
      expect(gradients.length).toBeGreaterThan(0);
      expect(skiaGradients.length).toBe(gradients.length);
      // gradient 를 실은 shape 는 색이 있고 불투명도는 stop 이 준다 (두 leg 모두 `fillOpacity` 를 읽지 않는다).
      for (const shape of skiaGradients) {
        expect(shape.fill).toBeDefined();
        expect(shape.fillAlpha).toBe(1);
        expect(shape.stroke).toBeUndefined();
      }
      // DOM 의 채워진 path 수 = gradient 수 (gradient 없는 선 path 는 fill none).
      const domFilled = [...markup.matchAll(/<path\b[^>]*>/g)]
        .map((m) => m[0])
        .filter((path) => /fill="url\(#/.test(path));
      expect(domFilled.length).toBe(gradients.length);
    },
  );
});

describe("ADR-216 — 시간 스케일 두 leg (Skia allowlist · 2단 라벨 · 시간 간격)", () => {
  const TIME_ROWS: ChartRow[] = [1, 2, 3, 4, 5, 7, 8, 9, 10].map((d, i) => ({
    date: `2026-01-${String(d).padStart(2, "0")}`,
    value: [1, 5, 2, 9, 3, 4, 8, 1, 6][i],
  }));
  const timeProps = (extra: Partial<ChartProps> = {}): ChartProps => ({
    ...CHART_DEFAULT_PROPS,
    chartType: "line",
    dimension: "date",
    metric: "value",
    dimensionScale: "time",
    ...extra,
  });
  const skiaTime = (chartProps: ChartProps): Shape[] =>
    SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...chartProps,
        size: "M",
        data: TIME_ROWS,
        _containerWidth: SIZE.width,
        _containerHeight: SIZE.height,
        _chartRule: CHART_RULE.chart,
      },
      size: CHART_RULE.sizes.M as never,
      visual: undefined,
      paint: {
        backgroundColor: "{color.layer-1}",
        color: "{color.neutral}",
        borderColor: "{color.border}",
        backgroundAlpha: 1,
        staticTrackWash: false,
        hasVisibleBoxPaint: true,
        hasOpaqueCatalogBackground: true,
      },
      style: undefined,
    })!;
  const texts = (shapes: Shape[]): string[] =>
    shapes
      .filter((s): s is Extract<Shape, { type: "text" }> => s.type === "text")
      .map((s) => s.text);

  it("Skia chart_scene 이 dimensionScale 을 읽는다 (allowlist) — 2단 라벨 'Jan' 이 나오고 미설정이면 ISO 문자열", () => {
    const metrics = resolveChartMetrics(CHART_RULE.chart);
    const scene = computeChartScene(timeProps(), TIME_ROWS, SIZE, metrics);
    const skia = texts(skiaTime(timeProps()));
    expect(skia).toEqual(scene.axes.flatMap((a) => a.ticks.map((t) => t.text)));
    expect(skia).toContain("Jan");
    const category = texts(
      skiaTime({ ...timeProps(), dimensionScale: undefined }),
    );
    expect(category).not.toContain("Jan");
    expect(category).toContain("2026-01-01");
  });

  it("두 leg path `d` byte 동일 · dimensionLabelFormat 한 줄 · 결측 Jan 6 은 빈 자리", () => {
    for (const p of [
      timeProps(),
      timeProps({ dimensionLabelFormat: "%m/%d" }),
      timeProps({ chartType: "area" }),
    ]) {
      const metrics = resolveChartMetrics(CHART_RULE.chart);
      const scene = computeChartScene(p, TIME_ROWS, SIZE, metrics);
      const skiaD = skiaTime(p)
        .filter((s): s is Extract<Shape, { type: "path" }> => s.type === "path")
        .map((s) => s.d);
      const domD = attr(
        renderToStaticMarkup(<svg>{renderChartScene(scene)}</svg>),
        "path",
        "d",
      );
      expect(skiaD.length).toBeGreaterThan(0);
      expect(skiaD).toEqual(domD);
    }
    const metrics = resolveChartMetrics(CHART_RULE.chart);
    const one = computeChartScene(
      timeProps({ dimensionLabelFormat: "%m/%d" }),
      TIME_ROWS,
      SIZE,
      metrics,
    );
    expect(one.axes[0].ticks.map((t) => t.text)).not.toContain("Jan");
    expect(one.axes[0].ticks[0].text).toBe("01/01");
  });
});

describe("ADR-217 — 기준선 두 leg (line/dash/라벨 좌표 · 토큰 · domain 확장 눈금)", () => {
  const refProps = (extra: Partial<ChartProps> = {}): ChartProps =>
    props({
      referenceLines: [
        { value: 120, label: "Target", lineType: "dashed" },
        { value: 30, layer: "back", lineType: "dotted" },
      ],
      ...extra,
    });
  const skiaLines = (shapes: Shape[]) =>
    shapes.filter(
      (s): s is Extract<Shape, { type: "line" }> =>
        s.type === "line" && s.stroke === "{color.neutral}",
    );

  it.each([
    ["bar / vertical", refProps()],
    ["bar / horizontal", refProps({ orientation: "horizontal" })],
    ["line / vertical", refProps({ chartType: "line" })],
    ["area / stacked", refProps({ chartType: "area", stackType: "stacked" })],
  ])(
    "%s — 기준선 x1/y1/x2/y2 · dash · 라벨 x/y · 눈금 문자열이 두 leg 에서 같다",
    (_name, p) => {
      const metrics = resolveChartMetrics(CHART_RULE.chart);
      const scene = computeChartScene(p, ROWS, SIZE, metrics);
      const refMarks = scene.marks.filter(
        (m) => m.kind === "line" && m.role === "reference",
      );
      expect(refMarks).toHaveLength(2);
      // Skia — reference 토큰 선 2 (dash 는 shape 의 strokeDasharray).
      const skia = skiaLines(skiaShapes(p));
      expect(
        skia.map((s) => [s.x1, s.y1, s.x2, s.y2, s.strokeDasharray ?? null]),
      ).toEqual(
        refMarks.map((m) =>
          m.kind === "line"
            ? [m.x1, m.y1, m.x2, m.y2, m.dash ? [...m.dash] : null]
            : null,
        ),
      );
      // DOM — `<line stroke="var(--chart-reference…)">` 2 + stroke-dasharray.
      const markup = domMarkup(p);
      const domRef = [
        ...markup.matchAll(/<line\b[^>]*stroke="var\(--chart-reference[^>]*>/g),
      ].map((m) => m[0]);
      expect(domRef).toHaveLength(2);
      const num = (tag: string, name: string) =>
        attr(tag, "line", name).map(Number);
      expect(
        domRef.map((t) => [
          num(t, "x1")[0],
          num(t, "y1")[0],
          num(t, "x2")[0],
          num(t, "y2")[0],
        ]),
      ).toEqual(skia.map((s) => [s.x1, s.y1, s.x2, s.y2]));
      expect(
        domRef.map((t) => attr(t, "line", "stroke-dasharray")[0] ?? null),
      ).toEqual(
        skia.map((s) =>
          s.strokeDasharray ? s.strokeDasharray.join(" ") : null,
        ),
      );
      // 라벨 — Skia text (reference 토큰) 와 DOM text (--chart-reference fill) 의 x/y.
      const label = scene.marks.find(
        (m) => m.kind === "text" && m.role === "reference",
      );
      expect(label).toBeDefined();
      const skiaLabel = skiaShapes(p).find(
        (s): s is Extract<Shape, { type: "text" }> =>
          s.type === "text" && s.text === "Target",
      )!;
      expect(skiaLabel.fill).toBe("{color.neutral}");
      const domLabel = [...markup.matchAll(/<text\b[^>]*>Target<\/text>/g)].map(
        (m) => m[0],
      )[0];
      expect(domLabel).toContain("var(--chart-reference");
      expect(Number(attr(domLabel, "text", "y")[0])).toBe(skiaLabel.y);
      // domain 이 120 까지 넓어진 눈금 — 두 leg 같은 문자열, 그리고 기준선 없는 문서보다 큰 최댓값.
      const ticks = scene.axes.flatMap((a) => a.ticks.map((t) => t.text));
      expect(ticks).toContain("120");
      const skiaTexts = skiaShapes(p)
        .filter((s) => s.type === "text")
        .map((s) => (s as { text: string }).text);
      for (const t of ticks) expect(skiaTexts).toContain(t);
    },
  );
});

describe("ADR-217 — 산점도 두 leg (Skia allowlist · 점 path d · 불투명 · 숫자/시간 x 눈금)", () => {
  const SCATTER_ROWS: ChartRow[] = [
    { x: 1, y: 10, series: "a" },
    { x: 1, y: 30, series: "a" },
    { x: 2, y: 20, series: "a" },
    { x: 4, y: 40, series: "a" },
    { x: 4, y: 40, series: "a" },
    { x: 3, y: 15, series: "b" },
  ];
  const scatterProps = (extra: Partial<ChartProps> = {}): ChartProps => ({
    ...CHART_DEFAULT_PROPS,
    chartType: "scatter",
    dimension: "x",
    metric: "y",
    color: "series",
    showLegend: false,
    ...extra,
  });
  const skiaScatter = (chartProps: ChartProps, rows: ChartRow[]): Shape[] =>
    SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...chartProps,
        size: "M",
        data: rows,
        _containerWidth: SIZE.width,
        _containerHeight: SIZE.height,
        _chartRule: CHART_RULE.chart,
      },
      size: CHART_RULE.sizes.M as never,
      visual: undefined,
      paint: {
        backgroundColor: "{color.layer-1}",
        color: "{color.neutral}",
        borderColor: "{color.border}",
        backgroundAlpha: 1,
        staticTrackWash: false,
        hasVisibleBoxPaint: true,
        hasOpaqueCatalogBackground: true,
      },
      style: undefined,
    })!;

  it.each([
    ["linear x", scatterProps(), SCATTER_ROWS],
    [
      "time x",
      scatterProps({ dimensionScale: "time" }),
      [
        { x: "2026-01-01", y: 1, series: "a" },
        { x: "2026-01-03", y: 2, series: "a" },
        { x: "2026-01-01", y: 3, series: "b" },
        { x: "2026-02-10", y: 4, series: "a" },
      ] as ChartRow[],
    ],
  ])(
    "%s — 점 path d 두 leg byte 동일 · Skia fillAlpha 1 · 눈금 문자열 동일",
    (_name, p, rows) => {
      const metrics = resolveChartMetrics(CHART_RULE.chart);
      const scene = computeChartScene(p, rows, SIZE, metrics);
      const skia = skiaScatter(p, rows);
      const skiaPaths = skia.filter(
        (s): s is Extract<Shape, { type: "path" }> => s.type === "path",
      );
      expect(skiaPaths.length).toBe(2); // 시리즈 2 → 점 path 2
      for (const s of skiaPaths) expect(s.fillAlpha).toBe(1);
      const domD = attr(
        renderToStaticMarkup(<svg>{renderChartScene(scene)}</svg>),
        "path",
        "d",
      );
      expect(skiaPaths.map((s) => s.d)).toEqual(domD);
      const domMarkup = renderToStaticMarkup(
        <svg>{renderChartScene(scene)}</svg>,
      );
      expect(attr(domMarkup, "path", "fill-opacity")).toEqual(["1", "1"]);
      const sceneTicks = scene.axes.flatMap((a) => a.ticks.map((t) => t.text));
      const skiaTexts = skia
        .filter((s) => s.type === "text")
        .map((s) => (s as { text: string }).text);
      expect(skiaTexts).toEqual(sceneTicks);
    },
  );
});
