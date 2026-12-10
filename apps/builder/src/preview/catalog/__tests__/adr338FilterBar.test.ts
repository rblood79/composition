import { describe, expect, it } from "vitest";
import { catalogFilterBarFieldList } from "../../../../../../packages/shared/src/catalog/runtime/filterBarFields";
import { catalogFilterFieldLabel } from "../../../../../../packages/shared/src/catalog/runtime/filterBar";

/**
 * ADR-338 F19 — a filter bar finds a reference field's collection: the column editor stores the
 * target's data id without its document prefix, and the bar looked the document up by that id as it
 * is (no sub-field ever showed). A 「Page」 field's target is the Pages collection.
 */
const entries: Record<string, unknown> = {
  "data:collection:teams": {
    kind: "collection",
    schema: [
      { id: "t-id", key: "id", type: "string" },
      { id: "t-name", key: "name", type: "string" },
    ],
  },
  "data:collection:users": {
    kind: "collection",
    schema: [
      {
        id: "u-team",
        key: "team",
        type: "reference",
        reference: { collectionId: "teams", keyField: "t-id" },
      },
      { id: "u-page", key: "page", type: "page" },
    ],
  },
  list: { kind: "node", binding: { collectionId: "data:collection:users" } },
};
const read = (id: string) => entries[id] as never;
const bar = { kind: "node", props: {}, filtersOf: ["list"] } as never;

describe("ADR-338 — a filter bar's reference fields", () => {
  it("names each reference's collection by its data id, a Page field's too", () => {
    expect(
      catalogFilterBarFieldList(bar, read).map((field) => field.reference),
    ).toEqual([
      { collectionId: "teams", keyField: "t-id" },
      { collectionId: "pages", keyField: "f-pages-id" },
    ]);
  });

  it("a chip on a path through a reference is named by both fields", () => {
    expect(
      catalogFilterFieldLabel(
        {
          id: "c",
          fields: [["data:field:u-team", "data:field:t-name"]],
          op: "equals",
        },
        "data:collection:users",
        read,
      ),
    ).toBe("team › name");
  });
});
