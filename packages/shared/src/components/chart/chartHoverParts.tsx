/**
 * 가리킴 강조 (`hoverStyle` · 늘 강조하는 종류) 의 그림 — 안내선 · 다시 긋는 선 · 범주 배지 · 흐림 규칙. 강조를 켠 차트만 받는 chunk
 * (`chartHoverLazy.tsx`). 두 DOM host 가 같은 부품을 쓴다.
 */
import {
  Fragment,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import {
  CHART_PILL_MAX_ROWS,
  chartPillColumns,
  chartPillRows,
} from "@composition/rendering";
import type {
  ChartPaintRole,
  ChartSpotlight,
  PathMark,
} from "@composition/rendering";
import {
  ChartActiveCategory,
  chartBarMark,
  chartPointBlurId,
} from "./chartInteraction";
import {
  CHART_FOCUS_FADE_MS,
  CHART_LEGEND_FADE_MS,
  paintVar,
  renderMark,
  seriesVar,
} from "./svgDecorations";

/**
 * ADR-352 Phase 1-C — 가리킴 강조의 안내선: 가리킨 범주를 지나는 1px 실선이 그림 영역의 양 끝에서 흐려진다 (rule
 * `chart.spotlight.guideFade` — 참조 0 / 10 / 90 / 100 %). 색은 축 색. 두 DOM host 가 같은 층으로 그린다.
 */
export function ChartSpotlightGuide({
  id,
  at,
  plot,
  horizontal,
  fade,
  width = 1,
  point = false,
  paint,
}: {
  /** 선 색 역할 (봉의 방향) — 없으면 축 색. */
  paint?: ChartPaintRole;
  /** gradient 의 id — 차트마다 고유해야 한다. */
  id: string;
  /** 가리킨 범주의 진행축 자리 px. */
  at: number;
  plot: { x: number; y: number; w: number; h: number };
  /** 범주가 세로로 놓인 차트 — 안내선이 가로로 눕는다. */
  horizontal: boolean;
  fade: number;
  /** 두께 px (`guideWidth`). */
  width?: number;
  /** 바닥선에서 가리킨 점까지 (`guideLine: point`) — `plot` 은 그 구간이고, 점 쪽 끝은 또렷하고 바닥 쪽으로 풀린다. */
  point?: boolean;
}) {
  const edge = Math.min(0.5, Math.max(0, fade)) * 100;
  const end = edge > 0 ? 0 : 1;
  return (
    <g data-chart-spotlight-guide="">
      <linearGradient
        id={id}
        gradientUnits="objectBoundingBox"
        x1="0"
        y1="0"
        x2={horizontal ? "1" : "0"}
        y2={horizontal ? "0" : "1"}
      >
        {(point
          ? [
              [0, horizontal ? 0 : 1],
              [100, horizontal ? 1 : 0],
            ]
          : [
              [0, end],
              [edge, 1],
              [100 - edge, 1],
              [100, end],
            ]
        ).map(([offset, opacity], i) => (
          <stop
            key={i}
            offset={`${offset}%`}
            style={{
              stopColor: paint
                ? paintVar(paint)
                : "var(--chart-axis, currentColor)",
              stopOpacity: opacity,
            }}
          />
        ))}
      </linearGradient>
      {horizontal ? (
        <rect
          x={plot.x}
          y={at - width / 2}
          width={plot.w}
          height={width}
          fill={`url(#${id})`}
        />
      ) : (
        <rect
          x={at - width / 2}
          y={plot.y}
          width={width}
          height={plot.h}
          fill={`url(#${id})`}
        />
      )}
    </g>
  );
}

/**
 * ADR-352 Phase 1-C — 가리킴 강조의 선 · 면: 흐려진 계열 선 위에, 가리킨 범주의 앞 · 뒤 관측 사이만 같은 선을 다시 긋는다
 * (`clip` — 그 구간의 상자). 새 선을 만들지 않고 그린 선 표식 (`ChartScene.hoverLines` — 나눠 칠한 조각이면 파선 ·
 * neutral · 자르기 상자 그대로) 을 자른다 — 결측으로 끊긴 자리는 끊긴 그대로다. 끝 흐림 mask 는 걸지 않는다 (가리킨
 * 구간은 양끝에서도 선명하다). 두 DOM host 가 같은 층으로 그린다.
 */
export function ChartSpotlightLines({
  id,
  lines,
  clip,
}: {
  /** clipPath 의 id — 차트마다 고유해야 한다. */
  id: string;
  lines: readonly PathMark[];
  clip: { x: number; y: number; w: number; h: number };
}) {
  return (
    <g data-chart-spotlight-lines="">
      <clipPath id={id}>
        <rect x={clip.x} y={clip.y} width={clip.w} height={clip.h} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        {lines.map((line, i) => (
          <g
            key={i}
            data-chart-spotlight-line={line.strokeSeries ?? line.strokePaint}
          >
            {renderMark(line, `spotlight-line-${i}`)}
          </g>
        ))}
      </g>
    </g>
  );
}

/**
 * 포인터 밑의 모양이 속한 계열만 남긴다 (`hoverStyle: spotlight` — 참조 `radar-default` · `stream-default`). 대상은 범주 (축 ·
 * 날짜) 단위라 어느 계열인지는 포인터 밑의 모양이 정한다. 키보드로는 고를 계열 (`active`) 이고, 고를 것이 없는 차트는 모든 계열이
 * 그대로 보이고 안내선이 자리를 알린다.
 */
export function ChartShapeFocus({
  scope,
  keys: all,
  active,
  opacity,
  center,
  solid = false,
  look,
}: {
  /** rule `chart.spotlight`. */
  look: ChartSpotlight;
  /** 그림 상자의 `data-chart-echo` — 규칙이 다른 차트에 닿지 않게 모든 선택자 앞에 붙는다. */
  scope: string;
  keys: readonly number[];
  /** 키보드로 가리킨 계열의 색 번호. */
  active?: number | undefined;
  /** 나머지의 불투명도 (`CHART_EMPHASIS`). */
  opacity: number;
  /** radar — 가리킨 도형을 이 점 기준으로 키우고 선을 굵게 한다. */
  center?: { x: number; y: number };
  /** 균일 채움 — 가리킨 도형의 채움을 진하게 한다. */
  solid?: boolean;
}) {
  const at = `[data-chart-echo="${scope}"]`;
  const keys = active === undefined ? all : [active];
  const over = (k: number) =>
    active === undefined ? `${at} svg:has(.chart-key-${k}:hover)` : `${at} svg`;
  const rules = keys.map(
    (k) =>
      `${over(k)} .chart-key:not(.chart-key-${k}):not(.chart-key *){opacity:${opacity}}`,
  );
  rules.push(
    `@media (prefers-reduced-motion:no-preference){${at} .chart-key{transition:opacity ${CHART_FOCUS_FADE_MS}ms ease-in-out}}`,
  );
  if (center) {
    // (Recharts 의 점은 자기가 색 번호를 단다 — 묶음 안이 아니다.)
    const parts = (key: string) =>
      `:is(${key} path,${key} circle,circle${key})`;
    const shape = `${at} ${parts(".chart-key")}`;
    rules.push(
      `${shape}{transform-origin:${center.x}px ${center.y}px}@media (prefers-reduced-motion:no-preference){${shape}{transition:transform ${CHART_LEGEND_FADE_MS}ms ease-out}}`,
      ...keys.map((k) => {
        const own = `${over(k)} .chart-key-${k}`;
        // (도형은 gradient 칠이거나 선뿐이다 — 꼭짓점 점은 단색이다.)
        return `${over(k)} ${parts(`.chart-key-${k}`)}{transform:scale(${look.shapeScale})}${own} path:is([fill^="url"],[fill="none"]){stroke-width:${look.shapeStroke}px;filter:drop-shadow(0 0 ${look.shapeGlow}px ${seriesVar(k)})}${solid ? `${own} path[fill^="url"]{fill:${seriesVar(k)};fill-opacity:${look.shapeFill}}` : ""}`;
      }),
    );
  }
  return <style data-chart-shape-focus="">{rules.join("")}</style>;
}

/** 가리킨 칸이 커진다 (`hoverStyle: grow` — calendar · heatmap). 동작 줄이기에서는 바로 바뀐다. */
export function ChartCellGrow({
  scope,
  look,
}: {
  scope: string;
  look: ChartSpotlight;
}) {
  const at = `[data-chart-echo="${scope}"] [data-chart-family]`;
  return (
    <style data-chart-cell-grow="">
      {`${at} path{transform-box:fill-box;transform-origin:center}${at} [data-chart-hot]{transform:scale(${look.cellScale})}@media (prefers-reduced-motion:no-preference){${at} path{transition:transform ${CHART_LEGEND_FADE_MS}ms ease-out}}`}
    </style>
  );
}

/**
 * radial 의 가리킴 강조 (참조 `ring-default`) — 가리킨 고리는 바탕 고리와 같이 1.03 배, 나머지 고리는 바탕까지 흐린다. 값 층의
 * 자식은 고리 순서 그대로고 (빈 고리도 묶음은 있다), 바탕은 다른 층이라 고리 번호를 단다 (`ringTrack`).
 */
export function RingFocus({
  scope,
  active,
  opacity,
  center,
  look,
}: {
  /** rule `chart.spotlight`. */
  look: ChartSpotlight;
  scope: string;
  active: number | null;
  opacity: number;
  center: { cx: number; cy: number } | undefined;
}) {
  const at = `[data-chart-echo="${scope}"] `;
  const rings = `${at}:is(.chart-ring-track,.recharts-radial-bar-sectors>*)`;
  const n = active ?? 0;
  const own = `:is(.chart-ring-${n},.recharts-radial-bar-sectors>:nth-child(${n + 1}))`;
  return (
    <style data-chart-ring-focus="">
      {`@media (prefers-reduced-motion:no-preference){${rings}{transition:opacity ${CHART_FOCUS_FADE_MS}ms,transform ${CHART_FOCUS_FADE_MS}ms}}${
        active === null || !center
          ? ""
          : `${rings}:not(${own}){opacity:${opacity}}${at}${own}{transform-origin:${center.cx}px ${center.cy}px;transform:scale(${look.ringScale})}`
      }`}
    </style>
  );
}

/**
 * ADR-352 Phase 1-C — 가리킴 강조 (`hoverStyle: spotlight`) 의 흐림 규칙. 가리킨 범주를 구독하는 이 컴포넌트 하나가 규칙을
 * 낸다 (`ChartActiveBars` 와 같은 방식 — 큰 Recharts 트리를 다시 만들지 않는다): 가리킨 것이 있으면 선 · 면은 통째로,
 * 막대는 가리킨 범주 밖의 것만 흐려진다. 가리킨 구간의 선은 위 층이 다시 긋는다 (`ChartSpotlightLines`). 규칙의 범위는
 * 그림 상자의 `data-chart-spotlight` (차트 고유 id) 안이다. 전환은 동작 줄이기에서 생략한다.
 */
export function ChartSpotlightRules({
  scope,
  spotlight,
}: {
  /** 이 차트의 고유 id — 그림 상자의 `data-chart-spotlight` · 막대의 `chartBarMark` 와 같은 값. */
  scope: string;
  spotlight: ChartSpotlight;
}) {
  const ci = useContext(ChartActiveCategory);
  const box = `[data-chart-spotlight="${scope}"]`;
  const line = `${box} .recharts-line-curve,${box} [data-chart-series-decor="line"]`;
  const area = `${box} .recharts-area-curve,${box} .recharts-area-area,${box} [data-chart-series-decor="area"]`;
  const bar = `${box} .recharts-bar-rectangle`;
  // 산점도의 점 (계열마다 path 하나) — 가리킨 대상이 있으면 (그림 상자의 `data-chart-pointing` — 날짜 묶음 · 점 하나 모두)
  //   통째로 옅게 흐려진다. 가리킨 점은 위 층 (`ChartActivePoints` 의 표식) 이 다시 그린다. 가리킨 범주를 읽지 않으므로
  //   가리킬 때마다 이 규칙을 다시 쓰지 않는다.
  const point = "[data-chart-scatter-series]";
  return (
    <style data-chart-spotlight-rules="">
      {[
        `@media (prefers-reduced-motion:no-preference){${line},${area},${bar},${box} ${point}{transition:opacity ${spotlight.duration}ms}}`,
        `${box}[data-chart-pointing] ${point}{opacity:${spotlight.point};filter:url(#${chartPointBlurId(scope)})}`,
        ...(typeof ci === "number"
          ? [
              `${line}{opacity:${spotlight.line}}`,
              `${area}{opacity:${spotlight.area}}`,
              `${bar}:not(:has([data-chart-bar="${chartBarMark(scope, ci)}"])){opacity:${spotlight.bar}}`,
            ]
          : []),
      ].join("")}
    </style>
  );
}

/**
 * 가리킴 강조에서 산점도의 나머지 점을 흐리는 filter (rule `chart.spotlight.pointBlur` — CSS `blur()` 와 같은 표준편차).
 * CSS `filter: blur()` 가 아니라 SVG filter 인 이유: WebKit 은 SVG 안쪽 요소의 CSS filter 함수를 그리지 않는다. 영역은
 * 그림 전체 — 기본 영역 (표식 상자 + 10 %) 은 점이 하나뿐인 계열의 번짐을 자른다.
 */
export function ChartPointBlurFilter({
  id,
  blur,
  region,
}: {
  id: string;
  blur: number;
  region: { x: number; y: number; w: number; h: number };
}) {
  return (
    <filter
      id={id}
      filterUnits="userSpaceOnUse"
      x={region.x}
      y={region.y}
      width={region.w}
      height={region.h}
    >
      <feGaussianBlur stdDeviation={blur} />
    </filter>
  );
}

/**
 * 배지의 한 줄 (칸의 창) 높이 — 배지 높이에서 위아래 여백을 뺀 값 (참조 32 − 4 × 2). 변수가 없는 문서 (배지 키를 싣지
 * 않은 rule) 에서는 글자 한 줄이다 — 식이 무효가 되면 칸이 쌓인 값을 모두 드러낸다.
 */
const PILL_ROW =
  "calc(var(--chart-pill-height, 1lh) - 2 * var(--chart-pill-padding-y, 0px))";

/**
 * ADR-352 Phase 1-C — 가리킴 강조의 범주 배지: 가리킨 범주의 이름을 범주 축의 눈금 글자 자리에 띄운다 (참조의 날짜
 * 배지 — 사용자 결정 2026-12-25 「오버시 하단의 axis 는 shadcn 과 같게」). 표면은 rule 의 `--chart-pill-*`.
 *
 * - 세로: 눈금 글자 줄의 가운데 (`center`) 에 배지의 가운데를 둔다 — 배지가 가린 글자를 그 자리에서 대신한다. 글자 줄이
 *   없으면 (`center` null) `top` 에 위 끝을 둔다. 어느 쪽이든 그림 상자 안에 남긴다 — 축과 범례를 끈 차트는 그림
 *   영역이 상자 바닥까지라 그 아래 자리가 없다 (독립 확인 2026-12-25).
 * - 가로: 가리킨 자리가 가운데, 그림 상자 밖으로 나가지 않게 맞춘다 (상자보다 긴 이름은 상자 폭에서 줄인다). 배지가
 *   가린 눈금 글자만 숨겼다가 되돌린다.
 * - 이름: 조각마다 한 칸 (`chartPillColumns`), 칸에는 그 자리의 값이 한 번씩 쌓여 있고 가리킨 범주의 줄로 굴러 간다
 *   (전환은 강조와 같은 시간 · 동작 줄이기에서는 바로). 칸의 폭은 가장 넓은 값이라 굴러도 배지의 폭이 그대로다.
 *
 * 범주가 가로로 놓인 차트만 — 가로 방향 차트는 내지 않는다. 화면 낭독은 툴팁 (`role="status"`) 이 맡는다 — 배지는
 * 장식이다.
 */
export function ChartSpotlightPill({
  at,
  center,
  top,
  text,
  titles,
  width,
  height,
  duration,
  weight,
}: {
  /** 가리킨 범주의 가로 자리 px (그림 상자 기준). */
  at: number;
  /** 배지의 세로 가운데 px — 눈금 글자 줄의 가운데 (`chartPillCenter`). 없으면 null. */
  center: number | null;
  /** 눈금 글자 줄이 없을 때 배지의 위 끝 px. */
  top: number;
  text: string;
  /** 범주 이름 전부 (범주 순서) — 칸에 쌓을 값. */
  titles: readonly string[];
  /** 그림 상자의 폭 px. */
  width: number;
  /** 그림 상자의 높이 px. */
  height: number;
  /** 굴림 · 가린 눈금 글자의 전환 시간 ms. */
  duration: number;
  /** 글자 굵기 (rule `chart.spotlight.pillWeight`). */
  weight: number;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const columns = useMemo(
    () => chartPillColumns(titles, CHART_PILL_MAX_ROWS),
    [titles],
  );
  const rows = columns ? chartPillRows(columns, text) : null;
  useLayoutEffect(() => {
    const pill = ref.current;
    const surface = pill?.parentElement;
    if (!pill || !surface) return;
    // 가로 자리 — 가운데를 가리킨 자리에 두되 그림 상자 안에 남긴다.
    const half = pill.offsetWidth / 2;
    const middle = Math.min(Math.max(at, half), Math.max(half, width - half));
    // 세로 자리 — 눈금 글자 줄의 가운데 (없으면 `top`), 그림 상자 안에 남긴다.
    const tall = pill.offsetHeight;
    const wanted = center === null ? top : center - tall / 2;
    const y = Math.min(Math.max(wanted, 0), Math.max(0, height - tall));
    pill.style.transform = `translate(${(middle - half).toFixed(2)}px,${y.toFixed(2)}px)`;
    // (가린 눈금 글자의 전환은 동작 줄이기에서 건너뛴다 — 굴림 · 강조 규칙과 같다.)
    const calm = pill.ownerDocument.defaultView?.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    // 배지가 가린 축 눈금 글자만 숨긴다 (떼면 되돌린다).
    const box = pill.getBoundingClientRect();
    const hidden: SVGElement[] = [];
    for (const tick of surface.querySelectorAll<SVGElement>(
      'text[data-chart-text="tick"]',
    )) {
      const own = tick.getBoundingClientRect();
      if (
        own.right > box.left &&
        own.left < box.right &&
        own.bottom > box.top &&
        own.top < box.bottom
      ) {
        tick.style.transition = calm ? "" : `opacity ${duration}ms`;
        tick.style.opacity = "0";
        hidden.push(tick);
      }
    }
    return () => {
      for (const tick of hidden) tick.style.opacity = "";
    };
  }, [at, text, center, top, width, height, duration, columns]);
  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-chart-spotlight-pill=""
      data-chart-pill-text={text}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        maxWidth: width,
        overflow: "hidden",
        height: "var(--chart-pill-height)",
        paddingInline: "var(--chart-pill-padding-x)",
        borderRadius: "var(--chart-pill-radius)",
        // 고대비에서 브라우저가 글자 뒤에 까는 바탕이 배지 글자를 덮는다 — 배지는 제 두 색 (글자색 · 바탕색의 반전) 을 지킨다.
        forcedColorAdjust: "none",
        background: "var(--chart-pill-bg)",
        color: "var(--chart-pill-text)",
        boxShadow: "var(--chart-pill-shadow)",
        fontSize: "var(--chart-pill-font-size)",
        lineHeight: "var(--chart-pill-line-height)",
        fontWeight: weight,
        whiteSpace: "nowrap",
        pointerEvents: "none",
      }}
    >
      {columns && rows ? (
        <>
          <style>
            {`@media (prefers-reduced-motion:no-preference){[data-chart-pill-stack="${id}"]{transition:transform ${duration}ms}}`}
          </style>
          {columns.map((values, c) => (
            <Fragment key={c}>
              {/* (조각 사이는 그 글자의 공백 한 칸 — 굴리지 않는 이름과 같은 폭이다.) */}
              {c > 0 ? <span style={{ whiteSpace: "pre" }}> </span> : null}
              <div
                data-chart-pill-col=""
                style={{ height: PILL_ROW, overflow: "hidden" }}
              >
                <div
                  data-chart-pill-stack={id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    transform: `translateY(calc(${PILL_ROW} * ${-rows[c]!}))`,
                  }}
                >
                  {values.map((value) => (
                    <div
                      key={value}
                      data-chart-pill-row=""
                      style={{
                        display: "flex",
                        flexShrink: 0,
                        alignItems: "center",
                        justifyContent: "center",
                        height: PILL_ROW,
                      }}
                    >
                      {value}
                    </div>
                  ))}
                </div>
              </div>
            </Fragment>
          ))}
        </>
      ) : (
        <span
          style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}
        >
          {text}
        </span>
      )}
    </div>
  );
}
