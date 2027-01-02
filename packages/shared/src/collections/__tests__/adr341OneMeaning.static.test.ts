import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-341 G2 (R2) — a data field's meaning (`options` · `numberFormat` · `unit` · `aggregate` ·
 * `role` · `visibility` · `filterable` · `titleField`) is read through `collections/fieldMeaning.ts`
 * alone: a consumer that interprets it itself gives another answer on another surface (Canvas ≠
 * DOM, Table ≠ Chart ≠ filter). A file joins a list below only when it writes · checks · carries the
 * stored value, or when the name is another thing's (a property panel field's `options`).
 * ADR-342 · 343 code is under the same gate.
 */
const ROOT = join(__dirname, "../../../../..");
/** The reader, the checks, the editors and the paths that carry the stored value as it is. */
const STORED: readonly string[] = [
  // The reader and the closed sets' check.
  "packages/shared/src/collections/fieldMeaning.ts",
  "packages/shared/src/catalog/document/fieldMeaningValues.ts",
  "packages/shared/src/catalog/document/validation.ts",
  // The edit path: the applier · its diff, the Data panel's editors.
  "apps/builder/src/builder/stores/utils/dataChange.ts",
  "apps/builder/src/builder/stores/utils/dataChangeDiff.ts",
  "apps/builder/src/builder/panels/datatable/grid/FieldMeaningSections.tsx",
  "apps/builder/src/builder/panels/datatable/grid/ColumnEditorPopover.tsx",
  // The stored value carried on: projections · Code view · item roles (the declared title only).
  "apps/builder/src/builder/catalogRuntime/catalogDataStore.ts",
  "apps/builder/src/builder/catalogRuntime/catalogDataRead.ts",
  "apps/builder/src/builder/catalogRuntime/codeView.ts",
  "apps/builder/src/builder/catalogRuntime/codeViewData.ts",
  "packages/shared/src/catalog/runtime/catalogData.ts",
  "packages/shared/src/codeView/files/definitions.ts",
  "packages/shared/src/codeView/generate.ts",
  "packages/shared/src/catalog/runtime/dataBinding.ts",
  "packages/shared/src/collections/resolveCollectionItems.ts",
  // The run's field projection (a rollup's fold reads the input's constraints — Decision 1).
  "packages/shared/src/collections/view/evaluate.ts",
  // The AI table spec writes the stored value (a new table's choices · format · role).
  "apps/builder/src/services/ai/data/tableSpec.ts",
  // The import suggestion writes the stored value (a column's choices · role — only where none is set).
  "apps/builder/src/builder/panels/datatable/utils/importSuggestions.ts",
  // The sample models' definitions written into the document, and compared with it (ADR-355).
  "apps/builder/src/builder/panels/datatable/presets/world/build.ts",
];
/** The same names on other things — not a data field. */
const OTHER_THINGS: readonly string[] = [
  // A property panel field's (`ResolvedField`) choices.
  "apps/builder/src/builder/panels/properties/generic/GenericFieldRenderer.tsx",
  "apps/builder/src/builder/panels/properties/generic/fieldEditor.ts",
  "apps/builder/src/builder/panels/properties/chartFieldEditors.tsx",
  "apps/builder/src/builder/panels/properties/useChartPropertyExtras.tsx",
  "apps/builder/src/builder/panels/properties/ChartLayerControls.tsx",
  "apps/builder/src/builder/panels/ai/localSuggestions.ts",
  "apps/builder/src/services/ai/compiler/builderHost.ts",
  "apps/builder/src/services/ai/catalog/componentCatalog.ts",
  // An exported picture's length unit (ADR-311).
  "packages/rendering/src/illustrations/exportSvg.ts",
  // A filter's relative-date unit (`@today` + n unit).
  "packages/shared/src/catalog/runtime/filterAddress.ts",
  // The sample world's things (ADR-355): a part's unit, a place's role, an industry's lists.
  "apps/builder/src/builder/panels/datatable/presets/world/conceptRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/inventoryRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/operationRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/productionRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/purchasingRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/requestRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/salesRows.ts",
  "apps/builder/src/builder/panels/datatable/presets/world/world.ts",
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
    code: readFileSync(file, "utf8").replace(
      /\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm,
      "",
    ),
  }));

describe("ADR-341 — one reader of a field's meaning", () => {
  it("only the reader, the checks, the editors and the carriers read the meaning keys", () => {
    const read =
      /\b(field|item|sub|child|target|f|declared|named|shown|candidate|nextField|option)\b[?!]?\.(options|numberFormat|unit|aggregate|role|visibility|filterable|titleField)\b|\b(collection|table|entry|existing|bound|before|out)\b[?!]?\.titleField\b|\)[?!]?\.titleField\b/;
    expect(
      sources
        .filter(({ code }) => read.test(code))
        .map(({ path }) => path)
        .sort(),
    ).toEqual([...STORED, ...OTHER_THINGS].sort());
  });
});
