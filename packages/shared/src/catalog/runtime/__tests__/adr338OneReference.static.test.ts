import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-338 G1 · G2 (c) · G3 — one function answers what a field points at (`fieldReferenceOf`: a
 * 「Page」 field stores no reference, so a direct read misses it), one puts the cells on rows, and it
 * is called where a collection's rows are read for a list only — never by the store · a save · a
 * rule. A new direct read of `field.reference` goes through the function; a file joins the list
 * below only when it edits · checks · copies the stored value itself.
 */
const ROOT = join(__dirname, "../../../../../..");
const STORED: readonly string[] = [
  // The function.
  "packages/shared/src/collections/fieldReference.ts",
  // The document's check of the stored value.
  "packages/shared/src/catalog/document/validation.ts",
  // The column editor (it writes it) and the grid (a stored reference's label). The value input
  // reads it through the function (ADR-347).
  "apps/builder/src/builder/panels/datatable/grid/ColumnEditorPopover.tsx",
  "apps/builder/src/builder/panels/datatable/grid/DataGrid.components.tsx",
  // Refuses to share a definition over a stored reference (a shape check of the stored value).
  "packages/shared/src/collections/sharedDefinitions.ts",
  // The stored value carried on as it is.
  "apps/builder/src/builder/catalogRuntime/codeView.ts",
  "apps/builder/src/builder/panels/datatable/utils/fieldsToJsonSchema.ts",
  // Reads the kind a check line shows (ADR-351 Decision 2) — no row is looked up.
  "apps/builder/src/builder/panels/datatable/components/DataCheckView.tsx",
  // Fills in the table a preset's own hierarchy names, before the table is made (ADR-351).
  "apps/builder/src/builder/panels/datatable/utils/ownTableReference.ts",
  // Copies the sample models' own stored references into the document, and compares the two (ADR-355
  // — a sample has no Page field).
  "apps/builder/src/builder/panels/datatable/presets/world/build.ts",
];
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? entry.name === "__tests__" || entry.name === "node_modules"
        ? []
        : files(join(dir, entry.name))
      : /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );
const sources = [
  "packages/shared/src",
  "packages/rendering/src",
  "apps/builder/src",
]
  .flatMap((dir) => files(join(ROOT, dir)))
  .map((file) => ({
    path: relative(ROOT, file),
    // (Comments out — they name the field.)
    code: readFileSync(file, "utf8").replace(
      /\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm,
      "",
    ),
  }));
const matching = (pattern: RegExp) =>
  sources.filter(({ code }) => pattern.test(code)).map(({ path }) => path);

describe("ADR-338 — one answer for a reference", () => {
  it("only the function and the stored value's own editors read `field.reference`", () => {
    expect(
      matching(
        /\b(field|sub|step|item|first|column)\b[?!]?\.reference\b|\.reference[?!]?\.(collectionId|keyField)\b/,
      ).sort(),
    ).toEqual([...STORED].sort());
  });

  it("the cells are put on rows by the list reading alone", () => {
    expect(matching(/\bwithReferenceCells\(/).sort()).toEqual([
      "packages/shared/src/catalog/runtime/dataBinding.ts",
      "packages/shared/src/collections/referenceCells.ts",
    ]);
    // (Canvas · Preview · Publish read rows through it: `catalogBoundRows` — ADR-325 · 337's gates.)
  });

  it("a target row is found by one rule", () => {
    expect(matching(/\bkeyIndex\(/)).toEqual([
      "packages/shared/src/collections/view/evaluate.ts",
    ]);
  });
});
