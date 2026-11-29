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

interface Props {
  grid: CalendarTimeGrid;
  drag?: CalendarDragAccess;
  font: number;
  line: number;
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
  font,
  line,
  open,
  create,
  drag,
}: Props) {
  const { gutter, top, minute, height } = eventCalendarTimeGridMetrics(
    grid,
    font,
    line,
  );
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
        {grid.ticks.map((tick) => (
          <span
            key={tick.minute}
            style={{
              position: "absolute",
              top: top + tick.minute * minute,
              width: gutter,
            }}
          >
            {tick.label}
          </span>
        ))}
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
            <div className="schedule-column-title">{column.label}</div>
            {column.allDay.map((row, i) => (
              <ScheduleEventButton
                gesture={gesture}
                row={row}
                open={open}
                access={drag}
                columns={grid.columns}
                index={index}
                minute={minute}
                key={columns[index]!.allDay.get(row.key)}
                style={{
                  insetInlineStart: 1,
                  insetInlineEnd: 1,
                  top: (i + 1) * line,
                  height: line,
                  backgroundColor: row.color,
                }}
              />
            ))}
            {column.hidden.length > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: (column.allDay.length + 1) * line,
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
                backgroundSize: "100% " + grid.slotMinutes * minute + "px",
              }}
            >
              {column.nowMinute !== undefined && (
                <i
                  className="schedule-now"
                  style={{ top: column.nowMinute * minute }}
                />
              )}
            </div>
            {column.items.map((item) => (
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
                  insetInlineStart: `calc(${(100 * item.column) / item.columns}% + 1px)`,
                  width: `calc(${100 / item.columns}% - 2px)`,
                  top: top + item.top * minute,
                  height: item.height * minute,
                  backgroundColor: item.row.color,
                }}
              />
            ))}
          </Group>
        ))}
      </div>
    </div>
  );
}
