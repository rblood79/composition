import type { CalendarDate, CalendarDateTime } from "@internationalized/date";
import {
  DateField,
  DateInput,
  DateSegment,
} from "react-aria-components/DateField";
import {
  DIALOG_FIELD,
  DIALOG_INPUT,
  DialogFieldLabel,
} from "./dialogParts.components";

/** A schedule dialog's date field (EventCalendar's event · Gantt's task): a day, or to the minute. */
export function ScheduleDateField({
  label,
  value,
  day,
  isRequired,
  isReadOnly,
  onChange,
}: {
  label: string;
  value: CalendarDate | CalendarDateTime | null;
  day: boolean;
  isRequired?: boolean;
  isReadOnly?: boolean;
  onChange: (text: string) => void;
}) {
  return (
    <DateField<CalendarDate | CalendarDateTime>
      {...DIALOG_FIELD}
      value={value}
      isRequired={isRequired}
      granularity={day ? "day" : "minute"}
      isReadOnly={isReadOnly}
      onChange={(next) => onChange(next?.toString() ?? "")}
    >
      <DialogFieldLabel>{label}</DialogFieldLabel>
      <DateInput {...DIALOG_INPUT}>
        {(segment) => <DateSegment segment={segment} />}
      </DateInput>
    </DateField>
  );
}
