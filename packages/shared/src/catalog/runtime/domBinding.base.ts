// 달력 · 날짜 칸 context — domBinding.runtime.ts 와 domBinding.components.tsx 가 같이 읽는다. runtime 에 두면
// 두 파일이 서로를 import 한다.
import { createContext } from "react";
import * as RAC from "react-aria-components";

/** ADR-256 Phase 9 — the month offset of a calendar month block's parts (the block's copy index). */
export const CalendarMonthOffset = createContext(0);

/** ADR-256 Phase 9 — the weekday RAC's grid header draws a weekday cell template for. */
export const CalendarWeekday = createContext<string | null>(null);

/** ADR-256 Phase 9 — the segment RAC's DateInput draws a segment template for. */
export const DateSegmentPart = createContext<
  Parameters<typeof RAC.DateSegment>[0]["segment"] | null
>(null);

/** ADR-256 Phase 9 — the date RAC's grid draws a cell template for. */
export const CalendarCellDate = createContext<
  RAC.CalendarCellProps["date"] | null
>(null);
