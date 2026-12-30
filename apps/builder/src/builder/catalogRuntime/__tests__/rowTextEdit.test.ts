import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { catalogTextKey } from "../canvasText";
import { catalogTextBinding, catalogTextFromRow } from "../textBinding";
import { listWorkspace } from "./support/listWorkspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-30: a literal typed over a connected item's words (a crumb's page name) is only the item's sample —
 * the rows replaced it, and the edit was gone without a word. The editor asks this first and tells why.
 */
let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

describe("the text of a list item", () => {
  it.each([
    ["ListBox", "ListBoxItem", true],
    ["ListBox", "ListBoxItem", false],
    ["GridList", "GridListItem", true],
    ["GridList", "GridListItem", false],
  ])("%s %s (connected %s)", (owner, item, bound) => {
    const { workspace, items, record, typeOf } = listWorkspace(
      library,
      engine,
      owner,
      item,
      bound,
    );
    const label = record(items()[0]!)!.children.find(
      (id) => typeOf(id) === "Text" && record(id)!.props.slot !== "description",
    )!;
    const text = record(label)!;
    const key = catalogTextKey(text)!;
    const records = workspace.root.domInputs;
    expect(
      catalogTextFromRow(
        workspace.runtime.graph,
        records,
        text,
        key,
        catalogTextBinding(library, records, text, key),
      ),
    ).toBe(bound);
  });
});
