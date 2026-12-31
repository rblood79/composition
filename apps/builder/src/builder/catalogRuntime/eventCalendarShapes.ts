import {
  snapBorderWidth,
  type Shape,
  type TokenRef,
} from "@composition/rendering";
import {
  eventCalendarCellHeight,
  eventCalendarScene,
} from "../../../../../packages/shared/src/catalog/runtime/eventCalendarScene";
import { eventCalendarTimeGridMetrics } from "../../../../../packages/shared/src/catalog/runtime/eventCalendarTimeGrid";
import { eventCalendarIsList } from "../../../../../packages/shared/src/catalog/runtime/eventCalendar";
import type { EventCalendarSource } from "../../../../../packages/shared/src/catalog/runtime/eventCalendarSource";
import {
  EVENT_CALENDAR_CHIP as chip,
  EVENT_CALENDAR_HEAD_PAD,
  EVENT_CALENDAR_HEAD_WEIGHT,
  EVENT_CALENDAR_OFF_DAY_OPACITY,
  eventCalendarBlockText,
  eventCalendarList,
} from "../../../../../packages/shared/src/catalog/rule/eventCalendarMetrics";
import { installedBaseText } from "../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { scheduleEventColor } from "../../../../../packages/shared/src/catalog/rule/eventCalendarColors";
import { catalogRadiusPx } from "../../../../../packages/shared/src/catalog/rule/themeRadius";
import type { CatalogRuleShapeInput } from "./rulePaint";

interface TextOptions {
  fill?: string;
  weight?: number;
  align?: "left" | "center" | "right";
  /** 글자가 세로 가운데 놓이는 상자 높이 (없으면 글자 행). */
  h?: number;
  /** 글자 크기 (없으면 크기 단계의 것). */
  size?: number;
  /** DOM 이 자르지 않는 글자 (요일 머리글 · 날짜 숫자 · 목록 행) — 좁으면 넘쳐 보인다. */
  overflow?: "visible";
}

export function eventCalendarShapes(
  input: CatalogRuleShapeInput,
  fontFamily: string,
  color: (ref: TokenRef) => string,
): Shape[] {
  const source = input.node.derivedProps?._eventCalendarView;
  if (typeof source !== "string") return [];
  const scene = eventCalendarScene(JSON.parse(source) as EventCalendarSource);
  const { width, height } = input.rect;
  // (No room, no grid: squeezed to nothing in a row, its lines stood in the place of the box.)
  if (!(width > 0) || !(height > 0)) return [];
  const fg = color("{color.neutral}");
  const subdued = color("{color.neutral-subdued}");
  const border = color("{color.border}");
  const muted = color("{color.neutral-subtle}");
  const accent = color("{color.accent}");
  // 글자에 쓰는 accent — ADR-290 의 글자 역할 (DOM rule 의 오늘 제목과 같은 토큰).
  const accentText = color("{color.accent-content}");
  const shapes: Shape[] = [];
  const { layout, words } = scene;
  const { line, font, bar, lane, head } = layout;
  // 굵기를 적지 않은 글자 (날짜 숫자 · 시각 · 목록 행) 는 page 의 굵기 — DOM 도 물려받는다 (`inheritsFont`).
  const inherited = Number(input.node.derivedProps?.fontWeight) || 400;
  function text(
    label: string,
    x: number,
    y: number,
    maxWidth: number,
    {
      fill = fg,
      weight = inherited,
      align = "left",
      h = line,
      size = font,
      overflow,
    }: TextOptions = {},
  ) {
    if (y < height && maxWidth > 0 && label)
      shapes.push({
        type: "text",
        text: label,
        x,
        y: y + h / 2,
        maxWidth,
        fontFamily,
        fontSize: size,
        fontWeight: weight,
        fill,
        baseline: "middle",
        align,
        whiteSpace: "nowrap",
        overflow: overflow ?? "clip",
      });
  }
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    fillAlpha?: number,
  ) {
    if (y < height && w > 0)
      shapes.push({
        type: "rect",
        x,
        y,
        width: w,
        height: Math.min(h, height - y),
        fill,
        fillAlpha,
      });
  }
  function dot(x: number, y: number, size: number, fill: string) {
    if (y < height)
      shapes.push({ type: "circle", x, y, radius: size / 2, fill });
  }
  /** 일정 chip 의 바탕 — 일정 색의 옅은 칠, 이어지는 쪽 모서리는 직각. */
  function chipBox(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    before = false,
    after = false,
  ) {
    if (y >= height || w <= 0) return;
    const corner = catalogRadiusPx(chip.radius);
    const start = before ? 0 : corner;
    const end = after ? 0 : corner;
    shapes.push({
      type: "roundRect",
      x,
      y,
      width: w,
      height: Math.min(h, height - y),
      radius: [start, end, end, start],
      fill,
      fillAlpha: chip.tint,
      part: "event",
    });
  }
  /** 한 줄 chip: 바탕 + 제목 (+ 끝의 시각 — 자리가 있을 때). */
  function lineChip(
    band: { continuesBefore: boolean; continuesAfter: boolean; span: number },
    x: number,
    y: number,
    unit: number,
    label: string,
    colorName: string | undefined,
    time?: string,
  ) {
    const fill = scheduleEventColor(colorName, color);
    const start = band.continuesBefore ? 0 : chip.inset;
    const end = band.continuesAfter ? 0 : chip.inset;
    const left = x + start;
    const w = band.span * unit - start - end;
    chipBox(left, y, w, bar, fill, band.continuesBefore, band.continuesAfter);
    const titleLeft = left + chip.pad;
    const timed = !!time && w >= layout.timeFrom;
    const right = left + w - chip.pad;
    text(
      label,
      titleLeft,
      y,
      right - titleLeft - (timed ? chip.gap + layout.timeSlot : 0),
      { weight: chip.titleWeight, h: bar },
    );
    if (timed)
      text(time, right - layout.timeSlot, y, layout.timeSlot, {
        fill: subdued,
        align: "right",
        h: bar,
      });
  }
  /** 일정 목록 — GridList 의 구역 머리 · 행 (`eventCalendarList` — 설치된 토큰). */
  function drawAgenda(left: number, agendaWidth: number) {
    const {
      head: title,
      row,
      description,
      dot: mark,
    } = eventCalendarList(installedBaseText().lineHeight);
    // hairline 은 기기 픽셀에 맞춘다 (DPR 1 에서 1px — Preview 와 같다).
    const edge = snapBorderWidth(title.border);
    const titleHeight = title.line + 2 * (title.padY + edge);
    const rowHeight = Math.max(
      row.minHeight,
      row.line + row.gap + description.line + 2 * row.padY + row.border,
    );
    const textLeft = left + row.padX + mark.size + mark.gap;
    const textWidth = left + agendaWidth - row.padX - textLeft;
    let y = 0;
    for (const day of scene.agenda) {
      if (y < height) {
        shapes.push(
          {
            type: "roundRect",
            x: left,
            y,
            width: agendaWidth,
            height: titleHeight,
            radius: title.radius,
            fill: border,
          },
          {
            type: "roundRect",
            x: left + edge,
            y: y + edge,
            width: agendaWidth - 2 * edge,
            height: titleHeight - 2 * edge,
            radius: title.radius - edge,
            fill: color("{color.layer-1}"),
          },
        );
        text(
          day.title,
          left + edge + title.padX,
          y + edge + title.padY,
          agendaWidth - 2 * (edge + title.padX),
          {
            weight: title.weight,
            size: title.font,
            h: title.line,
            overflow: "visible",
          },
        );
      }
      y += titleHeight;
      for (const event of day.events) {
        dot(
          left + row.padX + mark.size / 2,
          y + (rowHeight - row.border) / 2,
          mark.size,
          scheduleEventColor(event.row.color, color),
        );
        text(event.row.label, textLeft, y + row.padY, textWidth, {
          size: row.font,
          h: row.line,
          overflow: "visible",
        });
        text(
          event.time,
          textLeft,
          y + row.padY + row.line + row.gap,
          textWidth,
          {
            weight: description.weight,
            size: description.font,
            h: description.line,
            overflow: "visible",
          },
        );
        rect(left, y + rowHeight - row.border, agendaWidth, row.border, border);
        y += rowHeight;
      }
    }
    if (!scene.agenda.length)
      text(words.empty, left + row.padX, row.padY, agendaWidth - 2 * row.padX, {
        fill: subdued,
        size: row.font,
        h: row.line,
        overflow: "visible",
      });
  }
  if (scene.timeGrid) {
    const grid = scene.timeGrid;
    const metrics = eventCalendarTimeGridMetrics(grid, layout);
    const { gutter, top, minute, height: gridHeight } = metrics;
    const rail = gutter - layout.gutterEnd;
    text(words.allDay, 0, metrics.bandTop, rail, {
      fill: subdued,
      align: "right",
      size: layout.tick,
      weight: layout.tickWeight,
      h: bar,
    });
    for (const tick of grid.ticks)
      text(tick.label, 0, top + tick.minute * minute - line / 2, rail, {
        fill: subdued,
        align: "right",
        size: layout.tick,
        weight: layout.tickWeight,
      });
    const gridWidth = width * scene.gridFraction;
    const columnWidth =
      Math.max(0, gridWidth - gutter) / Math.max(1, grid.columns.length);
    // 바탕 · 선 · 제목을 먼저 — 열을 가로지르는 종일 chip 이 뒤 열의 바탕 위에 선다.
    for (const [index, column] of grid.columns.entries()) {
      const x = gutter + index * columnWidth;
      if (column.weekend)
        rect(
          x,
          0,
          columnWidth,
          gridHeight,
          muted,
          EVENT_CALENDAR_OFF_DAY_OPACITY,
        );
      rect(x, 0, 1, gridHeight, border);
      rect(x, head - 1, columnWidth, 1, border);
      text(
        column.label,
        x + EVENT_CALENDAR_HEAD_PAD,
        0,
        columnWidth - 2 * EVENT_CALENDAR_HEAD_PAD,
        {
          fill: column.today ? accentText : subdued,
          weight: EVENT_CALENDAR_HEAD_WEIGHT,
          align: "center",
          h: head,
        },
      );
      for (let at = 0; at < grid.minutes; at += metrics.ruleMinutes)
        rect(x, top + at * minute, columnWidth, 1, border);
    }
    for (const [index, column] of grid.columns.entries()) {
      const x = gutter + index * columnWidth;
      for (const band of column.allDay)
        lineChip(
          band,
          x,
          metrics.bandTop + band.line * lane,
          columnWidth,
          band.row.label,
          band.row.color,
        );
      if (column.hidden.length)
        text(
          column.hidden.map(({ row }) => row.label).join(", "),
          x + chip.inset + chip.pad,
          metrics.hiddenTop,
          columnWidth - 2 * (chip.inset + chip.pad),
          { fill: subdued, h: bar },
        );
      if (column.nowMinute !== undefined) {
        // Gantt 의 오늘 선과 같은 색.
        rect(x, top + column.nowMinute * minute, columnWidth, 1, accent);
      }
      for (const item of column.items) {
        const y = top + item.top * minute;
        const left =
          x + (columnWidth * item.column) / item.columns + chip.inset;
        const w = columnWidth / item.columns - 2 * chip.inset;
        const h = item.height * minute;
        const block = eventCalendarBlockText(layout, h);
        chipBox(left, y, w, h, scheduleEventColor(item.row.color, color));
        text(item.row.label, left + chip.pad, y + block.pad, w - 2 * chip.pad, {
          weight: chip.titleWeight,
        });
        if (block.two)
          text(
            item.time,
            left + chip.pad,
            y + block.pad + line,
            w - 2 * chip.pad,
            { fill: subdued },
          );
      }
    }
    if (scene.input.showAgenda) drawAgenda(gridWidth, width - gridWidth);
    return shapes;
  }
  if (eventCalendarIsList(scene.view)) {
    drawAgenda(0, width);
    return shapes;
  }
  const cellWidth = width / 7;
  const cellHeight = eventCalendarCellHeight(scene, height);
  const place = (i: number) => ({
    x: (i % 7) * cellWidth,
    y: head + Math.floor(i / 7) * cellHeight,
  });
  scene.month?.weekdays.forEach((day, i) =>
    text(
      day,
      cellWidth * i + EVENT_CALENDAR_HEAD_PAD,
      0,
      cellWidth - 2 * EVENT_CALENDAR_HEAD_PAD,
      {
        fill: subdued,
        weight: EVENT_CALENDAR_HEAD_WEIGHT,
        align: "center",
        h: head,
        overflow: "visible",
      },
    ),
  );
  // 칸 바탕 · 선 · 날짜 숫자를 먼저 — 여러 칸을 덮는 chip 이 뒤 칸의 바탕 위에 선다.
  scene.cells.forEach((cell, i) => {
    const { x, y } = place(i);
    if (cell.weekend)
      rect(x, y, cellWidth, cellHeight, muted, EVENT_CALENDAR_OFF_DAY_OPACITY);
    rect(x, y, cellWidth, 1, border);
    if (i % 7) rect(x, y, 1, cellHeight, border);
    // 날짜 숫자 = Calendar 의 날짜 칸 (가운데 원 자리) · 오늘은 숫자 아래 점.
    const size = layout.day;
    const left = x + cellWidth / 2 - size / 2;
    const top = y + layout.dayInset;
    text(cell.day, left, top, size, {
      fill: cell.outside ? subdued : fg,
      align: "center",
      h: size,
      overflow: "visible",
    });
    if (cell.today)
      dot(
        x + cellWidth / 2,
        top + size - layout.todayDotInset - layout.todayDot / 2,
        layout.todayDot,
        accent,
      );
  });
  scene.cells.forEach((cell, i) => {
    const { x, y } = place(i);
    for (const band of cell.bands)
      lineChip(
        band,
        x,
        y + layout.cellTop + band.line * lane,
        cellWidth,
        band.text,
        band.color,
        band.time,
      );
    if (cell.more)
      text(
        cell.moreText,
        x + chip.inset + chip.pad,
        y + layout.cellTop + (scene.maxLines - 1) * lane,
        cellWidth - 2 * (chip.inset + chip.pad),
        { fill: subdued, h: bar },
      );
  });
  return shapes;
}
