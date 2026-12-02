import { tokenToCSSVar } from "@composition/rendering/renderers/utils/tokenResolver";
import { ganttBarColor, GANTT_BAR_OPACITY } from "../rule/ganttBarColors";
import { ganttTimeAxis, timelineDayText } from "./tableTimelineDates";
import { useScheduleDrag } from "./scheduleDrag";
import { GanttSlot } from "./ganttSlot.components";
import {
  ganttLabelOutside,
  ganttLaneHeight,
  GANTT_OFF_DAY,
  ganttTickText,
  GANTT_METRICS as metrics,
} from "../rule/tableTimeline";
import { Tooltip, TooltipTrigger } from "react-aria-components/Tooltip";
import { Button } from "react-aria-components/Button";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import {
  ganttBinding,
  ganttAccess,
  ganttDraft,
  saveGanttTask,
  deleteGanttSchedule,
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
import {
  GanttTaskDialog,
  ganttWords,
} from "./tableTimelineControls.components";
import { useCatalogLocalized } from "./localizedStrings";
import { tableTimelineZoomStep, type TableTimelineState } from "./tableState";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useGanttScene } from "./useGanttScene";

const percent = (n: number) => 100 * n + "%";
const region = (x: number, w: number): CSSProperties => ({
  position: "absolute",
  left: percent(x),
  width: percent(w),
  top: 0,
  bottom: 0,
});
const offDayTint = (opacity: number) =>
  `color-mix(in oklab, var(--bg-muted) ${opacity * 100}%, transparent)`;
const offDayStripe = `color-mix(in oklab, var(--border) ${GANTT_OFF_DAY.stripeOpacity * 100}%, transparent)`;
const subdued = tokenToCSSVar("{color.neutral-subdued}");
const offDayStripeStart = GANTT_OFF_DAY.period - GANTT_OFF_DAY.stripeWidth;
const offDayHatch = `repeating-linear-gradient(${GANTT_OFF_DAY.angle}deg, transparent 0 ${offDayStripeStart}px, ${offDayStripe} ${offDayStripeStart}px ${GANTT_OFF_DAY.period}px)`;

/** RAC owns the surrounding Column/Cell and the focusable task button. */
export default function TableTimelineColumn({
  root,
  owner,
  part,
  header,
  runtime,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  part: string;
  header: boolean;
  runtime?: CatalogDomRuntime;
}) {
  const words = useCatalogLocalized(ganttWords);
  const scene = useGanttScene(root, owner, runtime);
  const track = useRef<HTMLSpanElement>(null);
  const change = useCallback(
    (view: TableTimelineState) =>
      runtime?.schedule?.tables?.setTableState(owner, { timeline: view }),
    [runtime, owner],
  );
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
  useEffect(() => {
    const el = track.current;
    if (!el || !view || !duration || !runtime?.schedule?.tables) return;
    let offset = view.offset;
    const wheel = (event: WheelEvent) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width) return;
      if (event.ctrlKey || event.metaKey) {
        const zoom = tableTimelineZoomStep(
          view.zoom,
          event.deltaY < 0 ? 1 : -1,
        );
        const focus = Math.min(
          1,
          Math.max(0, (event.clientX - rect.left) / rect.width),
        );
        offset += focus * duration * (1 / view.zoom - 1 / zoom);
        change({ ...view, zoom, offset });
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
        offset += (dx * px * duration) / (rect.width * view.zoom);
        change({ ...view, offset });
      }
      event.preventDefault();
      event.stopPropagation();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [change, view, duration, runtime]);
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
        }}
      >
        {!header &&
          !scene.hidden.has("grid") &&
          scene.view.timelineLines === "both" && (
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: "auto 0 0",
                borderBottom: "1px solid var(--border)",
                pointerEvents: "none",
              }}
            />
          )}
        {scene.weekends.map((weekend) => (
          <span
            key={weekend.x}
            aria-hidden="true"
            data-gantt-weekend=""
            style={{
              ...region(weekend.x, weekend.width),
              top: header && scene.major.length ? "50%" : 0,
              backgroundColor: offDayTint(
                header
                  ? GANTT_OFF_DAY.headerOpacity
                  : GANTT_OFF_DAY.bodyOpacity,
              ),
              backgroundImage: header ? undefined : offDayHatch,
              pointerEvents: "none",
            }}
          />
        ))}
        {!header &&
          !scene.hidden.has("grid") &&
          scene.view.timelineLines !== "none" &&
          scene.minor.map((tick) => (
            <span
              aria-hidden="true"
              key={tick.x}
              style={{
                ...region(tick.x, 0),
                borderInlineStart: "1px solid var(--border)",
                opacity: 0.4,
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
                    tier === 0 ? "1px solid var(--border)" : undefined,
                }}
              >
                {group.map((tick) => (
                  <span
                    key={tick.x}
                    data-gantt-tick={tier}
                    title={tick.label}
                    style={{
                      ...region(tick.x, tick.width),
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
                      borderInlineStart: "1px solid var(--border)",
                      paddingInlineStart: metrics.tickInset - 1,
                      paddingInlineEnd: metrics.tickInset,
                    }}
                  >
                    {ganttTickText(tick, tick.width * headerWidth)}
                  </span>
                ))}
              </span>
            ) : null,
          )}
        {!header &&
          !scene.hidden.has("dependencies") &&
          (scene.lines.get(part) ?? []).map((line, i) => (
            <span
              key={"edge" + i}
              aria-hidden="true"
              data-gantt-link={line.violated ? "violated" : "normal"}
              style={{
                position: "absolute",
                pointerEvents: "none",
                left: percent(line.x),
                top: percent(line.y),
                width: line.width ? percent(line.width) : 1,
                height: line.height ? percent(line.height) : 1,
                background: line.violated
                  ? `repeating-linear-gradient(${line.width ? "to right" : "to bottom"}, var(--negative) 0 3px, transparent 3px 6px)`
                  : "var(--fg-muted)",
              }}
            >
              {line.arrow && (
                <span
                  style={{
                    position: "absolute",
                    right: 0,
                    top: -2,
                    width: 4,
                    height: 5,
                    background: line.violated
                      ? "var(--negative)"
                      : "var(--fg-muted)",
                    clipPath: "polygon(0 0,100% 50%,0 100%)",
                  }}
                />
              )}
            </span>
          ))}
        {scene.today !== undefined && (
          <span
            aria-hidden="true"
            data-gantt-today=""
            style={{
              ...region(scene.today, 0),
              width: 1,
              background: "var(--accent)",
            }}
          />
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
                top: percent((base.lane + 0.82) / base.lanes),
                bottom: "auto",
                height: 3,
                minWidth: base.milestone ? 3 : 0,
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
                border: "1px solid var(--border)",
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

function barTint(bar: GanttBar, layer: keyof typeof GANTT_BAR_OPACITY) {
  return `color-mix(in oklab, ${ganttBarColor(bar.task.color, tokenToCSSVar)} ${GANTT_BAR_OPACITY[layer] * 100}%, transparent)`;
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
          ? metrics.taskRadius
          : 0,
  };
}

/** The fill follows the bar's corners: both ends once it is full (ReUI clips it to the bar). */
function progressStyle(bar: GanttBar): CSSProperties {
  const full = bar.progressWidth >= bar.width;
  const r = metrics.taskRadius;
  return {
    position: "absolute",
    pointerEvents: "none",
    insetInlineStart: 0,
    top: 0,
    bottom: 0,
    boxSizing: "border-box",
    width: percent(bar.progressWidth / (bar.width || 1)),
    backgroundColor: barTint(bar, "progress"),
    borderRadius: full ? r : `${r}px 0 0 ${r}px`,
    borderInlineEnd:
      !full && bar.progressWidth > 0
        ? `1px solid ${barTint(bar, "progressEdge")}`
        : undefined,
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
  const [dialog, setDialog] = useState<{
    draft: GanttDraft;
    bar: GanttBar;
    binding: typeof binding;
  }>();
  const [failure, setFailure] = useState(false);
  const commit = (
    opened: typeof binding,
    original: GanttDraft,
    draft: GanttDraft,
  ) => {
    const ok = saveGanttTask(
      root,
      owner,
      runtime,
      bar.key,
      opened,
      original,
      draft,
    );
    setFailure(!ok);
    announce(
      ok
        ? [draft.title, draft.start, draft.end].filter(Boolean).join(", ")
        : text.failed,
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
    backgroundColor: ganttBarColor(bar.task.color, tokenToCSSVar),
  };
  return (
    <>
      <TooltipTrigger>
        <Button
          {...drag.pointerProps}
          onPress={() => {
            if (drag.pressed()) {
              const draft = ganttDraft(bar.task, scene.zone);
              if (draft) setDialog({ draft, binding, bar });
            }
          }}
          aria-label={bar.label}
          data-gantt-key={bar.key}
          data-gantt-bar={bar.kind}
          style={barStyle(bar)}
        >
          {bar.kind === "task" && (
            <>
              <span data-gantt-progress="" style={progressStyle(bar)} />
              {access?.end &&
                !scene.hidden.has("resize") &&
                bar.task.resizable !== false &&
                (["start", "end"] as const)
                  .filter(
                    (edge) =>
                      !(edge === "start" ? bar.clippedStart : bar.clippedEnd),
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
          {bar.kind === "task" && !outside && !scene.hidden.has("labels") && (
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
        </Button>
        <Tooltip>{bar.label}</Tooltip>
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
      {failure && !dialog && (
        <span
          style={{ position: "absolute", inset: 0, background: "var(--bg)" }}
        >
          {text.failed}
        </span>
      )}
      {dialog && access && (
        <GanttTaskDialog
          initial={dialog.draft}
          resources={[
            ...new Set(
              [...scene.trackOf.values()].flatMap((track) =>
                track.events && track.resource && !track.readOnly
                  ? [track.resource]
                  : [],
              ),
            ),
          ].map((key) => ({ key, label: key }))}
          remove={
            runtime && access.start && !bar.task.series
              ? () =>
                  deleteGanttSchedule(
                    root,
                    owner,
                    runtime,
                    dialog.bar,
                    dialog.binding,
                  )
              : undefined
          }
          access={access}
          save={(draft) => commit(dialog.binding, dialog.draft, draft)}
          close={() => setDialog(undefined)}
        />
      )}
    </>
  );
}
