// @vitest-environment jsdom
import React, { act, createRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { FilterBar, FilterChip } from "../FilterBar";
import { Cascader } from "../Cascader";
import { EventCalendar, EventCalendarView } from "../EventCalendar";
import { eventCalendarScene } from "../../catalog/runtime/eventCalendarScene";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("ADR-335 public render roots", () => {
  const cases: [
    string,
    (
      render: React.ComponentProps<typeof FilterChip>["render"],
      ref: React.RefObject<HTMLDivElement | null>,
    ) => ReactNode,
    object,
  ][] = [
    [
      "FilterBar",
      (render, ref) => (
        <FilterBar variant="builder" render={render} ref={ref}>
          Content
        </FilterBar>
      ),
      { variant: "builder", isDisabled: false },
    ],
    [
      "FilterChip",
      (render, ref) => (
        <FilterChip isDisabled render={render} ref={ref}>
          Content
        </FilterChip>
      ),
      { isDisabled: true },
    ],
    [
      "Cascader",
      (render, ref) => (
        <Cascader aria-label="Category" isDisabled render={render} ref={ref}>
          Content
        </Cascader>
      ),
      { isDisabled: true, isOpen: false },
    ],
  ];

  for (const [name, component, values] of cases) {
    it(
      name + " renders the custom root with state, children, ref and handler",
      async () => {
        const host = document.createElement("div");
        document.body.append(host);
        const root = createRoot(host),
          ref = createRef<HTMLDivElement>();
        const click = vi.fn();
        let received: unknown;
        try {
          await act(async () =>
            root.render(
              component((props, state) => {
                received = state;
                return (
                  <section {...props} onClick={click} data-custom-root="yes" />
                );
              }, ref),
            ),
          );
          const element = host.querySelector(
            'section[data-custom-root="yes"]',
          )!;
          expect(element).not.toBeNull();
          expect(ref.current).toBe(element);
          expect(element.textContent).toContain("Content");
          expect(received).toMatchObject(values);
          await act(async () =>
            element.dispatchEvent(new MouseEvent("click", { bubbles: true })),
          );
          expect(click).toHaveBeenCalledOnce();
        } finally {
          await act(async () => root.unmount());
          host.remove();
        }
      },
    );
  }

  it("EventCalendar and its View pass the custom root refs and view state", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host),
      calendarRef = createRef<HTMLDivElement>(),
      viewRef = createRef<HTMLDivElement>();
    const states: string[] = [];
    try {
      await act(async () =>
        root.render(
          <EventCalendar
            scene={eventCalendarScene({
              props: {},
              rows: [],
              view: "week",
              locale: "en-US",
            })}
            ref={calendarRef}
            render={(props, state) => {
              states.push(state.view);
              return <section {...props} data-calendar="yes" />;
            }}
          >
            <EventCalendarView
              ref={viewRef}
              render={(props, state) => {
                states.push(state.view);
                return <article {...props} data-view="yes" />;
              }}
            >
              Content
            </EventCalendarView>
          </EventCalendar>,
        ),
      );
      expect(calendarRef.current).toBe(host.querySelector("section"));
      expect(viewRef.current).toBe(host.querySelector("article"));
      expect(host.textContent).toContain("Content");
      expect(states.length).toBeGreaterThanOrEqual(2);
      expect(states.every((view) => view === "week")).toBe(true);
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });
});
