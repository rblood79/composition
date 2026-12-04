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
import type { Key } from "react";

export function changeGanttView(
  scene: GanttScene,
  id: Key,
  change: (state: TableTimelineState) => void,
) {
  const { view, duration, firstDay, todayDate, navigationDate } = scene;
  if (id === "plus" || id === "minus") {
    const zoom = tableTimelineZoomStep(view.zoom, id === "plus" ? 1 : -1);
    change({
      ...view,
      zoom,
      offset: (view.offset ?? 0) + (duration * (1 / view.zoom - 1 / zoom)) / 2,
    });
  } else {
    const scale = TABLE_TIMELINE_SCALES.find((s) => s === id) ?? view.scale;
    let anchor = Date.parse(id === "today" ? todayDate : navigationDate);
    if (id === "prev" || id === "next")
      anchor = shiftTimelineWall(anchor, scale, id === "prev" ? -1 : 1);
    const period = ganttPeriod(scale, anchor, firstDay);
    change({
      ...view,
      offset: 0,
      scale,
      anchor: timelineDayText(anchor),
      start: timelineDayText(period.start),
      end: timelineDayText(period.end),
      zoom: view.zoom,
    });
  }
}
