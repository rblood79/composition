import { describe, expect, it } from "vitest";
import { SAMPLE_CHART_TABLES } from "../chartTables";
import { SAMPLE_CONCEPTS } from "../concepts";
import { INVENTORY } from "../inventory";
import { SAMPLE_MODELS } from "../models";
import { OPERATIONS } from "../operations";
import type { SampleField, SampleModel, SampleTable } from "../types";

/**
 * ADR-355 G6 — the declarations the samples use (breakdown §7): a row a declaration, a column the
 * shared tables · operations · inventory; `x` = used there, `.` = not.
 */
interface Part {
  readonly tables: readonly SampleTable[];
  readonly fields: readonly SampleField[];
}
const partOf = (one: {
  readonly tables: SampleModel["tables"];
  readonly sharedFields?: SampleModel["sharedFields"];
}): Part => {
  const tables = Object.values(one.tables);
  return {
    tables,
    fields: [
      ...tables.flatMap((table) => Object.values(table.fields)),
      ...Object.values(one.sharedFields ?? {}).flatMap((fields) =>
        Object.values(fields),
      ),
    ],
  };
};
const PARTS = [SAMPLE_CONCEPTS, OPERATIONS, INVENTORY].map(partOf);
const field = (is: (field: SampleField) => unknown) => (part: Part) =>
  part.fields.some((one) => !!is(one));
const option = (key: "tone" | "color" | "inactive") =>
  field(
    ({ options }) =>
      Array.isArray(options) && options.some((one) => one[key] !== undefined),
  );
const kind = (is: string) =>
  field(({ reference }) => reference?.hierarchy?.kind === is);
const rollup = (...fns: readonly string[]) =>
  field((one) => one.rollup && fns.includes(one.rollup.fn));

const DECLARATIONS: readonly (readonly [
  name: string,
  used: string,
  is: (part: Part) => boolean,
])[] = [
  ["key field", "xxx", ({ tables }) => tables.every((one) => one.keyField)],
  ["title field", "xxx", ({ tables }) => tables.some((one) => one.titleField)],
  ["shared definition", "xxx", field((one) => one.semantic)],
  [
    "shared definition, used again",
    ".xx",
    field((one) => one.sharedDefinition),
  ],
  ["choices with a tone", "xxx", option("tone")],
  ["choices with a color", "xx.", option("color")],
  ["a choice no longer used", ".x.", option("inactive")],
  ["number format", "xxx", field((one) => one.numberFormat)],
  ["a fixed unit", "xxx", field((one) => one.unit && "text" in one.unit)],
  [
    "a unit of the row",
    "x.x",
    field((one) => one.unit && "fieldId" in one.unit),
  ],
  ["never added up", "xxx", field((one) => one.aggregate === "none")],
  ["identifier", "xxx", field((one) => one.role === "identifier")],
  ["server-written", "xxx", field((one) => one.role === "audit")],
  ["shown in the detail", "xxx", field((one) => one.visibility === "detail")],
  ["offered as a filter", "xxx", field((one) => one.filterable)],
  [
    "reference, named from both sides",
    "xxx",
    field((one) => one.reference?.inverseLabel),
  ],
  [
    "a reference's limits",
    "xxx",
    field((one) => one.reference?.constraints.max),
  ],
  [
    "a reference that is a must",
    "xxx",
    field((one) => one.reference?.constraints.required),
  ],
  ["no overlap", ".x.", field((one) => one.reference?.constraints.noOverlap)],
  ["membership", "x..", kind("membership")],
  ["containment", "xx.", kind("containment")],
  ["classification", "x..", kind("classification")],
  [
    "has children",
    "x..",
    field((one) => one.reference?.hierarchy?.hasChildren),
  ],
  ["period", "xx.", ({ tables }) => tables.some((one) => one.periods)],
  ["count", "xxx", rollup("count")],
  ["sum", "..x", rollup("sum")],
  ["the last", ".x.", rollup("last")],
  ["rows that meet a condition", "xxx", field((one) => one.rollup?.where)],
  [
    "limit read from a field",
    "xxx",
    field((one) => one.limit && typeof one.limit.max !== "number"),
  ],
  ["level", "xxx", field((one) => one.limitPart?.part === "level")],
  ["remaining", "x.x", field((one) => one.limitPart?.part === "remaining")],
  ["ratio", "x..", field((one) => one.limitPart?.part === "ratio")],
  ["formula", ".xx", field((one) => one.formula)],
  ["format", "x..", field((one) => one.format)],
];

describe("ADR-355 G6 — declarations", () => {
  it("each is used where the design says, and nowhere it does not", () => {
    expect(
      DECLARATIONS.map(([name, , is]) => [
        name,
        PARTS.map((part) => (is(part) ? "x" : ".")).join(""),
      ]),
    ).toEqual(DECLARATIONS.map(([name, used]) => [name, used]));
  });

  it("every reference says its rules, and no field is named like one without being one", () => {
    const parts = [
      SAMPLE_CONCEPTS,
      ...SAMPLE_MODELS,
      ...Object.values(SAMPLE_CHART_TABLES),
    ];
    const names = parts.flatMap((one) =>
      Object.entries(one.tables).flatMap(([table, { fields }]) =>
        Object.entries(fields).map(
          ([key, value]) => [`${table}.${key}`, value] as const,
        ),
      ),
    );
    expect(
      names.filter(([name, one]) => /Ids?$/.test(name) && !one.reference),
    ).toEqual([]);
    expect(
      names.filter(([, one]) => one.reference && !one.reference.constraints),
    ).toEqual([]);
    expect(names.length).toBeGreaterThan(500);
  });
});
