var e=`/* ============================================================
 * AUTO-GENERATED from catalog EventCalendarView — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: container
 * ============================================================ */

@layer components {

.react-aria-EventCalendarView {
  /* Base styles — archetype: container */
    display: block;
    box-sizing: border-box;
    font-family: var(--font-sans);

  /* Default variant */
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-EventCalendarView[data-size="S"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-xs);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-EventCalendarView[data-size="M"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-none);
}

.react-aria-EventCalendarView[data-size="L"] {
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-base);
  border-radius: var(--catalog-token-radius-none);
}


/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-EventCalendarView {
    forced-color-adjust: auto;
  }
}


  .react-aria-EventCalendarView {
    container-type: size;
    width: 100%;
  }

  .react-aria-EventCalendarView .schedule-title {
    font-weight: 500;
    overflow: hidden;
    white-space: nowrap;
  }

  .react-aria-EventCalendarView .schedule-time {
    color: var(--fg-muted);
    overflow: hidden;
    white-space: nowrap;
  }

  .react-aria-EventCalendarView .schedule-rail span {
    position: absolute;
    text-align: end;
    color: var(--fg-muted);
    font-size: 12px;
    font-weight: 400;
    overflow: hidden;
    white-space: nowrap;
  }

  .react-aria-EventCalendarView .schedule-rail .schedule-tick {
    transform: translateY(-50%);
  }

  .react-aria-EventCalendarView .schedule-time-column {
    box-shadow: inset 1px 0 var(--border);
  }

  .react-aria-EventCalendarView .schedule-time-column[data-schedule-weekend] {
    background: color-mix(in srgb, var(--bg-muted) 25%, transparent);
  }

  .react-aria-EventCalendarView .schedule-column-title {
    padding: 0 4px;
    text-align: center;
    word-break: normal;
    color: var(--fg-muted);
    font-weight: 700;
    box-shadow: inset 0 -1px var(--border);
    overflow: hidden;
    white-space: nowrap;
  }

  .react-aria-EventCalendarView .schedule-time-column[data-schedule-today] .schedule-column-title {
    color: var(--accent-content);
  }

  .react-aria-EventCalendarView .schedule-time-rules {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background-image: linear-gradient(to bottom, var(--border) 1px, transparent 1px);
  }

  .react-aria-EventCalendarView .schedule-now {
    position: absolute;
    left: 0;
    right: 0;
    height: 1px;
    background: var(--accent);
    pointer-events: none;
  }

  .react-aria-EventCalendarView .schedule-time-event {
    position: absolute;
    margin: 0;
    border: 0;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    text-align: start;
    color: inherit;
    font: inherit;
    cursor: pointer;
    box-sizing: border-box;
    padding: 0 5px;
    border-radius: var(--catalog-token-radius-sm);
    background: color-mix(in srgb, var(--schedule-color, var(--accent)) 20%, transparent);
    overflow: hidden;
    white-space: nowrap;
  }

  .react-aria-EventCalendarView .schedule-time-event[data-schedule-band] {
    z-index: 1;
    flex-direction: row;
    align-items: center;
  }

  .react-aria-EventCalendarView .schedule-grid {
    width: 100%;
    table-layout: fixed;
    border-spacing: 0;
    margin: 0;
  }

  .react-aria-EventCalendarView .schedule-grid th {
    padding: 0 4px;
    text-align: center;
    word-break: normal;
    color: var(--fg-muted);
    font-weight: 700;
  }

  .react-aria-EventCalendarView .schedule-grid td {
    padding: 0;
    vertical-align: top;
  }

  .react-aria-EventCalendarView .schedule-cell {
    position: relative;
    height: max(var(--schedule-cell-min, 120px), calc((100cqh - var(--schedule-head, 33px)) / var(--schedule-weeks, 6)));
    box-shadow: inset 1px 1px var(--border);
    cursor: pointer;
  }

  .react-aria-EventCalendarView .schedule-grid td:first-child .schedule-cell {
    box-shadow: inset 0 1px var(--border);
  }

  .react-aria-EventCalendarView .schedule-cell[data-schedule-weekend] {
    background: color-mix(in srgb, var(--bg-muted) 25%, transparent);
  }

  .react-aria-EventCalendarView .schedule-day {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--catalog-token-radius-full);
    word-break: normal;
  }

  .react-aria-EventCalendarView .schedule-cell[data-outside-month] .schedule-day {
    color: var(--fg-muted);
  }

  .react-aria-EventCalendarView .schedule-cell[data-hovered] .schedule-day {
    background: var(--bg-muted);
  }

  .react-aria-EventCalendarView .schedule-cell[data-selected] .schedule-day {
    background: var(--accent);
    color: var(--fg-on-accent);
  }

  .react-aria-EventCalendarView .schedule-cell[data-schedule-today] .schedule-day::after {
    content: "";
    position: absolute;
    bottom: 2px;
    left: 50%;
    transform: translateX(-50%);
    width: 6px;
    height: 6px;
    border-radius: var(--catalog-token-radius-full);
    background: var(--accent);
  }

  .react-aria-EventCalendarView .schedule-cell[data-schedule-today][data-selected] .schedule-day::after {
    background: var(--fg-on-accent);
  }

  .react-aria-EventCalendarView :is(.schedule-cell, .schedule-time-event)[data-focus-visible] {
    outline: var(--focus-ring-width) solid var(--focus-ring);
    outline-offset: var(--focus-ring-inset-offset);
  }

  .react-aria-EventCalendarView .schedule-band {
    position: absolute;
    z-index: 1;
    pointer-events: none;
    display: flex;
    align-items: center;
    box-sizing: border-box;
    padding: 0 5px;
    border-radius: var(--catalog-token-radius-sm);
    background: color-mix(in srgb, var(--schedule-color, var(--accent)) 20%, transparent);
    overflow: hidden;
    white-space: nowrap;
  }

  .react-aria-EventCalendarView .schedule-band .schedule-title {
    flex: 1 1 0;
    min-width: 0;
  }

  .react-aria-EventCalendarView .schedule-band .schedule-time {
    flex: none;
    text-align: end;
  }

  .react-aria-EventCalendarView :is(.schedule-band, .schedule-time-event)[data-continues-before] {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }

  .react-aria-EventCalendarView :is(.schedule-band, .schedule-time-event)[data-continues-after] {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  .react-aria-EventCalendarView .schedule-more {
    position: absolute;
    pointer-events: none;
    color: var(--fg-muted);
    overflow: hidden;
    white-space: nowrap;
  }


} /* @layer components */`;export{e as default};