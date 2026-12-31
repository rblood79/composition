import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_READY_INDUSTRIES } from "../industries";
import { sampleModelsOf } from "../models";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { WORKFORCE } from "../workforce";
import { createSampleWorld } from "../world";
import { absenceFacts } from "./support/absenceFacts";
import { workforceFacts } from "./support/workforceFacts";

/** ADR-355 G4 — organization and people, counted again from the rows (breakdown §4.3). */
const REF = "2026-12-31";
const worldOf = (overrides: Partial<SampleWorldInput> = {}) =>
  createSampleWorld({
    industry: "defense",
    size: "small",
    seed: 1,
    refDate: REF,
    locale: "ko",
    ...overrides,
  });
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const world = worldOf(overrides);
  return { ...SAMPLE_CONCEPTS.rows(world), ...WORKFORCE.rows(world) };
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

describe.each(SAMPLE_READY_INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "H1 ~ H5 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(workforceFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(WORKFORCE.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, workforceFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          workforceFacts(make({ industry, size, refDate }), refDate).slice(
            0,
            8,
          ),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts only, and leaves no Korean in English", () => {
    const TEXTS = new Set([
      "name",
      "title",
      "address",
      "region",
      "description",
      "price",
    ]);
    const bare = (locale: "ko" | "en") =>
      JSON.stringify(
        make({ industry, locale, size: "medium" }),
        (key, value) => (TEXTS.has(key) ? undefined : value),
      );
    expect(bare("en")).toBe(bare("ko"));
    expect(JSON.stringify(make({ industry, locale: "en" }))).not.toMatch(
      /[가-힣]/,
    );
  });

  it("every choice in use, and about as many rows as the design says", () => {
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("assignments", "kind"),
        seen("skills", "field"),
        seen("shifts", "kind"),
      ]).toEqual([3, 2, 4]);
      expect(seen("hiringPlans", "status")).toBeGreaterThanOrEqual(3);
      for (const [table, about] of [
        ["jobs", 24],
        ["assignments", 320],
        ["skills", 24],
        ["personSkills", 480],
        ["hiringPlans", 12],
        ["shifts", 400],
      ] as const) {
        const count = rows[table]!.length;
        expect([
          table,
          count,
          count >= about * 0.7 && count <= about * 1.3,
        ]).toEqual([table, count, true]);
      }
    }
  });

  it("no one works on a day away, in any model, and runs are within the day's shift", () => {
    for (const [size, seeds] of [
      ["small", 60],
      ["medium", 8],
      ["large", 4],
    ] as const)
      for (let seed = 1; seed <= seeds; seed += 1) {
        const world = worldOf({ industry, size, seed });
        const rows = Object.assign(
          { ...SAMPLE_CONCEPTS.rows(world) },
          ...sampleModelsOf(world.input.industry).map((model) =>
            model.rows(world),
          ),
        ) as SampleRows;
        expect([size, seed, absenceFacts(rows).slice(0, 2)]).toEqual([
          size,
          seed,
          [],
        ]);
      }
  }, 60_000);
});

it("the facts read no shared field the model does not name (`dependsOn`)", () => {
  const read = new Set<string>();
  const rows = make({ size: "medium" });
  for (const table of Object.keys(SAMPLE_CONCEPTS.tables))
    rows[table] = rows[table]!.map(
      (row) =>
        new Proxy(row, {
          get(target, key) {
            if (typeof key === "string" && key !== "toJSON")
              read.add(`§${table}.${key}`);
            return Reflect.get(target, key);
          },
        }),
    );
  expect(workforceFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...WORKFORCE.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    ["H1 first", (r) => (r.assignments![0]!.kind = "move")],
    ["H1 hired", (r) => (r.assignments![0]!.start = "2001-01-01")],
    [
      "H1 now",
      (r) => {
        const row = first(r, "assignments", (a) => !a.end);
        row.org = first(r, "orgs", (o) => o.code !== row.org).code;
      },
    ],
    [
      "H1 end",
      (r) => (first(r, "assignments", (a) => !a.end).end = "2026-12-30"),
    ],
    [
      "H1 job",
      (r) => {
        const row = first(r, "assignments", (a) => !a.end);
        row.job = first(
          r,
          "jobs",
          (j) => j.parent && !String(row.job).startsWith(String(j.parent)),
        ).code;
      },
    ],
    [
      "H1 grade",
      (r) => (first(r, "people", (p) => p.grade === "g1").grade = "g5"),
    ],
    [
      "H1 unbroken",
      (r) =>
        (first(r, "assignments", (a) => a.kind === "move").start =
          "2026-12-29"),
    ],
    [
      "H1 change",
      (r) =>
        (first(r, "assignments", (a) => a.kind === "move").kind = "promote"),
    ],
    ["H2 closing", (r) => add(r.monthlyHeadcount![3]!, "closing")],
    ["H2 sum", (r) => add(r.monthlyHeadcount![3]!, "left")],
    ["H2 joined", (r) => add(r.monthlyHeadcount![3]!, "joined")],
    ["H2 moved in", (r) => add(r.monthlyHeadcount![3]!, "movedIn")],
    ["H2 moved out", (r) => add(r.monthlyHeadcount![3]!, "movedOut")],
    ["H2 opening", (r) => add(r.monthlyHeadcount!.at(-1)!, "opening")],
    ["H2 moves meet", (r) => add(r.monthlyHeadcount![3]!, "movedIn")],
    ["H2 month", (r) => r.monthlyHeadcount!.splice(5, 1)],
    ["H2 capacity", (r) => add(r.monthlyHeadcount![3]!, "capacity")],
    [
      "H3 once",
      (r) => r.personSkills!.push({ ...r.personSkills![0]!, id: "X" }),
    ],
    ["H3 checked", (r) => (r.personSkills![0]!.checkedOn = "2027-01-05")],
    ["H3 level", (r) => (r.personSkills![0]!.level = 6)],
    [
      "H3 lapsed",
      (r) => {
        for (const row of r.personSkills!) delete row.expiresOn;
      },
    ],
    [
      "H4 today",
      (r) =>
        (first(
          r,
          "people",
          (p) => p.availability === "off" && p.status !== "retired",
        ).availability = "available"),
    ],
    ["H4 one at a time", (r) => r.shifts!.push({ ...r.shifts![0]!, id: "X" })],
    [
      "H4 in post",
      (r) =>
        (r.shifts![0]!.person = first(
          r,
          "people",
          (p) => p.status === "retired",
        ).id),
    ],
    ["H5 hired", (r) => add(r.hiringPlans![0]!, "hired")],
    ["H5 target", (r) => (r.hiringPlans![0]!.planned = 0)],
    ["H5 progress", (r) => add(r.hiringPlans![0]!, "progress")],
    ["H5 state", (r) => (r.hiringPlans!.at(-1)!.status = "done")],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(workforceFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      workforceFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
