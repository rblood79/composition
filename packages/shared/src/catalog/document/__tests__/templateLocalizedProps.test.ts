import { describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../codeCatalogLibrary";
import {
  catalogCopyProps,
  catalogStoredTextLinks,
  catalogTextLinks,
  catalogUnwrittenTexts,
} from "../templateLocalizedProps";
import type { CatalogTextLinks, LibraryTemplateId } from "../types";

/**
 * 사용자 결정 2026-12-07 — a node's unwritten texts show the library texts it names (`textsOf`) in
 * the site's language: a template id names that template's translated props by their own names, a
 * map names a text that came to a prop from elsewhere (a detached Button's inner Text `children`
 * that showed the Button's `label`).
 */
const TODAY =
  "lib:template:component-eventcalendar__today" as LibraryTemplateId;
const NODE = "project:node:text";

describe("templateLocalizedProps — a node's library text links", () => {
  it("a template id names its translated props by their own names", async () => {
    const library = await buildCodeCatalogLibrary();
    const node = { id: NODE, textsOf: TODAY, props: {} };
    expect(catalogTextLinks(library, node)).toEqual({
      label: { template: TODAY, key: "label" },
    });
    expect(catalogCopyProps(library, node, "ko").label).toEqual({
      kind: "set",
      value: "오늘",
    });
  });

  it("a map names another prop's text — the inner Text shows the Button's label, in the language", async () => {
    const library = await buildCodeCatalogLibrary();
    const textsOf: CatalogTextLinks = {
      children: { template: TODAY, key: "label" },
    };
    const node = { id: NODE, textsOf, props: {} };
    expect(catalogCopyProps(library, node, "en").children).toEqual({
      kind: "set",
      value: "Today",
    });
    expect(catalogCopyProps(library, node, "ko-KR").children).toEqual({
      kind: "set",
      value: "오늘",
    });
    // A written text is the user's.
    const written = {
      ...node,
      props: { children: { kind: "set" as const, value: "Now" } },
    };
    expect(catalogCopyProps(library, written, "ko").children).toEqual({
      kind: "set",
      value: "Now",
    });
    expect(catalogUnwrittenTexts(library, written)).toBeUndefined();
  });

  it("stores one template's own-name links as its id, anything else as the map", async () => {
    const library = await buildCodeCatalogLibrary();
    expect(
      catalogStoredTextLinks(library, {
        label: { template: TODAY, key: "label" },
      }),
    ).toBe(TODAY);
    const mapped = { children: { template: TODAY, key: "label" } };
    expect(catalogStoredTextLinks(library, mapped)).toEqual(mapped);
  });
});
