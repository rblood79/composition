import { describe, expect, it } from "vitest";
import { derivedFieldProblem } from "../../../collections/derivedField";
import { loadFormulaEngine } from "../../../collections/formula/engine";
import { rowLimitReading } from "../../../collections/limitCells";
import { limitLevelOptions } from "../../../collections/limitLevel";
import type { CatalogDataField } from "../../document/types";
import { validateCatalogEntry } from "../../document/validation";
import { catalogBoundRows } from "../dataBinding";

const used = { id: "f-used", key: "used", type: "number", limit: { max: 100 } };
const left = {
  id: "f-left",
  key: "left",
  type: "number",
  limitPart: { of: "f-used", part: "remaining" as const },
};
const ratio = {
  id: "f-ratio",
  key: "ratio",
  type: "number",
  limitPart: { of: "f-charge", part: "ratio" as const },
};
const level = {
  id: "f-level",
  key: "level",
  type: "string",
  options: limitLevelOptions(),
  limitPart: { of: "f-charge", part: "level" as const },
};
const charge = (...max: string[]) => ({
  id: "f-charge",
  key: "charge",
  type: "number",
  limit: { max },
});
const model = {
  id: "f-model",
  key: "model",
  type: "reference",
  reference: { collectionId: "models", keyField: "m-id" },
};
const models = {
  id: "models",
  name: "Models",
  useMockData: true,
  schema: [{ id: "m-id", key: "id", type: "string" }, used, left],
  mockData: [
    { id: "m1", used: 40 },
    { id: "m2", used: null },
  ],
};

function read(schema: CatalogDataField[], mockData: Record<string, unknown>[]) {
  const sources = [
    { id: "parts", name: "Parts", useMockData: true, schema, mockData },
    models,
  ];
  for (const source of sources)
    validateCatalogEntry({
      ...source,
      kind: "collection",
      id: "data:collection:" + source.id,
    });
  expect(derivedFieldProblem(sources)).toBeUndefined();
  return catalogBoundRows(
    { collectionId: "data:collection:parts", fieldMap: {} },
    sources,
  )!.map((row) => row.values);
}

describe("ADR-343 — a limit can depend on a derived field", () => {
  it("distinguishes an empty reference from an empty target cell and an unmeasured value", () => {
    const rows = read(
      [model, charge("f-model", "f-used"), level],
      [
        { model: "", charge: 1 },
        { model: null, charge: 1 },
        { charge: 1 },
        { model: "deleted", charge: 1 },
        { model: "m2", charge: 1 },
        { model: "", charge: null },
      ],
    );
    expect(rows.map((row) => row.level)).toEqual([
      "unknown",
      "unknown",
      "unknown",
      "unknown",
      null,
      null,
    ]);
  });

  it("marks a missing target only after the whole target collection has loaded", () => {
    const parts = {
      id: "parts",
      useMockData: true,
      schema: [model, charge("f-model", "f-used"), level],
      mockData: [{ model: "m1", charge: 1 }],
    };
    const grade = (loaded: boolean) =>
      catalogBoundRows(
        { collectionId: "data:collection:parts", fieldMap: {} },
        [
          parts,
          {
            ...models,
            mockData: [],
            useMockData: false,
            ...(loaded
              ? { status: "success" as const, runtimeData: [] }
              : { status: "loading" as const }),
          },
        ],
      )![0]!.values.level;
    expect(grade(false)).toBeNull();
    expect(grade(true)).toBe("unknown");
  });

  it.each([true, false])(
    "reads the remaining amount before the ratio (reversed=%s)",
    (reversed) => {
      const fields = [used, left, charge("f-left"), ratio];
      const data = [{ used: 40, charge: 30 }];
      const [row] = read(reversed ? fields.reverse() : fields, data);
      expect(row).toMatchObject({ left: 60, ratio: 0.5 });
      expect(rowLimitReading(row!, { key: "charge" })?.reading.max).toBe(60);
      expect(data).toEqual([{ used: 40, charge: 30 }]);
    },
  );

  it("orders a formula between two limit parts", async () => {
    await loadFormulaEngine();
    const cap = {
      id: "f-cap",
      key: "cap",
      type: "number",
      formula: "'f-left' * 2",
    };
    const [row] = read(
      [ratio, charge("f-cap"), cap, left, used],
      [{ used: 40, charge: 30 }],
    );
    expect(row).toMatchObject({ left: 60, cap: 120, ratio: 0.25 });
  });

  it("reads a referenced remaining amount for both a cell and a bound element", () => {
    const [row] = read(
      [ratio, model, charge("f-model", "f-left")],
      [{ model: "m1", charge: 30 }],
    );
    expect(row!.ratio).toBe(0.5);
    expect(rowLimitReading(row!, { key: "charge" })?.reading.max).toBe(60);
  });
});
