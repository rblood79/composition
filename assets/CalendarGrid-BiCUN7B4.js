var e=`/* ============================================================
 * AUTO-GENERATED from catalog CalendarGrid — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * State styles · root selectors only — the rest of its DOM visuals is a manual sheet (skipCSSGeneration)
 * ============================================================ */

@layer components {


  .react-aria-CalendarGrid:where([data-catalog-id]) {
    width: calc(7 * (var(--calendar-cell, 30px) + 2 * var(--spacing-2xs)));
    flex: 1 1 auto;
    max-width: 100%;
    min-width: 0;
    table-layout: fixed;
    border-collapse: collapse;
    border-spacing: 0;
    isolation: isolate;
  }

  .react-aria-CalendarGrid:where([data-catalog-id]) .react-aria-CalendarGridHeader th {
    border: 0;
    background: transparent;
    color: var(--fg-muted);
    text-align: center;
    font-weight: var(--font-weight-bold);
    font-size: var(--text-sm);
    line-height: var(--text-sm--line-height);
    padding: var(--spacing-xs);
    height: var(--calendar-cell, 30px);
    word-break: normal;
  }

  .react-aria-CalendarGrid:where([data-catalog-id]) :where(.react-aria-CalendarGridBody) td {
    padding: var(--spacing-2xs);
  }

  .react-aria-CalendarGrid:where([data-catalog-id]) :where(.react-aria-CalendarGridBody) td .react-aria-CalendarCell {
    aspect-ratio: 1;
    margin: 0px;
    line-height: var(--text-sm--line-height);
    font-size: var(--text-sm);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-full);
    word-break: normal;
  }


} /* @layer components */`;export{e as default};