var e=`/* ============================================================
 * AUTO-GENERATED from catalog Calendar — DO NOT EDIT MANUALLY
 * Source: packages/shared/src/catalog/generated/componentRulesTable.ts
 * Archetype: calendar
 * ============================================================ */

@layer components {

.react-aria-Calendar {
  /* Base styles — archetype: calendar */
    display: grid;
    box-sizing: border-box;

  /* Container styles (ADR-071 + ADR-083 Phase 1) */
  width: fit-content;
  max-width: 100%;
  display: flex;
  flex-direction: column;

  /* Default variant */
  background: transparent;
  color: var(--fg);
  border: none;

  /* Default size */
  height: auto;
  padding: 0px 0px;
  font-size: var(--catalog-token-text-sm);
  border-radius: var(--catalog-token-radius-lg);
  gap: 24px;
  --icon-size: 26px;
}

.react-aria-Calendar:where([data-variant="default"]) {
  background: transparent;
  color: var(--fg);
}

.react-aria-Calendar:where([data-variant="default"][data-hovered]) {
  background: transparent;
}

.react-aria-Calendar:where([data-variant="default"][data-pressed]) {
  background: transparent;
}

.react-aria-Calendar.react-aria-Calendar:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Calendar.react-aria-Calendar:where([data-disabled]) {
  cursor: not-allowed;
  pointer-events: none;
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected]) {
  background: var(--accent-fill);
  color: var(--fg-on-accent-fill);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-hovered]) {
  background: var(--accent-fill-hover);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-pressed]) {
  background: var(--accent-fill-hover);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-focus-visible]) {
  background: var(--accent-fill-hover);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-invalid]) {
  background: var(--negative-fill);
  color: var(--fg-on-negative);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-invalid][data-hovered]) {
  background: var(--negative-fill-hover);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-invalid][data-pressed]) {
  background: var(--negative-fill-hover);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-selected][data-invalid][data-focus-visible]) {
  background: var(--negative-fill-hover);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-unavailable][data-hovered]) {
  background: transparent;
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-disabled]) {
  color: var(--fg-disabled);
  cursor: not-allowed;
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-unavailable]) {
  cursor: default;
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-focus-visible]) {
  outline: var(--focus-ring-width) solid var(--focus-ring);
  outline-offset: var(--focus-ring-inset-offset);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-focus-visible][data-selected]) {
  outline-offset: var(--focus-ring-offset);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell {
  will-change: transform;
  transition: transform 150ms cubic-bezier(0.45, 0, 0.4, 1);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-pressed]) {
  transform: perspective(max(var(--catalog-press-height, 0px), calc(var(--catalog-press-width, 0px) / 3), 24px)) translate3d(0, 0, -2px);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-unavailable])::before {
  content: "";
  position: absolute;
  top: calc(50% - 1px);
  left: calc(25% - 1px);
  right: calc(25% - 1px);
  height: 2px;
  transform: rotate(-16deg);
  border-radius: var(--catalog-token-radius-full);
  background: currentColor;
  pointer-events: none;
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-today][data-selected])::after {
  background: var(--fg-on-accent-fill);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-today][data-selected][data-invalid])::after {
  background: var(--fg-on-negative);
}

.react-aria-Calendar.react-aria-Calendar .react-aria-CalendarCell:where([data-today][data-disabled])::after {
  background: var(--fg-disabled);
}

/* ── Tier 2: Composite Delegation ── */


@media (forced-colors: active) {
  .react-aria-Calendar {
    forced-color-adjust: auto;
  }
}


  .react-aria-Calendar header {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
  }

  .react-aria-Calendar header > .month {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    flex: 1 1 0%;
    min-width: 0;
    gap: 4px;
  }

  .react-aria-Calendar header .react-aria-Select {
    flex: 1 1 0%;
    width: auto;
    min-width: 0;
    contain: inline-size;
  }

  .react-aria-Calendar header .react-aria-Select .react-aria-Button {
    padding-left: 8px;
  }

  .react-aria-Calendar header :is(.react-aria-Heading, .react-aria-CalendarHeading) {
    flex: 1;
    margin: 0;
    text-align: center;
    font-weight: var(--font-weight-bold);
    font-size: var(--catalog-token-text-sm);
    line-height: var(--catalog-token-text-base--line-height);
    color: var(--fg);
  }

  .react-aria-Calendar header > .month > .react-aria-Button {
    --btn-radius: var(--catalog-token-radius-sm);
    --btn-padding: 0;
    display: flex;
    justify-content: center;
    width: var(--calendar-cell, 30px);
    height: var(--calendar-cell, 30px);
    min-width: unset;
    min-height: 0;
    flex-shrink: 0;
    background: transparent;
    color: var(--fg);
    border: none;
    padding: 0;
    cursor: pointer;
  }

  .react-aria-Calendar header > .month > .react-aria-Button[data-hovered] {
    background: var(--bg-muted);
  }

  .react-aria-Calendar header > .month > .react-aria-Button[data-pressed] {
    background: var(--bg-emphasis);
  }

  .react-aria-Calendar header > .month > .react-aria-Button[data-disabled] {
    color: var(--fg-disabled);
    cursor: not-allowed;
  }

  .react-aria-Calendar header > .month > .react-aria-Button > .react-aria-Icon {
    height: auto;
  }

  .react-aria-Calendar .react-aria-CalendarCell {
    position: relative;
    text-align: center;
    cursor: default;
    outline: none;
    forced-color-adjust: none;
    color: var(--fg);
  }

  .react-aria-Calendar .react-aria-CalendarCell:where([data-hovered]) {
    background: var(--bg-muted);
    cursor: pointer;
  }

  .react-aria-Calendar .react-aria-CalendarCell:where([data-today])::after {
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

  .react-aria-Calendar .react-aria-CalendarCell[data-outside-month] {
    display: none;
  }

  .react-aria-Calendar .react-aria-CalendarCell:where([data-pressed]) {
    background: color-mix(in srgb, var(--bg-muted) 75%, black);
  }

  .react-aria-Calendar > .react-aria-FieldError {
    width: 0px;
    min-width: 100%;
  }


} /* @layer components */`;export{e as default};