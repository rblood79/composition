import { useState } from "react";
import { useScheduleDrag } from "./scheduleDrag";
import { SCHEDULE_DAY_MS } from "../../collections/scheduleSpan";
import {
  ScheduleEventButton,
  ScheduleEmptySlots,
  type CalendarDragAccess,
} from "./eventCalendarDrag.components";
import { Group } from "react-aria-components/Group";
import {
  eventCalendarTimeGridMetrics,
  scheduleEventSlots,
  type CalendarTimeGrid,
} from "./eventCalendarTimeGrid";
import type { CalendarEventRow } from "./eventCalendarSource";
import { tokenToCSSVar } from "@composition/rendering/renderers/utils/tokenResolver";
import { scheduleEventColor } from "../rule/eventCalendarColors";
import {
  EVENT_CALENDAR_CHIP as chip,
  eventCalendarBlockText,
  type EventCalendarLayout,
} from "../rule/eventCalendarMetrics";
import type { CSSProperties } from "react";

/** 일정 색을 chip 의 칠 변수로 (rule 의 `--schedule-color`). */
export function scheduleColorStyle(color: string | undefined) {
  return {
    "--schedule-color": scheduleEventColor(color, tokenToCSSVar),
  } as CSSProperties;
}

interface Props {
  grid: CalendarTimeGrid;
  drag?: CalendarDragAccess;
  layout: EventCalendarLayout;
  /** 종일 행의 이름 (눈금 자리). */
  allDay: string;
  open: (row: CalendarEventRow) => void;
  create?: (
    date: string,
    minutes: number,
    length: number,
    resource?: string,
  ) => void;
}

interface ColumnSlots {
  /** 같은 요일·자원의 열은 주가 바뀌어도 같은 요소다. */
  id: string;
  allDay: ReadonlyMap<string, number>;
  timed: ReadonlyMap<string, number>;
}

function columnSlots(
  grid: CalendarTimeGrid,
  prev: readonly ColumnSlots[],
): ColumnSlots[] {
  const week = 7 * SCHEDULE_DAY_MS;
  const firstDay = grid.columns[0]?.wall ?? 0;
  const old = new Map(prev.map((column) => [column.id, column]));
  return grid.columns.map((column) => {
    const id = JSON.stringify([
      column.wall - firstDay < week ? column.wall % week : column.date,
      column.resource,
    ]);
    const was = old.get(id);
    return {
      id,
      allDay: scheduleEventSlots(
        was?.allDay,
        column.allDay.map((row) => row.key),
      ),
      timed: scheduleEventSlots(
        was?.timed,
        column.items.map((item) => item.key),
      ),
    };
  });
}

export function EventCalendarTimeGrid({
  grid,
  layout,
  allDay,
  open,
  create,
  drag,
}: Props) {
  const metrics = eventCalendarTimeGridMetrics(grid, layout);
  const { gutter, head, top, minute, height } = metrics;
  const { bar, lane } = layout;
  const railWidth = gutter - layout.gutterEnd;
  // 한 격자의 포인터는 한 번에 일정 하나만 끈다. 버튼마다 useMove 구독을 만들지 않는다.
  const gesture = useScheduleDrag(undefined, drag?.cancelled);
  // 열마다 일정 Button의 자리. 격자가 바뀔 때만 앞 격자의 자리에서 다시 정한다.
  const [held, setHeld] = useState(() => ({
    grid,
    columns: columnSlots(grid, []),
  }));
  let columns = held.columns;
  if (held.grid !== grid) {
    columns = columnSlots(grid, held.columns);
    setHeld({ grid, columns });
  }
  return (
    <div
      className="schedule-time-grid"
      style={{ position: "relative", height }}
    >
      <div className="schedule-rail">
        <span
          style={{
            top: metrics.bandTop,
            width: railWidth,
            height: bar,
            lineHeight: bar + "px",
          }}
        >
          {allDay}
        </span>
        {grid.ticks.map(
          (tick) =>
            tick.label && (
              <span
                key={tick.minute}
                className="schedule-tick"
                style={{ top: top + tick.minute * minute, width: railWidth }}
              >
                {tick.label}
              </span>
            ),
        )}
      </div>
      <div
        style={{
          position: "absolute",
          insetInlineStart: gutter,
          insetInlineEnd: 0,
          top: 0,
          height,
          display: "flex",
        }}
      >
        {grid.columns.map((column, index) => (
          <Group
            key={columns[index]!.id}
            className="schedule-time-column"
            aria-label={column.label}
            data-schedule-today={column.today || undefined}
            data-schedule-weekend={column.weekend || undefined}
            style={{ position: "relative", flex: "1 1 0", minWidth: 0 }}
          >
            {create && (
              <ScheduleEmptySlots
                column={column}
                grid={grid}
                top={top}
                minute={minute}
                snap={drag?.snap ?? grid.slotMinutes}
                cancelled={drag?.cancelled}
                create={create}
              />
            )}
            <div
              className="schedule-column-title"
              style={{ height: head, lineHeight: head + "px" }}
            >
              {column.label}
            </div>
            {column.allDay.map((band) => {
              const start = band.continuesBefore ? 0 : chip.inset;
              const end = band.continuesAfter ? 0 : chip.inset;
              return (
                <ScheduleEventButton
                  gesture={gesture}
                  row={band.row}
                  open={open}
                  access={drag}
                  columns={grid.columns}
                  index={index}
                  minute={minute}
                  key={columns[index]!.allDay.get(band.key)}
                  data-schedule-band
                  data-continues-before={band.continuesBefore || undefined}
                  data-continues-after={band.continuesAfter || undefined}
                  style={{
                    insetInlineStart: start,
                    width: `calc(${band.span * 100}% - ${start + end}px)`,
                    top: metrics.bandTop + band.line * lane,
                    height: bar,
                    ...scheduleColorStyle(band.row.color),
                  }}
                >
                  <span className="schedule-title">{band.row.label}</span>
                </ScheduleEventButton>
              );
            })}
            {column.hidden.length > 0 && (
              <span
                className="schedule-time"
                style={{
                  position: "absolute",
                  insetInline: chip.inset + chip.pad,
                  top: metrics.hiddenTop,
                  height: bar,
                  lineHeight: bar + "px",
                }}
              >
                {column.hidden.map(({ row }) => row.label).join(", ")}
              </span>
            )}
            <div
              aria-hidden="true"
              className="schedule-time-rules"
              style={{
                top,
                backgroundSize: "100% " + metrics.ruleMinutes * minute + "px",
              }}
            >
              {column.nowMinute !== undefined && (
                <i
                  className="schedule-now"
                  style={{ top: column.nowMinute * minute }}
                />
              )}
            </div>
            {column.items.map((item) => {
              const itemHeight = item.height * minute;
              const text = eventCalendarBlockText(layout, itemHeight);
              return (
                <ScheduleEventButton
                  gesture={gesture}
                  row={item.row}
                  open={open}
                  access={drag}
                  columns={grid.columns}
                  index={index}
                  minute={minute}
                  key={columns[index]!.timed.get(item.key)}
                  label={[item.row.label, item.row.start, item.row.end]
                    .filter(Boolean)
                    .join(", ")}
                  style={{
                    insetInlineStart: `calc(${(100 * item.column) / item.columns}% + ${chip.inset}px)`,
                    width: `calc(${100 / item.columns}% - ${2 * chip.inset}px)`,
                    top: top + item.top * minute,
                    height: itemHeight,
                    paddingTop: text.pad,
                    ...scheduleColorStyle(item.row.color),
                  }}
                >
                  <span className="schedule-title">{item.row.label}</span>
                  {text.two && (
                    <span className="schedule-time">{item.time}</span>
                  )}
                </ScheduleEventButton>
              );
            })}
          </Group>
        ))}
      </div>
    </div>
  );
}
