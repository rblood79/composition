import { describe, expect, it } from "vitest";
import React, { useContext } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nProvider } from "react-aria-components/I18nProvider";

import { Link, Nav, NavContext, NavRouteContext } from "../Nav";

/**
 * ADR-335 Phase 1 — the public Nav (Code view's `@composition/components/Nav`) used without the
 * catalog runtime: its name falls back to a localized default (completeness table — the landmark's
 * name in the site language), its Context gives its props (RAC `useContextProps`), and its route
 * reaches the Links below it.
 */
function Route() {
  return <span data-route={String(useContext(NavRouteContext))} />;
}

describe("ADR-335 — Nav without the catalog runtime", () => {
  it("no name: the localized default (en · ko)", () => {
    const en = renderToStaticMarkup(
      <I18nProvider locale="en-US">
        <Nav />
      </I18nProvider>,
    );
    expect(en).toContain('aria-label="Navigation"');
    const ko = renderToStaticMarkup(
      <I18nProvider locale="ko-KR">
        <Nav />
      </I18nProvider>,
    );
    expect(ko).toContain('aria-label="내비게이션"');
  });

  it("a given name wins — aria-label or aria-labelledby", () => {
    expect(renderToStaticMarkup(<Nav aria-label="Main" />)).toContain(
      'aria-label="Main"',
    );
    const labelled = renderToStaticMarkup(<Nav aria-labelledby="title" />);
    expect(labelled).toContain('aria-labelledby="title"');
    expect(labelled).not.toContain("aria-label=");
  });

  it("the Context gives props · the route reaches its children", () => {
    const html = renderToStaticMarkup(
      <NavContext.Provider value={{ className: "from-context" }}>
        <Nav selectedRoute="/about">
          <Route />
        </Nav>
      </NavContext.Provider>,
    );
    expect(html).toContain('class="from-context"');
    expect(html).toContain('data-route="/about"');
    // (Unset: `null` — the shown page's route, as a SideNav.)
    expect(
      renderToStaticMarkup(
        <Nav>
          <Route />
        </Nav>,
      ),
    ).toContain('data-route="null"');
  });

  it("public use: the Link at selectedRoute is current · size writes data-size", () => {
    const html = renderToStaticMarkup(
      <Nav selectedRoute="/about" size="S">
        <Link href="/">Home</Link>
        <Link href="/about">About</Link>
      </Nav>,
    );
    expect(html).toContain('data-size="S"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="page"[^>]*href="\/about"|href="\/about"[^>]*aria-current="page"/,
    );
    // (Outside a Nav a Link marks nothing.)
    expect(
      renderToStaticMarkup(<Link href="/about">About</Link>),
    ).not.toContain("aria-current");
  });

  it("the Code view's JSX for a palette Nav compiles and draws (type-checked file)", () => {
    // (The Code view's output for the default Nav origin — `pnpm type-check` reads this file.)
    const html = renderToStaticMarkup(
      <Nav>
        <Link href="/" variant="secondary" isStandalone={true} isQuiet={true}>
          Home
        </Link>
      </Nav>,
    );
    expect(html).toContain('data-standalone="true"');
    expect(html).toContain("data-quiet");
  });

  it("size reaches the Links unless they set their own", () => {
    const html = renderToStaticMarkup(
      <Nav size="L">
        <Link href="/a">A</Link>
        <Link href="/b" size="S">
          B
        </Link>
      </Nav>,
    );
    expect(html.match(/data-size="L"/g)).toHaveLength(2);
    expect(html).toContain('data-size="S"');
  });

  it("render replaces the element with the caller's, given props and render values", () => {
    const html = renderToStaticMarkup(
      <Nav
        selectedRoute="/a"
        render={(props, { selectedRoute }) => (
          <nav {...props} data-custom={selectedRoute ?? "none"} />
        )}
      >
        <Link href="/a">A</Link>
      </Nav>,
    );
    expect(html).toContain('data-custom="/a"');
    expect(html).toContain('class="react-aria-Nav"');
    expect(html).toContain('aria-current="page"');
  });

  it("a data-standalone the caller passes stays (catalog toRacProps)", () => {
    expect(
      renderToStaticMarkup(
        <Link href="/a" {...{ "data-standalone": "true" }}>
          A
        </Link>,
      ),
    ).toContain('data-standalone="true"');
  });
});
