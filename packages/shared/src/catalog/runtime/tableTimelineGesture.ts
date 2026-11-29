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
      "[data-gantt-handle]",
    )?.dataset.ganttHandle;
    const mode = (edge ?? "move") as GanttGesture;
    if (!(mode === "move" ? access.start : access[mode])) return;
    const original = ganttDraft(bar.task, scene.zone);
    const el = e.currentTarget,
      track = el.parentElement;
    if (!original || !track) return;
    const width = track.getBoundingClientRect().width,
      css = el.style.cssText;
    const fill = el.querySelector<HTMLElement>("[data-gantt-progress]");
    const initialFill = fill?.style.width;
    let after = original;
    return {
      preview(dx) {
        after = dragGanttDraft(scene, bar, original, mode, dx, width);
        if (mode === "progress") {
          if (fill) fill.style.width = after.progress + "%";
          return;
        }
        if (mode === "move") el.style.translate = dx + "px";
        else {
          if (mode === "start") el.style.left = bar.x * width + dx + "px";
          el.style.width =
            Math.max(1, bar.width * width + (mode === "start" ? -dx : dx)) +
            "px";
        }
      },
      restore() {
        el.style.cssText = css;
        if (fill && initialFill !== undefined) fill.style.width = initialFill;
      },
      finish(moved) {
        if (moved) commit(original, after);
      },
    };
  }, cancel);
}
