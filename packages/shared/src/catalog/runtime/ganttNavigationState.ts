import {
  ganttPeriod,
  shiftTimelineWall,
  timelineDayText,
} from "./tableTimelineDates";
import {
  TABLE_TIMELINE_SCALES,
  tableTimelineZoomStep,
  type TableTimelineState,
} from "./tableState";
import type { GanttScene } from "./tableTimelineEditing";
import type { GanttCommand } from "./scheduleHeaderCommand";
export type { GanttCommand } from "./scheduleHeaderCommand";

/**
 * A header command on the Gantt's view (its Table state — HC5): zoom keeps the axis middle; today ·
 * previous · next · a unit · a day show that period (`ganttViewAt`). A unit not the Gantt's keeps
 * its scale.
 */
export function changeGanttView(
  scene: GanttScene,
  command: GanttCommand,
  change: (state: TableTimelineState) => void,
) {
  const { view, duration, todayDate, navigationDate } = scene;
  if (command === "zoomIn" || command === "zoomOut") {
    const zoom = tableTimelineZoomStep(
      view.zoom,
      command === "zoomIn" ? 1 : -1,
    );
    change({
      ...view,
      zoom,
      offset: (view.offset ?? 0) + (duration * (1 / view.zoom - 1 / zoom)) / 2,
    });
    return;
  }
  const unit =
    typeof command === "object" && "unit" in command ? command.unit : undefined;
  const scale = TABLE_TIMELINE_SCALES.find((s) => s === unit) ?? view.scale;
  let anchor = Date.parse(
    command === "today"
      ? todayDate
      : typeof command === "object" && "date" in command
        ? command.date
        : navigationDate,
  );
  if (command === "previous" || command === "next")
    anchor = shiftTimelineWall(anchor, scale, command === "previous" ? -1 : 1);
  change(ganttViewAt(scene, scale, anchor));
}

/**
 * The view at a scale and a day — the period around that day, unmoved (the toolbar's period · scale
 * buttons, a rule's 「척도 바꾸기」 · 「날짜로 이동」 — ADR-334 Phase 4).
 */
export function ganttViewAt(
  scene: GanttScene,
  scale: (typeof TABLE_TIMELINE_SCALES)[number],
  anchor: number,
): TableTimelineState {
  const period = ganttPeriod(scale, anchor, scene.firstDay);
  return {
    ...scene.view,
    offset: 0,
    scale,
    anchor: timelineDayText(anchor),
    start: timelineDayText(period.start),
    end: timelineDayText(period.end),
    zoom: scene.view.zoom,
  };
}
