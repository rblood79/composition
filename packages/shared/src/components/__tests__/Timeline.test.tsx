import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "react-aria-components/I18nProvider";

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

  it("the Code view's JSX — placed and bound items — compiles and draws (type-checked file)", () => {
    // (The Code view's output, verbatim (live 2026-12-07): the palette Timeline's items with the
    //  origin's props, and a bound list's repeated item reading its row — a row's status field is
    //  any text, the date an ISO day. `pnpm type-check` reads this file.)
    const history = [
      { id: "h1", step: "Received", when: "2026-11-20", state: "Completed" },
      { id: "h2", step: "Packing", when: "2026-11-21T09:30", state: "current" },
    ];
    const html = renderToStaticMarkup(
      <I18nProvider locale="ko-KR">
        <Timeline>
          <TimelineItem
            id="item-1"
            label="Order placed"
            status="completed"
            date="2026-11-24"
          />
          <TimelineItem id="item-3" label="Delivered" status="upcoming" />
        </Timeline>
        <Timeline items={history}>
          {(item) => (
            <TimelineItem
              id={item.id}
              label={item.step}
              date={item.when}
              status={item.state}
            />
          )}
        </Timeline>
      </I18nProvider>,
    );
    expect(html.match(/<li /g)).toHaveLength(4);
    expect(html).toContain(">Order placed</span>");
    // (The date — a `time` with the written value, its words in the site's language.)
    expect(html).toContain(
      '<time class="react-aria-Text" slot="date" dateTime="2026-11-24">2026년 11월 24일</time>',
    );
    expect(html).toContain(">Received</span>");
    expect(html).toContain('dateTime="2026-11-21T09:30"');
    // (A row's status read case-blind.)
    expect(html.match(/data-status="completed"/g)).toHaveLength(2);
    expect(html).toContain('data-status="current"');
    expect(html).toContain('data-status="upcoming"');
  });

  it("renderEmptyState: with no items the list is a div with it inside — no items given, empty items", () => {
    const empty = () => <p className="none">No results</p>;
    for (const list of [
      <Timeline key="a" renderEmptyState={empty} />,
      <Timeline key="b" items={[] as { id: string }[]} renderEmptyState={empty}>
        {(item) => <TimelineItem id={item.id} />}
      </Timeline>,
    ]) {
      const html = renderToStaticMarkup(list);
      expect(html).toMatch(
        /^<div class="react-aria-Timeline"[^>]* data-empty="true"/,
      );
      expect(html).toContain('<p class="none">No results</p>');
    }
    // (With an item it stays the list; without renderEmptyState an empty list is an empty `ol`.)
    const full = renderToStaticMarkup(
      <Timeline renderEmptyState={empty}>
        <TimelineItem label="One" />
      </Timeline>,
    );
    expect(full).toMatch(/^<ol /);
    expect(full).not.toContain("No results");
    expect(full).not.toContain("data-empty");
    expect(renderToStaticMarkup(<Timeline />)).toMatch(
      /^<ol [^>]*data-empty="true"/,
    );
  });

  it("items from a one-time iterable: read once — counted and drawn from the same rows", () => {
    function* rows() {
      yield { id: "a", step: "One" };
      yield { id: "b", step: "Two" };
    }
    const html = renderToStaticMarkup(
      <Timeline items={rows()} renderEmptyState={() => <p>No results</p>}>
        {(item) => <TimelineItem id={item.id} label={item.step} />}
      </Timeline>,
    );
    expect(html.match(/<li /g)).toHaveLength(2);
    expect(html).not.toContain("No results");
  });

  it("an iterable whose iterator is one shared generator: its first row is drawn", () => {
    // (Codex 4th finding — counting by one walk used its first row up.)
    const shared = (function* () {
      yield { id: "a", step: "One" };
      yield { id: "b", step: "Two" };
    })();
    const items = { [Symbol.iterator]: () => shared };
    const html = renderToStaticMarkup(
      <Timeline items={items}>
        {(item) => <TimelineItem id={item.id} label={item.step} />}
      </Timeline>,
    );
    expect(html.match(/<li /g)).toHaveLength(2);
    expect(html).toContain(">One</span>");
  });

  it("an empty one-time iterable is no items: the empty state", () => {
    function* none(): Generator<{ id: string }> {}
    const html = renderToStaticMarkup(
      <Timeline items={none()} renderEmptyState={() => <p>No results</p>}>
        {(item) => <TimelineItem id={item.id} />}
      </Timeline>,
    );
    expect(html).toMatch(/^<div /);
    expect(html).toContain("<p>No results</p>");
  });

  it("a Set's rows as they are when drawn", () => {
    const rows = new Set([{ id: "a" }]);
    const draw = () =>
      renderToStaticMarkup(
        <Timeline items={rows} renderEmptyState={() => <p>No results</p>}>
          {(item) => <TimelineItem id={item.id} label={item.id} />}
        </Timeline>,
      );
    expect(draw().match(/<li /g)).toHaveLength(1);
    rows.add({ id: "b" });
    expect(draw().match(/<li /g)).toHaveLength(2);
    rows.clear();
    expect(draw()).toContain("No results");
  });
});
