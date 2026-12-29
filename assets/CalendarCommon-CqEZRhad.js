var e=`/**
 * Calendar Common Styles
 *
 * Shared structural styles for Calendar and RangeCalendar components
 * - Container base styles
 * - Header layout
 * - CalendarCell base styles
 * - CalendarCell state styles
 */

@layer components {
  /* ========== Container Base Styles ========== */
  .react-aria-Calendar:where(:not([data-catalog-id])),
  .react-aria-RangeCalendar:where(:not([data-catalog-id])) {
    width: fit-content;
    max-width: 100%;
    color: var(--fg);
  }

  /* ========== Header row · heading groups · grid row ========== */
  /* S2 1.8.2 \`Calendar.tsx\` (2026-11-18 사용자 「S2 와 같게」): the calendar is a column (the
     Calendar rule's gap — S2 24) of one header row of heading groups and one row of grids. */

  /* (A Gantt's period is the same header — CalendarHeader > CalendarMonth > Button + CalendarHeading
     + Button — in its Toolbar, outside a Calendar: the \`.react-aria-Toolbar header\` selectors below,
     사용자 결정 2026-12-03.) */
  /* The header row (the CalendarHeader node — S2 \`headerStyles\`; \`manualBoxRules\` CalendarHeader):
     one heading group per shown month, 24 apart (the grid row's gap — each group over its grid). */
  .react-aria-Calendar:where(:not([data-catalog-id])) header,
  .react-aria-RangeCalendar:where(:not([data-catalog-id])) header,
  .react-aria-Toolbar header:has(> .month) {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
  }

  /* A heading group (the CalendarMonth node — S2 \`headingStyles\`; \`manualBoxRules\` CalendarMonth):
     the author's nav Buttons and heading in a flex row, the groups sharing the row alike. RAC
     reference (Calendar.md 「Month and year pickers」 — \`header style={{display: 'flex', gap: 4}}\`,
     2026-10-13): 4px between its parts. */
  .react-aria-Calendar:where(:not([data-catalog-id])) header > .month,
  .react-aria-RangeCalendar:where(:not([data-catalog-id])) header > .month,
  .react-aria-Toolbar header > .month {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    flex: 1 1 0%;
    min-width: 0;
    gap: 4px;
  }

  /* A grid (S2's grid row holds one per shown month): 7 cells of 30 (+ the tds' 2px padding each
     side = 238) unless the calendar is given a width — then it fills it, wider or narrower
     (\`flex: 1 1 auto\`, \`min-width: 0\`, \`max-width: 100%\`). The calendar has no size (사용자
     2026-10-13 「size 삭제하고 레퍼런스처럼 폭에 반응하는 크기까지」 — RAC · S2 Calendar take none).
     Its day cells are a seventh of it (\`table-layout: fixed\` + square cells below — a table is no
     size container in Chrome, 2026-11-18 실측; the Canvas: \`catalogCalendarGridSize\`). */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    .react-aria-CalendarGrid:where(:not([data-catalog-id])),
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    .react-aria-CalendarGrid:where(:not([data-catalog-id])) {
    /* 칸 30px = Canvas \`CalendarGrid\` iconSize + 4 (ADR-295 Phase 1 — 종전 글자 토큰 text-3xl). */
    width: calc(7 * (var(--calendar-cell, 30px) + 2 * var(--spacing-2xs)));
    flex: 1 1 auto;
    max-width: 100%;
    min-width: 0;
    table-layout: fixed;
  }

  /* A month · year picker's Select: the two share what the nav Buttons leave equally — the
     reference's equal-width Selects (starter \`Select.css\` \`width: 200px\` shrunk alike; the trigger
     \`width: 100%; min-width: 0\`, the value ellipsized — the Select sheet). The reference's month has
     a set width; ours is the grid's, so the Selects' text does not widen the calendar (\`contain:
     inline-size\` — no intrinsic width; the Canvas: a 0% basis). */
  .react-aria-Calendar:where(:not([data-catalog-id])) header .react-aria-Select,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    header
    .react-aria-Select {
    flex: 1 1 0%;
    width: auto;
    min-width: 0;
    contain: inline-size;
  }

  /* Its trigger starts twice the Button's paddingY in (사용자 2026-10-13 — 8; the Canvas:
     \`manualBoxRules\` CalendarHeader). */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    header
    .react-aria-Select
    .react-aria-Button,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    header
    .react-aria-Select
    .react-aria-Button {
    padding-left: 8px;
  }

  /* A plain Heading (RAC Calendar's visible-range title) or RAC's CalendarHeading (its month). */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    header
    .react-aria-Heading,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    header
    .react-aria-Heading,
  .react-aria-Calendar:where(:not([data-catalog-id]))
    header
    .react-aria-CalendarHeading,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    header
    .react-aria-CalendarHeading,
  .react-aria-Toolbar header > .month > .react-aria-CalendarHeading {
    flex: 1;
    margin: 0;
    text-align: center;
    font-weight: var(--font-weight-bold);
    font-size: var(--text-sm);
    line-height: var(--text-base--line-height);
    color: var(--fg);
  }

  /* The previous · next Buttons only (the header's own Buttons) — a month · year picker's Select
     trigger is a Button too and keeps its Select's size and shape (2026-10-13). */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    header
    > .month
    > .react-aria-Button,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    header
    > .month
    > .react-aria-Button,
  .react-aria-Toolbar header > .month > .react-aria-Button {
    --btn-radius: var(--radius-sm);
    --btn-padding: 0;
    /* Button.css 고정(inline-flex) override — Calendar 네비 버튼 한정 */
    display: flex;
    justify-content: center;
    width: 30px;
    height: 30px;
    /* The generic Button sheet's default min-width (68) reaches these unsized buttons */
    min-width: unset;
    /* ADR-295 Phase 3: nor the Button sheet's S2 min-height (the square is the nav side) — Canvas
       \`manualBoxRules\` CalendarHeader nav \`minHeight: 0\`. */
    min-height: 0;
    /* The reference starter's Buttons do not shrink (\`Button.css\` \`flex-shrink: 0\`). */
    flex-shrink: 0;
    background: transparent;
    color: var(--fg);
    border: none;
    padding: 0;
    cursor: pointer;

    &[data-hovered] {
      background: var(--bg-muted);
    }

    &[data-pressed] {
      background: var(--bg-emphasis);
    }

    &[data-disabled] {
      color: var(--fg-disabled);
      cursor: not-allowed;
    }
  }

  /* ADR-256 Phase 9 — a nav Button's chevron Icon node: the glyph's own box (the Canvas draws it at
     its icon size; the Icon sheet's default 24px height is a standalone icon's). */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    header
    > .month
    > .react-aria-Button
    > .react-aria-Icon,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    header
    > .month
    > .react-aria-Button
    > .react-aria-Icon,
  .react-aria-Toolbar header > .month > .react-aria-Button > .react-aria-Icon {
    height: auto;
  }

  /* S2 패턴: table 기본 스타일 리셋 + stacking context */
  .react-aria-CalendarGrid:where(:not([data-catalog-id])) {
    border-collapse: collapse;
    border-spacing: 0;
    isolation: isolate;
  }

  :where(:not([data-catalog-id])) > .react-aria-CalendarGridHeader th {
    border: 0;
    background: transparent;
    color: var(--fg-muted);
    text-align: center;
    font-weight: var(--font-weight-bold);
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    padding: var(--spacing-xs);
    height: 30px;
  }

  :where(:not([data-catalog-id])) > .react-aria-CalendarGridBody td {
    padding: var(--spacing-2xs);
    /* A day cell: its column (a seventh of the fixed-layout grid) less the td padding — a square
       (30 at the grid's own 238). */
    .react-aria-CalendarCell {
      aspect-ratio: 1;
      margin: 0px;
      line-height: var(--text-sm--line-height);
      font-size: var(--text-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 9999px;
    }
  }

  /* ========== CalendarCell Base Styles ========== */
  .react-aria-Calendar:where(:not([data-catalog-id])) .react-aria-CalendarCell,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell {
    position: relative;
    text-align: center;
    cursor: default;
    outline: none;
    forced-color-adjust: none;
    color: var(--fg);
  }

  /* ========== CalendarCell State Styles ========== */

  /* Hover state */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-hovered],
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-hovered] {
    background: var(--bg-muted);
    cursor: pointer;
  }

  /* Today indicator dot (S2 패턴: 하단 4px 원형 dot) */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-today]::after,
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-today]::after {
    content: "";
    position: absolute;
    bottom: 2px;
    left: 50%;
    transform: translateX(-50%);
    width: 6px;
    height: 6px;
    border-radius: 9999px;
    background: var(--accent);
  }

  /* (ADR-297 Phase 3g: a catalog calendar's is its rule's tree) */

  /* Outside month cells hidden */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-outside-month],
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-outside-month] {
    display: none;
  }

  /* Pressed state */
  .react-aria-Calendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-pressed],
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    .react-aria-CalendarCell[data-pressed] {
    background: color-mix(in srgb, var(--bg-muted) 75%, black);
    /* (press 축소는 catalog — Calendar · RangeCalendar rule 의 S2 press, 2026-11-04) */
  }

  /* (Disabled — a day outside Min · Max: the catalog rule's \`color.isDisabled\`, ADR-309.) */

  /* (Unavailable · invalid — the catalog rules' trees: S2 \`unavailableStyles\` bar · the invalid
     selected fill, Canvas the same — 2026-11-23, S2 체크리스트 부록 D.3 2단계.) */

  /* ========== Error Message ========== */
  .react-aria-Calendar:where(:not([data-catalog-id])) [slot="errorMessage"],
  .react-aria-RangeCalendar:where(:not([data-catalog-id]))
    [slot="errorMessage"] {
    font-size: var(--text-xs);
    color: var(--negative);
    margin-top: var(--spacing-sm);
  }

  /* ========== Dark Mode Compatibility ========== */
  /* M3 tokens automatically handle dark mode via [data-theme="dark"]
   * No additional CSS needed - tokens adapt automatically
   */

  /* ========== Forced Colors Mode (High Contrast) ========== */
  @media (forced-colors: active) {
    .react-aria-Calendar:where(:not([data-catalog-id])),
    .react-aria-RangeCalendar:where(:not([data-catalog-id])) {
      forced-color-adjust: auto;
    }
  }
}
`;export{e as default};