import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Button } from "react-aria-components/Button";
import { Collection } from "react-aria-components/Collection";
import { Heading } from "react-aria-components/Heading";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Popover } from "react-aria-components/Popover";
import { Select, SelectValue } from "react-aria-components/Select";

import {
  EventCalendar,
  EventCalendarContext,
  EventCalendarEvent,
  EventCalendarView,
} from "../EventCalendar";
import { eventCalendarScene } from "../../catalog/runtime/eventCalendarScene";

/**
 * ADR-335 Phase 2 — the public EventCalendar (Code view's `@composition/components/EventCalendar`)
 * used without the catalog runtime: it reads its own props into the model (no events), its header's
 * RAC parts take their slots (title · names in the site's language), its view box and render props.
 */
const header = (
  <>
    <Button slot="previous" />
    <Button slot="next" />
    <Heading slot="title" />
    {/* (The view Select — the Gantt scale's pattern, 2026-12-08.) */}
    <Select slot="view" defaultValue="month">
      <Button>
        <SelectValue />
      </Button>
      <Popover>
        <ListBox>
          <ListBoxItem id="month">Month</ListBoxItem>
        </ListBox>
      </Popover>
    </Select>
    <Button slot="create">Create event</Button>
  </>
);

describe("ADR-335 — EventCalendar without the catalog runtime", () => {
  it("its header's slots: the period title and the names in the site's language", () => {
    const en = renderToStaticMarkup(
      <I18nProvider locale="en-US">
        <EventCalendar defaultDate="2026-11-24">{header}</EventCalendar>
      </I18nProvider>,
    );
    expect(en).toMatch(/^<div class="react-aria-EventCalendar">/);
    expect(en).toContain(">November 2026</h3>");
    expect(en).toContain('aria-label="Previous month"');
    expect(en).toContain('aria-label="Next month"');
    expect(en).toContain('aria-label="Calendar view"');
    const ko = renderToStaticMarkup(
      <I18nProvider locale="ko-KR">
        <EventCalendar defaultDate="2026-11-24">{header}</EventCalendar>
      </I18nProvider>,
    );
    expect(ko).toContain('aria-label="이전 달"');
    expect(ko).toContain('aria-label="달력 보기"');
    expect(ko).toContain(">2026년 11월</h3>");
  });

  it("read-only disables 「Create event」; the alert line says a message", () => {
    const html = renderToStaticMarkup(
      <EventCalendar
        defaultDate="2026-11-24"
        isReadOnly
        errorMessage="Events could not be loaded for this period."
      >
        {header}
      </EventCalendar>,
    );
    expect(html).toMatch(/<button[^>]*data-disabled="true"[^>]*>Create event/);
    expect(html).toContain(
      '<div role="alert">Events could not be loaded for this period.</div>',
    );
  });

  it("render props · Context props; the view box only inside a calendar", () => {
    const html = renderToStaticMarkup(
      <EventCalendarContext.Provider value={{ id: "schedule" }}>
        <EventCalendar
          defaultDate="2026-11-24"
          className={({ view, isReadOnly }) => `cal-${view}-${isReadOnly}`}
        >
          <EventCalendarView className={({ view }) => `view-${view}`}>
            days
          </EventCalendarView>
        </EventCalendar>
      </EventCalendarContext.Provider>,
    );
    expect(html).toContain('class="cal-month-false"');
    expect(html).toContain('id="schedule"');
    expect(html).toContain('<div class="view-month">days</div>');
    expect(
      renderToStaticMarkup(<EventCalendarView>days</EventCalendarView>),
    ).toBe("");
  });

  it("the Code view's JSX — a bound calendar's events — compiles; an event draws no element (type-checked file)", () => {
    // (The Code view's output for a bound calendar (2026-12-07): its events read their row.
    //  `pnpm type-check` reads this file.)
    const rows30 = [
      {
        id: "m1",
        topic: "Review",
        from: "2026-11-24T09:00",
        to: "2026-11-24T10:00",
      },
    ];
    const html = renderToStaticMarkup(
      <EventCalendar>
        <EventCalendarView className="event-calendar-view" />
        <Collection items={rows30}>
          {(item) => (
            <EventCalendarEvent
              id={item.id}
              textValue={String(item.topic)}
              label={item.topic}
              start={item.from}
              end={item.to}
            />
          )}
        </Collection>
      </EventCalendar>,
    );
    expect(html).not.toContain("Review");
  });

  it("the model's day title: an ISO day in words (the day list's name)", () => {
    const scene = eventCalendarScene(
      { props: {}, rows: [], view: "month", locale: "en-US" },
      "2026-11-24",
    );
    expect(scene.dayTitle("2026-12-31")).toBe("Thursday, December 31, 2026");
    const ko = eventCalendarScene(
      { props: {}, rows: [], view: "month", locale: "ko-KR" },
      "2026-11-24",
    );
    expect(ko.dayTitle("2026-12-31")).toBe("2026년 12월 31일 목요일");
  });
});
