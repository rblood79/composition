import { openGanttDialog } from "./ganttDialogTarget";
import { SCHEDULE_WEEK_DAYS } from "./schedulePeriod";
import { tokenToCSSVar } from "@composition/rendering/renderers/utils/tokenResolver";
import { ganttBarColorOf, GANTT_BAR_OPACITY } from "../rule/ganttBarColors";
import { ganttTimeAxis, timelineDayText } from "./tableTimelineDates";
import { useScheduleDrag } from "./scheduleDrag";
import { writeGanttView } from "./ganttViewChange";
import { GanttSlot } from "./ganttSlot.components";
import {
  ganttLabelOutside,
  ganttLaneHeight,
  GANTT_BASELINE,
  GANTT_GROUP,
  GANTT_LINK,
  GANTT_OFF_DAY,
  ganttTickText,
  GANTT_METRICS as metrics,
  GANTT_TODAY,
} from "../rule/tableTimeline";
import { catalogRadiusVar } from "../rule/themeRadius";
import { catalogGanttLineCss } from "./tableCellMerge";
import { Tooltip, TooltipTrigger } from "react-aria-components/Tooltip";
import { Button } from "react-aria-components/Button";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import {
  ganttBinding,
  ganttAccess,
  ganttDraft,
  saveGanttTask,
  type GanttDraft,
  type GanttScene,
  type GanttBar,
} from "./tableTimelineEditing";
import {
  ganttProgressHitLeft,
  ganttProgressHitWidth,
  ganttResizeHitWidth,
  useGanttDrag,
} from "./tableTimelineGesture";
import { ganttWords } from "../document/ganttLabels";
import { useCatalogLocalized } from "./localizedStrings";
import {
  scheduleRefusalText,
  scheduleRefusalWords,
} from "./scheduleWriteRules";
import { tableTimelineZoomStep, type TableTimelineState } from "./tableState";
import type { CatalogCompositionRoot } from "./compositionRoot";
import {
  GanttFocusTooltip,
  GanttSpotlight,
  relightGanttCell,
} from "./ganttSpotlight";
import {
  ganttArrowPath,
  ganttBendPath,
  type GanttLink,
} from "./tableTimelineLinks";
import { useGanttScene } from "./useGanttScene";
import { createLazyParts } from "../../utils/lazyParts";
import {
  ganttLineAt,
  ganttOffDayTint,
  ganttTodayFade,
  ganttTrackBackground,
} from "./ganttTrackBackground";

const GanttBarDetail = createLazyParts(
  () => import("./ganttBarTooltip.components"),
).part("GanttBarDetail", ({ bar }: { bar: GanttBar }) => bar.label);

/** The axis's own lines: the theme's thin border width (`catalogGanttLineCss` — the Canvas reads its px). */
const thin = catalogGanttLineCss();
const percent = (n: number) => 100 * n + "%";
const region = (x: number, w: number): CSSProperties => ({
  position: "absolute",
  left: percent(x),
  width: percent(w),
  top: 0,
  bottom: 0,
});
const subdued = tokenToCSSVar("{color.neutral-subdued}");

const BODY_VARS = [
  "--gantt-axis-left",
  "--gantt-axis-width",
  "--gantt-grid-image",
  "--gantt-grid-size",
  "--gantt-grid-position",
] as const;

/**
 * 2026-12-05 (사용자 「role="presentation" dom 요소에 ::after 로 세로 라인을 그리게 되면 1개로 전체
 * 높이 만큼」 · ReUI Gantt 의 `gantt-timeline-backdrop`): the body's grid and today line are drawn once,
 * by the RAC Table's body box (the virtualizer's content — as tall as every row, the unrendered
 * ones too), not per row. The header's time axis — one per Table, always rendered — gives that box
 * what it draws as the Table's CSS variables (`Table.css` — `[data-gantt-body]`): the axis' box in
 * the body (measured — left edge and width: a Task column drag moves it every frame) and the layers — the today
 * line on top (`ganttTodayFade`, ReUI's fading now indicator), then the grid (`ganttTrackBackground`).
 * One layer over the rows' paint and under the cells (`Table.css`): the bars · the pinned Task cells
 * cover the line, as in ReUI, and it crosses a shown row line (「Grid lines」 `both`) · a stripe.
 */
function useGanttBodyLayers(
  track: RefObject<HTMLSpanElement | null>,
  scene: GanttScene | undefined,
  enabled: boolean,
) {
  const grid = scene && enabled ? ganttTrackBackground(scene) : undefined;
  const today = scene?.today;
  useLayoutEffect(() => {
    const el = track.current;
    const table = el?.closest<HTMLElement>('[role="treegrid"], [role="grid"]');
    if (!el || !table || !grid) return;
    const content = table.firstElementChild as HTMLElement | null;
    // (The axis' box in the body — not to the body's end: shown columns may follow it, Start · End.)
    const place = () => {
      const box = el.getBoundingClientRect();
      const left = box.left - (content ?? table).getBoundingClientRect().left;
      table.style.setProperty("--gantt-axis-left", `${left}px`);
      table.style.setProperty("--gantt-axis-width", `${box.width}px`);
    };
    place();
    table.setAttribute("data-gantt-body", "");
    const layers = (value: unknown, todayLayer: string) =>
      [
        ...(today === undefined ? [] : [todayLayer]),
        ...(value ? [value] : []),
      ].join(", ") || "none";
    table.style.setProperty(
      "--gantt-grid-image",
      layers(grid.backgroundImage, ganttTodayFade),
    );
    table.style.setProperty(
      "--gantt-grid-size",
      layers(grid.backgroundSize, `${thin} 100%`),
    );
    table.style.setProperty(
      "--gantt-grid-position",
      layers(
        grid.backgroundPosition,
        today === undefined ? "" : ganttLineAt(today),
      ),
    );
    const resize = new ResizeObserver(place);
    resize.observe(el);
    if (content) resize.observe(content);
    return () => resize.disconnect();
  }, [track, grid, today]);
  // (Gone — the Table's vars and marker too.)
  useLayoutEffect(() => {
    const el = track.current;
    if (!enabled) return;
    return () => {
      const table = el?.closest<HTMLElement>(
        '[role="treegrid"], [role="grid"]',
      );
      if (!table) return;
      table.removeAttribute("data-gantt-body");
      for (const name of BODY_VARS) table.style.removeProperty(name);
    };
  }, [track, enabled]);
}

/** RAC owns the surrounding Column/Cell and the focusable task button. */
export default function TableTimelineColumn({
  root,
  owner,
  part,
  header,
  runtime,
  afterEdge = false,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  part: string;
  header: boolean;
  runtime?: CatalogDomRuntime;
  /** Right after the start side's edge column — its list header draws the line between them. */
  afterEdge?: boolean;
}) {
  const words = useCatalogLocalized(ganttWords);
  const scene = useGanttScene(root, owner, runtime);
  const track = useRef<HTMLSpanElement>(null);
  useGanttBodyLayers(track, scene, header);
  const drawn = useRef(scene);
  useLayoutEffect(() => {
    drawn.current = scene;
  });
  const change = useCallback(
    (view: TableTimelineState) =>
      writeGanttView(root, runtime, owner, drawn.current, view),
    [root, runtime, owner],
  );
  useLayoutEffect(() => {
    if (!header) relightGanttCell(track.current?.parentElement);
  }, [scene, part, header]);
  const jumpFocus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const key = jumpFocus.current;
    if (!key || !scene?.bars.has(key)) return;
    const bar = track.current?.querySelector<HTMLElement>(
      `[data-gantt-key="${CSS.escape(key)}"]`,
    );
    if (bar) {
      const target = bar.matches("button")
        ? bar
        : bar.closest<HTMLElement>('[role="gridcell"]');
      target?.focus({ preventScroll: true });
      jumpFocus.current = undefined;
    }
  }, [scene]);
  const view = scene?.view;
  const duration = scene?.duration;
  const [headerWidth, setHeaderWidth] = useState(560);
  useEffect(() => {
    const el = track.current;
    if ((!header && view?.barLabel !== "auto") || !el) return;
    const resize = new ResizeObserver(([entry]) => {
      setHeaderWidth(entry!.contentRect.width);
    });
    resize.observe(el);
    return () => resize.disconnect();
  }, [header, view?.barLabel]);
  // The wheel reads the view drawn last (a ref set after commit) and writes one view a frame: the
  // listener stays attached while the axis moves, and a burst of wheel events is one redraw.
  const latest = useRef({ view, duration });
  useLayoutEffect(() => {
    latest.current = { view, duration };
  });
  const wheelable = !!view && !!duration && !!runtime?.schedule?.tables;
  useEffect(() => {
    const el = track.current;
    if (!el || !wheelable) return;
    let pending: TableTimelineState | undefined;
    let frame = 0;
    const flush = () => {
      frame = 0;
      const next = pending;
      pending = undefined;
      if (next) change(next);
    };
    const wheel = (event: WheelEvent) => {
      const { duration } = latest.current;
      const view = pending ?? latest.current.view;
      if (!view || !duration) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width) return;
      let offset = view.offset;
      if (event.ctrlKey || event.metaKey) {
        const zoom = tableTimelineZoomStep(
          view.zoom,
          event.deltaY < 0 ? 1 : -1,
        );
        const focus = Math.min(
          1,
          Math.max(0, (event.clientX - rect.left) / rect.width),
        );
        offset = (offset ?? 0) + focus * duration * (1 / view.zoom - 1 / zoom);
        pending = { ...view, zoom, offset };
      } else {
        // The Table owns vertical wheel events. Horizontal movement pans the shared axis of every row.
        const dx = event.shiftKey ? event.deltaX || event.deltaY : event.deltaX;
        if (
          view.hidden?.includes("pan") ||
          !dx ||
          (!event.shiftKey && Math.abs(dx) < Math.abs(event.deltaY))
        )
          return;
        const px =
          event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.width : 1;
        offset =
          (offset ?? 0) + (dx * px * duration) / (rect.width * view.zoom);
        pending = { ...view, offset };
      }
      if (!frame) frame = requestAnimationFrame(flush);
      event.preventDefault();
      event.stopPropagation();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      if (frame) cancelAnimationFrame(frame);
      flush();
    };
  }, [change, wheelable]);
  const pan = useScheduleDrag(
    (event) => {
      if (
        !header ||
        !view ||
        !duration ||
        view.hidden?.includes("pan") ||
        (event.target as HTMLElement).closest("button,[role=button]")
      )
        return;
      const width = event.currentTarget.getBoundingClientRect().width;
      if (!width) return;
      return {
        preview(dx) {
          change({
            ...view,
            offset: view.offset - (dx * duration) / (width * view.zoom),
          });
        },
        restore() {},
        finish() {},
      };
    },
    () => {
      if (view) change(view);
    },
  );
  if (!scene) return null;
  const hidden = scene.offscreen.get(part);
  const firstBar = scene.byTrack.get(part)?.[0];
  const minHeight = firstBar
    ? ganttLaneHeight(scene.bars.get(firstBar)?.lanes ?? 1)
    : 0;
  return (
    <>
      {minHeight > 0 && (
        <span
          aria-hidden="true"
          style={{
            display: "block",
            height: minHeight,
            width: 1,
            pointerEvents: "none",
          }}
        />
      )}
      {!header && scene.trackOf.get(part)?.summary && (
        <span
          aria-hidden="true"
          data-gantt-group-band=""
          style={{
            position: "absolute",
            inset: 0,
            background: `color-mix(in srgb, ${tokenToCSSVar(GANTT_GROUP.band)} ${GANTT_GROUP.bandOpacity * 100}%, transparent)`,
            pointerEvents: "none",
          }}
        />
      )}
      {/* (Outside the track: a line goes on through the row line's pixel under the cell.) */}
      {!header &&
        !scene.hidden.has("dependencies") &&
        scene.lines.has(part) && <GanttLinks links={scene.lines.get(part)!} />}
      <span
        ref={track}
        {...(header ? pan.pointerProps : {})}
        data-gantt-track={header ? undefined : part}
        data-gantt-part={header ? "header" : "cell"}
        style={{
          display: header ? "grid" : "block",
          gridAutoRows: header ? "minmax(0, 1fr)" : undefined,
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          // (A body cell draws no grid: the Table's body draws it under the rows and the today line
          //  over them — `useGanttBodyLayers`; the bars · links over the line.)
          ...(header ? {} : { zIndex: 1 }),
        }}
      >
        {header &&
          scene.weekends.map((weekend) => (
            <span
              key={weekend.x}
              aria-hidden="true"
              data-gantt-weekend=""
              style={{
                ...region(weekend.x, weekend.width),
                top: scene.major.length ? "50%" : 0,
                backgroundColor: ganttOffDayTint(GANTT_OFF_DAY.headerOpacity),
                pointerEvents: "none",
              }}
            />
          ))}
        {header &&
          [scene.major, scene.minor].map((group, tier) =>
            group.length > 0 ? (
              <span
                key={tier}
                data-gantt-header-row={tier === 0 ? "periods" : "units"}
                style={{
                  position: "relative",
                  // The surrounding RAC Column supplies the header's bottom edge.
                  borderBottom:
                    tier === 0 ? `${thin} solid var(--border)` : undefined,
                  // (A unit cell the view cuts at the start keeps its whole width — its own line is
                  //  past the edge: the edge's line is the row's, as the cut cell's was.)
                  ...(tier === 1 && !afterEdge && (group[0]?.cell?.x ?? 0) < 0
                    ? { boxShadow: `inset ${thin} 0 0 var(--border)` }
                    : {}),
                }}
              >
                {group.map((tick) => (
                  <span
                    key={tick.x}
                    data-gantt-tick={tier}
                    title={tick.label}
                    style={{
                      // (A unit cell keeps its whole width — the track cuts it at the view's edge.)
                      ...region(
                        (tick.cell ?? tick).x,
                        (tick.cell ?? tick).width,
                      ),
                      boxSizing: "border-box",
                      alignContent: "center",
                      textAlign: tier === 0 ? "start" : "center",
                      fontSize: metrics.tickFont,
                      fontWeight: metrics.tickWeight,
                      color: subdued,
                      ...(tier === 1 && scene.scale === "day"
                        ? {
                            fontFamily: metrics.hourFontFamily,
                            letterSpacing: 0,
                          }
                        : {}),
                      lineHeight: "1.1",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                      // (At the axis's start, right after the start side's edge column, the
                      //  line is that column's — one pixel left, where its body cells draw it.)
                      borderInlineStart:
                        afterEdge && tick.x <= 0
                          ? `${thin} solid transparent`
                          : `${thin} solid var(--border)`,
                      paddingInlineStart: `calc(${metrics.tickInset}px - ${thin})`,
                      paddingInlineEnd: metrics.tickInset,
                    }}
                  >
                    {ganttTickText(
                      tick,
                      (tick.cell ?? tick).width * headerWidth,
                    )}
                  </span>
                ))}
              </span>
            ) : null,
          )}
        {/* (The body's today line is one, down the whole list — `useGanttBodyLayers`.) */}
        {header && scene.today !== undefined && (
          <>
            <span
              aria-hidden="true"
              data-gantt-today=""
              style={{
                ...region(scene.today, 0),
                width: thin,
                background: "var(--accent)",
              }}
            />
            <span
              aria-hidden="true"
              data-gantt-today-dot=""
              style={{
                position: "absolute",
                left: percent(scene.today),
                bottom: 0,
                width: GANTT_TODAY.dot,
                height: GANTT_TODAY.dot,
                marginLeft: -GANTT_TODAY.dot / 2,
                borderRadius: "50%",
                background: "var(--accent)",
                pointerEvents: "none",
              }}
            />
          </>
        )}
        {runtime && !header && (
          <GanttSlot
            root={root}
            owner={owner}
            runtime={runtime}
            scene={scene}
            part={part}
          />
        )}
        {!header &&
          !scene.hidden.has("baseline") &&
          scene.baselines.get(part)?.map((base, i) => (
            <span
              key={i}
              data-gantt-baseline={base.variance ?? ""}
              role="img"
              aria-label={[
                words.baseline,
                base.rangeLabel,
                base.variance && words[base.variance],
              ]
                .filter(Boolean)
                .join(", ")}
              title={[base.rangeLabel, base.variance && words[base.variance]]
                .filter(Boolean)
                .join(", ")}
              style={{
                ...region(base.x, base.width),
                top: percent((base.lane + GANTT_BASELINE.at) / base.lanes),
                bottom: "auto",
                height: GANTT_BASELINE.height,
                minWidth: base.milestone ? GANTT_BASELINE.height : 0,
                background: "var(--fg-muted)",
              }}
            />
          ))}
        {!header &&
          scene.byTrack.get(part)?.map((key) => {
            const bar = scene.bars.get(key)!;
            return bar.kind === "summary" ? (
              <span
                key={key}
                role="img"
                aria-label={bar.label}
                title={bar.label}
                data-gantt-key={key}
                data-gantt-bar="summary"
                style={barStyle(bar)}
              >
                {bar.progressWidth > 0 && (
                  <span
                    aria-hidden="true"
                    data-gantt-progress=""
                    style={{
                      ...region(0, bar.progressWidth / (bar.width || 1)),
                      backgroundColor: barTint(bar, "progress"),
                      borderRadius: metrics.summaryHeight / 2,
                    }}
                  />
                )}
                {(["start", "end"] as const)
                  .filter(
                    (edge) =>
                      !(edge === "start" ? bar.clippedStart : bar.clippedEnd),
                  )
                  .map((edge) => (
                    <span
                      key={edge}
                      aria-hidden="true"
                      data-gantt-summary-cap={edge}
                      style={{
                        position: "absolute",
                        [edge === "start" ? "left" : "right"]: 0,
                        top: "50%",
                        transform: "translateY(-50%)",
                        width: metrics.summaryCapWidth,
                        height: metrics.summaryCapHeight,
                        borderRadius: metrics.summaryCapWidth / 2,
                        backgroundColor: barTint(bar, "progress"),
                      }}
                    />
                  ))}
                {bar.task.progress !== undefined &&
                  !bar.clippedEnd &&
                  !scene.hidden.has("labels") && (
                    <span
                      aria-hidden="true"
                      data-gantt-summary-label=""
                      style={{
                        position: "absolute",
                        left: `calc(100% + ${metrics.outsideLabelGap}px)`,
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: subdued,
                        fontSize: metrics.labelFont,
                        lineHeight: 1,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {String(bar.task.progress) + "%"}
                    </span>
                  )}
              </span>
            ) : (
              <TimelineBar
                width={headerWidth}
                key={key}
                root={root}
                owner={owner}
                runtime={runtime}
                scene={scene}
                bar={bar}
              />
            );
          })}
        {!header &&
          !scene.hidden.has("indicators") &&
          runtime?.schedule?.tables &&
          hidden?.map((hidden) => (
            <Button
              key={hidden.side}
              data-gantt-offscreen={hidden.side}
              aria-label={hidden.title}
              onPress={() => {
                jumpFocus.current = hidden.key;
                const target = ganttTimeAxis(
                  scene.scale,
                  Date.parse(hidden.anchor),
                  scene.view.zoom,
                  0,
                  scene.zone,
                  root.environmentLocale || "en-US",
                  undefined,
                  undefined,
                  false,
                  SCHEDULE_WEEK_DAYS[scene.firstDay],
                );
                const offset =
                  hidden.instant < target.axis.start ||
                  hidden.instant >= target.axis.end
                    ? hidden.instant - (target.axis.start + target.axis.end) / 2
                    : 0;
                change({
                  ...scene.view,
                  anchor: hidden.anchor,
                  start: timelineDayText(target.activeStart),
                  end: timelineDayText(target.activeEnd),
                  offset,
                });
              }}
              style={{
                position: "absolute",
                [hidden.side]: metrics.offscreenChipInset,
                top: "50%",
                transform: "translateY(-50%)",
                boxSizing: "border-box",
                width: metrics.offscreenChip,
                height: metrics.offscreenChip,
                minHeight: 0,
                padding: 0,
                display: "grid",
                placeItems: "center",
                border: `${thin} solid var(--border)`,
                borderRadius: "50%",
                background: "var(--bg)",
                color: subdued,
                fontSize: metrics.labelFont,
                lineHeight: 1,
                cursor: "pointer",
              }}
            >
              {hidden.side === "left" ? "‹" : "›"}
            </Button>
          ))}
      </span>
    </>
  );
}

const linkWidth = "var(--gantt-link)";
/** From a milestone's moment to its left corner. */
const diamond = metrics.milestoneBounds / 2;
/** The dependency lines a row's cell draws — its slice of each, down to the next row's cell. A place on
 *  the rows' edge (0 · 1) is the middle of the row line's pixel between them. */
function GanttLinks({ links }: { links: readonly GanttLink[] }) {
  return (
    <svg
      aria-hidden="true"
      data-gantt-links=""
      style={
        {
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          overflow: "visible",
          clipPath: `inset(0 0 calc(-1 * ${thin}))`,
          zIndex: 1,
          pointerEvents: "none",
          color: tokenToCSSVar(GANTT_LINK.color),
          "--gantt-link": `calc(${thin} * ${GANTT_LINK.width})`,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: linkWidth,
          strokeLinejoin: "round",
        } as CSSProperties
      }
    >
      {links.map(({ from, to, violated, lines, bends, arrow, milestone }) => (
        <g
          key={from + "→" + to}
          data-gantt-link={violated ? "violated" : "normal"}
          data-gantt-from={from}
          data-gantt-to={to}
          style={violated ? { color: "var(--negative)" } : undefined}
        >
          {lines.map((line, i) =>
            violated ? (
              <line
                key={i}
                x1={percent(line.from.x)}
                y1={percent(line.from.y)}
                x2={percent(line.to.x)}
                y2={percent(line.to.y)}
                strokeDasharray={`${GANTT_LINK.dash} ${GANTT_LINK.dash}`}
                style={
                  line.from.y === line.to.y
                    ? { transform: `translateY(${edge(line.to.y)})` }
                    : undefined
                }
              />
            ) : (
              <rect
                key={i}
                style={linkLineStyle(
                  line,
                  milestone && i === lines.length - 1 ? diamond : 0,
                )}
              />
            ),
          )}
          {bends.map((bend, i) => (
            <LinkPart
              key={i}
              at={bend}
              d={ganttBendPath(bend, GANTT_LINK.radius)}
            />
          ))}
          {arrow && (
            <LinkPart
              at={arrow}
              d={ganttArrowPath(GANTT_LINK.arrow, milestone ? -diamond : 0)}
            />
          )}
        </g>
      ))}
    </svg>
  );
}

/** A px shape at a place in fractions of the cell. */
function LinkPart({ at, d }: { at: { x: number; y: number }; d: string }) {
  return (
    <svg x={percent(at.x)} y={percent(at.y)} style={{ overflow: "visible" }}>
      <path
        d={d}
        strokeLinecap="round"
        style={{ transform: `translateY(${edge(at.y)})` }}
      />
    </svg>
  );
}

const edge = (y: number) =>
  y === 0 ? `calc(${thin} / -2)` : y === 1 ? `calc(${thin} / 2)` : "0px";

/** A straight piece as a filled box — only a CSS length takes the elbow's px off a fraction. */
function linkLineStyle(
  { from, to, cut }: GanttLink["lines"][number],
  short: number,
) {
  const flat = from.y === to.y;
  const r = GANTT_LINK.radius;
  const start = `${percent(flat ? from.x : from.y)} + ${flat ? "0px" : edge(from.y)} + ${cut[0] ? r : 0}px`;
  const end = `${percent(flat ? to.x : to.y)} + ${flat ? "0px" : edge(to.y)} - ${cut[1] ? r : short}px`;
  // (A line that goes on into the next row crosses the whole pixel.)
  const on = !flat && !cut[1] ? edge(to.y) : "0px";
  const place = `calc(${start})`,
    length = `calc(${end} + ${on} - (${start}))`;
  const across = `calc(${percent(flat ? from.y : from.x)} + ${flat ? edge(from.y) : "0px"} - ${linkWidth} / 2)`;
  return {
    fill: "currentColor",
    stroke: "none",
    ...(flat
      ? { x: place, width: length, y: across, height: linkWidth }
      : { y: place, height: length, x: across, width: linkWidth }),
  } as CSSProperties;
}

function barTint(bar: GanttBar, layer: keyof typeof GANTT_BAR_OPACITY) {
  return `color-mix(in oklab, ${ganttBarColorOf(bar, tokenToCSSVar)} ${GANTT_BAR_OPACITY[layer] * 100}%, transparent)`;
}

function barStyle(bar: GanttBar): CSSProperties {
  const size =
    bar.kind === "milestone"
      ? metrics.milestoneBounds
      : bar.kind === "summary"
        ? metrics.summaryHeight
        : metrics.taskHeight;
  return {
    ...region(bar.x, bar.width),
    top: percent((bar.lane + 0.5) / bar.lanes),
    transform: "translateY(-50%)",
    bottom: "auto",
    height: `min(${size}px, ${100 / bar.lanes}%)`,
    ...(bar.kind === "milestone"
      ? { width: size, left: `calc(${percent(bar.x)} - ${size / 2}px)` }
      : {}),
    background: bar.kind === "milestone" ? "transparent" : barTint(bar, "base"),
    border: 0,
    padding: 0,
    minHeight: 0,
    minWidth: 0,
    boxSizing: "border-box",
    borderRadius:
      bar.kind === "summary"
        ? metrics.summaryHeight / 2
        : bar.kind === "task"
          ? catalogRadiusVar(metrics.taskRadius)
          : 0,
  };
}

/** The done part: a bar of its own over the base, the same corners at both ends (shadcn.io). */
function progressStyle(bar: GanttBar): CSSProperties {
  return {
    position: "absolute",
    pointerEvents: "none",
    insetInlineStart: 0,
    top: 0,
    bottom: 0,
    boxSizing: "border-box",
    width: percent(bar.progressWidth / (bar.width || 1)),
    backgroundColor: barTint(bar, "progress"),
    borderRadius: catalogRadiusVar(metrics.taskRadius),
  };
}

/** A refused drag's reason: beside its bar where there is more room, over a bar that leaves none. */
function failurePlace(bar: GanttBar, gap: number): CSSProperties {
  const before = Math.max(0, bar.x);
  const after = Math.max(0, 1 - bar.x - bar.width);
  if (bar.width > Math.max(before, after))
    return { left: percent(before), maxWidth: percent(bar.width) };
  return after >= before
    ? {
        left: `calc(${percent(bar.x + bar.width)} + ${gap}px)`,
        maxWidth: `calc(${percent(after)} - ${gap}px)`,
      }
    : {
        right: `calc(${percent(1 - bar.x)} + ${gap}px)`,
        maxWidth: `calc(${percent(before)} - ${gap}px)`,
      };
}

function TimelineBar({
  root,
  owner,
  runtime,
  scene,
  bar,
  width,
}: {
  width: number;
  root: CatalogCompositionRoot;
  owner: string;
  runtime?: CatalogDomRuntime;
  scene: GanttScene;
  bar: GanttBar;
}) {
  const binding = runtime && ganttBinding(root, owner, runtime);
  const access =
    scene && bar && runtime ? ganttAccess(binding, scene, bar) : undefined;
  const text = useCatalogLocalized(ganttWords);
  const button = useRef<HTMLButtonElement>(null);
  const refusals = useCatalogLocalized(scheduleRefusalWords);
  const [failure, setFailure] = useState<string>();
  // (Said until the person does the next thing.)
  useEffect(() => {
    if (!failure) return;
    const clear = () => setFailure(undefined);
    document.addEventListener("pointerdown", clear, true);
    document.addEventListener("keydown", clear, true);
    return () => {
      document.removeEventListener("pointerdown", clear, true);
      document.removeEventListener("keydown", clear, true);
    };
  }, [failure]);
  const commit = (
    opened: typeof binding,
    original: GanttDraft,
    draft: GanttDraft,
  ) => {
    let why: string = text.failed;
    const ok = saveGanttTask(
      root,
      owner,
      runtime,
      bar.key,
      opened,
      original,
      draft,
      (refusal) => {
        why = scheduleRefusalText(refusals, refusal);
      },
    );
    setFailure(ok ? undefined : why);
    announce(
      ok
        ? [draft.title, draft.start, draft.end].filter(Boolean).join(", ")
        : why,
    );
    return ok;
  };
  const drag = useGanttDrag(
    bar,
    scene,
    access,
    (before, after) => commit(binding, before, after),
    () => announce(text.cancelled),
  );

  const outside = ganttLabelOutside(
    scene.view.barLabel,
    bar.x * width,
    bar.width * width,
    width,
  );
  const handleStyle = {
    backgroundColor: ganttBarColorOf(bar, tokenToCSSVar),
  };
  return (
    <>
      {/* (At once, as the reference's — the lines it touches light up with it.) */}
      <TooltipTrigger delay={0} closeDelay={0}>
        <Button
          ref={button}
          {...drag.pointerProps}
          onPress={() => {
            if (drag.pressed()) {
              const draft = ganttDraft(bar.task, scene.zone);
              if (draft)
                openGanttDialog(root, owner, runtime, {
                  kind: "edit",
                  key: bar.key,
                  initial: draft,
                  binding,
                  bar,
                });
            }
          }}
          aria-label={bar.label}
          data-gantt-key={bar.key}
          data-gantt-bar={bar.kind}
          style={barStyle(bar)}
        >
          {({ isHovered, isFocusVisible }) => (
            <>
              {(isHovered || isFocusVisible) && (
                <GanttSpotlight bar={button} itemKey={bar.key} />
              )}
              {isFocusVisible && <GanttFocusTooltip bar={button} />}
              {bar.kind === "task" && (
                <>
                  <span data-gantt-progress="" style={progressStyle(bar)} />
                  {access?.end &&
                    !scene.hidden.has("resize") &&
                    bar.task.resizable !== false &&
                    (["start", "end"] as const)
                      .filter(
                        (edge) =>
                          !(edge === "start"
                            ? bar.clippedStart
                            : bar.clippedEnd),
                      )
                      .map((edge) => (
                        <span
                          key={edge}
                          data-gantt-hit-area={edge}
                          style={{
                            width: ganttResizeHitWidth,
                            ...(edge === "start" ? { left: 0 } : { right: 0 }),
                          }}
                        >
                          <span data-gantt-handle={edge} style={handleStyle} />
                        </span>
                      ))}
                  {access?.progress && (
                    <span
                      data-gantt-hit-area="progress"
                      style={{
                        left: ganttProgressHitLeft(
                          percent(bar.progressWidth / (bar.width || 1)),
                        ),
                        width: ganttProgressHitWidth,
                      }}
                    >
                      <span data-gantt-handle="progress" style={handleStyle} />
                    </span>
                  )}
                </>
              )}
              {bar.kind === "task" &&
                !outside &&
                !scene.hidden.has("labels") && (
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      inset: `0 ${metrics.labelInset}px`,
                      color: "var(--fg)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      textAlign: "left",
                      whiteSpace: "nowrap",
                      pointerEvents: "none",
                      fontSize: metrics.labelFont,
                      fontWeight: metrics.labelWeight,
                      lineHeight: `${metrics.taskHeight}px`,
                    }}
                  >
                    {bar.task.title}
                  </span>
                )}
              {bar.kind === "milestone" && (
                <span
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: barTint(bar, "milestone"),
                    clipPath: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
                  }}
                />
              )}
            </>
          )}
        </Button>
        <Tooltip style={{ maxWidth: "min(28em, 100vw)" }}>
          <GanttBarDetail
            bar={bar}
            scene={scene}
            color={handleStyle.backgroundColor}
          />
        </Tooltip>
      </TooltipTrigger>
      {bar.kind === "task" && outside && !scene.hidden.has("labels") && (
        <span
          aria-hidden="true"
          data-gantt-outside-label=""
          style={{
            position: "absolute",
            left: `calc(${percent(bar.x + bar.width)} + ${metrics.outsideLabelGap}px)`,
            right: 0,
            top: percent((bar.lane + 0.5) / bar.lanes),
            transform: "translateY(-50%)",
            color: "var(--fg)",
            fontSize: metrics.labelFont,
            fontWeight: metrics.labelWeight,
            textAlign: "left",
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          {bar.task.title}
        </span>
      )}
      {failure && (
        <span
          data-gantt-failure=""
          style={{
            position: "absolute",
            ...failurePlace(bar, metrics.outsideLabelGap),
            top: percent((bar.lane + 0.5) / bar.lanes),
            transform: "translateY(-50%)",
            color: "var(--negative)",
            background: "var(--bg)",
            fontSize: metrics.labelFont,
            fontWeight: metrics.labelWeight,
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
            overflow: "hidden",
            pointerEvents: "none",
          }}
        >
          {failure}
        </span>
      )}
    </>
  );
}
