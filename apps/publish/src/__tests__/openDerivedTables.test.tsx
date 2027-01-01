// @vitest-environment jsdom
/**
 * A file whose check reads a computed field (a total of `amount`, itself `qty * price`) opens: the
 * check waits for the formula engine, and the scoped load is not taken for a failed one.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it, vi } from "vitest";
import { readCatalogProjectText } from "../catalogProject";
import { openCatalogProject } from "../openProject";
import { formulaRuntimeSync } from "../../../../packages/shared/src/collections/formula/engine";

const collection = (name: string, schema: object[], mockData: object[]) => ({
  kind: "collection",
  id: `data:collection:${name}`,
  name,
  schema,
  mockData,
  useMockData: true,
  keyField: `${name}-id`,
});

it("opens a project that totals a computed field", async () => {
  const file = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "fixtures/adr353/simple.json"),
      "utf8",
    ),
  );
  const { entries, projectId } = file.document;
  const made = [
    collection(
      "docs",
      [
        { id: "docs-id", key: "id", type: "string" },
        {
          id: "docs-total",
          key: "total",
          type: "number",
          rollup: {
            from: { collectionId: "data:collection:lines", field: "lines-doc" },
            fn: "sum",
            field: "lines-amount",
          },
        },
      ],
      [{ id: "d1" }],
    ),
    collection(
      "lines",
      [
        { id: "lines-id", key: "id", type: "string" },
        {
          id: "lines-doc",
          key: "doc",
          type: "reference",
          reference: {
            collectionId: "data:collection:docs",
            keyField: "docs-id",
            constraints: {},
          },
        },
        { id: "lines-qty", key: "qty", type: "number" },
        { id: "lines-price", key: "price", type: "number" },
        {
          id: "lines-amount",
          key: "amount",
          type: "number",
          formula: "'lines-qty' * 'lines-price'",
        },
      ],
      [{ id: "l1", doc: "d1", qty: 2, price: 30 }],
    ),
  ];
  for (const one of made) entries[one.id] = one;
  entries[projectId].collectionIds = made.map((one) => one.id);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(formulaRuntimeSync()).toBeUndefined();
  const opened = await openCatalogProject(
    await readCatalogProjectText(JSON.stringify(file)),
    () => false,
  );
  expect(opened.loaded.document.entries).toHaveProperty([made[0]!.id]);
  expect(opened.recovered).toBeUndefined();
  expect(warn).not.toHaveBeenCalled();
}, 120_000);
