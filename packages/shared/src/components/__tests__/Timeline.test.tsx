import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Timeline, TimelineContext, TimelineItem } from "../Timeline";

/**
 * ADR-335 Phase 0 — the public Timeline (Code view's `@composition/components/Timeline`) used
 * without the catalog runtime: an item's `status` prop is its status (`data-status` · render
 * props), and the list's Context gives its props (RAC `useContextProps`).
 */
describe("ADR-335 — Timeline without the catalog runtime", () => {
  it("an item's status prop reaches data-status and its render props", () => {
    const html = renderToStaticMarkup(
      <Timeline>
        <TimelineItem
          status="current"
          className={({ status }) => `item-${status}`}
        >
          Shipped
        </TimelineItem>
        <TimelineItem>Delivered</TimelineItem>
      </Timeline>,
    );
    expect(html).toContain('data-status="current"');
    expect(html).toContain('class="item-current"');
    // (No status, no `data-status` — and no marker: its place needs the placed list's model.)
    expect(html.match(/data-status=/g)).toHaveLength(1);
    expect(html).not.toContain("timeline-marker");
  });

  it("defaults: classes, orientation, data-rac; Context props merge", () => {
    const html = renderToStaticMarkup(
      <TimelineContext.Provider value={{ orientation: "horizontal" }}>
        <Timeline>
          <TimelineItem>One</TimelineItem>
        </Timeline>
      </TimelineContext.Provider>,
    );
    expect(html).toMatch(
      /^<ol class="react-aria-Timeline" data-orientation="horizontal" data-rac="">/,
    );
    expect(html).toContain('<li class="react-aria-TimelineItem" data-rac="">');
  });

  it("render replaces the list and item elements, with their render values", () => {
    const html = renderToStaticMarkup(
      <Timeline
        orientation="horizontal"
        render={(props, { orientation }) => (
          <ol {...props} data-custom={orientation} />
        )}
      >
        <TimelineItem
          status="completed"
          render={(props, { status }) => <li {...props} data-custom={status} />}
        >
          Shipped
        </TimelineItem>
      </Timeline>,
    );
    expect(html).toContain('data-custom="horizontal"');
    expect(html).toContain('data-custom="completed"');
    expect(html).toContain("Shipped");
  });
});
