/**
 * ADR-306 Phase 6 — 범위 선택 (`brush`) · 차트 동기화 (`syncId`). Preview · Publish 의 실행 상태 — 저장하지
 * 않고 Canvas 는 그리지 않는다 (사용자 결정 1 · breakdown §8 Phase 6). 뜻은 ztd-charts 0.5.0 (`3c4376c`,
 * MIT — `src/core/brush.tsx` `useBrush` · `changeRatio` · `BrushBand`, `src/core/sync.ts` `joinSync` ·
 * `sendSync` · `syncIndex`) 을 따른다.
 *
 * - 범위 선택: 마우스 · 펜으로 그림 안을 끈다 (4 px 넘게 움직여야 시작 — 클릭은 지운다). 키보드는
 *   Shift + ←/→ 로 넓히고 Enter 로 정하고 Esc 로 지운다. `select` 는 고른 구간의 등락 · 최고 · 최저,
 *   `zoom` 은 그 구간으로 확대하고 「Show all」 로 돌아온다.
 * - 동기화: 같은 이름의 차트끼리 가리킨 범주를 주고받는다 (범주 이름으로 맞춘다). 받은 차트는 그 자리에
 *   세로 안내선과 강조 시리즈의 값을 그린다 — ztd 는 받은 차트에 툴팁을 띄운다 (편차: 툴팁 대신 안내선 ·
 *   값 글자 — 차트 종류 (Recharts · family host) 와 무관하게 같은 표시).
 */
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ComponentType,
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";
import {
  CHART_PILL_MAX_ROWS,
  chartPillColumns,
  chartPillRows,
  chartBrushMode,
  chartRangeAxis,
  chartRangeCovers,
  chartRangeRows,
  chartRangeToolsOn,
  chartSyncGroup,
  chartSyncRangeRole,
  plotLine,
  sameChartRange,
} from "@composition/rendering";
import type {
  ChartProps,
  ChartRange,
  ChartRangeAxis,
  ChartRow,
  ChartSize,
  ChartSpotlight,
  ChartTarget,
  Mark,
  Rect,
  SeriesGrid,
  TextMark,
} from "@composition/rendering";

// ── 동기화 ────────────────────────────────────────────────────────────────

// ── 범위 선택 ─────────────────────────────────────────────────────────────────

export interface BrushRange {
  from: number;
  to: number;
}

/** 포인터와 scene은 루트 SVG의 좌표계에서 비교한다. CTM에는 조상의 CSS 변환도 들어간다. */
export function chartPointerPosition(event: PointerEvent<Element>) {
  return chartScenePoint(event.currentTarget, event.clientX, event.clientY);
}

/** 화면 자리 → scene 좌표 (`surface` = 그림 상자). */
export function chartScenePoint(
  surface: Element,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const svg = surface.querySelector<SVGSVGElement>("svg.recharts-surface");
  const matrix = svg?.getScreenCTM?.();
  if (matrix)
    return new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  const box = (svg ?? surface).getBoundingClientRect();
  return { x: clientX - box.left, y: clientY - box.top };
}

const MIN_DRAG_PX = 4;

/**
 * 끌기 · 키보드 범위 선택 (ztd `useBrush`). `centers` 는 범주 축 좌표 (scene), `along` 은 pointer 의 범주
 * 축 좌표를 구하는 함수 (화면 → scene). `keep: false` (확대) 면 정하자마자 띠를 지운다.
 */
export function useChartBrush(o: {
  enabled: boolean;
  centers: readonly number[];
  plot: Rect;
  horizontal: boolean;
  keep: boolean;
  onCommit: (range: BrushRange | null) => void;
  /** 다른 조작 (이동) 이 이 누르기를 가졌다 — 누른 시점에 하나로 정한다. */
  taken?: () => boolean;
}) {
  const [range, setRange] = useState<BrushRange | null>(null);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{
    i: number;
    pointer: number;
    /** 누른 화면 자리 (CSS px) — 확대된 화면에서도 같은 거리로 가른다. */
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const anchor = useRef<number | null>(null);
  /** 방금 Enter 로 구간을 정했다 — 누른 채인 Enter 의 반복이 표식을 실행하지 않게 키를 뗄 때까지 삼킨다. */
  const settled = useRef(false);
  const count = o.centers.length;
  const indexAt = (along: number): number => {
    let best = 0;
    let bd = Infinity;
    o.centers.forEach((c, i) => {
      const d = Math.abs(c - along);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const inPlot = (p: { x: number; y: number }) =>
    p.x >= o.plot.x &&
    p.x <= o.plot.x + o.plot.w &&
    p.y >= o.plot.y &&
    p.y <= o.plot.y + o.plot.h;
  const alongOf = (p: { x: number; y: number }) => (o.horizontal ? p.y : p.x);
  // 고르던 것을 지운다 (키보드 기준점은 Esc 만 지운다 — `clear`).
  const drop = () => {
    start.current = null;
    setDragging(false);
    setRange(null);
  };
  const clear = () => {
    anchor.current = null;
    drop();
  };
  const handlers = o.enabled
    ? {
        onPointerDown: (e: PointerEvent<Element>) => {
          if (
            count < 2 ||
            e.pointerType === "touch" ||
            e.button !== 0 ||
            start.current ||
            o.taken?.()
          )
            return;
          const p = chartPointerPosition(e);
          if (!inPlot(p)) return;
          // 놓을 때까지 표면 밖으로 나가도 받는다 (활성 포인터가 아니면 — 합성 이벤트 — 건너뛴다).
          try {
            (e.target as Element).setPointerCapture?.(e.pointerId);
          } catch {
            /* no active pointer */
          }
          start.current = {
            i: indexAt(alongOf(p)),
            pointer: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            moved: false,
          };
        },
        onPointerMove: (e: PointerEvent<Element>) => {
          const s = start.current;
          if (!s || s.pointer !== e.pointerId) return;
          const gone = o.horizontal ? e.clientY - s.y : e.clientX - s.x;
          if (!s.moved && Math.abs(gone) < MIN_DRAG_PX) return;
          s.moved = true;
          const i = indexAt(alongOf(chartPointerPosition(e)));
          const from = Math.min(s.i, i);
          const to = Math.max(s.i, i);
          setDragging(true);
          setRange((prev) =>
            prev?.from === from && prev.to === to ? prev : { from, to },
          );
        },
        onPointerUp: (e: PointerEvent<Element>) => {
          const s = start.current;
          if (!s || s.pointer !== e.pointerId) return;
          start.current = null;
          setDragging(false);
          if (!s.moved) {
            if (range) {
              setRange(null);
              o.onCommit(null);
            }
            return;
          }
          const i = indexAt(alongOf(chartPointerPosition(e)));
          const r = { from: Math.min(s.i, i), to: Math.max(s.i, i) };
          const ok = r.to > r.from;
          setRange(ok && o.keep ? r : null);
          o.onCommit(ok ? r : null);
        },
        // 끌기가 취소되면 (창 전환 · 시스템 제스처) 고르던 것을 지운다 — 남은 `start` 로 다음 이동이 끌기가 되지 않게.
        onPointerCancel: () => {
          if (start.current) drop();
        },
        // 캡처를 잃었다 (놓기 전에) — 취소와 같다. 놓은 뒤에 오는 것은 `start` 가 이미 비어 있다.
        onLostPointerCapture: () => {
          if (start.current) drop();
        },
        onKeyDown: (e: KeyboardEvent<Element>) => {
          if (e.key === "Escape" && range) {
            e.preventDefault();
            e.stopPropagation();
            clear();
            o.onCommit(null);
            return;
          }
          if (e.key === "Enter" && range && anchor.current !== null) {
            e.preventDefault();
            settled.current = true;
            anchor.current = null;
            if (!o.keep) setRange(null);
            o.onCommit(range);
            return;
          }
          if (
            !e.shiftKey ||
            (e.key !== "ArrowLeft" &&
              e.key !== "ArrowRight" &&
              e.key !== "ArrowUp" &&
              e.key !== "ArrowDown") ||
            count < 2
          )
            return;
          e.preventDefault();
          e.stopPropagation();
          const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
          const a = anchor.current ?? (step > 0 ? 0 : count - 1);
          const end =
            range && anchor.current !== null
              ? range.from === a
                ? range.to
                : range.from
              : a;
          const next = Math.max(0, Math.min(count - 1, end + step));
          anchor.current = a;
          setRange(
            next === a
              ? null
              : { from: Math.min(a, next), to: Math.max(a, next) },
          );
        },
      }
    : {};
  return {
    range,
    dragging,
    handlers,
    /** 구간을 정한 Enter 의 반복인가 — 소비한다. */
    swallow: (e: KeyboardEvent<Element>): boolean => {
      if (e.key !== "Enter" || !settled.current) return false;
      if (e.repeat) return true;
      settled.current = false;
      return false;
    },
  };
}

/**
 * 확대할 행 — 보이는 격자 (예산 뒤) 에서 고른 첫 · 끝 범주를 원본 격자 (예산 전) 의 자리로 바꿔 그 사이 원본 범주의 행
 * 전부 (판독 HIGH-1 — extrema 예산은 보이는 범주가 원본의 일부라, 보이는 이름만 남기면 사이 행을 잃는다). 보이는 이름이
 * 원본에 없으면 (묶음 「a ~ b」 · others) null — 확대하지 않는다.
 */
export function zoomCategoryRows(
  input: Pick<SeriesGrid, "categories" | "rowsAt">,
  visible: { categories: readonly string[] },
  range: BrushRange,
): number[] | null {
  const a = input.categories.indexOf(visible.categories[range.from] ?? "");
  const b = input.categories.indexOf(visible.categories[range.to] ?? "");
  if (a < 0 || b < 0 || !input.rowsAt) return null;
  return input.rowsAt.slice(Math.min(a, b), Math.max(a, b) + 1).flat();
}

// ── 구간 (확대 · 이동 · 개요 · 연동) ────────────────────────────────────────────

/**
 * 차트가 보는 구간 — 값으로 적는다 (`ChartRange`). 뷰 상태라 저장하지 않고, `resetKey` (데이터 · 종류) 가 바뀌면 풀린다.
 * `overview` 는 구간을 가지되 전체 행을 그린다. Recharts host 와 family host 가 같이 쓴다.
 */
export function useChartZoom(
  rows: readonly ChartRow[],
  rowsKey: string,
  resetKey: string,
  props: ChartProps,
  /** ADR-352 Phase 4 — 원행의 인덱스가 이미 낸 축 (대량 파일). 행을 거르지 않는다 — 구간은 인덱스가 자른다. */
  given?: ChartRangeAxis,
) {
  const role = chartSyncRangeRole(props);
  const group = chartSyncGroup(props);
  const [zoom, setZoom] = useState<{
    key: string;
    /** null = 이 차트가 전체로 되돌렸다. */
    range: ChartRange | null;
    /** 이 차트가 정했다 (받은 것이 아니다) — 묶음에 알린다. */
    own: boolean;
  } | null>(null);
  // 이 차트가 정한 구간은 데이터가 바뀌면 버린다 — 가려만 두면 옛 데이터가 돌아올 때 되살아난다. 이 구간으로 거른 행을
  //   다시 읽는 차트 (표와 보기를 같이 쓰는 차트, ADR-352 G7) 는 확대와 해제를 끝없이 오갔다.
  if (zoom?.own && zoom.range && zoom.key !== resetKey)
    setZoom({ key: resetKey, range: null, own: true });
  const used =
    group !== "" || chartBrushMode(props) !== null || chartRangeToolsOn(props);
  const axis = useMemo<ChartRangeAxis | null>(
    () => (used ? (given ?? chartRangeAxis(rows, props)) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      used,
      given,
      rowsKey,
      props.dimension,
      props.dimensionScale,
      props.dimensionFormat,
      props.valueLocale,
      props.sort,
    ],
  );
  // 받은 구간은 이 차트의 데이터가 바뀌어도 남는다 — 정한 쪽이 푼다.
  const live =
    zoom !== null && (zoom.key === resetKey || (!zoom.own && role !== null))
      ? zoom
      : null;
  const range = live?.range ?? null;
  const set = (next: ChartRange | null) => {
    if (sameChartRange(range, next)) return;
    setZoom({ key: resetKey, range: next, own: true });
  };
  const zoomKey = range && role !== "overview" ? JSON.stringify(range) : "";
  // 남긴 행과 그 원본 번호를 함께 둔다 — 같은 내용의 새 배열이 와도 (행 객체가 달라진다) 짝이 어긋나지 않는다.
  const kept = useMemo(() => {
    if (!zoomKey || !axis || !range || given) return null;
    const at = chartRangeRows(axis, range);
    return { at, rows: at.map((r) => rows[r]!) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsKey, zoomKey, axis]);
  const viewRows = kept?.rows ?? rows;
  const rowIndexOf = useCallback(
    (r: number) => (kept ? (kept.at[r] ?? -1) : r),
    [kept],
  );
  const [panning, setPanning] = useState(false);
  /** 지금 누르기를 이동이 가졌다. */
  const taken = useRef(false);
  return {
    axis,
    role,
    range,
    viewRows,
    rowIndexOf,
    zoomKey,
    zoomed: range !== null,
    /** 구간 안에 이 차트의 행이 없다. */
    outside: zoomKey !== "" && viewRows.length === 0,
    set,
    reset: () => set(null),
    panning,
    setPanning,
    taken,
    /** 이 차트가 정한 것이다 (되돌린 것 · 데이터가 바뀌어 풀린 것도) — 받은 것은 다시 보내지 않는다 (`ChartLink`). */
    own: zoom?.own === true,
    receive: (next: ChartRange | null) =>
      setZoom((current) =>
        next === null
          ? null
          : current && !current.own && sameChartRange(current.range, next)
            ? current
            : { key: resetKey, range: next, own: false },
      ),
  };
}
export type ChartView = ReturnType<typeof useChartZoom>;

/** 이름 붙인 상태가 읽는 것 — 가리킨 (고정한) 값과 보이는 구간. 글자는 툴팁과 같은 서식 (단위 포함). */
export interface ChartReports {
  onActiveChange?: (value: Readonly<Record<string, unknown>>) => void;
  onVisibleRangeChange?: (value: Readonly<Record<string, unknown>>) => void;
}

/** 구간이 덮는 그린 범주의 자리 — `rowsOf` = 범주마다의 행 번호 (전체를 그린 개요). */
export function chartRangeIndexes(
  { axis, range }: Pick<ChartView, "axis" | "range">,
  rowsOf: readonly (readonly number[])[],
): BrushRange | null {
  if (!axis || !range) return null;
  const at = rowsOf.flatMap((rows, i) =>
    rows.some((r) => chartRangeCovers(axis, range, r)) ? [i] : [],
  );
  return at.length ? { from: at[0]!, to: at[at.length - 1]! } : null;
}

/**
 * hover 툴팁 표면 — 막대 · scatter · family 툴팁 셋이 같이 읽는다. 색 · 모서리 · 여백 · 글자는 rule `chart`
 * 채널이 정본이고 생성 CSS 변수로 온다 (모양 = S2 Tooltip 값, S2 체크리스트 §4.1 2026-11-22).
 */
export const CHART_TOOLTIP_SURFACE = {
  background: "var(--chart-tooltip-bg, Canvas)",
  color: "var(--chart-tooltip-text, inherit)",
  border: "1px solid var(--chart-tooltip-border, currentColor)",
  borderRadius: "var(--chart-tooltip-radius)",
  padding: "var(--chart-tooltip-padding)",
  fontSize: "var(--chart-tooltip-font-size)",
  lineHeight: "var(--chart-tooltip-line-height)",
} as const satisfies CSSProperties;

/**
 * 선 · 면 차트의 hover 안내선 (Recharts `Tooltip` 의 `cursor`) — reaviz `MarkLine`: 점선 `4 4` · 둥근 끝 · 1px
 * (사용자 결정 2026-11-30). 색은 축 토큰이다 — Recharts 기본은 테마를 따르지 않는 고정 회색 (`#ccc`) 이다.
 */
/** 안내선 파선 — Recharts `cursor` 와 family 열 대상 안내선 (`ChartTarget.guide`) 이 같이 쓴다. */
export const CHART_MARK_LINE_DASH: readonly number[] = [4, 4];

/** 두께를 고른 점선 안내선 — 둥근 끝이 두께만큼 틈을 메우므로 조각과 틈을 같은 비율로 키운다 (1px 이면 위와 같다). */
export const chartGuideDash = (width: number): readonly number[] =>
  CHART_MARK_LINE_DASH.map((part) => part * width);

export const CHART_MARK_LINE = {
  stroke: "var(--chart-axis, currentColor)",
  strokeWidth: 1,
  strokeDasharray: CHART_MARK_LINE_DASH.join(" "),
  strokeLinecap: "round",
} as const;

/** hover 한 범주의 막대 밝기 배율 (reaviz `Bar` 의 `activeBrightness` — 칠을 한 단계 밝게). */
export const CHART_ACTIVE_BAR_BRIGHTNESS = 1.2;

/**
 * ADR-327 Phase 2 — 기존 7 종류 host 가 가리킨 범주 (공용 대상 hook `useChartTargets` 가 정한다 — Recharts `Tooltip`
 * 을 쓰지 않는다). 막대 밝기 · 배경 막대 · 호 밝기가 읽는다 — 큰 Recharts 트리를 다시 만들지 않고 읽는 컴포넌트만
 * 다시 그린다.
 */
export const ChartActiveCategory = createContext<number | null>(null);

/** 막대 표시 값 (`data-chart-bar`) — 차트 고유 id + 범주 자리. 막대 shape 와 밝히는 규칙이 같은 식을 쓴다. */
export const chartBarMark = (scope: string, categoryIndex: number) =>
  `${scope}-${categoryIndex}`;

/**
 * 막대 hover — 띠를 깔지 않고 가리킨 범주의 막대만 밝게 (reaviz `Bar` — 사용자 결정 2026-11-30). Recharts 의
 * `activeBar` 는 막대마다 hook 을 붙여 (W800 에서 800 번 — ADR-210 P4 가 걷어낸 비용) 쓰지 않는다: 이 컴포넌트
 * 하나가 가리킨 범주를 구독하고, 그 범주의 막대 (`data-chart-bar` — `GradientRect`) 를 감싼 Recharts layer 에
 * 밝기 filter 를 거는 규칙 한 줄을 낸다. 규칙은 문서 전체에 걸리므로 표시 값에 차트 고유 id (`scope`) 를 넣는다 —
 * 범주 자리만으로 가리키면 같은 문서의 다른 막대 차트에서 같은 자리의 막대도 밝아진다. filter 는 SVG `feComponentTransfer` 다 — WebKit 은 SVG 요소에 CSS
 * filter 함수를 그리지 않는다. 영역은 그림 전체 (`userSpaceOnUse`) — 막대의 번짐 (`glow`) 이 잘리지 않는다.
 */
export function ChartActiveBars({
  id,
  scope,
  region,
}: {
  id: string;
  /** 이 차트의 고유 id — 막대 shape 가 `chartBarMark` 에 넣은 것과 같은 값. */
  scope: string;
  region: { x: number; y: number; w: number; h: number };
}) {
  const ci = useContext(ChartActiveCategory);
  return (
    <defs data-chart-active-bars="">
      <ChartBrightenFilter id={id} region={region} />
      {typeof ci === "number" ? (
        <style>{`.recharts-bar-rectangle:has([data-chart-bar="${chartBarMark(scope, ci)}"]){filter:url(#${id})}`}</style>
      ) : null}
    </defs>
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

/** 산점도의 흐림 filter id (가리킴 강조 — `ChartPointBlurFilter` 와 그것을 거는 규칙이 같이 읽는다). */
export const chartPointBlurId = (scope: string): string =>
  `${scope}-point-blur`;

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
 * hover 밝기 filter (`CHART_ACTIVE_BAR_BRIGHTNESS`) — 막대 (`ChartActiveBars`) 와 원형 · radial 호
 * (`ChartActiveArcs`), family 의 가리킨 그림 (`Mark.brighten` — `FamilySceneHost`) 이 같은 것을 쓴다. 영역은 그림
 * 전체 (`userSpaceOnUse`).
 */
export function ChartBrightenFilter({
  id,
  region,
}: {
  id: string;
  region: { x: number; y: number; w: number; h: number };
}) {
  const slope = CHART_ACTIVE_BAR_BRIGHTNESS;
  return (
    <filter
      id={id}
      filterUnits="userSpaceOnUse"
      x={region.x}
      y={region.y}
      width={region.w}
      height={region.h}
      colorInterpolationFilters="sRGB"
    >
      <feComponentTransfer>
        <feFuncR type="linear" slope={slope} />
        <feFuncG type="linear" slope={slope} />
        <feFuncB type="linear" slope={slope} />
      </feComponentTransfer>
    </filter>
  );
}

/**
 * 원형 · radial 호 hover — 가리킨 호만 막대와 같은 배율로 밝게 (reaviz `PieArc` · `RadialBar` 의
 * `brighten(0.5)`, 사용자 결정 2026-11-30 7차 1번). 어느 호가 가리켜졌는지는 Recharts 가 정한다 —
 * `Pie` · `RadialBar` 의 `activeShape` (`chartActiveSector`) 가 이 filter 를 건다. 이 컴포넌트는 filter
 * 정의만 낸다 (구독 없음).
 */
export function ChartActiveArcs({
  id,
  region,
  spotlight,
}: {
  id: string;
  region: { x: number; y: number; w: number; h: number };
  /** 가리킴 강조 (`hoverStyle: spotlight`) — 조각의 이동 · 흐림 전환 (rule `chart.spotlight.duration`). */
  spotlight?: ChartSpotlight;
}) {
  return (
    <defs data-chart-active-arcs="">
      <ChartBrightenFilter id={id} region={region} />
      {spotlight ? (
        <style data-chart-spotlight-rules="">
          {`@media (prefers-reduced-motion:no-preference){[data-chart-spotlight-arc="${id}"]{transition:transform ${spotlight.duration}ms,opacity ${spotlight.duration}ms}}`}
        </style>
      ) : null}
    </defs>
  );
}

/**
 * 호 모양 — 가리킨 범주 (`ChartActiveCategory`) 의 호면 평소 모양 (`Shape`) 을 밝기 filter 를 건 `<g>` 로 감싼다
 * (`ChartActiveArcs` 의 id). Recharts 가 element 를 조각마다 props 와 복제한다 — 컴포넌트라 context 를 읽는다.
 */
function ChartArcShape<P extends object>({
  filterId,
  shape: Shape,
  spotlight,
  ...props
}: {
  filterId: string;
  shape: ComponentType<P>;
  spotlight?: ChartSpotlight;
} & Record<string, unknown>) {
  const active = useContext(ChartActiveCategory);
  const payload = props.payload as { categoryIndex?: unknown } | undefined;
  const ci =
    typeof payload?.categoryIndex === "number"
      ? payload.categoryIndex
      : props.index;
  const drawn = <Shape {...(props as P)} />;
  if (spotlight) {
    // ADR-352 Phase 1-C — 가리킴 강조: 가리킨 조각은 가운데 각 방향으로 바깥에, 나머지는 흐리게. 판정은 scene 대상
    //   (`useChartTargets`) 이라 옮겨 그려도 가리킨 조각이 바뀌지 않는다. 감싸는 `<g>` 는 늘 둔다 — 전환이 끊기지 않는다.
    const isActive = active !== null && ci === active;
    const mid =
      typeof props.midAngle === "number"
        ? props.midAngle
        : typeof props.startAngle === "number" &&
            typeof props.endAngle === "number"
          ? (props.startAngle + props.endAngle) / 2
          : 0;
    // (Recharts 각도 — 3시에서 반시계, 화면 y 는 아래로.)
    const angle = (-mid * Math.PI) / 180;
    // 원 전체를 차지한 조각 (조각이 하나뿐) 은 옮기지 않는다 — 나올 「바깥」 이 없어 차트가 통째로 밀린다.
    const whole =
      typeof props.startAngle === "number" &&
      typeof props.endAngle === "number" &&
      Math.abs(props.endAngle - props.startAngle) >= 360;
    // `hoverStyle: grow` — 옮기지 않고 원의 가운데를 기준으로 바깥 반지름을 그만큼 키운다.
    const outer = Number(props.outerRadius);
    const grown =
      spotlight.arcGrow && isActive && outer > 0
        ? (outer + spotlight.arcShift) / outer
        : 1;
    const shift =
      isActive && !whole && !spotlight.arcGrow ? spotlight.arcShift : 0;
    const dx = Math.cos(angle) * shift;
    const dy = Math.sin(angle) * shift;
    return (
      <g
        className="chart-spotlight-arc"
        // (전환 규칙의 범위 — `ChartActiveArcs` 가 같은 id 로 낸다.)
        data-chart-spotlight-arc={filterId}
        {...(isActive ? { "data-chart-active-arc": "" } : {})}
        style={{
          transform: spotlight.arcGrow
            ? `scale(${grown.toFixed(4)})`
            : `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`,
          ...(spotlight.arcGrow
            ? {
                transformOrigin: `${Number(props.cx)}px ${Number(props.cy)}px`,
              }
            : {}),
          opacity: active !== null && !isActive ? spotlight.arc : 1,
        }}
      >
        {drawn}
      </g>
    );
  }
  // 감싸는 `<g>` 는 늘 둔다 — 가리킨 호만 감싸면 가리킴이 옮겨 갈 때마다 호 요소가 다시 만들어진다. 눌러서 초점을 받은
  //   조각 (Recharts 가 모양에 `tabIndex: -1` 을 넘긴다) 이 사라지면 초점이 body 로 빠져 방향키 · Escape 가 그림 상자에
  //   닿지 않는다.
  return (
    <g
      {...(active !== null && ci === active
        ? { filter: `url(#${filterId})`, "data-chart-active-arc": "" }
        : {})}
    >
      {drawn}
    </g>
  );
}

export function chartActiveSector<P extends object>(
  filterId: string,
  Shape: ComponentType<P>,
  /** 가리킴 강조 (`hoverStyle: spotlight`) — 밝히는 대신 가리킨 조각을 옮기고 나머지를 흐린다. */
  spotlight?: ChartSpotlight,
) {
  return (
    <ChartArcShape filterId={filterId} shape={Shape} spotlight={spotlight} />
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

/** 툴팁 한 줄 — 색 띠 (있으면) + 이름 + 값. */
export interface ChartTooltipRow {
  /** 색 띠의 CSS 색 (`seriesVar` · `paintVar`) — 없으면 띠를 내지 않는다. */
  color?: string;
  label: string;
  text: string;
  /** 값 뒤의 덧붙임 (점유율 · 증감률 — ADR-352 Phase 2). */
  note?: ReactNode;
  /** 툴팁에만 나오는 상세 행. */
  field?: boolean;
}

/** 툴팁이 보이는 줄 수 상한 — 넘는 줄은 「…N more」 한 줄로 (reaviz `TooltipTemplate` 15). */
export const CHART_TOOLTIP_MAX_ROWS = 15;

const singleLine = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

/**
 * 그림과 화면이 겹치는 부분을 그림 좌표로 바꾼다. 한 줄은 시리즈명·값 또는 남은 개수다.
 *
 * 값 한 줄도 들어가지 않는 낮은 그림 (표의 칸 안 sparkline — ADR-352 G7) 은 툴팁을 화면의 맨 위 층 (`popover`) 에 올린다:
 * 그림과 칸이 자르지 않고, 자리는 같은 식으로 화면 안에 잡는다.
 */
function useTooltipBounds(size?: ChartSize) {
  const ref = useRef<HTMLDivElement>(null);
  const [capacity, setCapacity] = useState(CHART_TOOLTIP_MAX_ROWS + 1);
  const width = size?.width;
  const height = size?.height;
  useLayoutEffect(() => {
    const tip = ref.current;
    const plot = tip?.parentElement;
    const win = tip?.ownerDocument.defaultView;
    if (!tip || !plot || !win || !width || !height) return;
    const viewport = win.visualViewport;
    let lifted = false;
    const lift = (on: boolean) => {
      if (on === lifted || !tip.showPopover) return;
      lifted = on;
      if (on) {
        tip.popover = "manual";
        Object.assign(tip.style, {
          position: "fixed",
          right: "auto",
          bottom: "auto",
          margin: "0",
        });
        tip.showPopover();
      } else {
        tip.hidePopover();
        tip.popover = null;
        Object.assign(tip.style, { position: "absolute", left: "0", top: "0" });
      }
    };
    const fit = () => {
      const box = plot.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const sx = width / box.width;
      const sy = height / box.height;
      const x = viewport?.offsetLeft ?? 0;
      const y = viewport?.offsetTop ?? 0;
      const right =
        x + (viewport?.width ?? win.document.documentElement.clientWidth);
      const bottom =
        y + (viewport?.height ?? win.document.documentElement.clientHeight);
      let minX = Math.max(0, (x - box.left) * sx);
      let minY = Math.max(0, (y - box.top) * sy);
      let maxX = Math.min(width, (right - box.left) * sx);
      let maxY = Math.min(height, (bottom - box.top) * sy);
      // 그림이 화면 밖이면 감춘다 — 겹친 영역이 없어 눌린 「…N more」 조각이 화면 끝에 남는다.
      const offscreen = maxX <= minX || maxY <= minY;
      tip.style.visibility = offscreen ? "hidden" : "";
      if (offscreen) return;
      const title = tip.firstElementChild?.getBoundingClientRect();
      const row = tip.children[1]?.getBoundingClientRect();
      if (title && row?.height) {
        // 위아래 같은 padding + border. 줄 높이에는 테마·폰트·시리즈 색 띠가 모두 반영된다.
        const inset = title.top - tip.getBoundingClientRect().top;
        const around = 2 * inset + title.height;
        lift(box.height < around + row.height);
        if (lifted) {
          tip.style.left = `${box.left}px`;
          tip.style.top = `${box.top}px`;
          minX = x - box.left;
          minY = y - box.top;
          maxX = right - box.left;
          maxY = bottom - box.top;
        }
        const space = (maxY - minY) / (lifted ? 1 : sy) - around;
        setCapacity(
          Math.min(
            CHART_TOOLTIP_MAX_ROWS + 1,
            Math.max(0, Math.floor(space / row.height)),
          ),
        );
      }
      tip.style.setProperty("--tip-left", `${minX}px`);
      tip.style.setProperty("--tip-top", `${minY}px`);
      tip.style.setProperty("--tip-right", `${maxX}px`);
      tip.style.setProperty("--tip-bottom", `${maxY}px`);
    };
    fit();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(fit);
    observer?.observe(tip);
    win.addEventListener("scroll", fit, true);
    win.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    viewport?.addEventListener("resize", fit);
    return () => {
      lift(false);
      observer?.disconnect();
      win.removeEventListener("scroll", fit, true);
      win.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
      viewport?.removeEventListener("resize", fit);
    };
  }, [width, height]);
  return { ref, capacity };
}

/**
 * hover 툴팁 — 시리즈 · scatter · family 툴팁 셋이 이 컴포넌트 하나를 그린다 (사용자 결정 2026-11-30, reaviz
 * `TooltipTemplate` 대조): 제목은 값 줄보다 한 단계 큰 글자 (rule `chart.tooltipTitleFontSize`), 값 줄 앞에는 그
 * 시리즈 · 칸의 색 띠 (5 × 줄 글자 높이), 줄이 15 를 넘으면 나머지는 개수만. 표면 (색 · 모서리 · 여백) 은 S2
 * Tooltip 값 그대로다 (`CHART_TOOLTIP_SURFACE`).
 */
export function ChartTooltip({
  title,
  rows,
  style,
  target,
  size,
  motion,
}: {
  title: string;
  rows: readonly ChartTooltipRow[];
  /** 그림에 붙이는 툴팁의 자리와 그림 상자 크기. */
  style?: CSSProperties;
  size?: ChartSize;
  /** family 툴팁이 가리키는 대상 id (`data-chart-target`). */
  target?: string;
  /** 자리 이동의 전환 규칙이 읽는 표시 (`ChartDetailTooltip`). */
  motion?: string;
}) {
  const { ref, capacity } = useTooltipBounds(size);
  const limit = Math.min(
    CHART_TOOLTIP_MAX_ROWS,
    rows.length > capacity ? Math.max(0, capacity - 1) : capacity,
  );
  const shown = rows.slice(0, limit);
  const more = rows.length - shown.length;
  return (
    <div
      ref={ref}
      className="react-aria-Chart-tooltip"
      role="status"
      {...(target !== undefined ? { "data-chart-target": target } : {})}
      {...(motion ? { "data-chart-tooltip-motion": motion } : {})}
      style={{ ...CHART_TOOLTIP_SURFACE, ...style }}
    >
      <div
        data-chart-tooltip-title=""
        style={{
          ...singleLine,
          fontSize: "var(--chart-tooltip-title-font-size)",
          lineHeight: "var(--chart-tooltip-title-line-height)",
        }}
      >
        {title}
      </div>
      {shown.map((row, i) => (
        <div
          key={i}
          data-chart-tooltip-row=""
          style={{
            display: "grid",
            gridTemplateColumns: row.color
              ? "auto minmax(0, max-content) auto"
              : "minmax(0, max-content) auto",
            alignItems: "center",
            justifyContent: "start",
            gap: 6,
          }}
        >
          {row.color ? (
            <span
              aria-hidden="true"
              data-chart-tooltip-swatch=""
              style={{
                width: 5,
                height: "1.25em",
                background: row.color,
              }}
            />
          ) : null}
          <span style={singleLine}>{row.label}</span>
          <span style={singleLine}>
            {row.text}
            {row.note ? <> ({row.note})</> : null}
          </span>
        </div>
      ))}
      {more > 0 ? (
        <div
          data-chart-tooltip-more=""
          style={singleLine}
        >{`…${more} more`}</div>
      ) : null}
    </div>
  );
}
