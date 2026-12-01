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
  computeChartScene,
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
  ChartTooltip,
  ChartZoomReset,
  syncCursorMarks,
  useChartBrush,
  useChartSync,
  useChartZoom,
} from "./chartInteraction";
import { chartInkKey, useChartInks, type ChartInkSpot } from "./useChartInks";
import { startChartCount } from "./chartCount";

/** 채운 모양 히트 (`ChartTarget.path`) — path data 마다 `Path2D` 하나, 판정은 2D context 의 `isPointInPath`. */
const hitPaths = new Map<string, Path2D>();
let hitContext: CanvasRenderingContext2D | null | undefined;
/** `d` 안 (채운 모양). */
function insidePath(d: string, x: number, y: number): boolean {
  if (hitContext === undefined)
    hitContext = document.createElement("canvas").getContext("2d");
  if (!hitContext) return false;
  let path = hitPaths.get(d);
  if (!path) {
    if (hitPaths.size > 2000) hitPaths.clear();
    path = new Path2D(d);
    hitPaths.set(d, path);
  }
  return hitContext.isPointInPath(path, x, y);
}

/** 선 대상 (`stroke`) 의 선분 — path data (`M` · `L` 만 — slope · parallel) 마다 한 번 푼다. `[x1, y1, x2, y2, …]`. */
const hitSegments = new Map<string, number[]>();
function lineDistance(d: string, x: number, y: number): number {
  let segs = hitSegments.get(d);
  if (!segs) {
    if (hitSegments.size > 2000) hitSegments.clear();
    segs = [];
    let px = NaN;
    let py = NaN;
    for (const m of d.matchAll(/([ML])\s*(-?[\d.]+)[ ,]\s*(-?[\d.]+)/g)) {
      const nx = Number(m[2]);
      const ny = Number(m[3]);
      if (m[1] === "L" && Number.isFinite(px)) segs.push(px, py, nx, ny);
      px = nx;
      py = ny;
    }
    hitSegments.set(d, segs);
  }
  let best = Infinity;
  for (let k = 0; k < segs.length; k += 4) {
    const [ax, ay, bx, by] = [segs[k], segs[k + 1], segs[k + 2], segs[k + 3]];
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t =
      len > 0
        ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len))
        : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/** 선 대상의 양 끝 (첫 점 · 마지막 점) 까지 가까운 거리. */
function lineEndDistance(d: string, x: number, y: number): number {
  lineDistance(d, x, y);
  const segs = hitSegments.get(d)!;
  if (segs.length === 0) return Infinity;
  const n = segs.length;
  return Math.min(
    Math.hypot(x - segs[0], y - segs[1]),
    Math.hypot(x - segs[n - 2], y - segs[n - 1]),
  );
}

/**
 * 포인터 자리의 대상 — 화면에 보이는 그림이 맞는다 (사용자 2026-12-01):
 * - 채운 모양 · 고리 · 상자 안이면 그 대상 (겹치면 뒤 대상 — 위에 그린 것).
 * - 선 (`stroke`): 그린 굵기 · 끝 점 (`dotR` — slope) 안인 선이 있으면 그중 위에 그린 선 (`z`), 없으면 판정 굵기
 *   안에서 가장 가까운 선.
 *   거의 포갠 두 선 · 교차점에서 뒤 대상이 이기던 것 (Codex 판독) 을 닫는다.
 * - 점: 그린 반지름 (`dotR`) 안인 점이 있으면 그중 위에 그린 점 (겹친 beeswarm), 없으면 가장 가까운 기준점.
 */
function hitTarget(
  targets: readonly ChartTarget[],
  x: number,
  y: number,
): number {
  let best = -1;
  let bestDistance = Infinity;
  let line = -1;
  let lineCover = false;
  let lineZ = -Infinity;
  let lineDist = Infinity;
  let dot = -1;
  let dotZ = -Infinity;
  targets.forEach((target, i) => {
    if (target.path !== undefined && target.stroke !== undefined) {
      const dist = lineDistance(target.path, x, y);
      if (dist > target.stroke / 2) return;
      const z = target.z ?? i;
      // 그린 선 굵기 안, 또는 양 끝 점 (`dotR` — slope) 안이면 이 선의 그림이 포인터를 덮는다.
      const cover =
        dist <= (target.strokeWidth ?? 0) / 2 ||
        (target.dotR !== undefined &&
          lineEndDistance(target.path, x, y) <= target.dotR);
      const wins = cover
        ? !lineCover || z >= lineZ
        : !lineCover && (dist < lineDist || (dist === lineDist && z >= lineZ));
      if (wins) {
        line = i;
        lineCover = cover;
        lineZ = z;
        lineDist = dist;
      }
      return;
    }
    if (target.path !== undefined) {
      // 채운 모양 안 (sankey 흐름 띠) — 뒤에 오는 대상 (노드 사각형) 이 겹치면 그쪽이 이긴다.
      if (insidePath(target.path, x, y)) {
        best = i;
        bestDistance = -1;
      }
      return;
    }
    if (target.arc) {
      // 고리 조각 안 (반지름 · 각도 — 12 시 = 0, 시계 방향). 12 시 앞에서 시작하는 호 (gauge 시작 −120°) 는
      //   음수 각도라 한 바퀴 뺀 각도도 본다.
      const { cx, cy, r0, r1, a0, a1 } = target.arc;
      const d = Math.hypot(x - cx, y - cy);
      const tau = Math.PI * 2;
      const a = (Math.atan2(x - cx, cy - y) + tau) % tau;
      const within = (v: number) => v >= a0 && v <= a1;
      if (d >= r0 && d <= r1 && (within(a) || within(a - tau))) {
        best = i;
        bestDistance = -1;
      }
      return;
    }
    if (target.rect) {
      const { rect } = target;
      if (
        x >= rect.x &&
        x <= rect.x + rect.w &&
        y >= rect.y &&
        y <= rect.y + rect.h
      ) {
        best = i;
        bestDistance = -1;
      }
      return;
    }
    if (bestDistance < 0) return;
    const distance = Math.hypot(target.x - x, target.y - y);
    if (target.dotR !== undefined && distance <= target.dotR) {
      const z = target.z ?? i;
      if (z >= dotZ) {
        dot = i;
        dotZ = z;
      }
    }
    const reach = (target.r ?? 0) + 12;
    if (distance <= reach && distance < bestDistance) {
      best = i;
      bestDistance = distance;
    }
  });
  if (bestDistance < 0) return best;
  if (line >= 0) return line;
  if (dot >= 0) return dot;
  return best;
}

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
}: {
  props: ChartProps;
  rows: readonly ChartRow[];
  size: ChartSize;
  metrics: ChartMetrics;
  label: string;
  /** 로드 · 실패마다 오르는 값 — scene memo 의 키 (메모리 `feedback-memo-key-needs-async-readiness`). */
  familyEpoch: number;
  reducedMotion: boolean;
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
  const scene = useMemo(
    () => computeChartScene(viewProps, viewRows, size, metrics),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewProps, rowsKey, zoomKey, size, metrics, familyEpoch],
  );
  const targets = scene.targets ?? [];
  // (ADR-327 Decision 5 — the drawn targets for `!item` — a computed mark's item. A scene that
  //  drew nothing (수리 검증 2 — every row unplaceable) drew no target.)
  useEffect(
    () => rememberChartTargets(rows, scene.empty ? [] : scene.targets),
    [rows, scene],
  );
  const [active, setActive] = useState<number | null>(null);
  const live = active !== null && active < targets.length ? active : null;
  const target = live !== null ? targets[live] : null;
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

  if (scene.empty || targets.length === 0) return chart;
  return (
    <div
      data-chart-targets=""
      tabIndex={0}
      aria-label={label}
      aria-describedby={undefined}
      style={{ position: "relative", width: size.width, height: size.height }}
      onPointerDown={brush.handlers.onPointerDown}
      onPointerUp={brush.handlers.onPointerUp}
      onPointerCancel={brush.handlers.onPointerCancel}
      onPointerMove={(event) => {
        brush.handlers.onPointerMove?.(event);
        const box = event.currentTarget.getBoundingClientRect();
        const hit = hitTarget(
          targets,
          event.clientX - box.left,
          event.clientY - box.top,
        );
        setActive(hit >= 0 ? hit : null);
      }}
      onPointerLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
      onKeyDown={(event) => {
        // ADR-306 Phase 6 — Shift + 화살표 · Enter · Esc 는 범위 선택이 먼저 (확대 중 Esc 는 전체 보기).
        if (brushMode) {
          if (event.key === "Escape" && zoom.zoomed && !brush.range) {
            zoom.reset();
            return;
          }
          if (
            event.shiftKey ||
            ((event.key === "Enter" || event.key === "Escape") && brush.range)
          ) {
            brush.handlers.onKeyDown?.(event);
            return;
          }
        }
        const step =
          event.key === "ArrowRight" || event.key === "ArrowDown"
            ? 1
            : event.key === "ArrowLeft" || event.key === "ArrowUp"
              ? -1
              : 0;
        if (step === 0) {
          if (event.key === "Escape") setActive(null);
          return;
        }
        event.preventDefault();
        setActive((current) =>
          current === null
            ? step > 0
              ? 0
              : targets.length - 1
            : (current + step + targets.length) % targets.length,
        );
      }}
    >
      {chart}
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
        <ChartTooltip
          target={target.id}
          title={target.title}
          rows={target.entries.map((entry) => ({
            label: entry.label,
            text: entry.text,
            ...(entry.paint
              ? { color: paintVar(entry.paint) }
              : entry.series !== undefined
                ? { color: seriesVar(entry.series) }
                : {}),
          }))}
          style={{
            position: "absolute",
            left: Math.min(target.x + 12, Math.max(0, size.width - 160)),
            top: Math.max(0, target.y - 8),
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        />
      ) : null}
    </div>
  );
}
