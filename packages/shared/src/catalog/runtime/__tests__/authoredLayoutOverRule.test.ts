import { describe, expect, it } from "vitest";

import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "../compositionRoot";
import { catalogAuthoredLayout } from "../libraryVisual";

/**
 * What the DOM inlines of a node's layout: the values that differ from its definition's own (the
 * component sheet draws those). `authoredLayout` holds a library template's origin style too, so
 * "the author wrote it" alone does not inline a value — a Pagination's `align-items: center` and a
 * DropZone's went inline over their sheets (2026-12-24, `adr335DomCompare` — pagination ·
 * file-upload). A value written over an owner's part rule is the one exception, by its key.
 */
const rootOf = (layout: Record<string, string>) =>
  ({
    runtime: { graph: { getDefinition: () => ({ layout }) } },
  }) as unknown as CatalogCompositionRoot;

const nodeOf = (
  layout: Record<string, string>,
  authoredLayout?: Record<string, string>,
) =>
  ({
    definitionId: "definition",
    layout,
    ...(authoredLayout ? { authoredLayout } : {}),
  }) as unknown as CatalogConsumerNode;

describe("catalogAuthoredLayout — what goes inline over the component sheet", () => {
  const definition = { alignItems: "center", flexDirection: "row" };

  it("a template's origin value that is the definition's own stays out, a different one goes in", () => {
    const root = rootOf(definition);
    expect(
      catalogAuthoredLayout(
        root,
        nodeOf(
          { alignItems: "center", flexDirection: "row", columnGap: "16px" },
          { alignItems: "center", columnGap: "16px" },
        ),
      ),
    ).toEqual({ columnGap: "16px" });
  });

  it("a value written over an owner's part rule stays even where it equals the definition's", () => {
    const root = rootOf({ justifyContent: "center" });
    const node = nodeOf(
      { justifyContent: "center", alignItems: "stretch" },
      { justifyContent: "center" },
    );
    expect(catalogAuthoredLayout(root, node)).toEqual({
      alignItems: "stretch",
    });
    expect(
      catalogAuthoredLayout(root, node, new Set(["justifyContent"])),
    ).toEqual({ justifyContent: "center", alignItems: "stretch" });
  });
});
