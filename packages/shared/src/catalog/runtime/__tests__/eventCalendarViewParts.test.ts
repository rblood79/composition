import { describe, expect, it } from "vitest";
import {
  CATALOG_EVENT_CALENDAR_VIEWS,
  catalogEventCalendarInput,
  catalogEventCalendarStep,
  catalogEventCalendarWindow,
  eventCalendarComposeView,
  eventCalendarTitle,
  eventCalendarViewParts,
} from "../eventCalendar";

// 사용자 결정 2026-12-08: the header's period Select (Month · Week · Day · Several days), its display
// toggle (calendar · list) and its 「Resources」 toggle are three controls — the view is their sum.
describe("EventCalendar view = period + list + resources", () => {
  it("composes and splits every view the model draws", () => {
    for (const view of CATALOG_EVENT_CALENDAR_VIEWS)
      expect(eventCalendarComposeView(eventCalendarViewParts(view))).toBe(view);
    expect(eventCalendarViewParts("agenda")).toEqual({
      period: "month",
      list: true,
      resources: false,
    });
    expect(eventCalendarViewParts("resource")).toEqual({
      period: "day",
      list: false,
      resources: true,
    });
  });

  it("「Resources」 splits a day's grid only — a list or another period ignores it", () => {
    expect(
      eventCalendarComposeView({
        period: "week",
        list: false,
        resources: true,
      }),
    ).toBe("week");
    expect(
      eventCalendarComposeView({ period: "day", list: true, resources: true }),
    ).toBe("agenda-day");
  });

  it("a list covers its period — window, step and title", () => {
    const input = catalogEventCalendarInput(
      { defaultDate: "2026-11-25", locale: "en-US", timeZone: "UTC" },
      "2026-11-25",
    );
    expect(catalogEventCalendarWindow(input, "agenda-week")).toEqual(
      catalogEventCalendarWindow(input, "week"),
    );
    expect(catalogEventCalendarWindow(input, "agenda-day")).toEqual(
      catalogEventCalendarWindow(input, "day"),
    );
    expect(catalogEventCalendarStep(input, 1, undefined, "agenda-week")).toBe(
      catalogEventCalendarStep(input, 1, undefined, "week"),
    );
    // (A month's list keeps the month — its days, a month's step.)
    expect(catalogEventCalendarWindow(input, "agenda")).toEqual({
      from: "2026-11-01",
      until: "2026-12-01",
    });
    const props = { defaultDate: "2026-11-25", timeZone: "UTC" };
    expect(eventCalendarTitle(props, "agenda", "en-US")).toBe("November 2026");
    expect(eventCalendarTitle(props, "agenda-week", "en-US")).toBe(
      eventCalendarTitle(props, "week", "en-US"),
    );
    expect(eventCalendarTitle(props, "agenda-day", "en-US")).toBe(
      eventCalendarTitle(props, "day", "en-US"),
    );
  });
});
