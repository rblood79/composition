// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Button } from "react-aria-components/Button";
import { I18nProvider } from "react-aria-components/I18nProvider";

import {
  Pagination,
  PaginationContext,
  type PaginationStep,
} from "../Pagination";

/**
 * ADR-335 Phase 1 — the public Pagination (Code view's `@composition/components/Pagination`) used
 * without the catalog runtime: its name falls back to a localized default, its Context gives its
 * props, and its buttons take their press · disabled by `slot` from its `ButtonContext`.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  return {
    host,
    button: (slot: string) =>
      host.querySelector<HTMLButtonElement>(`button[slot="${slot}"]`)!,
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

const press = (button: HTMLButtonElement) =>
  act(() => {
    button.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 }),
    );
    button.dispatchEvent(
      new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }),
    );
    button.click();
  });

const buttons = (...slots: string[]) =>
  slots.map((slot) => createElement(Button, { key: slot, slot }, slot));

describe("ADR-335 — Pagination without the catalog runtime", () => {
  it("no name: the localized default (en · ko); a given name wins", () => {
    expect(
      renderToStaticMarkup(
        createElement(I18nProvider, {
          locale: "en-US",
          children: createElement(Pagination),
        }),
      ),
    ).toContain('aria-label="Pagination"');
    expect(
      renderToStaticMarkup(
        createElement(I18nProvider, {
          locale: "ko-KR",
          children: createElement(Pagination),
        }),
      ),
    ).toContain('aria-label="페이지 탐색"');
    const labelled = renderToStaticMarkup(
      createElement(Pagination, { "aria-labelledby": "title" }),
    );
    expect(labelled).not.toContain("aria-label=");
  });

  it("the Context gives props · render gets the page", () => {
    const html = renderToStaticMarkup(
      createElement(PaginationContext.Provider, {
        value: { className: "from-context", page: 3, pageCount: 9 },
        children: createElement(Pagination, {
          size: "S",
          render: (props, { page, pageCount }) =>
            createElement("nav", {
              ...props,
              "data-shown": `${page}/${pageCount}`,
            }),
        }),
      }),
    );
    expect(html).toContain('class="from-context"');
    expect(html).toContain('data-size="S"');
    expect(html).toContain('data-shown="3/9"');
  });

  it("the steps the page allows: Previous disabled on page 1, Next on the last", () => {
    const first = mount(
      createElement(Pagination, {
        page: 1,
        pageCount: 5,
        children: buttons("previous", "next"),
      }),
    );
    expect(first.button("previous").disabled).toBe(true);
    expect(first.button("next").disabled).toBe(false);
    first.unmount();
    const last = mount(
      createElement(Pagination, {
        page: 5,
        pageCount: 5,
        children: buttons("previous", "next"),
      }),
    );
    expect(last.button("previous").disabled).toBe(false);
    expect(last.button("next").disabled).toBe(true);
    last.unmount();
    // (Unknown count — a list read by cursor: forward stays allowed unless the list says no.)
    const cursor = mount(
      createElement(Pagination, {
        page: 2,
        canNext: false,
        children: buttons("previous", "next"),
      }),
    );
    expect(cursor.button("previous").disabled).toBe(false);
    expect(cursor.button("next").disabled).toBe(true);
    cursor.unmount();
  });

  it("a press asks for its step: back · forward · a page in the window · first · last", () => {
    const steps: PaginationStep[] = [];
    const view = mount(
      createElement(Pagination, {
        page: 5,
        pageCount: 10,
        onPageChange: (step: PaginationStep) => steps.push(step),
        children: buttons(
          "previous",
          "next",
          "page-4",
          "page-first",
          "page-last",
        ),
      }),
    );
    for (const slot of [
      "previous",
      "next",
      "page-4",
      "page-first",
      "page-last",
    ])
      press(view.button(slot));
    expect(steps).toEqual(["previous", "next", 4, 1, 10]);
    view.unmount();
  });

  it("paging nothing (no page): its buttons stay as they are — no disabled, no step", () => {
    const onPageChange = vi.fn();
    const view = mount(
      createElement(Pagination, {
        onPageChange,
        children: [
          ...buttons("previous", "next"),
          // (A slot-less Button keeps the default slot.)
          createElement(Button, { key: "plain" }, "Help"),
        ],
      }),
    );
    expect(view.button("previous").disabled).toBe(false);
    expect(view.button("next").disabled).toBe(false);
    press(view.button("previous"));
    expect(onPageChange).not.toHaveBeenCalled();
    expect(view.host.textContent).toContain("Help");
    view.unmount();
  });
});
