import { useContext, type CSSProperties, type ReactNode } from "react";
import { CalendarStateContext } from "react-aria-components/Calendar";
import { RangeCalendarStateContext } from "react-aria-components/RangeCalendar";
import { Text } from "react-aria-components/Text";

/**
 * A calendar's error part (S2 `Calendar.tsx` · `RangeCalendar.tsx` — `Text[slot=errorMessage]` in RAC's
 * text context, while the calendar's value is invalid): RAC gives a calendar no FieldError context.
 */
export function CatalogCalendarError({
  style,
  children,
  "data-catalog-id": id,
}: {
  style?: CSSProperties;
  children?: ReactNode;
  "data-catalog-id"?: string;
}) {
  const single = useContext(CalendarStateContext);
  const range = useContext(RangeCalendarStateContext);
  if (!(single ?? range)?.isValueInvalid) return null;
  return (
    <Text
      slot="errorMessage"
      className="react-aria-FieldError"
      data-catalog-id={id}
      style={style}
    >
      {children}
    </Text>
  );
}
