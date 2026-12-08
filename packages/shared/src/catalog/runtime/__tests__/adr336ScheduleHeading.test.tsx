/**
 * ADR-336 Phase 2 (F5) — a schedule root's period heading outside a RAC Calendar: before the root's
 * `title` slot gives its live period (the Gantt's lazy controller), the DOM shows the start period
 * the record derives — the Canvas's text. The resolver no longer writes it in `props.children`
 * (live 2026-12-08: an empty heading in Preview until the controller loaded).
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { CatalogConsumerNode } from "../compositionRoot";
import { CatalogCalendarHeading } from "../domBinding.components";

describe("ADR-336 — the period heading's start text", () => {
  it("shows the record's derived title without the root's slot", () => {
    const node = {
      id: "title",
      props: { slot: "title" },
      derivedProps: { children: "2026. 11. 23. ~ 2026. 11. 29." },
    } as unknown as CatalogConsumerNode;
    const html = renderToStaticMarkup(
      createElement(CatalogCalendarHeading, { node, style: {} }),
    );
    expect(html).toContain("2026. 11. 23. ~ 2026. 11. 29.");
  });
});
