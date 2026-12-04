import {
  parseDate,
  parseDateTime,
  toCalendarDate,
  toCalendarDateTime,
  type CalendarDate,
  type CalendarDateTime,
} from "@internationalized/date";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { Button } from "react-aria-components/Button";
import {
  CalendarCell,
  CalendarGrid,
  CalendarHeading,
} from "react-aria-components/Calendar";
import { DateInput, DateSegment } from "react-aria-components/DateField";
import { DateRangePicker } from "react-aria-components/DateRangePicker";
import { Dialog } from "react-aria-components/Dialog";
import { FieldError } from "react-aria-components/FieldError";
import { Group } from "react-aria-components/Group";
import { Popover } from "react-aria-components/Popover";
import { RangeCalendar } from "react-aria-components/RangeCalendar";
import { ganttWords } from "../document/ganttLabels";
import { useCatalogLocalized } from "./localizedStrings";
import { ScheduleDateField } from "./scheduleDateField.components";
import { DIALOG_SECONDARY, DialogFieldLabel } from "./dialogParts.components";
import type { GanttDraft, ganttAccess } from "./tableTimelineEditing";

const parseWall = (text: string) =>
  text.length === 10 ? parseDate(text) : parseDateTime(text);

export function GanttTaskDates({
  initial,
  draft: { start, end },
  access,
  creating,
  onChange,
}: {
  initial: GanttDraft;
  draft: GanttDraft;
  access: ReturnType<typeof ganttAccess>;
  creating: boolean;
  onChange: (start: string, end: string) => void;
}) {
  const words = useCatalogLocalized(ganttWords);
  const [range, setRange] = useState(
    !!initial.end &&
      (access.end || !access.start) &&
      (initial.start !== initial.end ||
        initial.instants?.start !== initial.instants?.end),
  );
  const startDay = initial.start.length === 10;
  const endDay = (initial.end || initial.start).length === 10;
  const dayRange = startDay && endDay;
  if (!range) {
    return (
      <>
        <ScheduleDateField
          label={words.date}
          day={startDay}
          isRequired
          isReadOnly={!access.start}
          value={start ? parseWall(start) : null}
          onChange={(from) => onChange(from, end || creating ? from : "")}
        />
        {access.end && (
          <Button
            {...DIALOG_SECONDARY}
            isDisabled={!start}
            onPress={() => {
              const from = parseWall(start);
              const to = dayRange
                ? from.add({ days: 1 })
                : toCalendarDateTime(from).add({ hours: 1 });
              onChange(start, to.toString());
              setRange(true);
            }}
          >
            {words.addEnd}
          </Button>
        )}
      </>
    );
  }

  // Calendar ranges include both dates. Gantt stores the first excluded day.
  const value =
    start && end
      ? {
          start: dayRange
            ? parseDate(start)
            : toCalendarDateTime(parseWall(start)),
          end: dayRange
            ? parseDate(end).subtract({ days: 1 })
            : toCalendarDateTime(parseWall(end)),
        }
      : null;
  function endpoint(value: CalendarDate | CalendarDateTime, dateOnly: boolean) {
    if (
      dateOnly &&
      (!("hour" in value) ||
        !(value.hour || value.minute || value.second || value.millisecond))
    )
      return toCalendarDate(value).toString();
    return value.toString();
  }
  return (
    <>
      <DateRangePicker<CalendarDate | CalendarDateTime>
        data-size="M"
        value={value}
        granularity={dayRange ? "day" : "minute"}
        isRequired
        isReadOnly={!access.start || !access.end}
        onChange={(next) => {
          if (!next) return onChange("", "");
          onChange(
            endpoint(next.start, startDay),
            dayRange
              ? next.end.add({ days: 1 }).toString()
              : endpoint(next.end, endDay),
          );
        }}
      >
        <DialogFieldLabel>{words.period}</DialogFieldLabel>
        <Group className="gantt-period-input">
          <DateInput slot="start">
            {(segment) => <DateSegment segment={segment} />}
          </DateInput>
          <span aria-hidden="true">–</span>
          <DateInput slot="end">
            {(segment) => <DateSegment segment={segment} />}
          </DateInput>
          <Button isDisabled={!access.start || !access.end}>
            <CalendarIcon size={16} aria-hidden="true" />
          </Button>
        </Group>
        <FieldError />
        <Popover placement="bottom end">
          <Dialog>
            <RangeCalendar>
              <header>
                <div className="month">
                  <Button slot="previous">
                    <ChevronLeft size={16} aria-hidden="true" />
                  </Button>
                  <CalendarHeading />
                  <Button slot="next">
                    <ChevronRight size={16} aria-hidden="true" />
                  </Button>
                </div>
              </header>
              <CalendarGrid>
                {(date) => <CalendarCell date={date} />}
              </CalendarGrid>
            </RangeCalendar>
          </Dialog>
        </Popover>
      </DateRangePicker>
      {access.end && !creating && (
        <Button
          {...DIALOG_SECONDARY}
          onPress={() => {
            onChange(start, "");
            setRange(false);
          }}
        >
          {words.removeEnd}
        </Button>
      )}
    </>
  );
}
