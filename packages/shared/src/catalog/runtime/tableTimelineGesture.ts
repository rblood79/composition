import type { PointerEvent } from "react";
import { useScheduleDrag } from "./scheduleDrag";
import {
  dragGanttDraft,
  ganttDraft,
  type GanttBar,
  type GanttDraft,
  type GanttGesture,
  type GanttScene,
  type ganttAccess,
} from "./tableTimelineEditing";

export const ganttResizeHitWidth = "min(5px, 24%)";
export const ganttProgressHitWidth = "min(6px, 24%)";

export function ganttProgressHitLeft(position: string) {
  // Keep both resize handles reachable, even on short tasks at 0% or 100%.
  return `clamp(${ganttResizeHitWidth}, calc(${position} - ${ganttProgressHitWidth} / 2), calc(100% - ${ganttResizeHitWidth} - ${ganttProgressHitWidth}))`;
}

export function useGanttDrag(
  bar: GanttBar | undefined,
  scene: GanttScene | undefined,
  access: ReturnType<typeof ganttAccess> | undefined,
  commit: (before: GanttDraft, after: GanttDraft) => void,
  cancel: () => void,
) {
  return useScheduleDrag((e: PointerEvent<HTMLElement>) => {
    if (!bar || !scene || !access) return;
    const edge = (e.target as Element).closest<HTMLElement>(
      "[data-gantt-hit-area]",
    )?.dataset.ganttHitArea;
    const mode = (edge ?? "move") as GanttGesture;
    if (
      (mode === "move" &&
        (scene.hidden.has("move") || bar.task.draggable === false)) ||
      ((mode === "start" || mode === "end") &&
        (scene.hidden.has("resize") || bar.task.resizable === false))
    )
      return;
    if (!(mode === "move" ? access.start : access[mode])) return;
    const original = ganttDraft(bar.task, scene.zone);
    const el = e.currentTarget,
      track = el.parentElement;
    if (!original || !track) return;
    const width = track.getBoundingClientRect().width,
      css = el.style.cssText;
    const fill = el.querySelector<HTMLElement>("[data-gantt-progress]");
    const handle = el.querySelector<HTMLElement>(
      '[data-gantt-hit-area="progress"]',
    );
    const initialFill = fill?.style.width;
    const initialLeft = handle?.style.left;
    const grid = track.closest('[role="grid"],[role="treegrid"]');
    const pointer = { x: e.clientX, y: e.clientY };
    let marked: HTMLElement | undefined;
    const clearTarget = () => {
      if (marked) marked.style.outline = "";
      marked = undefined;
    };
    let after = original;
    return {
      preview(dx, dy) {
        // (No spotlight while a bar is moved — `rule/gantt.ts`.)
        grid?.setAttribute("data-gantt-dragging", "");
        clearTarget();
        let targetTrack = bar.task.track;
        if (mode === "move" && access.resource && Math.abs(dy) >= 3) {
          const cell = el.ownerDocument
            .elementFromPoint(pointer.x + dx, pointer.y + dy)
            ?.closest<HTMLElement>("[data-gantt-track]");
          if (
            cell &&
            grid &&
            grid.contains(cell) &&
            cell.dataset.ganttTrack !== targetTrack
          ) {
            const target = scene.trackOf.get(cell.dataset.ganttTrack ?? "");
            if (
              !target?.resource ||
              !target.events ||
              (scene.scheduleMode === "single" &&
                target.events.some((event) => event.start)) ||
              target.summary ||
              target.readOnly
            ) {
              after = { ...original, rejected: true };
              el.style.outline = "2px dashed var(--negative)";
              return;
            }
            targetTrack = target.key;
            marked = cell;
          }
        }
        after = dragGanttDraft(
          scene,
          bar,
          original,
          mode,
          dx,
          width,
          targetTrack,
        );
        if (marked) {
          after = {
            ...after,
            resource: scene.trackOf.get(targetTrack)?.resource,
          };
          marked.style.outline = after.rejected
            ? "2px dashed var(--negative)"
            : "2px solid var(--accent)";
        }
        if (mode === "progress") {
          const end = bar.fullX + bar.fullWidth * (after.progress / 100);
          const shown =
            Math.max(0, Math.min(1, (end - bar.x) / (bar.width || 1))) * 100;
          if (fill) fill.style.width = shown + "%";
          if (handle) handle.style.left = ganttProgressHitLeft(shown + "%");
          return;
        }
        el.style.outline = after.rejected ? "2px dashed var(--negative)" : "";
        if (!after.instants) return;
        const duration = scene.axis.end - scene.axis.start;
        const x = (instant: number) => (instant - scene.axis.start) / duration;
        const start =
          after.instants.start === undefined
            ? bar.fullX
            : x(after.instants.start);
        const end =
          after.instants.end === undefined
            ? bar.fullX + bar.fullWidth
            : x(after.instants.end);
        if (bar.kind === "milestone") {
          el.style.translate = (start - bar.x) * width + "px";
        } else {
          const left = Math.max(0, start);
          el.style.left = left * width + "px";
          el.style.width = Math.max(0, Math.min(1, end) - left) * width + "px";
        }
      },
      restore() {
        grid?.removeAttribute("data-gantt-dragging");
        clearTarget();
        el.style.cssText = css;
        if (handle && initialLeft !== undefined)
          handle.style.left = initialLeft;
        if (fill && initialFill !== undefined) fill.style.width = initialFill;
      },
      finish(moved) {
        if (moved) commit(original, after);
      },
    };
  }, cancel);
}
