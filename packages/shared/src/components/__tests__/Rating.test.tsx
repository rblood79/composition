// @vitest-environment jsdom
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "react-aria-components/I18nProvider";

import { Rating, RatingContext, type RatingProps } from "../Rating";

/**
 * ADR-335 Phase 1 — the public Rating (Code view's `@composition/components/Rating`) used without
 * the catalog runtime: its value is its own (uncontrolled) or the caller's, its name and announced
 * value follow the locale, its stars are decoration, its Context gives props.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(props: RatingProps, locale = "en-US") {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const render = (next: RatingProps) =>
    act(() =>
      root.render(
        createElement(I18nProvider, {
          locale,
          children: createElement(Rating, next),
        }),
      ),
    );
  render(props);
  // (The RAC Slider · Meter chunk.)
  await act(async () => {
    await import("../../catalog/runtime/rating.components");
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  return {
    host,
    render,
    fills: () =>
      [...host.querySelectorAll(".rating-star")].map((star) =>
        star.getAttribute("data-fill"),
      ),
    input: () => host.querySelector<HTMLInputElement>("input[type=range]")!,
    unmount: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
}

const key = (input: HTMLInputElement, name: string) =>
  act(() => {
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: name, bubbles: true }),
    );
    input.dispatchEvent(
      new KeyboardEvent("keyup", { key: name, bubbles: true }),
    );
  });

describe("ADR-335 — Rating without the catalog runtime", () => {
  it("input: a Slider named by the locale's default · its label; the stars hidden from the tree", async () => {
    const en = await mount({ defaultValue: 2 });
    const group = en.host.querySelector('[role="group"]')!;
    expect(group.getAttribute("aria-label")).toBe("Rating");
    expect(group.className).toBe("react-aria-Rating");
    expect(en.fills()).toEqual(["full", "full", "empty", "empty", "empty"]);
    for (const star of en.host.querySelectorAll(".rating-star"))
      expect(star.getAttribute("aria-hidden")).toBe("true");
    expect(en.input().value).toBe("2");
    en.unmount();
    const ko = await mount({ defaultValue: 1 }, "ko-KR");
    expect(
      ko.host.querySelector('[role="group"]')!.getAttribute("aria-label"),
    ).toBe("별점");
    ko.unmount();
    const named = await mount({ label: "Quality", name: "quality" });
    expect(
      named.host.querySelector('[role="group"]')!.getAttribute("aria-label"),
    ).toBe("Quality");
    expect(named.input().name).toBe("quality");
    named.unmount();
  });

  it("uncontrolled: an arrow moves a whole star — the stars follow, onChange gets it", async () => {
    const onChange = vi.fn();
    const view = await mount({ defaultValue: 2.4, onChange });
    // (The effective value: 2.4 → 2 in input mode.)
    expect(view.input().value).toBe("2");
    key(view.input(), "ArrowRight");
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(view.fills()).toEqual(["full", "full", "full", "empty", "empty"]);
    key(view.input(), "End");
    expect(onChange).toHaveBeenLastCalledWith(5);
    expect(view.fills()).toEqual(["full", "full", "full", "full", "full"]);
    view.unmount();
  });

  it("controlled: the value is the caller's until it changes it", async () => {
    const onChange = vi.fn();
    const view = await mount({ value: 4, onChange });
    key(view.input(), "ArrowLeft");
    expect(onChange).toHaveBeenLastCalledWith(3);
    expect(view.fills().filter((fill) => fill === "full")).toHaveLength(4);
    view.render({ value: 3, onChange });
    expect(view.fills().filter((fill) => fill === "full")).toHaveLength(3);
    view.unmount();
  });

  it("display only: a Meter in half stars, its value said as stars (en · ko)", async () => {
    const en = await mount({ isReadOnly: true, defaultValue: 2.3 });
    const meter = en.host.querySelector('[role="meter"]')!;
    expect(meter.getAttribute("aria-valuenow")).toBe("2.5");
    expect(meter.getAttribute("aria-valuetext")).toBe("2.5 of 5 stars");
    expect(en.fills()).toEqual(["full", "full", "half", "empty", "empty"]);
    expect(en.input()).toBeNull();
    en.unmount();
    const ko = await mount({ isReadOnly: true, defaultValue: 3.5 }, "ko-KR");
    expect(
      ko.host.querySelector('[role="meter"]')!.getAttribute("aria-valuetext"),
    ).toBe("5점 만점에 3.5점");
    ko.unmount();
  });

  it("the Context gives props · render values · disabled · emphasized paint", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    act(() =>
      root.render(
        createElement(RatingContext.Provider, {
          value: { className: "from-context", isDisabled: true },
          children: createElement(Rating, {
            defaultValue: 1,
            isEmphasized: true,
            size: "S",
            style: ({ value, isDisabled }) => ({
              order: value + (isDisabled ? 10 : 0),
            }),
          }),
        }),
      ),
    );
    await act(async () => {
      await import("../../catalog/runtime/rating.components");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const group = host.querySelector<HTMLElement>(".from-context")!;
    expect(group.getAttribute("data-disabled")).toBe("true");
    expect(group.style.order).toBe("11");
    const star = host.querySelector<HTMLElement>(".rating-star")!;
    // (Disabled wins over emphasized — `catalogRatingStarColor`; S = 16 px stars.)
    expect(star.style.color).toBe("var(--fg-disabled)");
    expect(star.style.width).toBe("16px");
    act(() => root.unmount());
    host.remove();
  });

  it("the Code view's JSX for placed Ratings compiles and draws (type-checked file)", () => {
    // (The Code view's output, verbatim — live 2026-12-07: the palette Rating, a display-only one,
    //  and one with every prop set. `pnpm type-check` reads this file.)
    const html = renderToStaticMarkup(
      <>
        <Rating defaultValue={2} />
        <Rating defaultValue={3.5} isReadOnly={true} />
        <Rating
          label="Quality"
          name="quality"
          size="S"
          isEmphasized={true}
          isDisabled={true}
          isReadOnly={true}
          defaultValue={2.5}
        />
      </>,
    );
    // (Server markup: the stars in their plain box — the RAC chunk loads in the browser.)
    expect(html.match(/class="react-aria-Rating"/g)).toHaveLength(3);
    expect(html.match(/data-fill="half"/g)).toHaveLength(2);
  });

  it("its root takes size · the declared HTML attributes RAC filters (Slider · Meter); id stays RAC's label link", async () => {
    for (const isReadOnly of [false, true]) {
      const view = await mount({
        isReadOnly,
        size: "S",
        id: "rating-1",
        title: "Stars",
        "aria-hidden": true,
        "data-test": "x",
        // (An optional data-size left unset does not hide `size`.)
        "data-size": undefined,
      });
      const root = view.host.querySelector<HTMLElement>(".react-aria-Rating")!;
      expect(root.getAttribute("data-size"), String(isReadOnly)).toBe("S");
      expect(root.getAttribute("aria-hidden")).toBe("true");
      expect(root.getAttribute("title")).toBe("Stars");
      expect(root.getAttribute("data-test")).toBe("x");
      expect(root.id).toBe("rating-1");
      if (!isReadOnly)
        expect(view.input().getAttribute("aria-labelledby")).toBe("rating-1");
      view.unmount();
    }
  });
});
