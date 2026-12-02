import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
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
  children,
  ...data
}: {
  children: ReactNode;
  "data-schedule-band"?: true;
  "data-continues-before"?: true;
  "data-continues-after"?: true;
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
  const button = useRef<HTMLButtonElement>(null);
  // 지금 press 가 시작된 일정 (`on`). 떼기 전에 이 Button 이 다른 일정을 그리게 되면 그 press 는
  // 버린다. RAC 의 press 는 한 번에 하나다 — 누르는 중의 다른 키 · 버튼 · 포인터는 새 press 를
  // 시작하지 않는다. 그래서 적는 때는 RAC 가 press 를 새로 시작할 때뿐이고 (키보드 · 보조기기
  // click · RAC 가 받아들인 pointerdown), 한 번 쓰면 지운다. 포인터는 capture 가 후보 (`down`) 를
  // 적고 RAC 가 그 pointerdown 안에서 press 를 시작할 때만 옮긴다 — 누른 채 나갔다 들어온
  // 재시작과 RAC 가 받지 않는 pointerdown 은 옮기지 않는다 (후보는 bubble 뒤에 지운다).
  // press 가 열기인지는 입력 종류로 가르지 않는다 — RAC 는 포인터 press 를 Enter 떼기로, 키보드
  // press 를 click 으로도 끝낸다. press 하나가 열기인 조건 셋: 시작할 때 다른 끌기가 잡혀 있지
  // 않았고, 시작한 뒤 끌기가 움직이거나 취소되지 않았고 (`voided` 가 그대로), 끝날 때 잡힌 끌기가
  // 없다. 격자의 끌기는 하나라서 다른 일정을 끄는 동안의 탭 · Enter 도 여기에 걸린다. 「끌기 뒤
  // click 한 번 삼키기」 같은 남는 상태는 두지 않는다 — 삼킬 click 이 오지 않으면 다음 press 를 먹는다.
  const began = useRef<{
    on?: string;
    voided?: number;
    down?: { key: string; pointer: number };
  }>({});
  // 이 Button 은 일정이 바뀌어도 다시 쓰인다. 끄는 중에 다른 일정을 그리게 되면 끌기를 끝내고,
  // 끌기가 바꾼 높이를 이 일정의 것으로 되돌린다 (값이 같으면 React 는 다시 쓰지 않는다).
  const { height } = style;
  useLayoutEffect(() => {
    const el = button.current;
    if (el && gesture.release(el, row.key))
      el.style.height =
        typeof height === "number" ? height + "px" : (height ?? "");
  });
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
      {...data}
      ref={button}
      onPointerDownCapture={(event) => {
        began.current.down = { key: row.key, pointer: event.pointerId };
      }}
      onPointerDown={(event) => {
        // 후보는 이 pointerdown 의 handler 들이 끝난 뒤 지운다. 브라우저는 capture 와 bubble
        // 사이에도 microtask 를 돌리므로 capture 에서 예약하면 RAC 가 읽기 전에 지워진다.
        const at = began.current;
        queueMicrotask(() => {
          at.down = undefined;
        });
        if (access) gesture.start(event, begin, row.key);
      }}
      aria-label={label}
      className="schedule-time-event"
      onPressStart={(e) => {
        const at = began.current;
        if (e.pointerType === "keyboard" || e.pointerType === "virtual")
          at.on = gesture.dragging() ? undefined : row.key;
        else if (at.down !== undefined) {
          // 이 press 자신의 포인터가 잡은 끌기는 뺀다 — RAC 의 press 시작과 끌기 시작의 순서에
          // 기대지 않는다. 같은 Button 이어도 다른 포인터의 끌기면 열기가 아니다.
          at.on = gesture.dragging(at.down.pointer) ? undefined : at.down.key;
          at.down = undefined;
        } else return;
        at.voided = gesture.voided();
      }}
      onPress={() => {
        const { on, voided } = began.current;
        began.current.on = undefined;
        // 포인터 press 는 click 에서 끝나고 그때 자기 끌기는 이미 끝나 있다. 여기서 잡혀 있는
        // 끌기는 다른 포인터의 것이거나, Enter 로 끝난 press 의 아직 누르고 있는 포인터다.
        if (on !== row.key || voided !== gesture.voided() || gesture.dragging())
          return;
        open(row);
      }}
      style={{ ...style, touchAction: access ? "none" : undefined }}
    >
      {children}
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
