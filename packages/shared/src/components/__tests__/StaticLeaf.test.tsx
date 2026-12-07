import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Icon, IconContext } from "../Icon";
import { Illustration, IllustrationContext } from "../Illustration";
import { MeterValue, MeterValueContext } from "../MeterValue";
import { ProgressBarValue, ProgressBarValueContext } from "../ProgressBarValue";

/**
 * ADR-335 Phase 1 — the static leaves (breakdown §3.6) used without the catalog runtime: each
 * takes props from its Context, writes its default class, and passes what its DOM contract says.
 */
describe("ADR-335 — static leaves", () => {
  it("Icon: its class before the given one · the wrapper passes aria · role · slot · inert · id · data-*", () => {
    const html = renderToStaticMarkup(
      <Icon
        iconName="star"
        size="S"
        className="mine"
        id="i1"
        role="img"
        aria-label="(required)"
        slot="necessity-icon"
        inert
        data-icon="star"
        title="dropped"
      />,
    );
    expect(html).toMatch(/^<div /);
    expect(html).toContain('class="react-aria-Icon mine"');
    for (const attribute of [
      'id="i1"',
      'role="img"',
      'aria-label="(required)"',
      'slot="necessity-icon"',
      "inert",
      'data-icon="star"',
    ])
      expect(html).toContain(attribute);
    // (Not a wrapper attribute of its contract.)
    expect(html).not.toContain("title=");
    // (The glyph is decoration; S = 18 px.)
    expect(html).toContain('<svg aria-hidden="true" width="18" height="18"');
  });

  it("Icon: the Context gives props · an unknown name draws nothing · span when asked", () => {
    const html = renderToStaticMarkup(
      createElement(IconContext.Provider, {
        value: { size: "XL", className: "from-context" },
        children: createElement(Icon, {
          iconName: "check",
          elementType: "span",
        }),
      }),
    );
    expect(html).toMatch(/^<span class="react-aria-Icon from-context"/);
    expect(html).toContain('width="48"');
    expect(renderToStaticMarkup(<Icon iconName="no-such-icon" />)).toBe("");
  });

  it("Illustration: an Icon with its class once · the picture by default · its Context", () => {
    expect(renderToStaticMarkup(<Illustration />)).toContain(
      'class="react-aria-Icon react-aria-Illustration"',
    );
    const placed = renderToStaticMarkup(
      <Illustration className="react-aria-Illustration mine" />,
    );
    expect(placed).toContain(
      'class="react-aria-Icon react-aria-Illustration mine"',
    );
    const fromContext = renderToStaticMarkup(
      createElement(IllustrationContext.Provider, {
        value: { iconName: "search", "data-test": "x" },
        children: createElement(Illustration),
      }),
    );
    expect(fromContext).toContain('data-test="x"');
  });

  it("MeterValue · ProgressBarValue: span.value · its Context", () => {
    for (const [Leaf, Context] of [
      [MeterValue, MeterValueContext],
      [ProgressBarValue, ProgressBarValueContext],
    ] as const) {
      expect(renderToStaticMarkup(<Leaf>30%</Leaf>)).toBe(
        '<span class="value">30%</span>',
      );
      expect(
        renderToStaticMarkup(
          createElement(Context.Provider, {
            value: { style: { whiteSpace: "nowrap" } },
            children: createElement(Leaf, { children: "60%" }),
          }),
        ),
      ).toBe('<span class="value" style="white-space:nowrap">60%</span>');
    }
  });

  it("value text: an authored class follows `value` once (the placed one's authored list starts with it)", () => {
    for (const Leaf of [MeterValue, ProgressBarValue]) {
      expect(renderToStaticMarkup(<Leaf className="mine">1</Leaf>)).toBe(
        '<span class="value mine">1</span>',
      );
      // (`withHtmlId` joins the renderer's own class with the authored one.)
      expect(renderToStaticMarkup(<Leaf className="value mine">1</Leaf>)).toBe(
        '<span class="value mine">1</span>',
      );
    }
  });

  it("Illustration: S2 sizes (S 48 · M 96 · L 160) on the device scale and a line of 1, unless a placed one's box says", () => {
    const html = (element: ReturnType<typeof Illustration>) =>
      renderToStaticMarkup(element);
    const scaled = (n: number) =>
      `calc(var(--catalog-token-size-unit, 1px) * ${n} / 1)`;
    const own = html(<Illustration />);
    expect(own).toContain(`font-size:${scaled(96)}`);
    expect(own).toContain(`width:${scaled(96)}`);
    // (The svg follows the wrapper's font size — the touch unit reaches it.)
    expect(own).toMatch(/<svg[^>]*width="1em"/);
    expect(own).toContain('stroke-width="1"');
    expect(html(<Illustration size="S" />)).toContain(`width:${scaled(48)}`);
    expect(html(<Illustration size="L" />)).toContain(`width:${scaled(160)}`);
    // (The catalog gives the box — its font size wins.)
    expect(html(<Illustration style={{ fontSize: 72 }} />)).toMatch(
      /<svg[^>]*width="72"/,
    );
  });

  it("the Code view's JSX for these leaves compiles and draws (type-checked file)", () => {
    // (The Code view's output, verbatim — live 2026-12-07 (a placed Icon) and the generator's
    //  snapshot (an IllustratedMessage's picture). `pnpm type-check` reads this file.)
    const html = renderToStaticMarkup(
      <>
        <Icon iconName="star" size="XL" />
        <Illustration />
      </>,
    );
    expect(html.match(/class="react-aria-Icon/g)).toHaveLength(2);
  });
});
