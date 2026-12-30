import { describe, expect, it } from "vitest";
import {
  rowLimitFields,
  rowLimitReading,
} from "../../../collections/limitCells";
import { rowDisplayValues } from "../../../collections/rowDisplay";
import { catalogBoundRows } from "../dataBinding";

/**
 * A flat list's bound rows are its source rows' — built once, whatever a Table's search · sort keeps
 * of them (2026-12-30: 10,000 rows were built again for every key of a search).
 */
const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
];
const rowsOf = (ids: readonly string[]) =>
  ids.map((id, index) => ({
    id,
    name: `${index % 2 ? "Rotor" : "Engine"} ${index}`,
  }));
const source = (mockData: readonly object[]) => ({
  id: "parts",
  name: "Parts",
  schema: SCHEMA,
  useMockData: true,
  mockData,
});
const read = (
  from: object,
  slices?: object,
  limit = 100,
  start = 0,
  fieldMap: object = {},
) =>
  catalogBoundRows(
    { collectionId: "data:collection:parts", fieldMap } as never,
    [from as never],
    "items",
    limit,
    start,
    slices as never,
  )!;
const search = (text: string) => ({ search: { keys: ["name"], text } });
const DESCENDING = { sorts: [{ key: "name", direction: "descending" }] };

describe("a flat list's bound rows are built once", () => {
  it("a search · a sort · a page of the same source gives the same rows", () => {
    const from = source(rowsOf(["a", "b", "c", "d"]));
    const all = read(from);
    expect(all.map((row) => row.key)).toEqual(["a", "b", "c", "d"]);
    const engines = read(from, search("engine"));
    expect(engines.map((row) => row.key)).toEqual(["a", "c"]);
    expect(engines[1]).toBe(all[2]);
    expect(read(from, search("engine 2"))[0]).toBe(all[2]);
    const sorted = read(from, DESCENDING);
    expect(sorted.map((row) => row.key)).toEqual(["d", "b", "c", "a"]);
    expect(sorted[0]).toBe(all[3]);
    const page = read(from, undefined, 3, 2);
    expect(page.map((row) => row.key)).toEqual(["c"]);
    expect(page.total).toBe(4);
    expect(page[0]).toBe(all[2]);
  });

  it("other rows · another key field are read again", () => {
    const rows = rowsOf(["a", "b"]);
    const before = read(source(rows));
    const edited = read(source([{ ...rows[0]!, name: "Radar" }, rows[1]!]));
    expect(edited[0]!.values.name).toBe("Radar");
    expect(before[0]!.values.name).toBe("Engine 0");
    const byName = read(source(rows), undefined, 100, 0, {
      value: "data:field:f-name",
    });
    expect(byName.map((row) => row.key)).toEqual(["Engine 0", "Rotor 1"]);
  });

  it("rows sharing a key keep their marks by the rows shown with them", () => {
    const from = source(rowsOf(["a", "a", "b", "a"]));
    expect(read(from).map((row) => row.key)).toEqual(["a", "a~1", "b", "a~3"]);
    // (Alone in its result the row is the key itself.)
    expect(read(from, search("rotor 3")).map((row) => row.key)).toEqual(["a"]);
    expect(read(from, search("rotor")).map((row) => row.key)).toEqual([
      "a",
      "a~3",
    ]);
  });

  it("a field's choices · limit taken off are not read from the rows' old marks", () => {
    // (An API's rows: the definition changes, the rows array does not.)
    const rows = [
      { id: "a", name: "A", hours: 5 },
      { id: "b", name: "F", hours: 9 },
    ];
    const table = (name: object, hours: object = {}) => ({
      ...source(rows),
      schema: [
        SCHEMA[0]!,
        { ...SCHEMA[1]!, ...name },
        { id: "f-hours", key: "hours", type: "number", ...hours },
      ],
    });
    const label = (row: { values: Readonly<Record<string, unknown>> }) =>
      rowDisplayValues(row.values)?.shown.name ?? row.values.name;
    const options = { options: [{ value: "A", label: "Ready" }] };
    expect(label(read(table(options))[0]!)).toBe("Ready");
    expect(label(read(table({}))[0]!)).toBe("A");
    expect(label(read(table(options))[0]!)).toBe("Ready");

    const limited = read(table({}, { limit: { min: 0, max: 10 } }))[0]!;
    expect(
      rowLimitReading(limited.values, { id: "f-hours" })?.reading,
    ).toBeDefined();
    const free = read(table({}))[0]!;
    expect(rowLimitReading(free.values, { id: "f-hours" })).toBeUndefined();
    expect(rowLimitFields(free.values)).toBeUndefined();
  });
});
