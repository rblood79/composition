import { GANTT_METRICS as metrics } from "../rule/tableTimeline";
import { Button } from "react-aria-components/Button";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import {
  ganttBinding,
  ganttAccess,
  ganttDraft,
  ganttEdits,
  saveGanttTask,
  type GanttDraft,
} from "./tableTimelineEditing";
import { useGanttDrag } from "./tableTimelineGesture";
import {
  GanttTaskDialog,
  TimelineMenu,
  ganttWords,
} from "./tableTimelineControls.components";
import { useCatalogLocalized } from "./localizedStrings";
import type { TableTimelineState } from "./tableState";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { useCatalogDomInput } from "./domBinding.runtime";
import { tableTimelineScene } from "./tableTimelineScene";

const percent = (n: number) => 100 * n + "%";
const region = (x: number, w: number): CSSProperties => ({
  position: "absolute",
  left: percent(x),
  width: percent(w),
  top: 0,
  bottom: 0,
});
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
  const table = useCatalogDomInput(root, owner);
  const subscribe = useCallback(
    (cb: () => void) => runtime?.subscribe(owner, cb) ?? (() => {}),
    [runtime, owner],
  );
  const read = useCallback(() => ganttEdits(runtime, owner), [runtime, owner]);
  const edits = useSyncExternalStore(subscribe, read, read);
  const scene =
    table &&
    tableTimelineScene(table.props, root.environmentLocale, Date.now(), edits);
  const bar = header ? undefined : scene?.bars.get(part);
  const binding = bar && runtime && ganttBinding(root, owner, runtime);
  const access =
    scene && bar && runtime ? ganttAccess(binding, scene, bar) : undefined;
  const text = useCatalogLocalized(ganttWords);
  const [dialog, setDialog] = useState<{
    draft: GanttDraft;
    binding: typeof binding;
  }>();
  const [failure, setFailure] = useState(false);
  const track = useRef<HTMLSpanElement>(null);
  const change = useCallback(
    (view: TableTimelineState) =>
      runtime?.schedule?.tables?.setTableState(owner, { timeline: view }),
    [runtime, owner],
  );
  const view = scene?.view;
  useEffect(() => {
    const el = track.current;
    if (!el || !view || !runtime?.schedule?.tables) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      const zoom = Math.max(
        0.5,
        Math.min(3, view.zoom + (event.deltaY < 0 ? 0.25 : -0.25)),
      );
      if (zoom !== view.zoom) change({ ...view, zoom });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [change, view, runtime]);
  const commit = (
    opened: typeof binding,
    original: GanttDraft,
    draft: GanttDraft,
  ) => {
    const ok = saveGanttTask(
      root,
      owner,
      runtime,
      part,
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
  if (!scene) return null;
  const size =
    bar?.kind === "milestone"
      ? metrics.milestoneBounds
      : bar?.kind === "summary"
        ? metrics.summaryHeight
        : metrics.taskHeight;
  return (
    <span
      ref={track}
      data-gantt-part={header ? "header" : "cell"}
      style={{
        display: "block",
        position: "absolute",
        inset: 0,
        overflow: "hidden",
      }}
    >
      {scene.weekends.map((weekend) => (
        <span
          key={weekend.x}
          aria-hidden="true"
          data-gantt-weekend=""
          style={{
            ...region(weekend.x, weekend.width),
            background: "var(--bg-muted)",
          }}
        />
      ))}
      {header &&
        [scene.major, scene.minor].map((group, tier) =>
          group.map((tick) => (
            <span
              key={tier + "-" + tick.x}
              data-gantt-tick={tier}
              style={{
                ...region(tick.x, tick.width),
                height: scene.major.length ? "50%" : "100%",
                top: tier && scene.major.length ? "50%" : 0,
                fontSize: metrics.tickFont,
                lineHeight: "1.1",
                overflow: "hidden",
                whiteSpace: "nowrap",
                borderInlineStart: "1px solid var(--border)",
                paddingInlineStart: metrics.tickInset - 1,
              }}
            >
              {tick.label}
            </span>
          )),
        )}
      {!header &&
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
              background: line.violated ? "var(--negative)" : "var(--fg-muted)",
            }}
          />
        ))}
      {header && runtime?.schedule?.tables && (
        <TimelineMenu view={scene.view} change={change} />
      )}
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
      {bar && (
        <Button
          {...drag.pointerProps}
          onPress={() => {
            if (drag.pressed()) {
              const draft = ganttDraft(bar.task, scene.zone);
              if (draft) setDialog({ draft, binding });
            }
          }}
          aria-label={bar.label}
          data-gantt-bar={bar.kind}
          style={{
            ...region(bar.x, bar.width),
            top: `calc(50% - ${size / 2}px)`,
            bottom: "auto",
            height: size,
            ...(bar.kind === "milestone"
              ? { width: size, left: `calc(${percent(bar.x)} - ${size / 2}px)` }
              : {}),
            background:
              bar.kind === "milestone" ? "transparent" : "var(--accent)",
            border: 0,
            padding: 0,
            minHeight: 0,
            minWidth: 0,
            boxSizing: "border-box",
            borderRadius: 0,
          }}
        >
          {bar.kind === "task" && (
            <>
              <span
                data-gantt-progress=""
                style={{
                  position: "absolute",
                  pointerEvents: "none",
                  insetInlineStart: 0,
                  top: 0,
                  bottom: 0,
                  width: percent(bar.progressWidth / (bar.width || 1)),
                  background: "var(--accent-pressed)",
                }}
              />
              {access?.end &&
                (["start", "end"] as const).map((edge) => (
                  <span
                    key={edge}
                    data-gantt-handle={edge}
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      width: 5,
                      ...(edge === "start" ? { left: 0 } : { right: 0 }),
                      cursor: "ew-resize",
                    }}
                  />
                ))}
              {access?.progress && (
                <span
                  data-gantt-handle="progress"
                  style={{
                    position: "absolute",
                    left: `clamp(5px, calc(${percent(bar.progressWidth / (bar.width || 1))} - 3px), calc(100% - 10px))`,
                    bottom: 0,
                    width: 6,
                    height: 6,
                    background: "var(--bg)",
                    cursor: "ew-resize",
                  }}
                />
              )}
            </>
          )}
          {bar.kind === "milestone" && (
            <span
              style={{
                position: "absolute",
                inset: 0,
                background: "var(--accent)",
                clipPath: "polygon(50% 0,100% 50%,50% 100%,0 50%)",
              }}
            />
          )}
        </Button>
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
          access={access}
          save={(draft) => commit(dialog.binding, dialog.draft, draft)}
          close={() => setDialog(undefined)}
        />
      )}
    </span>
  );
}
