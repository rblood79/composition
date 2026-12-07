import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Heading } from "react-aria-components/Heading";

import { Gantt, GanttContext } from "../Gantt";

/**
 * ADR-335 Phase 3 — the public Gantt (Code view's `@composition/components/Gantt`) used without the
 * catalog runtime: RAC render props (`className` · `style` functions, a custom `render`), its
 * Context's props, and its own view (the `title` slot says the start period).
 */
describe("ADR-335 — Gantt without the catalog runtime", () => {
  it("takes RAC render props — className · style functions and a custom render", () => {
    const html = renderToStaticMarkup(
      <Gantt
        defaultScale="month"
        defaultDate="2026-12-07"
        className={({ scale }) => `gantt-${scale}`}
        style={({ isReadOnly }) => ({ opacity: isReadOnly ? 0.5 : 1 })}
        render={(props) => <section {...props} data-custom="" />}
      >
        <Heading slot="title" />
      </Gantt>,
    );
    expect(html).toMatch(/^<section/);
    expect(html).toContain('data-custom=""');
    expect(html).toContain('class="gantt-month"');
    expect(html).toContain("opacity:1");
    // (Its own view — the period around its start day.)
    expect(html).toContain("December 2026");
  });

  it("defaults: the class, the handle variant; Context props merge", () => {
    const html = renderToStaticMarkup(
      <GanttContext.Provider value={{ handleVariant: "pill", size: "L" }}>
        <Gantt />
      </GanttContext.Provider>,
    );
    expect(html).toContain('class="react-aria-Gantt"');
    expect(html).toContain('data-handle-variant="pill"');
    expect(html).toContain('data-size="L"');
  });
});
