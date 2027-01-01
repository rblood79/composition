import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-347 G1 — one rule finds what a reference's value points at (`viewTargetMatch`: one row, none,
 * not here yet, or more than one). A place that reads a reference's key field (`reference.keyField`)
 * is classified below: it calls the rule, reads the target's schema only, or is a named exception.
 * A new place joins a class — a second index of target rows by their key (which takes the first of
 * equal keys and turns the 「모호」 answer back into 「the first row」) has no class to join.
 */
const ROOT = join(__dirname, "../../../../../..");

/** Places that find a target row: each calls the rule. */
const CALLS_THE_RULE: readonly string[] = [
  "packages/shared/src/collections/view/evaluate.ts",
  "packages/shared/src/collections/referenceCells.ts",
  "packages/shared/src/collections/relationConstraints.ts",
  "packages/shared/src/collections/limitCells.ts",
  "packages/shared/src/catalog/runtime/catalogPreviewSession.ts",
  // (「참조하는 행 수」 — the stored shape's key judged by the rule.)
  "packages/shared/src/catalog/runtime/dataBinding.ts",
  // (A schedule form's resource field: the name of the key it holds.)
  "packages/shared/src/catalog/runtime/scheduleEditing.ts",
  "apps/builder/src/builder/panels/datatable/grid/DataGrid.runtime.ts",
];
/** Places that read the reference's key field to find a schema field — no row is looked up. */
const SCHEMA_ONLY: readonly string[] = [
  "packages/shared/src/catalog/document/validation.ts",
  "packages/shared/src/catalog/runtime/catalogTableController.ts",
  "packages/shared/src/codeView/files/definitions.ts",
  "packages/shared/src/collections/relatedCollections.ts",
  // (The document check of a reference's key field — the target's schema only.)
  "packages/shared/src/collections/derivedField.ts",
  "packages/shared/src/collections/rowDisplay.ts",
  // (ADR-351 — which field a hierarchy's parent names; the rows are `judgeHierarchy`'s.)
  "packages/shared/src/collections/hierarchy.ts",
  "apps/builder/src/builder/catalogRuntime/viewAuthoring.ts",
  "apps/builder/src/builder/panels/datatable/grid/ColumnEditorPopover.tsx",
  // (ADR-351 — the column a new table's hierarchy goes by, given its new id.)
  "apps/builder/src/builder/panels/datatable/utils/ownTableReference.ts",
  // (ADR-355 — a sample's stored reference compared with the document's.)
  "apps/builder/src/builder/panels/datatable/presets/world/build.ts",
];
/** Named exceptions, each with its reason. */
const EXCEPTIONS: Readonly<Record<string, string>> = {
  // The picker lists every row holding a value, marking the shared ones (Decision 2) — no lookup.
  "apps/builder/src/builder/panels/datatable/grid/FieldValueInput.tsx":
    "lists every row",
  // The exported code writes its own lookup (Phase 2 — F8 · R2: the same judgement as a helper).
  "packages/shared/src/codeView/generate.ts": "writes code",
};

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
const sources = ["packages/shared/src", "apps/builder/src"]
  .flatMap((dir) => files(join(ROOT, dir)))
  .map((file) => ({
    path: relative(ROOT, file),
    code: readFileSync(file, "utf8").replace(
      /\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm,
      "",
    ),
  }));

describe("ADR-347 G1 — one rule finds a reference's target row", () => {
  it("every place reading a reference's key field is classified", () => {
    const reading = sources
      .filter(({ code }) => /\breference[!?]?\.keyField\b/.test(code))
      .map(({ path }) => path)
      .sort();
    expect(reading).toEqual(
      [...CALLS_THE_RULE, ...SCHEMA_ONLY, ...Object.keys(EXCEPTIONS)].sort(),
    );
  });

  it("the places that find a target row call the rule; the index is made in one file", () => {
    for (const path of CALLS_THE_RULE)
      expect(
        sources.find((source) => source.path === path)?.code,
        path,
      ).toMatch(/\bviewTargetMatch\(/);
    expect(
      sources
        .filter(({ code }) => /\bkeyIndexes\b|function keyIndex\b/.test(code))
        .map(({ path }) => path),
    ).toEqual(["packages/shared/src/collections/view/evaluate.ts"]);
  });

  it("the schema-only places look up no row by the reference's key", () => {
    for (const path of SCHEMA_ONLY) {
      const code = sources.find((source) => source.path === path)!.code;
      for (const line of code
        .split("\n")
        .filter((one) => /\breference[!?]?\.keyField\b/.test(one)))
        expect(line, path).not.toMatch(/\brows?\b|\.find\(\s*\(?row\b/);
    }
  });
});
