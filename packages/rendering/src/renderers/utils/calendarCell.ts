import type { TokenRef } from "../../types";
import { resolveToken } from "./tokenResolver";

/**
 * A calendar day cell's height for its side (`aspect-ratio: 1` — the sheet's `CalendarCell`): the side, but
 * never under its own line of text (a ratio box's automatic minimum height is its content's). The layout
 * (`catalogCalendarGridSize`) and the paint (`calendar_month_grid`) stack the week rows by this one value.
 */
export function calendarCellHeight(side: number): number {
  const line = Number.parseFloat(
    String(resolveToken("{typography.text-sm--line-height}" as TokenRef)),
  );
  return Number.isFinite(line) ? Math.max(side, line) : side;
}
