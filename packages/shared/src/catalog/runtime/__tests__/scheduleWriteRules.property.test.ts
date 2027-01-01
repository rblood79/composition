import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { CatalogDataField } from "../../document/types";
import { relationDiagnostics } from "../../../collections/relationConstraints";
import {
  judgeScheduleWrite,
  type ScheduleRuleInput,
} from "../scheduleWriteRules";

/**
 * What a schedule's write may store. Invariants: an accepted write leaves the data check with no
 * overlap it did not have; a refused overlap is one the data check would report.
 */
const WHO = (constraints: object): CatalogDataField => ({
  id: "f-who",
  key: "who",
  label: "Person",
  type: "reference",
  reference: { collectionId: "people", keyField: "p-id", constraints },
});
const BASE: CatalogDataField[] = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-title", key: "title", type: "string", required: true },
  { id: "f-start", key: "start", type: "date", required: true },
  { id: "f-end", key: "end", type: "date" },
  { id: "f-of", key: "of", type: "string" },
  { id: "f-note", key: "note", type: "string", required: true },
  {
    id: "f-line",
    key: "line",
    type: "number",
    options: [
      { value: 1, label: "Line A" },
      { value: 2, label: "Line B" },
      { value: 3, label: "Old line", inactive: true },
    ],
  },
];
const jobs = (constraints: object = {}, period: object = {}) =>
  ({
    id: "jobs",
    keyField: "f-id",
    schema: [...BASE, WHO(constraints)],
    periods: [{ id: "span", start: "f-start", end: "f-end", ...period }],
  }) as unknown as ScheduleRuleInput["collection"];
const day = (n: number) => `2026-11-${String(n).padStart(2, "0")}`;
const ROWS = [
  { id: "a", title: "A", start: day(2), end: day(4), who: "E-1", line: 1 },
  { id: "b", title: "B", start: day(6), end: day(8), who: "E-1", line: 9 },
  { id: "c", title: "", start: day(2), end: day(4), who: "E-2", line: 3 },
  { id: "d", title: "D", start: "", end: "", who: "E-3" },
  { id: "e", title: "E", start: day(20), end: "", who: "E-4" },
];
const judge = (
  over: Partial<ScheduleRuleInput> & { fields: Record<string, unknown> },
) =>
  judgeScheduleWrite({
    collection: jobs({ noOverlap: "span", required: true }),
    rows: ROWS,
    timeZone: "UTC",
    before: ROWS.find((row) => row.id === over.storeKey),
    ...over,
  });
const code = (result: ReturnType<typeof judge>) =>
  "refused" in result ? result.refused.code : "ok";

describe("a schedule write against its fields' rules", () => {
  it.each<[string, Parameters<typeof judge>[0], string]>([
    [
      "required cleared",
      { storeKey: "a", fields: { title: "  " } },
      "required",
    ],
    [
      "required by the reference",
      { storeKey: "a", fields: { who: "" } },
      "required",
    ],
    [
      "a new event given none",
      { fields: { title: "N" }, asked: ["who"] },
      "required",
    ],
    [
      "a required field the form does not ask for",
      { fields: { title: "N" } },
      "ok",
    ],
    [
      "an empty field it had already",
      { storeKey: "c", fields: { title: "" } },
      "ok",
    ],
    [
      "a choice by its name",
      { storeKey: "a", fields: { line: "Line B" } },
      "ok",
    ],
    [
      "a choice by its value's text",
      { storeKey: "a", fields: { line: "2" } },
      "ok",
    ],
    ["not a choice", { storeKey: "a", fields: { line: "Line Z" } }, "choice"],
    ["a choice out of use", { storeKey: "a", fields: { line: 3 } }, "inactive"],
    [
      "the out-of-use choice it has",
      { storeKey: "c", fields: { line: 3 } },
      "ok",
    ],
    ["a choice left empty", { storeKey: "a", fields: { line: "" } }, "ok"],
    [
      "into another's period",
      { storeKey: "a", fields: { end: day(7) } },
      "overlap",
    ],
    ["up to another's start", { storeKey: "a", fields: { end: day(6) } }, "ok"],
    ["within its own period", { storeKey: "a", fields: { end: day(3) } }, "ok"],
    ["to a busy person", { storeKey: "a", fields: { who: "E-2" } }, "overlap"],
    ["to one with no dates", { storeKey: "a", fields: { who: "E-3" } }, "ok"],
    ["before an open period", { storeKey: "a", fields: { who: "E-4" } }, "ok"],
    [
      "into an open period",
      { storeKey: "a", fields: { who: "E-4", start: day(25), end: day(26) } },
      "overlap",
    ],
    [
      "touching a period whose last day counts",
      {
        collection: jobs({ noOverlap: "span" }, { endIncluded: true }),
        storeKey: "a",
        fields: { end: day(6) },
      },
      "overlap",
    ],
    [
      "no rule",
      { collection: jobs(), storeKey: "a", fields: { end: day(7) } },
      "ok",
    ],
  ])("%s", (_, over, expected) => {
    expect(code(judge(over))).toBe(expected);
  });

  it("writes the choice's own value and names the field", () => {
    expect(judge({ storeKey: "a", fields: { line: "Line B" } })).toEqual({
      fields: { line: 2 },
    });
    expect(judge({ storeKey: "a", fields: { who: "E-2" } })).toEqual({
      refused: { code: "overlap", field: "Person" },
    });
  });

  it("a row that overlaps already takes another title", () => {
    const rows = [...ROWS, { ...ROWS[0]!, id: "a2" }];
    expect(code(judge({ rows, storeKey: "a", fields: { title: "T" } }))).toBe(
      "ok",
    );
    expect(code(judge({ rows, storeKey: "a", fields: { end: day(5) } }))).toBe(
      "overlap",
    );
  });

  it("a series' exception is not judged against its series, nor by what it copies", () => {
    // (The name an exception gives its series is the item's key, not the store's.)
    const rows = [{ ...ROWS[2]!, id: "s", code: "S-1", who: "E-9" }, ...ROWS];
    const series = { field: "of", itemKey: "code" };
    const fields = {
      of: "S-1",
      title: "",
      line: 3,
      who: "E-9",
      start: day(3),
      end: day(5),
    };
    expect(code(judge({ rows, before: rows[0], series, fields }))).toBe("ok");
    expect(
      code(
        judge({
          rows,
          before: rows[0],
          series,
          fields: { ...fields, who: "E-1" },
        }),
      ),
    ).toBe("overlap");
  });

  it("agrees with the data check on every overlap", () => {
    const date = fc.integer({ min: 1, max: 12 });
    const row = fc.record({
      who: fc.constantFrom("E-1", "E-2"),
      start: date,
      length: fc.integer({ min: 1, max: 4 }),
      open: fc.boolean(),
    });
    const stored = (
      r: typeof row extends fc.Arbitrary<infer T> ? T : never,
    ) => ({
      who: r.who,
      start: day(r.start),
      end: r.open ? "" : day(r.start + r.length),
    });
    const overlapped = (
      collection: ScheduleRuleInput["collection"],
      rows: object[],
    ) =>
      relationDiagnostics(
        { ...collection, mockData: rows, useMockData: true } as never,
        [
          {
            id: "people",
            keyField: "p-id",
            schema: [{ id: "p-id", key: "no", type: "string" }],
            mockData: [{ no: "E-1" }, { no: "E-2" }],
            useMockData: true,
          },
        ],
        "UTC",
      )
        .filter((line) => line.code === "overlap")
        .map((line) => line.row);
    let refused = 0;
    fc.assert(
      fc.property(
        fc.array(row, { maxLength: 5 }),
        row,
        fc.boolean(),
        fc.boolean(),
        (others, next, endIncluded, update) => {
          const collection = jobs({ noOverlap: "span" }, { endIncluded });
          const rows = others.map((r, at) => ({
            id: `r${at}`,
            title: "T",
            ...stored(r),
          }));
          const own = update && rows.length ? rows[0]! : undefined;
          const fields = stored(next);
          const after = own
            ? rows.map((r) => (r === own ? { ...r, ...fields } : r))
            : [...rows, { id: "new", title: "T", ...fields }];
          const result = judge({
            collection,
            rows,
            before: own,
            storeKey: own?.id,
            fields,
          });
          const rest = rows.filter((r) => r !== own);
          if (code(result) === "overlap") {
            refused++;
            expect(overlapped(collection, after)).toContain(next.who);
          } else if (
            !overlapped(collection, rest).includes(next.who) &&
            (!own ||
              Object.keys(fields).some(
                (k) => own[k as "who"] !== fields[k as "who"],
              ))
          )
            expect(overlapped(collection, after)).not.toContain(next.who);
        },
      ),
      { numRuns: 500 },
    );
    expect(refused).toBeGreaterThan(50);
  });
});
