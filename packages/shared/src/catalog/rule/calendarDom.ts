/**
 * ADR-345 — what the manual `CalendarCommon.css` gave a catalog Calendar · RangeCalendar · CalendarGrid, as
 * those rules' root selector blocks. The sheet keeps its own for the RAC calendars without a catalog node
 * (`:where(:not([data-catalog-id]))` — builder chrome · the schedule's) and for a Toolbar's period header.
 *
 * `--calendar-cell` is the day cell's side — the DOM renderer writes it on the calendar's root from the
 * CalendarGrid rule (`catalogCalendarCellSize`, the Canvas reads the same), so the grid, its weekday row and
 * the header's nav Buttons follow one value. The cell states are `:where()`: the rules' `partStateStyles`
 * (selected · unavailable · focus) stay over them.
 */
interface Entry {
  readonly styles: Readonly<Record<string, string>>;
}

const CELL = "var(--calendar-cell, 30px)";
const NAV = "& header > .month > .react-aria-Button";

export const CALENDAR_ERROR_SELECTOR = "& > .react-aria-FieldError";

/** Calendar · RangeCalendar: the header row, its heading groups and the day cells' base look. */
export const CALENDAR_ROOT_SELECTORS: Record<string, Entry> = {
  "& header": {
    styles: {
      display: "flex",
      "flex-direction": "row",
      "justify-content": "space-between",
      "align-items": "center",
      gap: "24px",
    },
  },
  "& header > .month": {
    styles: {
      display: "flex",
      "flex-direction": "row",
      "justify-content": "space-between",
      "align-items": "center",
      flex: "1 1 0%",
      "min-width": "0",
      gap: "4px",
    },
  },
  "& header .react-aria-Select": {
    styles: {
      flex: "1 1 0%",
      width: "auto",
      "min-width": "0",
      contain: "inline-size",
    },
  },
  "& header .react-aria-Select .react-aria-Button": {
    styles: { "padding-left": "8px" },
  },
  "& header :is(.react-aria-Heading, .react-aria-CalendarHeading)": {
    styles: {
      flex: "1",
      margin: "0",
      "text-align": "center",
      "font-weight": "var(--font-weight-bold)",
      "font-size": "var(--text-sm)",
      "line-height": "var(--text-base--line-height)",
      color: "var(--fg)",
    },
  },
  [NAV]: {
    styles: {
      "--btn-radius": "var(--radius-sm)",
      "--btn-padding": "0",
      display: "flex",
      "justify-content": "center",
      width: CELL,
      height: CELL,
      "min-width": "unset",
      "min-height": "0",
      "flex-shrink": "0",
      background: "transparent",
      color: "var(--fg)",
      border: "none",
      padding: "0",
      cursor: "pointer",
    },
  },
  [`${NAV}[data-hovered]`]: { styles: { background: "var(--bg-muted)" } },
  [`${NAV}[data-pressed]`]: { styles: { background: "var(--bg-emphasis)" } },
  // (RAC: the calendar's `isDisabled`, or no month left that way inside Min · Max.)
  [`${NAV}[data-disabled]`]: {
    styles: { color: "var(--fg-disabled)", cursor: "not-allowed" },
  },
  [`${NAV} > .react-aria-Icon`]: { styles: { height: "auto" } },
  "& .react-aria-CalendarCell": {
    styles: {
      position: "relative",
      "text-align": "center",
      cursor: "default",
      outline: "none",
      "forced-color-adjust": "none",
      color: "var(--fg)",
    },
  },
  "& .react-aria-CalendarCell:where([data-hovered])": {
    styles: { background: "var(--bg-muted)", cursor: "pointer" },
  },
  "& .react-aria-CalendarCell:where([data-today])::after": {
    styles: {
      content: '""',
      position: "absolute",
      bottom: "2px",
      left: "50%",
      transform: "translateX(-50%)",
      width: "6px",
      height: "6px",
      "border-radius": "var(--radius-full)",
      background: "var(--accent)",
    },
  },
  "& .react-aria-CalendarCell[data-outside-month]": {
    styles: { display: "none" },
  },
  "& .react-aria-CalendarCell:where([data-pressed])": {
    styles: { background: "color-mix(in srgb, var(--bg-muted) 75%, black)" },
  },
  // The error text (a FieldError part): the calendar's width, never its own — S2 `helpTextStyles`
  //   `contain: inline-size` (the Canvas reads this block — `manualBoxRules` Calendar).
  [CALENDAR_ERROR_SELECTOR]: {
    styles: { width: "0px", "min-width": "100%" },
  },
};

/** A catalog grid only (the schedule's RAC grid is not one) — `:where` keeps the sheet's specificity. */
const GRID = "&:where([data-catalog-id])";
const BODY_CELL = `${GRID} :where(.react-aria-CalendarGridBody) td`;

/** CalendarGrid: the table (7 cells of the cell side and the tds' padding), its weekday row and cells. */
export const CALENDAR_GRID_ROOT_SELECTORS: Record<string, Entry> = {
  [GRID]: {
    styles: {
      width: `calc(7 * (${CELL} + 2 * var(--spacing-2xs)))`,
      flex: "1 1 auto",
      "max-width": "100%",
      "min-width": "0",
      "table-layout": "fixed",
      "border-collapse": "collapse",
      "border-spacing": "0",
      isolation: "isolate",
    },
  },
  [`${GRID} .react-aria-CalendarGridHeader th`]: {
    styles: {
      border: "0",
      background: "transparent",
      color: "var(--fg-muted)",
      "text-align": "center",
      "font-weight": "var(--font-weight-bold)",
      "font-size": "var(--text-sm)",
      "line-height": "var(--text-sm--line-height)",
      padding: "var(--spacing-xs)",
      height: CELL,
      "word-break": "normal",
    },
  },
  [BODY_CELL]: { styles: { padding: "var(--spacing-2xs)" } },
  // (A day's number never breaks — the calendar's `word-break` is for its heading: 「1 · 0」 on two lines.)
  [`${BODY_CELL} .react-aria-CalendarCell`]: {
    styles: {
      "aspect-ratio": "1",
      margin: "0px",
      "line-height": "var(--text-sm--line-height)",
      "font-size": "var(--text-sm)",
      display: "flex",
      "align-items": "center",
      "justify-content": "center",
      "border-radius": "var(--radius-full)",
      "word-break": "normal",
    },
  },
};
