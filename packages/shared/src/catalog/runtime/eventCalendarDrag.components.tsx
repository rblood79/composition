import type { CSSProperties, PointerEvent } from "react";
import { Button } from "react-aria-components/Button";
import type { CalendarEventRow } from "./eventCalendarSource";
import type { CalendarTimeGrid } from "./eventCalendarTimeGrid";
import { useScheduleDrag } from "./scheduleDrag";
import {
  wallText,
  type ScheduleDraft,
  type ScheduleTarget,
} from "./scheduleEditing";

export interface CalendarDragAccess {
  snap: number;
  target(row: CalendarEventRow): ScheduleTarget | undefined;
  write(target: ScheduleTarget, draft: ScheduleDraft): void;
  cancelled(): void;
  resize: boolean;
}
type Column = CalendarTimeGrid["columns"][number];
function wall(value: string) {
  return Date.parse(value + (value.length === 10 ? "T00:00:00Z" : "Z"));
}
function adjacent(
  columns: readonly Column[],
  index: number,
  dx: number,
  el: HTMLElement,
) {
  const width = el.getBoundingClientRect().width;
  const step = width ? Math.round(dx / width) : 0;
  return columns[
    Math.max(
      0,
      Math.min(
        columns.length - 1,
        index + (getComputedStyle(el).direction === "rtl" ? -step : step),
      ),
    )
  ]!;
}

export function ScheduleEventButton({
  row,
  gesture,
  style,
  open,
  access,
  minute,
  columns,
  index,
  label,
}: {
  row: CalendarEventRow;
  gesture: ReturnType<typeof useScheduleDrag>;
  style: CSSProperties;
  open: (row: CalendarEventRow) => void;
  access?: CalendarDragAccess;
  minute: number;
  columns: readonly Column[];
  index: number;
  label?: string;
}) {
  function begin(event: PointerEvent<HTMLElement>) {
    const target = access?.target(row);
    if (!target || !access) return;
    const el = event.currentTarget,
      parent = el.parentElement!;
    const edge = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-schedule-edge]",
    )?.dataset.scheduleEdge;
    const { draft } = target,
      from = wall(draft.start),
      until = wall(draft.end);
    const unit = (draft.allDay ? 1440 : access.snap) * 60_000;
    const height = el.style.height,
      transform = el.style.transform;
    let next = draft;
    return {
      preview(dx: number, dy: number) {
        const col = adjacent(columns, index, dx, parent);
        const shift =
          col.wall -
          columns[index]!.wall +
          (draft.allDay ? 0 : Math.round(dy / minute / access!.snap) * unit);
        const start =
          edge === "end"
            ? from
            : edge === "start"
              ? Math.min(from + shift, until - unit)
              : from + shift;
        const end =
          edge === "start"
            ? until
            : edge === "end"
              ? Math.max(until + shift, from + unit)
              : until + shift;
        next = {
          ...draft,
          start: wallText(start, draft.allDay),
          end: wallText(end, draft.allDay),
          resource: col.resource ?? draft.resource,
        };
        const distance = columns.indexOf(col) - index;
        const x =
          distance *
          parent.getBoundingClientRect().width *
          (getComputedStyle(parent).direction === "rtl" ? -1 : 1);
        const y = draft.allDay
          ? 0
          : ((start - from - (col.wall - columns[index]!.wall)) / 60_000) *
            minute;
        el.style.transform = `translate(${x}px, ${y}px)`;
        if (edge && !draft.allDay)
          el.style.height =
            Math.max(
              1,
              parseFloat(height) +
                ((end - start - (until - from)) / 60_000) * minute,
            ) + "px";
      },
      finish(moved: boolean) {
        if (
          moved &&
          (next.start !== draft.start ||
            next.end !== draft.end ||
            next.resource !== draft.resource)
        )
          access!.write(target, next);
      },
      restore() {
        el.style.transform = transform;
        el.style.height = height;
      },
    };
  }
  return (
    <Button
      onPointerDown={
        access ? (event) => gesture.start(event, begin) : undefined
      }
      aria-label={label}
      className="schedule-time-event"
      onPress={(e) => {
        if (e.pointerType === "keyboard" || gesture.pressed()) open(row);
      }}
      style={{ ...style, touchAction: access ? "none" : undefined }}
    >
      {row.label}
      {access?.resize &&
        (["start", "end"] as const).map((edge) => (
          <span
            key={edge}
            data-schedule-edge={edge}
            style={{
              position: "absolute",
              insetInline: 0,
              [edge === "start" ? "top" : "bottom"]: 0,
              height: 4,
              cursor: "ns-resize",
            }}
          />
        ))}
    </Button>
  );
}

export function ScheduleEmptySlots({
  column,
  grid,
  top,
  minute,
  snap,
  create,
  cancelled,
}: {
  column: Column;
  grid: CalendarTimeGrid;
  top: number;
  minute: number;
  snap: number;
  create: (day: string, at: number, length: number, resource?: string) => void;
  cancelled?: () => void;
}) {
  const { pointerProps } = useScheduleDrag((event) => {
    const el = event.currentTarget;
    const y = Math.max(
      0,
      (event.clientY - el.getBoundingClientRect().top) / minute,
    );
    const at = Math.min(
      grid.minutes - 1,
      Math.floor(y / grid.slotMinutes) * grid.slotMinutes,
    );
    const start = Math.min(grid.minutes - 1, Math.floor(y / snap) * snap);
    let from = start,
      to = start;
    const mark = el.firstElementChild as HTMLElement;
    return {
      preview(_dx, dy) {
        const end = Math.max(
          0,
          Math.min(grid.minutes, Math.round((y + dy / minute) / snap) * snap),
        );
        from = Math.min(start, end);
        to = Math.min(
          grid.minutes,
          Math.max(start + (end === start ? snap : 0), end),
        );
        mark.style.top = from * minute + "px";
        mark.style.height = (to - from) * minute + "px";
      },
      finish(moved) {
        create(
          column.date,
          grid.start + (moved ? from : at),
          moved ? Math.max(1, to - from) : grid.slotMinutes,
          column.resource,
        );
      },
      restore() {
        mark.style.height = "0";
      },
    };
  }, cancelled);
  return (
    <div
      {...pointerProps}
      className="schedule-empty-slots"
      style={{
        position: "absolute",
        insetInline: 0,
        top,
        bottom: 0,
        touchAction: "none",
      }}
    >
      <span
        style={{
          position: "absolute",
          insetInline: 0,
          height: 0,
          background: "var(--accent-subtle)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
