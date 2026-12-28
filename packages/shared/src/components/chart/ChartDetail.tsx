/**
 * ADR-352 Phase 2 — 상세 툴팁 (상세 행 · 비교 · 점유율 · 이동 방식), 값 축 배지, 가운데 활성 값, 고정 (버튼 · 대화상자).
 * 상세 설정을 켠 차트만 받는 chunk 다 (`chartDetailOn`) — 다른 차트의 첫 로드에 실리지 않는다.
 *
 * 고정의 조작 요소는 모두 RAC 다 (`Button` · `Popover` · `Dialog`). 그림 영역 listbox 밖의 형제로 그린다 — 안에 두면
 * 누르기 · 키가 그림 영역으로 올라가 두 번 처리된다. 그림 안 누르기 · Enter · Space 는 `useChartTargets` 가 맡는다.
 */
import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { Button, Dialog, Heading, Popover } from "react-aria-components";
import { useLocalizedStringFormatter } from "@react-aria/i18n";
import {
  centerTotalLabels,
  radialCenterY,
  chartAxisBadgeOf,
  chartHintOf,
  chartShareWhole,
  chartTargetDetails,
  chartValueFormatter,
  pieCenterTextY,
  resolveNumberPresentation,
  type ChartDetailOf,
  type ChartProps,
  type ChartRow,
  type ChartSize,
  type ChartTarget,
  type Rect,
} from "@composition/rendering";
import { CHART_TOOLTIP_SURFACE, ChartTooltip } from "./chartInteraction";
import type { ChartTooltipRow } from "./chartInteraction";
import { chartTargetTooltipStyle, type ChartPin } from "./chartTargets";
import {
  ChartHintContext,
  ChartHintLine,
  paintVar,
  renderText,
  seriesVar,
} from "./svgDecorations";

const STRINGS = {
  "en-US": {
    pin: "Pin details",
    unpin: "Unpin details",
    close: "Close",
    unknown: "not available",
    event: "Event",
    lost: "The pinned item is no longer shown",
  },
  "ko-KR": {
    pin: "상세 고정",
    unpin: "고정 해제",
    close: "닫기",
    unknown: "계산할 수 없음",
    event: "사건",
    lost: "고정한 항목이 더 이상 보이지 않습니다",
  },
};
const useStrings = () =>
  useLocalizedStringFormatter(STRINGS, "@composition/chart-detail");

/** 계산할 수 없는 값 — 화면은 줄표, 낭독은 이유. */
function Unknown() {
  const strings = useStrings();
  return <span aria-label={strings.format("unknown")}>—</span>;
}

const percent = (ratio: number, signed: boolean) => {
  const v = Math.round(ratio * 1000) / 10;
  return `${signed && v > 0 ? "+" : ""}${v}%`;
};

/** 한 판본의 상세 조회 — 행 · 대상 · 설정이 바뀔 때만 색인을 다시 만든다. */
function useDetails(
  props: ChartProps,
  rows: readonly ChartRow[],
  targets: readonly ChartTarget[],
): ChartDetailOf {
  return useMemo(
    () => chartTargetDetails(props, rows, targets),
    [props, rows, targets],
  );
}

function detailRows(
  detail: ReturnType<ChartDetailOf>,
  eventLabel: string,
): {
  title: string;
  rows: ChartTooltipRow[];
} {
  return {
    title: detail.title,
    rows: [
      ...detail.rows.map((row) => ({
        label: row.label,
        text: row.text,
        ...(row.paint
          ? { color: paintVar(row.paint) }
          : row.series !== undefined
            ? { color: seriesVar(row.series) }
            : {}),
        ...(row.share !== undefined || row.change !== undefined
          ? {
              note: (
                <>
                  {row.share !== undefined ? (
                    <span data-chart-share="">
                      {row.share === null ? (
                        <Unknown />
                      ) : (
                        percent(row.share, false)
                      )}
                    </span>
                  ) : null}
                  {row.share !== undefined && row.change !== undefined
                    ? " · "
                    : null}
                  {row.change !== undefined ? (
                    <span data-chart-change="">
                      {row.change === null ? (
                        <Unknown />
                      ) : (
                        percent(row.change, true)
                      )}
                    </span>
                  ) : null}
                </>
              ),
            }
          : {}),
      })),
      ...detail.fields.map((field) => ({
        label: field.label,
        text: field.text ?? "—",
        field: true,
      })),
      ...detail.events.map((text) => ({
        label: eventLabel,
        text,
        field: true,
      })),
    ],
  };
}

/** 이동 방식 — 용수철은 조금 지나쳤다 돌아온다 (CSS `linear()`). 동작 줄이기에서는 규칙이 걸리지 않는다. */
const MOTION: Record<string, string> = {
  eased: "160ms ease-out",
  spring:
    "420ms linear(0,.32 12%,.77 25%,1.05 38%,1.09 46%,1.02 62%,.99 75%,1)",
};
/** 툴팁 · 안내선 · 가리킨 점 · 축 배지가 같은 방식으로 옮겨 간다 (ADR-352 Phase 7) — 이 style 이 든 차트 안에만 듣는다. */
const motionCss = (how: string) => {
  const over = (...props: string[]) =>
    `transition:${props.map((prop) => `${prop} ${how}`).join()}`;
  return `@media (prefers-reduced-motion:no-preference){@scope{[data-chart-tooltip-motion],[data-chart-spotlight-pill]{${over("transform")}}[data-chart-active-points] circle{${over("cx", "cy")}}[data-chart-spotlight-guide] rect,[data-chart-spotlight-lines] clipPath rect,[data-chart-guide] rect{${over("x", "y", "width", "height")}}}}`;
};

export interface ChartDetailInput {
  props: ChartProps;
  /** 대상의 `rows` 가 가리키는 행 (그린 행). */
  rows: readonly ChartRow[];
  targets: readonly ChartTarget[];
}

export function ChartDetailTooltip({
  props,
  rows,
  targets,
  target,
  size,
  plot,
  horizontal,
  pinned,
  ...place
}: ChartDetailInput & {
  target: ChartTarget;
  size: ChartSize;
  plot: Rect;
  horizontal: boolean;
  pinned: boolean;
  at?: { x: number; y: number } | null;
  top?: number;
  span?: { from: number; to: number };
}) {
  const strings = useStrings();
  const detailOf = useDetails(props, rows, targets);
  const detail = detailOf(target);
  const motion = MOTION[props.tooltipMotion ?? ""];
  return (
    <>
      {motion ? <style>{motionCss(motion)}</style> : null}
      {chartAxisBadgeOf(props, false).value ? (
        <ValueBadge
          props={props}
          target={target}
          plot={plot}
          horizontal={horizontal}
          size={size}
        />
      ) : null}
      {props.centerValue && props.centerValue !== "total" ? (
        <ActiveCenter
          props={props}
          targets={targets}
          target={target}
          size={size}
        />
      ) : null}
      {props.hintText?.trim() ? (
        <ActiveHint detail={detail} size={size} />
      ) : null}
      {pinned ? null : (
        <ChartTooltip
          {...detailRows(detail, strings.format("event"))}
          size={size}
          target={target.id}
          style={chartTargetTooltipStyle(target, place)}
          {...(motion ? { motion: props.tooltipMotion } : {})}
        />
      )}
    </>
  );
}

/** 값 축 배지 — 가리킨 첫 계열의 점을 지나는 선과, 값 축 쪽 끝의 값. 배지 표면은 범주 배지와 같다. */
function ValueBadge({
  props,
  target,
  plot,
  horizontal,
  size,
}: {
  props: ChartProps;
  target: ChartTarget;
  plot: Rect;
  horizontal: boolean;
  size: ChartSize;
}) {
  const format = useMemo(
    () => chartValueFormatter(resolveNumberPresentation(props).numberFormat),
    [props],
  );
  const point = target.points?.[0];
  const raw = target.entries.find((e) => e.si === point?.si)?.raw;
  if (!point || raw === undefined) return null;
  const line: CSSProperties = horizontal
    ? { left: point.x, top: plot.y, width: 0, height: plot.h }
    : { left: plot.x, top: point.y, width: plot.w, height: 0 };
  return (
    <div aria-hidden="true" data-chart-value-badge={format(raw)}>
      <div
        data-chart-value-guide=""
        style={{
          position: "absolute",
          ...line,
          [horizontal ? "borderLeft" : "borderTop"]:
            "1px dashed var(--chart-axis, currentColor)",
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          height: "calc(var(--chart-pill-height, 24px) * .75)",
          paddingInline: "calc(var(--chart-pill-padding-x, 12px) / 2)",
          borderRadius: "var(--chart-pill-radius)",
          // (고대비 — 범주 배지와 같다.)
          forcedColorAdjust: "none",
          background: "var(--chart-pill-bg, CanvasText)",
          color: "var(--chart-pill-text, Canvas)",
          fontSize: "var(--chart-tooltip-font-size)",
          lineHeight: 1,
          whiteSpace: "nowrap",
          pointerEvents: "none",
          // 값 축 글자 자리에 세우되 차트 상자 밖으로 나가지 않는다 (`100%` = 배지 자신의 크기).
          left: 0,
          top: 0,
          transform: horizontal
            ? `translate(clamp(0px, calc(${point.x}px - 50%), calc(${size.width}px - 100%)), min(${plot.y + plot.h + 4}px, calc(${size.height}px - 100%)))`
            : `translate(max(0px, calc(${plot.x - 4}px - 100%)), clamp(0px, calc(${point.y}px - 50%), calc(${size.height}px - 100%)))`,
        }}
      >
        {format(raw)}
      </div>
    </div>
  );
}

/**
 * 가운데 활성 값 (`centerValue`) — 가리킨 조각의 값 (또는 비율) 과 이름. 합계 글자와 같은 배치 함수라 자리 · 크기가 같다.
 * 합계 글자는 host 가 가리키는 동안 숨긴다.
 */
function ActiveCenter({
  props,
  targets,
  target,
  size,
}: {
  props: ChartProps;
  targets: readonly ChartTarget[];
  target: ChartTarget;
  size: ChartSize;
}) {
  // 차트 글자의 크기 — 그림 안에서 읽는다 (그림 상자는 문서의 크기를 물려받는다).
  const [fontSize, setFontSize] = useState(0);
  // (점 대상 — 레이어의 점 — 은 고리의 자리만 빌린다.)
  const arc = target.arc ?? targets.find((t) => t.arc)?.arc;
  // 구멍 = 가장 안쪽 조각의 안 반지름.
  const hole = targets.reduce(
    (r, t) =>
      [t.arc, ...(t.arcs ?? [])].reduce(
        (own, a) => (a ? Math.min(own, a.r0) : own),
        r,
      ),
    Infinity,
  );
  // (서식 전 값이 없는 대상 — 레이어의 점 — 에서는 합계가 남는다.)
  if (!target.entries.some((entry) => entry.raw !== undefined))
    return (
      <style>{`@scope{[data-chart-family] text[data-chart-focus][data-chart-dim]{opacity:1}}`}</style>
    );
  const value = target.entries.reduce(
    (total, entry) => total + (entry.raw ?? 0),
    0,
  );
  const whole = chartShareWhole(targets.flatMap((t) => t.entries));
  const format = chartValueFormatter(
    resolveNumberPresentation(props).numberFormat,
  );
  const text =
    props.centerValue === "share"
      ? whole !== null
        ? percent(value / whole, false)
        : "—"
      : format(value);
  return (
    <>
      {/* (scene host 의 합계 글자는 표식이다 — 가리키는 동안 이 자리를 비운다. 흐려지는 글자는 그것뿐이다.) */}
      <style>{`@scope{[data-chart-family] text[data-chart-focus][data-chart-dim]{display:none}}`}</style>
      <svg
        aria-hidden="true"
        data-chart-active-center={text}
        ref={(node) => {
          const drawn = node?.parentElement?.querySelector(".recharts-surface");
          if (drawn)
            setFontSize(parseFloat(getComputedStyle(drawn).fontSize) || 0);
        }}
        width={size.width}
        height={size.height}
        style={{
          fontSize,
          position: "absolute",
          left: 0,
          top: 0,
          pointerEvents: "none",
          overflow: "visible",
        }}
      >
        {arc && fontSize > 0
          ? centerTotalLabels(
              arc.cx,
              radialCenterY(
                props,
                pieCenterTextY(arc.cy, hole, props.pieSpan === "half"),
                hole,
              ),
              hole,
              value,
              target.title,
              fontSize,
              () => text,
            ).map((mark, i) => renderText(mark, `active-${i}`))
          : null}
      </svg>
    </>
  );
}

/** 안내문 줄의 가리킨 값 (`hintText`) — 쉬는 글자와 같은 자리. 낭독은 툴팁이 한다. */
function ActiveHint({
  detail,
  size,
}: {
  detail: ReturnType<ChartDetailOf>;
  size: ChartSize;
}) {
  const hint = useContext(ChartHintContext);
  const rows = detail.rows.map((row) => ({
    label: row.label,
    text: row.text,
    ...(row.change != null
      ? { note: percent(row.change, true) }
      : row.share != null
        ? { note: percent(row.share, false) }
        : {}),
  }));
  return hint ? (
    <ChartHintLine
      state="active"
      mark={chartHintOf(hint, detail, rows)}
      size={size}
    />
  ) : null;
}

const PIN_SIZE = 24;

/**
 * 대화상자가 서는 기준점 — 고정한 대상의 자리. 버튼은 화면 밖으로 스크롤된 대상도 고정하므로, 열 때 한 번 보이는 화면 안으로
 * 옮긴다 (그 뒤의 스크롤은 그대로 따라간다). Popover 앞의 형제라 이 effect 가 먼저 돌아 첫 배치부터 옮긴 자리를 읽는다.
 */
function PinAnchor({
  anchor,
  x,
  y,
}: {
  anchor: RefObject<HTMLDivElement | null>;
  x: number;
  y: number;
}) {
  useLayoutEffect(() => {
    const node = anchor.current;
    if (!node) return;
    const { left, top } = node.getBoundingClientRect();
    const into = (at: number, size: number) =>
      Math.min(Math.max(at, 0), size) - at;
    node.style.transform = `translate(${into(left, window.innerWidth)}px,${into(top, window.innerHeight)}px)`;
  }, [anchor]);
  return (
    <div
      ref={anchor}
      aria-hidden="true"
      style={{ position: "absolute", left: x, top: y, width: 0, height: 0 }}
    />
  );
}

/** 고정 버튼 · 고정한 상세 대화상자. */
export function ChartPinControl({
  props,
  rows,
  targets,
  pin,
  offset = 0,
}: ChartDetailInput & {
  pin: ChartPin;
  /** 같은 모서리의 다른 버튼 (「Show all」) 만큼 비켜 선다. */
  offset?: number;
}) {
  const strings = useStrings();
  const anchor = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [nudge, setNudge] = useState(0);
  const detailOf = useDetails(props, rows, targets);
  const { target } = pin;
  const detail = target
    ? detailRows(detailOf(target), strings.format("event"))
    : null;
  return (
    <>
      <Button
        ref={button}
        data-chart-pin=""
        aria-label={strings.format(target ? "unpin" : "pin")}
        onPress={() => (target ? pin.close() : pin.open())}
        style={({ isHovered, isFocusVisible }) => ({
          position: "absolute",
          top: 0,
          right: offset,
          width: PIN_SIZE,
          height: PIN_SIZE,
          minWidth: 0,
          minHeight: 0,
          margin: 0,
          padding: 4,
          border: 0,
          borderRadius: "var(--chart-tooltip-radius)",
          background: "transparent",
          color: "var(--chart-text, currentColor)",
          opacity: target || isHovered || isFocusVisible ? 1 : 0.7,
          outline: isFocusVisible
            ? "2px solid var(--focus-ring-color, Highlight)"
            : "none",
          zIndex: 4,
        })}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width={16}
          height={16}
          fill={target ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 17v5M9 10.8V4H7V2h10v2h-2v6.8l3 3.2v3H6v-3z" />
        </svg>
      </Button>
      {target ? (
        <PinAnchor key={target.id} anchor={anchor} x={target.x} y={target.y} />
      ) : null}
      <span
        role="status"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clipPath: "inset(50%)",
        }}
      >
        {pin.lost ? strings.format("lost") : ""}
      </span>
      {target && detail ? (
        <Popover
          isOpen
          isNonModal
          onOpenChange={(open) => {
            if (open) return;
            // 설치본 RAC 는 비모달 Popover 를 스크롤에서 닫는다 (`useCloseOnScroll`). 고정은 남기고 자리만 다시 잡는다 —
            //   `offset` 이 바뀌면 RAC 가 위치를 다시 계산한다.
            if (window.event?.type === "scroll") setNudge((n) => 1 - n);
            else pin.close();
          }}
          // 고정은 닫기 · Escape · 고정 버튼으로만 푼다 — 다른 곳을 누르거나 초점이 옮겨 가도 남는다.
          shouldCloseOnInteractOutside={() => false}
          triggerRef={anchor}
          // (좁은 창에서는 옆에 설 자리가 없다 — 아래에 두면 RAC 가 창 안으로 맞춘다.)
          placement={window.innerWidth < 640 ? "bottom" : "right top"}
          offset={12 + nudge / 100}
          // (표면은 대화상자가 그린다 — 공용 Popover 의 상자 · 여백이 겹치면 상자가 둘로 보인다.)
          style={{
            maxWidth: "min(360px, calc(100vw - 32px))",
            width: "max-content",
            minWidth: 0,
            padding: 0,
            border: 0,
            background: "transparent",
            boxShadow: "none",
          }}
        >
          <Dialog
            data-chart-pinned={target.id}
            ref={(node) => {
              // Popover 는 포털에 있다 — 차트의 팔레트 · 툴팁 변수를 그대로 옮긴다.
              if (!node || !button.current) return;
              const style = getComputedStyle(button.current);
              for (const name of style)
                if (name.startsWith("--chart-"))
                  node.style.setProperty(name, style.getPropertyValue(name));
            }}
            style={{
              ...CHART_TOOLTIP_SURFACE,
              display: "block",
              boxSizing: "border-box",
              width: "auto",
              minWidth: 160,
              boxShadow: "var(--shadow-lg)",
              maxHeight: "min(50vh, 360px)",
              overflow: "auto",
              overflowWrap: "anywhere",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "start",
                gap: 12,
                borderBottom: "1px solid currentColor",
                paddingBottom: 4,
                marginBottom: 4,
              }}
            >
              <Heading
                slot="title"
                style={{
                  flex: 1,
                  margin: 0,
                  fontSize: "var(--chart-tooltip-title-font-size)",
                  lineHeight: "var(--chart-tooltip-title-line-height)",
                  fontWeight: "inherit",
                  color: "inherit",
                }}
              >
                {detail.title}
              </Heading>
              <Button
                aria-label={strings.format("close")}
                onPress={pin.close}
                style={({ isFocusVisible }) => ({
                  flex: "none",
                  width: PIN_SIZE,
                  height: PIN_SIZE,
                  minWidth: 0,
                  minHeight: 0,
                  padding: 0,
                  border: 0,
                  background: "transparent",
                  color: "inherit",
                  fontSize: 16,
                  lineHeight: 1,
                  outline: isFocusVisible ? "2px solid currentColor" : "none",
                })}
              >
                ×
              </Button>
            </div>
            <dl style={{ margin: 0 }}>
              {detail.rows.map((row, i) => (
                <div
                  key={i}
                  data-chart-pinned-row=""
                  style={{ display: "flex", gap: 12, alignItems: "baseline" }}
                >
                  <dt style={{ flex: 1 }}>
                    {row.color ? (
                      <span
                        aria-hidden="true"
                        style={{
                          display: "inline-block",
                          width: 8,
                          height: 8,
                          marginInlineEnd: 6,
                          background: row.color,
                        }}
                      />
                    ) : null}
                    {row.label}
                  </dt>
                  <dd style={{ margin: 0, textAlign: "end" }}>
                    {row.text}
                    {row.note ? <> ({row.note})</> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </Dialog>
        </Popover>
      ) : null}
    </>
  );
}
