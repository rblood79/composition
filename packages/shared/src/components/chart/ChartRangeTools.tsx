/**
 * ADR-352 Phase 3 — 구간 도구 줄 (기간 · 확대 · 축소 · 이동) 과 개요의 두 손잡이. 켠 차트만 받는 chunk 다.
 *
 * 조작 요소는 모두 RAC 다 (`Toolbar` · `Button` · `ToggleButton` · `Slider`). 그림 영역 listbox 밖의 형제로 그린다. 휠 ·
 * 끌기는 `chartPanZoom.ts` 가 그림 영역에 직접 붙인다.
 */
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ChunkBoundary } from "../../chunk/ChunkBoundary";
import { chunkFailure } from "../../chunk/ChunkFailure";
import { chunkLazy } from "../../chunk/chunkLazy";
import {
  Button,
  Slider,
  SliderThumb,
  SliderTrack,
  ToggleButton,
  Toolbar,
} from "react-aria-components";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  chartLastRange,
  chartPaintVar,
  chartPanRange,
  chartRangeSlots,
  chartRangeToolBoxes,
  CHART_OVERVIEW_HANDLE,
  CHART_RANGE_TOOL_RADIUS,
  chartHoldGlyph,
  chartZoomRange,
  sameChartRange,
  type ChartMetrics,
  type ChartProps,
  type ChartRange,
  type ChartRangeToolBox,
  type ChartSize,
  type Rect,
} from "@composition/rendering";
import type {
  BrushRange,
  ChartView,
  chartScenePoint,
} from "./chartInteraction";
import type { ChartHold, ChartMoment } from "./source/chartSource";
import type { ChartExportJob } from "./explore/ChartExport";
import type { ChartExportFailure } from "./explore/exportSvg";
import {
  attachChartPanZoom,
  attachChartRangeEscape,
  type ChartPanZoomInput,
} from "./chartPanZoom";

// ADR-352 Phase 5 — 표를 열 때 · 처음 내려받을 때 받는다.
const DataTable = chunkLazy(() =>
  import("./explore/ChartTable").then((m) => ({ default: m.ChartTable })),
);
const Export = chunkLazy(() =>
  import("./explore/ChartExport").then((m) => ({ default: m.ChartExport })),
);

type Vars = Record<string, string | number | boolean> | undefined;
const STRINGS = {
  "en-US": {
    tools: "Chart range",
    all: "Show all",
    in: "Zoom in",
    out: "Zoom out",
    prev: "Move back",
    next: "Move forward",
    pan: "Drag to move",
    days: (v: Vars) => `Last ${v?.n} days`,
    items: (v: Vars) => `Last ${v?.n} items`,
    handles: "Shown range",
    start: (v: Vars) => `Range start, ${v?.at}`,
    end: (v: Vars) => `Range end, ${v?.at}`,
    outside: "No data in the selected range",
    hold: "Pause updates",
    resume: "Follow updates",
    table: "Show as table",
    svg: "Download SVG",
    png: "Download PNG",
    empty: "Nothing to save",
    size: "Too large to save as PNG. Use a smaller scale.",
    font: "The fonts could not be loaded. Try again.",
    image: "The image could not be made. Try again.",
  },
  "ko-KR": {
    tools: "차트 구간",
    all: "전체 보기",
    in: "확대",
    out: "축소",
    prev: "이전으로 이동",
    next: "다음으로 이동",
    pan: "끌어서 이동",
    days: (v: Vars) => `최근 ${v?.n}일`,
    items: (v: Vars) => `최근 ${v?.n}개`,
    handles: "표시 구간",
    start: (v: Vars) => `구간 시작, ${v?.at}`,
    end: (v: Vars) => `구간 끝, ${v?.at}`,
    outside: "선택한 구간에 데이터가 없습니다",
    hold: "갱신 멈추기",
    resume: "최신으로",
    table: "표로 보기",
    svg: "SVG 내려받기",
    png: "PNG 내려받기",
    empty: "저장할 그림이 없습니다",
    size: "PNG 로 저장하기에 너무 큽니다. 배율을 줄여 주세요.",
    font: "글꼴을 읽지 못했습니다. 다시 시도해 주세요.",
    image: "그림을 만들지 못했습니다. 다시 시도해 주세요.",
  },
};

/** 내려받기 파일을 받지 못했다 — 누른 일을 거두고 까닭을 적는다 (다시 누르면 다시 받는다). */
function ChartExportUnloaded({ onFail }: { onFail: () => void }) {
  const fail = useEffectEvent(onFail);
  useEffect(() => fail(), []);
  return null;
}

export interface ChartRangeToolsProps {
  view: ChartView;
  props: ChartProps;
  size: ChartSize;
  /** 이 차트의 metrics (`withChartPropMetrics` 를 지난 것 — 도구 줄 자리가 든 padding). */
  metrics: ChartMetrics;
  /** 그림 영역 요소 — 휠 · 끌기를 붙인다. */
  surface: HTMLElement | null;
  /** 화면 자리 → scene 좌표 (host 가 준다 — 여기서 import 하면 host 의 chunk 가 나뉜다). */
  pointOf: typeof chartScenePoint;
  plot: Rect;
  horizontal: boolean;
  /** 멈춤 (ADR-352 Phase 4). */
  hold?: ChartHold;
  /** 지금 보이는 것 (ADR-352 Phase 5) — 표 · 내려받기가 읽는다. */
  moment: ChartMoment;
  /** 개요 — 그린 범주의 자리 · 이름과 지금 구간. */
  overview?: {
    centers: readonly number[];
    labels: readonly string[];
    shown: BrushRange | null;
    onChange: (range: BrushRange) => void;
  };
}

export const toolStyle = (
  box: ChartRangeToolBox,
  state: {
    isHovered: boolean;
    isFocusVisible: boolean;
    isDisabled: boolean;
    isSelected?: boolean;
  },
): CSSProperties => ({
  position: "absolute",
  left: box.x,
  top: box.y,
  width: box.w,
  height: box.h,
  minWidth: 0,
  minHeight: 0,
  margin: 0,
  padding: 0,
  boxSizing: "border-box",
  // (Canvas 의 정지한 모양과 같다 — `chartRangeToolMarks`: 고른 것은 축 색 테두리와 격자 색 0.35.)
  border: `1px solid var(${state.isSelected ? "--chart-axis" : "--chart-grid"}, currentColor)`,
  borderRadius: CHART_RANGE_TOOL_RADIUS,
  background:
    state.isSelected || state.isHovered
      ? "color-mix(in srgb, var(--chart-grid) 35%, transparent)"
      : "transparent",
  color: "var(--chart-text, currentColor)",
  fontSize: "inherit",
  fontWeight: "inherit",
  lineHeight: 1,
  opacity: state.isDisabled ? 0.4 : 1,
  outline: state.isFocusVisible ? "2px solid currentColor" : "none",
  outlineOffset: 1,
});

export function ChartRangeTools({
  view,
  props,
  size,
  metrics,
  surface,
  pointOf,
  plot,
  horizontal,
  overview,
  hold,
  moment,
}: ChartRangeToolsProps) {
  const strings = useLocalizedStringFormatter(
    STRINGS,
    "@composition/chart-range",
  );
  const { axis, range } = view;
  const boxes = useMemo(
    () => chartRangeToolBoxes(props, size, metrics),
    [props, size, metrics],
  );
  const zoomed = range !== null;
  const zoomBy = (factor: number, anchor: number): boolean => {
    if (!axis) return false;
    const next = chartZoomRange(axis, range, factor, anchor);
    if (sameChartRange(range, next)) return false;
    view.set(next);
    return true;
  };
  const live = axis && range ? chartRangeSlots(axis, range) : null;
  const total = axis?.slots.length ?? 0;
  const shift = (by: number) => {
    if (axis && range) view.set(chartPanRange(axis, range, by));
  };
  /** 한 번에 옮기는 칸 — 보이는 폭의 절반. */
  const page = live
    ? Math.max(1, Math.round((live.to - live.from + 1) / 2))
    : 1;

  const wheel = props.zoomControls === true;
  const from = useRef<ChartRange | null>(null);
  const input: ChartPanZoomInput = {
    wheel,
    ratioAt: (clientX, clientY) => {
      if (!surface) return null;
      const p = pointOf(surface, clientX, clientY);
      if (
        p.x < plot.x ||
        p.x > plot.x + plot.w ||
        p.y < plot.y ||
        p.y > plot.y + plot.h
      )
        return null;
      return horizontal
        ? (p.y - plot.y) / Math.max(1, plot.h)
        : (p.x - plot.x) / Math.max(1, plot.w);
    },
    owns: (ratio) => {
      if (!axis || !range) return false;
      if (!overview) return view.panning;
      const { centers, shown } = overview;
      if (!shown) return false;
      const at = horizontal ? plot.y + ratio * plot.h : plot.x + ratio * plot.w;
      return at > centers[shown.from]! && at < centers[shown.to]!;
    },
    // (개요는 전체를 그대로 둔다 — 휠은 구간의 폭을 바꾸되 기준은 구간의 가운데다.)
    zoom: (factor, anchor) => zoomBy(factor, overview ? 0.5 : anchor),
    begin: () => {
      from.current = range;
    },
    pan: (by) => {
      if (!axis || !from.current) return;
      const own = chartRangeSlots(axis, from.current);
      if (!own) return;
      // 상세는 그림을 끌고 (보이는 폭 기준), 개요는 구간을 끈다 (전체 폭 기준, 반대 방향).
      view.set(
        chartPanRange(
          axis,
          from.current,
          overview ? -by * (total - 1) : by * (own.to - own.from + 1),
        ),
      );
    },
    end: (cancelled) => {
      if (cancelled) view.set(from.current);
      from.current = null;
    },
    take: (taken) => {
      view.taken.current = taken;
    },
  };
  const latest = useRef(input);
  useLayoutEffect(() => {
    latest.current = input;
  });
  const listens = wheel || overview !== undefined;
  useEffect(
    () =>
      surface && listens ? attachChartPanZoom(surface, latest) : undefined,
    [surface, listens],
  );

  const controls = useRef<HTMLDivElement>(null);
  const escape = useRef<{ reset: () => boolean }>({ reset: () => false });
  useLayoutEffect(() => {
    escape.current.reset = () => {
      if (zoomed) view.reset();
      return zoomed;
    };
  });
  useEffect(
    () =>
      controls.current
        ? attachChartRangeEscape(controls.current, escape)
        : undefined,
    [],
  );

  const [tabled, setTabled] = useState(false);
  const showsTable = tabled && props.tableView === true;
  const [job, setJob] = useState<ChartExportJob | null>(null);
  const [failure, setFailure] = useState<ChartExportFailure | null>(null);
  const scope = `chart-tools-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  /** 화면에 적힌 상태 글자 (일부 결과 · 멈춤) — 파일에도 남긴다. */
  const noticeNow = (): ChartExportJob["notice"] => {
    const el = controls.current
      ?.closest(".react-aria-Chart")
      ?.querySelector<HTMLElement>(":scope > .react-aria-ChartNotice");
    return el?.textContent
      ? { text: el.textContent, x: el.offsetLeft, y: el.offsetTop }
      : null;
  };
  const p = metrics.padding;
  const pad =
    typeof p === "number" ? { top: p, right: p, bottom: p, left: p } : p;

  const time = axis?.scale === "time";
  const button = (box: ChartRangeToolBox) => {
    switch (box.tool) {
      case "preset": {
        const own = axis ? chartLastRange(axis, box.last!) : null;
        return (
          <ToggleButton
            key={`p${box.last}`}
            data-chart-range-tool={`last-${box.last}`}
            aria-label={strings.format(time ? "days" : "items", {
              n: box.last!,
            })}
            isSelected={zoomed && sameChartRange(range, own)}
            // (전체보다 긴 기간은 전체 보기와 같다.)
            onChange={() => view.set(own)}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </ToggleButton>
        );
      }
      case "pan":
        return (
          <ToggleButton
            key={box.tool}
            data-chart-range-tool={box.tool}
            aria-label={strings.format("pan")}
            isSelected={view.panning}
            onChange={view.setPanning}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </ToggleButton>
        );
      case "table":
        return (
          <ToggleButton
            key={box.tool}
            data-chart-range-tool={box.tool}
            aria-label={strings.format("table")}
            isDisabled={moment.early}
            isSelected={showsTable}
            onChange={setTabled}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </ToggleButton>
        );
      case "svg":
      case "png": {
        const format = box.tool;
        return (
          <Button
            key={format}
            data-chart-range-tool={format}
            aria-label={strings.format(format)}
            isDisabled={moment.early}
            onPress={() => {
              // (저장하는 동안 끄지 않고 흘린다 — 끄면 키보드의 초점이 사라진다.)
              if (job) return;
              setFailure(null);
              setJob({ format, moment, size, notice: noticeNow() });
            }}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </Button>
        );
      }
      case "hold":
        return (
          <Button
            key={box.tool}
            data-chart-range-tool={box.tool}
            data-held={hold?.held || undefined}
            aria-label={strings.format(hold?.held ? "resume" : "hold")}
            isDisabled={!hold}
            onPress={() => hold?.toggle()}
            style={(state) =>
              toolStyle(box, { ...state, isSelected: hold?.held === true })
            }
          >
            <svg
              aria-hidden="true"
              width={12}
              height={12}
              style={{ display: "block", margin: "auto" }}
            >
              <path
                d={chartHoldGlyph(6, 6, hold?.held)}
                fill={hold?.held ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth={1.5}
              />
            </svg>
          </Button>
        );
      case "all":
        return (
          <ToggleButton
            key={box.tool}
            data-chart-range-tool={box.tool}
            aria-label={strings.format("all")}
            isSelected={!zoomed}
            onChange={view.reset}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </ToggleButton>
        );
      default: {
        // (방문자 도구는 `chartVisitToolBoxes` 의 것이다 — 여기 오지 않는다.)
        const tool = box.tool as "in" | "out" | "prev" | "next";
        const off =
          tool === "in"
            ? total <= 2 || (live !== null && live.to - live.from < 2)
            : tool === "out"
              ? !zoomed
              : tool === "prev"
                ? !live || live.from === 0
                : !live || live.to === total - 1;
        return (
          <Button
            key={tool}
            data-chart-range-tool={tool}
            aria-label={strings.format(tool)}
            isDisabled={off}
            onPress={() => {
              if (tool === "in") zoomBy(0.5, 0.5);
              else if (tool === "out") zoomBy(2, 0.5);
              else shift(tool === "prev" ? -page : page);
            }}
            style={(state) => toolStyle(box, state)}
          >
            {box.text}
          </Button>
        );
      }
    }
  };
  return (
    <div
      ref={controls}
      data-chart-tools={scope}
      style={{ display: "contents" }}
    >
      {job ? (
        <ChunkBoundary
          fallback={null}
          failed={() => (
            <ChartExportUnloaded
              onFail={() => {
                setJob(null);
                setFailure("image");
              }}
            />
          )}
        >
          <Export
            job={job}
            onDone={(why) => {
              setJob(null);
              setFailure(why);
            }}
          />
        </ChunkBoundary>
      ) : null}
      {boxes.length > 0 ? (
        <Toolbar
          aria-label={strings.format("tools")}
          data-chart-range-tools=""
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: 0,
            height: 0,
            fontSize: metrics.fontSize,
            zIndex: 4,
          }}
        >
          {boxes.map(button)}
        </Toolbar>
      ) : null}
      {showsTable ? (
        <>
          {/* (도구 줄 뒤 — 표 버튼에서 Tab 하면 표다.) 그림은 가리기만 한다 (초점 · 낭독에서도 빠진다) — 도구 줄 · 경로 표시줄은 남고, 표시줄 안의 가지 범례 버튼은
              그림과 같이 가린다. */}
          <style>{`:has(>[data-chart-tools="${scope}"])>:not([data-chart-tools],[data-chart-drill]),:has(>[data-chart-tools="${scope}"])>[data-chart-drill]>[data-chart-legend-key]{visibility:hidden}`}</style>
          <ChunkBoundary fallback={null} failed={chunkFailure}>
            <DataTable
              moment={moment}
              size={size}
              box={{
                x: pad.left,
                y: pad.top,
                w: Math.max(0, size.width - pad.left - pad.right),
                h: Math.max(0, size.height - pad.top - pad.bottom),
              }}
            />
          </ChunkBoundary>
        </>
      ) : null}
      {overview && overview.centers.length > 1 ? (
        <OverviewHandles
          {...overview}
          plot={plot}
          horizontal={horizontal}
          label={strings.format("handles")}
          thumb={(end, at) => strings.format(end ? "end" : "start", { at })}
        />
      ) : null}
      {zoomed && boxes.length === 0 ? (
        <ChartZoomReset onPress={view.reset} />
      ) : null}
      {failure ? (
        <div
          role="status"
          data-chart-export-failed={failure}
          style={{
            position: "absolute",
            right: pad.right,
            top: pad.top,
            padding: "4px 8px",
            fontSize: metrics.fontSize,
            color: "var(--chart-text, currentColor)",
            background: "var(--chart-tooltip-bg, Canvas)",
            border: "1px solid var(--chart-grid, currentColor)",
            borderRadius: CHART_RANGE_TOOL_RADIUS,
            pointerEvents: "none",
            zIndex: 5,
          }}
        >
          {strings.format(failure)}
        </div>
      ) : null}
      {view.outside ? (
        <div
          role="status"
          data-chart-range-outside=""
          style={{
            position: "absolute",
            left: plot.x,
            top: plot.y + plot.h / 2 + metrics.fontSize,
            width: plot.w,
            textAlign: "center",
            fontSize: metrics.fontSize,
            color: "var(--chart-text, currentColor)",
            pointerEvents: "none",
          }}
        >
          {strings.format("outside")}
        </div>
      ) : null}
    </div>
  );
}

/** 손잡이의 누르기 자리 (px). 그린 막대는 `CHART_OVERVIEW_HANDLE`. */
const HANDLE = 24;

/**
 * 개요의 두 손잡이 — RAC Slider 한 줄 (값 = 그린 범주의 자리). 자리는 범주의 실제 좌표다 (시간 축은 고르지 않다). 세로로
 * 놓인 범주 (가로 막대) 는 위가 처음이라 값을 뒤집는다 — RAC 의 세로 Slider 는 아래가 처음이다.
 */
function OverviewHandles({
  centers,
  labels,
  shown,
  onChange,
  plot,
  horizontal,
  label,
  thumb,
}: NonNullable<ChartRangeToolsProps["overview"]> & {
  plot: Rect;
  horizontal: boolean;
  label: string;
  thumb: (end: boolean, at: string) => string;
}) {
  const max = centers.length - 1;
  const own = shown ?? { from: 0, to: max };
  const { thick, long, radius } = CHART_OVERVIEW_HANDLE;
  const value = horizontal
    ? [max - own.to, max - own.from]
    : [own.from, own.to];
  return (
    <Slider
      aria-label={label}
      // (폼의 Slider 모양 — 라벨 줄 · 트랙 높이 — 을 받지 않는다: 자리는 그림 영역 전체다.)
      className="chart-overview"
      data-chart-overview=""
      orientation={horizontal ? "vertical" : "horizontal"}
      minValue={0}
      maxValue={max}
      step={1}
      value={value}
      onChange={(next) => {
        const [a, b] = next as number[];
        const range = horizontal
          ? { from: max - b!, to: max - a! }
          : { from: a!, to: b! };
        // (한 점으로 접히면 구간이 아니다 — 옮긴 손잡이가 상대의 바로 옆에 선다.)
        if (range.from >= range.to) {
          if (range.from !== own.from) range.from = range.to - 1;
          else range.to = range.from + 1;
        }
        onChange(range);
      }}
      style={{
        position: "absolute",
        left: plot.x,
        top: plot.y,
        width: plot.w,
        height: plot.h,
        pointerEvents: "none",
        zIndex: 3,
      }}
    >
      <SliderTrack
        className="chart-overview-track"
        style={{ position: "absolute", inset: 0 }}
      >
        {[0, 1].map((index) => {
          const end = horizontal ? index === 0 : index === 1;
          const slot = end ? own.to : own.from;
          const at = (centers[slot] ?? 0) - (horizontal ? plot.y : plot.x);
          return (
            <SliderThumb
              key={index}
              className="chart-overview-thumb"
              index={index}
              aria-label={thumb(end, labels[slot] ?? "")}
              data-chart-overview-handle={end ? "end" : "start"}
              style={({ isFocusVisible, isDragging }) => ({
                left: horizontal ? "50%" : at,
                top: horizontal ? at : "50%",
                bottom: "auto",
                transform: "translate(-50%, -50%)",
                width: HANDLE,
                height: HANDLE,
                display: "grid",
                placeItems: "center",
                background: "transparent",
                border: 0,
                pointerEvents: "auto",
                cursor: horizontal ? "ns-resize" : "ew-resize",
                outline: isFocusVisible ? "2px solid currentColor" : "none",
                borderRadius: CHART_RANGE_TOOL_RADIUS,
                opacity: isDragging ? 1 : 0.9,
              })}
            >
              <span
                aria-hidden="true"
                style={{
                  width: horizontal ? long : thick,
                  height: horizontal ? thick : long,
                  borderRadius: radius,
                  background: chartPaintVar("neutral"),
                  forcedColorAdjust: "none",
                }}
              />
            </SliderThumb>
          );
        })}
      </SliderTrack>
    </Slider>
  );
}

/** 확대 중일 때 오른쪽 위 「Show all」 — 누르면 전체 보기. */
function ChartZoomReset({ onPress }: { onPress: () => void }) {
  return (
    <Button
      data-chart-zoom-reset=""
      aria-label="Show all (reset zoom)"
      onPress={onPress}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        height: 24,
        padding: "0 10px",
        borderRadius: 12,
        border: "1px solid var(--chart-grid, currentColor)",
        background: "var(--chart-tooltip-bg, Canvas)",
        color: "inherit",
        fontSize: 11.5,
        zIndex: 4,
      }}
    >
      Show all
    </Button>
  );
}
