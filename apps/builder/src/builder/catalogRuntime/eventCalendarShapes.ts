import type { Shape, TokenRef } from "@composition/rendering";
import {
  eventCalendarCellHeight,
  eventCalendarScene,
} from "../../../../../packages/shared/src/catalog/runtime/eventCalendarScene";
import { eventCalendarTimeGridMetrics } from "../../../../../packages/shared/src/catalog/runtime/eventCalendarTimeGrid";
import type { EventCalendarSource } from "../../../../../packages/shared/src/catalog/runtime/eventCalendarSource";
import { EVENT_CALENDAR_WORDS } from "../../../../../packages/shared/src/catalog/runtime/eventCalendar";
import { catalogLocalized } from "../../../../../packages/shared/src/catalog/runtime/localizedStrings";
import type { CatalogRuleShapeInput } from "./rulePaint";

export function eventCalendarShapes(
  input: CatalogRuleShapeInput,
  fontFamily: string,
  color: (ref: TokenRef) => string,
): Shape[] {
  const source = input.node.derivedProps?._eventCalendarView;
  if (typeof source !== "string") return [];
  const scene = eventCalendarScene(JSON.parse(source) as EventCalendarSource);
  const { width, height } = input.rect;
  const fg = color("{color.neutral}");
  const subdued = color("{color.neutral-subdued}");
  const border = color("{color.border}");
  const band = color("{color.accent-subtle}");
  const shapes: Shape[] = [];
  const { line, font } = scene.metrics;
  function text(
    label: string,
    x: number,
    y: number,
    maxWidth: number,
    fill = fg,
    bold = false,
  ) {
    if (y < height)
      shapes.push({
        type: "text",
        text: label,
        x,
        y: y + line / 2,
        maxWidth,
        fontFamily,
        fontSize: font,
        fontWeight: bold ? 700 : 400,
        fill,
        baseline: "middle",
        align: "left",
        whiteSpace: "nowrap",
        overflow: "clip",
      });
  }
  function rect(x: number, y: number, w: number, h: number, fill: string) {
    if (y < height)
      shapes.push({
        type: "rect",
        x,
        y,
        width: w,
        height: Math.min(h, height - y),
        fill,
      });
  }
  function drawAgenda(left: number, agendaWidth: number) {
    let y = 0;
    for (const day of scene.agenda) {
      text(day.title, left + 4, y, agendaWidth - 8, fg, true);
      y += line;
      for (const { row } of day.events) {
        text(row.label, left + 4, y, agendaWidth - 8);
        y += line;
      }
    }
    if (!scene.agenda.length)
      text(
        catalogLocalized(EVENT_CALENDAR_WORDS, scene.locale).empty,
        left + 4,
        0,
        agendaWidth - 8,
      );
  }
  if (scene.timeGrid) {
    const grid = scene.timeGrid;
    const {
      gutter,
      top,
      minute,
      height: gridHeight,
    } = eventCalendarTimeGridMetrics(grid, font, line);
    for (const tick of grid.ticks)
      text(tick.label, 0, top + tick.minute * minute, gutter, subdued);
    const gridWidth = width * scene.gridFraction;
    const columnWidth =
      Math.max(0, gridWidth - gutter) / Math.max(1, grid.columns.length);
    for (const [index, column] of grid.columns.entries()) {
      const x = gutter + index * columnWidth;
      rect(x, 0, 1, gridHeight, border);
      text(column.label, x + 1, 0, columnWidth - 1, fg, true);
      column.allDay.forEach((row, i) => {
        rect(x + 1, (i + 1) * line, columnWidth - 2, line, row.color || band);
        text(row.label, x + 4, (i + 1) * line, columnWidth - 8);
      });
      if (column.hidden.length)
        text(
          column.hidden.map(({ row }) => row.label).join(", "),
          x + 1,
          (column.allDay.length + 1) * line,
          columnWidth - 2,
        );
      for (const tick of grid.ticks)
        rect(x, top + tick.minute * minute, columnWidth, 1, border);
      if (column.nowMinute !== undefined)
        rect(
          x,
          top + column.nowMinute * minute,
          columnWidth,
          1,
          color("{color.accent}"),
        );
      for (const item of column.items) {
        const y = top + item.top * minute;
        const left = x + (columnWidth * item.column) / item.columns + 1;
        const w = columnWidth / item.columns - 2;
        rect(left, y, w, item.height * minute, item.row.color || band);
        text(
          item.row.label,
          left + 3,
          y + Math.max(0, (item.height * minute - line) / 2),
          w - 6,
        );
      }
    }
    if (scene.input.showAgenda) drawAgenda(gridWidth, width - gridWidth);
    return shapes;
  }
  if (scene.view === "agenda") {
    drawAgenda(0, width);
    return shapes;
  }
  const cellWidth = width / 7;
  const cellHeight = eventCalendarCellHeight(scene, height);
  scene.month?.weekdays.forEach((day, i) =>
    text(day, cellWidth * i + 4, 0, cellWidth - 8, subdued, true),
  );
  scene.cells.forEach((cell, i) => {
    const x = (i % 7) * cellWidth,
      y = line + Math.floor(i / 7) * cellHeight;
    rect(x, y, cellWidth, 1, border);
    rect(x, y, 1, cellHeight, border);
    text(
      cell.day,
      x + 4,
      y,
      cellWidth - 8,
      cell.outside ? subdued : fg,
      cell.today,
    );
    for (const event of cell.lines) {
      const top = y + (event.line + 1) * line;
      rect(x + 1, top, cellWidth - 2, line, event.color || band);
      text(event.text, x + 4, top, cellWidth - 8);
    }
    if (cell.more)
      text("+" + cell.more, x + 4, y + scene.maxLines * line, cellWidth - 8);
  });
  return shapes;
}
