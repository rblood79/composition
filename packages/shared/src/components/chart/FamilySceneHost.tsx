/**
 * ADR-306 — family 종류의 DOM host (breakdown §5.3). scatter 와 같은 틀이다: Recharts `ScatterChart`
 * 가 container · 크기 · `aria` 표면을 주고, 숨긴 숫자 축 2 의 domain 을 px 그대로 두어 `Customized`
 * 안에서 scene 의 `marks` · `axes` · `legend` 를 좌표 그대로 그린다 (`renderChartScene` — Skia
 * `chart_scene` 과 같은 순서). Recharts 기본 Funnel · Treemap · Sankey 는 쓰지 않는다 (ADR 대안 A).
 *
 * hover · 키보드는 scene 의 `targets` (breakdown §5.2) — 포인터는 rect 안 또는 가장 가까운 점,
 * 화살표 키는 배열 순서. 진입 animation 은 Recharts 대상이 아니라 한 번의 opacity 전환이고
 * `prefers-reduced-motion` 에서 끈다.
 */
import {
  CHART_GUIDE_BAR_OPACITY,
  applySceneSelection,
  chartPaintSelection,
  computeChartScene,
  withoutChartHighlight,
  resolveChartAnimation,
  chartBrushMode,
  chartSyncGroup,
  chartValueFormatter,
  resolveNumberPresentation,
  type ChartMetrics,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartSize,
  type ChartTarget,
} from "@composition/rendering";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Customized, ScatterChart, XAxis, YAxis } from "recharts";
import { rememberChartTargets } from "./drawnTargets";
import {
  ChartFocusStyle,
  paintVar,
  renderChartScene,
  renderMark,
  seriesVar,
  type ChartInkOf,
} from "./svgDecorations";
import {
  brushMarks,
  ChartBrightenFilter,
  CHART_MARK_LINE,
  CHART_MARK_LINE_DASH,
  ChartZoomReset,
  syncCursorMarks,
  useChartBrush,
  useChartSync,
  useChartZoom,
} from "./chartInteraction";
import { chartInkKey, useChartInks, type ChartInkSpot } from "./useChartInks";
import { startChartCount } from "./chartCount";
import { ChartLegendToggles, type ChartLegendToggle } from "./legendToggles";
import {
  ChartTargetTooltip,
  useChartTargets,
  type ChartTargetSelection,
} from "./chartTargets";

/** family 그림 층 — `Customized` 에 element 로 넘겨 다시 그려도 같은 `<g>` 가 남는다 (진입 fade · 세기가 이어진다). */
function FamilySceneLayer({
  attach,
  chartType,
  scene,
  inkOf,
  active,
  guide,
}: {
  attach: (node: SVGGElement | null) => void;
  chartType: string;
  scene: ChartScene;
  inkOf: ChartInkOf;
  /** 가리킨 대상 (target id) — 차트 hover 흐리기 (`Mark.focus`, sankey · chord) · 강조 (`Mark.brighten`). */
  active: string | null;
  /**
   * 가리킨 막대의 배경 막대 (`ChartTarget.guideBar` — reaviz `GuideBar`, 3단계 D3c). 그림 층 앞 형제로 — 그림 위에
   * 두면 막대를 덮어 흐리게 한다. 층의 자식은 scene mark 와 1:1 그대로 (G3 host 대조).
   */
  guide: ChartTarget["guideBar"] | null;
}) {
  // 흐리기 규칙 · 밝기 filter 는 그림 층 밖 형제 — 층의 자식은 scene mark 와 1:1 (G3 host 대조).
  const focusable = useMemo(
    () => scene.marks.some((m) => m.kind !== "line" && m.focus !== undefined),
    [scene],
  );
  // 가리킬 대상이 없으면 (툴팁 · 범위 선택 · 동기화 모두 끔) 강조도 없다 — filter 정의도 내지 않는다.
  const brightenable = useMemo(
    () =>
      (scene.targets?.length ?? 0) > 0 &&
      scene.marks.some((m) => m.kind !== "text" && m.brighten),
    [scene],
  );
  const filterId = `chart-hot-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      {guide ? (
        <g data-chart-guide-bar="">
          {/* 시리즈 막대의 배경 막대 (`RechartsChart` `guideBarShape`) 와 같은 칠 — 격자 색 0.15 (radial column 은
              대상이 준 0.2 — reaviz `RadialGuideBar`). */}
          <path
            d={guide.d}
            fill="var(--chart-grid, currentColor)"
            fillOpacity={guide.opacity ?? CHART_GUIDE_BAR_OPACITY}
          />
        </g>
      ) : null}
      <g
        ref={attach}
        data-chart-family={chartType}
        data-chart-mark-count={scene.marks.length}
      >
        {renderChartScene(
          scene,
          inkOf,
          active,
          brightenable ? filterId : undefined,
        )}
      </g>
      {focusable ? <ChartFocusStyle /> : null}
      {brightenable ? (
        <defs data-chart-brighten="">
          <ChartBrightenFilter
            id={filterId}
            region={{
              x: 0,
              y: 0,
              w: scene.size.width,
              h: scene.size.height,
            }}
          />
        </defs>
      ) : null}
    </>
  );
}

export function FamilySceneHost({
  props,
  rows,
  size,
  metrics,
  label,
  familyEpoch,
  reducedMotion,
  selectedKeys,
  hiddenSeries,
  selection: picking,
  legendToggle,
}: {
  props: ChartProps;
  rows: readonly ChartRow[];
  size: ChartSize;
  metrics: ChartMetrics;
  label: string;
  /** 로드 · 실패마다 오르는 값 — scene memo 의 키 (메모리 `feedback-memo-key-needs-async-readiness`). */
  familyEpoch: number;
  reducedMotion: boolean;
  /**
   * ADR-327 Phase 2-e — 지금 고른 표식 key (실행 값). scene 은 선택 없이 한 번 풀고 칠만 다시 한다 (HC3) — 강조는 선택이
   * 비었는지만 본다 (칠 규칙 3, Canvas 의 `computeChartScene` 과 같은 그림).
   */
  selectedKeys?: readonly string[];
  /** ADR-327 Phase 3 — 선택 · 실행 (`SeriesRechartsChart` 와 같다 — 사용자 결정 4). */
  selection?: ChartTargetSelection;
  /**
   * ADR-327 Phase 4 — 지금 숨긴 범례 항목 (실행 값 — 범례 토글 · 규칙). 없으면 `props.defaultHiddenSeries` (Canvas 와 같다).
   * 숨김은 scene 을 다시 푼다 (드문 조작 — 시리즈 경로와 같다).
   */
  hiddenSeries?: readonly string[];
  /** ADR-327 Phase 4 — 범례 토글 (`SeriesRechartsChart` 와 같다). */
  legendToggle?: ChartLegendToggle;
}) {
  // 같은 내용의 행 재전송은 같은 scene (직렬화 키 — `rowsKey` 선례).
  const rowsKey = useMemo(() => JSON.stringify(rows), [rows]);
  // ADR-306 Phase 6 — candlestick 의 범위 선택 확대 (고른 봉의 행만 — 뷰 상태, 데이터가 바뀌면 풀린다).
  const zoom = useChartZoom(rows, rowsKey, rowsKey, props);
  const { viewRows, zoomKey } = zoom;
  // (ADR-327 Decision 4 — the source's row keys follow the rows a zoom keeps: they are parallel.)
  const viewProps = useMemo(() => {
    if (viewRows === rows || !props.dataKeys) return props;
    const keys = props.dataKeys;
    const keyOf = new Map(rows.map((row, i) => [row, keys[i]!]));
    return { ...props, dataKeys: viewRows.map((row) => keyOf.get(row)!) };
  }, [props, rows, viewRows]);
  const selection = useMemo(
    () => chartPaintSelection(props, selectedKeys),
    [props, selectedKeys],
  );
  // (강조가 있는 Chart 만 — 선택이 비었다 ↔ 생겼다 바뀔 때 강조를 끄고 다시 푼다. 강조가 없으면 선택은 칠만.)
  const dropHighlight = selection !== null && viewProps.highlight !== undefined;
  const hiddenKey = JSON.stringify(hiddenSeries ?? null);
  const drawn = useMemo(
    () =>
      computeChartScene(
        dropHighlight ? withoutChartHighlight(viewProps) : viewProps,
        viewRows,
        size,
        metrics,
        hiddenKey === "null"
          ? undefined
          : { hiddenSeries: JSON.parse(hiddenKey) as string[] },
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      viewProps,
      rowsKey,
      zoomKey,
      size,
      metrics,
      familyEpoch,
      dropHighlight,
      hiddenKey,
    ],
  );
  const scene = useMemo(
    () => applySceneSelection(drawn, selection),
    [drawn, selection],
  );
  const targets = scene.targets ?? [];
  // (ADR-327 Decision 5 — the drawn targets for `!item` — a computed mark's item. A scene that
  //  drew nothing (수리 검증 2 — every row unplaceable) drew no target.)
  useEffect(
    () =>
      rememberChartTargets(rows, drawn.empty ? [] : drawn.targets, viewRows),
    [rows, viewRows, drawn],
  );
  // 범위 선택 · 동기화는 범주 이름이 있는 target (봉) 에서 — 읽는 종류는 `chartBrushMode` · `chartSyncGroup`.
  const keyed = targets.every((t) => t.key !== undefined);
  const centers = keyed ? targets.map((t) => t.x) : [];
  const first = targets[0]?.rect;
  const last = targets[targets.length - 1]?.rect;
  const band =
    keyed && first && last
      ? {
          x: first.x,
          y: first.y,
          w: last.x + last.w - first.x,
          h: first.h,
        }
      : scene.plot;
  const brushMode = keyed ? chartBrushMode(props) : null;
  // 봉을 합쳤으면 (표시 예산) 봉 이름이 행 이름과 1 : 1 이 아니라 확대 (행 걸러내기) 를 할 수 없다.
  const canZoom = brushMode === "zoom" && targets.length === viewRows.length;
  const brush = useChartBrush({
    enabled: brushMode !== null,
    centers,
    plot: band,
    horizontal: false,
    keep: !canZoom,
    onCommit: (range) => {
      if (!canZoom || !range) return;
      zoom.zoomTo(
        targets.slice(range.from, range.to + 1).map((t) => t.key ?? ""),
      );
    },
  });
  // 가리킨 대상 (ADR-327 Phase 2 — 두 host 공용). Shift + 화살표 · Enter · Esc 는 범위 선택이 먼저 (확대 중 Esc 는
  //   전체 보기 — ADR-306 Phase 6).
  const pointing = useChartTargets(
    targets,
    (event) => {
      if (!brushMode) return false;
      if (event.key === "Escape" && zoom.zoomed && !brush.range) {
        zoom.reset();
        return true;
      }
      if (
        event.shiftKey ||
        ((event.key === "Enter" || event.key === "Escape") && brush.range)
      ) {
        brush.handlers.onKeyDown?.(event);
        return true;
      }
      return false;
    },
    false,
    false,
    picking,
    () => brush.range !== null && brush.range !== undefined,
  );
  const live = pointing.index;
  const target = pointing.target;
  const sync = useChartSync(keyed ? chartSyncGroup(props) : "");
  // 범위 선택 글자 — scene 의 값 글자와 같은 숫자 형식.
  const formatValue = useMemo(
    () => chartValueFormatter(resolveNumberPresentation(props).numberFormat),
    [props],
  );
  const activeKey = live !== null ? (targets[live]?.key ?? null) : null;
  const publish = sync.publish;
  useEffect(() => {
    publish(activeKey);
  }, [activeKey, publish]);
  const syncIndex =
    sync.received !== null
      ? targets.findIndex((t) => t.key === sync.received)
      : -1;
  const interaction = [
    ...(brush.range
      ? brushMarks({
          range: brush.range,
          centers,
          labels: targets.map((t) => t.key ?? ""),
          values: targets.map((t) => t.value),
          acrossOf: (k) => targets[k].y,
          plot: band,
          horizontal: false,
          dragging: brush.dragging,
          formatValue,
        })
      : []),
    // 열 대상 (선 · 흐름 종류) 의 점선 안내선 — Recharts 선 · 면의 `cursor` (`CHART_MARK_LINE`) 와 같은 모양
    //   (사용자 2026-12-01). DOM 만 — scene mark 가 아니다.
    ...(target?.guide
      ? [
          {
            kind: "line" as const,
            x1: target.x,
            y1: target.guide.y0,
            x2: target.x,
            y2: target.guide.y1,
            role: "axis" as const,
            dash: CHART_MARK_LINE_DASH,
            width: CHART_MARK_LINE.strokeWidth,
          },
        ]
      : []),
    ...(syncIndex >= 0
      ? syncCursorMarks({
          at: targets[syncIndex].x,
          plot: band,
          horizontal: false,
          text: targets[syncIndex].title,
        })
      : []),
  ];

  const animation = resolveChartAnimation(props);
  const animate = animation.isAnimationActive && !reducedMotion;
  const marksRef = useRef<SVGGElement | null>(null);
  // 칠 위 글자 (칸 안 이름표) — 렌더 뒤 실제 칠 · 바탕 색으로 검정 · 흰색 (`useChartInks`).
  const inkSpots = useMemo(() => {
    const spots = new Map<string, ChartInkSpot>();
    for (const m of scene.marks)
      if (m.kind === "text" && m.inkOn !== undefined)
        spots.set(chartInkKey(m.inkOn, m.inkAlpha), {
          index: m.inkOn,
          alpha: m.inkAlpha,
        });
    return [...spots.values()];
  }, [scene]);
  const inks = useChartInks(marksRef, inkSpots);
  const shownFor = useRef<string | null>(null);
  const stopCount = useRef<(() => void) | null>(null);
  /** 걸린 진입 animation — 그림 층 fade + 자라는 막대 (`data-chart-grow`). */
  const fade = useRef<Animation[]>([]);
  // 진입 fade — 그림 층 (`<g>`) 이 붙는 순간 한 번. Recharts 는 `Customized` 를 이 컴포넌트의 effect 뒤 commit
  //   에 붙일 수 있어 effect 만으로는 빈 ref 를 보고 끝났다 (2026-11-30 확인 — gauge 는 한 번도 돌지 않고, 그리기
  //   모듈이 늦은 종류는 빈 장면에 걸렸다). 같은 차트가 다시 그려질 때 (크기 · 값 변경) 는 되풀이하지 않는다.
  const enter = useRef({
    animate,
    animation,
    key: props.chartType,
    ready: false,
  });
  enter.current = {
    animate,
    animation,
    key: props.chartType,
    ready: !scene.empty && scene.marks.length > 0,
  };
  const runEnter = useCallback((node: SVGGElement | null) => {
    const e = enter.current;
    if (!node || !e.animate || !e.ready || typeof node.animate !== "function")
      return;
    if (shownFor.current === e.key) return;
    shownFor.current = e.key;
    // 같은 family 안 종류 변경은 그림 층이 그대로라 옛 fade 가 남아 있다 — 새 fade 하나만 둔다 (Codex 판독).
    for (const a of fade.current) a.cancel();
    const timing: KeyframeAnimationOptions = {
      duration: e.animation.animationDuration,
      delay: e.animation.animationBegin,
      easing: e.animation.animationEasing,
      fill: "backwards",
    };
    fade.current = [node.animate([{ opacity: 0 }, { opacity: 1 }], timing)];
    // 자라는 막대 (`RectMark.grow` — bullet 값 막대, reaviz `Bar` 8차 2번) — 같은 시간에 왼쪽 끝부터 가로로.
    //   기준점은 요소 자리 (`transform-box: fill-box` — `svgDecorations` 가 그 요소에 둔다).
    for (const bar of node.querySelectorAll<SVGElement>("[data-chart-grow]"))
      fade.current.push(
        bar.animate(
          [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
          timing,
        ),
      );
  }, []);
  const attachMarks = useCallback(
    (node: SVGGElement | null) => {
      marksRef.current = node;
      runEnter(node);
    },
    [runEnter],
  );
  // 그림 층이 그대로인 채 장면만 준비된 경우 (그리기 모듈 도착 · 데이터 도착).
  useEffect(() => runEnter(marksRef.current));
  // gauge 가운데 숫자 — 진입 animation 과 같은 시간 동안 세어 올린다 (`TextMark.count`, 7차 3번). 세는 글자가
  //   처음 그려질 때 한 번 — family 그리기 모듈은 늦게 올 수 있어 (`familyEpoch`) 첫 렌더에는 글자가 없다.
  const hasCount = useMemo(
    () => scene.marks.some((m) => m.kind === "text" && m.count !== undefined),
    [scene],
  );
  const countedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!animate || !hasCount || countedFor.current === props.chartType) return;
    countedFor.current = props.chartType;
    stopCount.current?.();
    stopCount.current = startChartCount(() => marksRef.current, {
      duration: animation.animationDuration,
      delay: animation.animationBegin,
      format: formatValue,
    });
  });
  // animation 을 끄면 세던 숫자를 바로 마지막 글자로 멈춘다 (Codex 판독 2026-11-30 — 끈 뒤에도 셌다).
  //   걸린 진입 fade 도 같이 멈춘다 (「동작 줄이기」 도 같은 길 — `animate` false, Codex 판독).
  useEffect(() => {
    if (animate) return;
    stopCount.current?.();
    stopCount.current = null;
    for (const a of fade.current) a.cancel();
    fade.current = [];
  }, [animate]);
  useEffect(() => () => stopCount.current?.(), []);

  const chart = (
    <ScatterChart
      width={size.width}
      height={size.height}
      margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
      accessibilityLayer={false}
      aria-label={label}
      style={{ fontSize: metrics.fontSize, overflow: "visible" }}
    >
      <XAxis hide type="number" dataKey="x" domain={[0, size.width]} />
      <YAxis hide type="number" dataKey="y" domain={[size.height, 0]} />
      <Customized
        key="scene"
        // 고정 컴포넌트 (element) — 렌더마다 새 함수를 넘기면 React 가 그림 층을 새 요소로 바꿔 끼워, 방향키 ·
        //   포인터로 가리킬 때마다 진입 fade 가 끊기고 바로 불투명해졌다 (Codex 판독 2026-11-30).
        component={
          <FamilySceneLayer
            attach={attachMarks}
            chartType={props.chartType}
            scene={scene}
            inkOf={(n, alpha) => inks.get(chartInkKey(n, alpha))}
            active={target?.id ?? null}
            guide={target?.guideBar ?? null}
          />
        }
      />
    </ScatterChart>
  );

  // ADR-327 Phase 4 — 범례 토글 (그림 영역 listbox 밖의 형제). 모두 숨긴 그림 (「No data」 + 흐린 범례) 에도 둔다.
  const toggles = legendToggle ? (
    <ChartLegendToggles legend={scene.legend} toggle={legendToggle} />
  ) : null;
  if (scene.empty || targets.length === 0)
    return toggles ? (
      <>
        {chart}
        {toggles}
      </>
    ) : (
      chart
    );
  return (
    <>
      <div
        data-chart-targets=""
        tabIndex={0}
        aria-label={label}
        aria-describedby={undefined}
        style={{ position: "relative", width: size.width, height: size.height }}
        {...pointing.listbox}
        onPointerDown={(event) => {
          pointing.handlers.onPointerDown?.(event);
          brush.handlers.onPointerDown?.(event);
        }}
        onPointerUp={(event) => {
          pointing.handlers.onPointerUp?.(event);
          brush.handlers.onPointerUp?.(event);
        }}
        onPointerCancel={brush.handlers.onPointerCancel}
        onPointerMove={(event) => {
          brush.handlers.onPointerMove?.(event);
          pointing.handlers.onPointerMove(event);
        }}
        onPointerLeave={pointing.handlers.onPointerLeave}
        onBlur={pointing.handlers.onBlur}
        onKeyDown={pointing.handlers.onKeyDown}
      >
        {chart}
        {pointing.options}
        {interaction.length > 0 ? (
          <svg
            data-chart-interaction=""
            aria-hidden="true"
            width={size.width}
            height={size.height}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              pointerEvents: "none",
              overflow: "visible",
            }}
          >
            {interaction.map((mark, i) => renderMark(mark, `interaction-${i}`))}
          </svg>
        ) : null}
        {zoom.zoomed ? <ChartZoomReset onPress={zoom.reset} /> : null}
        {target && props.showTooltip ? (
          <ChartTargetTooltip target={target} size={size} />
        ) : null}
      </div>
      {toggles}
    </>
  );
}
