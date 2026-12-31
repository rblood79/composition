import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_READY_INDUSTRIES } from "../industries";
import { sampleModelsOf } from "../models";
import { PRODUCTION } from "../production";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { productionFacts } from "./support/productionFacts";

/** ADR-355 G4 — production and quality, counted again from the rows (breakdown §4.5). */
const REF = "2026-12-31";
/** With every other model beside them: M8 and M9 are of the others too. */
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const world = createSampleWorld({
    industry: "manufacturing",
    size: "small",
    seed: 1,
    refDate: REF,
    locale: "ko",
    ...overrides,
  });
  return structuredClone({
    ...SAMPLE_CONCEPTS.rows(world),
    ...Object.assign(
      {},
      ...sampleModelsOf(world.input.industry).map((model) => model.rows(world)),
    ),
  });
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

/** (Only manufacturing makes things.) */
const INDUSTRIES = SAMPLE_READY_INDUSTRIES.filter((industry) =>
  PRODUCTION.industries.includes(industry),
);

describe.each(INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "M1 ~ M9 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(productionFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(PRODUCTION.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, productionFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          productionFacts(make({ industry, size, refDate }), refDate).slice(
            0,
            8,
          ),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts and prices only, and leaves no Korean in English", () => {
    const own = (locale: "ko" | "en") => {
      const rows = make({ industry, locale, size: "medium" });
      return Object.keys(PRODUCTION.tables).map((name) => rows[name]!);
    };
    const bare = (locale: "ko" | "en") =>
      own(locale).map((rows) =>
        rows.map((row) => ({
          ...row,
          name: undefined,
          action: undefined,
          title: undefined,
          result: undefined,
          price: undefined,
          amount: undefined,
          quote: undefined,
          target: undefined,
          ordered: undefined,
          shipped: undefined,
        })),
      );
    expect(bare("en")).toEqual(bare("ko"));
    expect(JSON.stringify(own("en"))).not.toMatch(/[가-힣]/);
  });

  it("what a person would find odd is not there", () => {
    for (const size of ["small", "medium", "large"] as const)
      for (const seed of SEEDS) {
        const rows = make({ industry, size, seed });
        // Something is being made, something is to come, and a machine has work to do or did some.
        expect(
          ["active", "confirmed", "planned"].every((status) =>
            rows.productionPlans!.some((row) => row.status === status),
          ),
        ).toBe(true);
        // A few in a hundred are defective, not a third of them.
        const sum = (key: string) =>
          rows.outputs!.reduce((total, row) => total + (row[key] as number), 0);
        expect(sum("bad") / (sum("good") + sum("bad"))).toBeLessThan(0.12);
        // The last month is no higher than the others by much.
        if (size !== "small") {
          const months = new Map<unknown, number>();
          for (const row of rows.monthlyProduction!)
            months.set(
              row.month,
              (months.get(row.month) ?? 0) + (row.good as number),
            );
          const all = [...months.values()];
          const last = all.pop()!;
          expect(last).toBeLessThanOrEqual(Math.max(...all) * 1.5);
        }
        // Two work orders of one plan are told apart by their names.
        const names = rows.jobOrders!.map((row) => `${row.plan} ${row.name}`);
        const machines = rows.jobOrders!.filter((row) => row.machine);
        expect(
          machines.filter(
            (row) =>
              names.filter((name) => name === `${row.plan} ${row.name}`)
                .length > 1 &&
              machines.some(
                (other) =>
                  other !== row &&
                  other.plan === row.plan &&
                  other.name === row.name &&
                  other.machine !== row.machine,
              ),
          ),
        ).toEqual([]);
        // An asset itself is not made here: only what is sold.
        const assets = new Set(rows.assets!.map((row) => row.item));
        expect(
          rows.productionPlans!.filter((row) => assets.has(row.product)),
        ).toEqual([]);
      }
  });

  it("every choice in use, and about as many rows as the design says", () => {
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("jobOrders", "process"),
        seen("jobOrders", "status"),
        seen("qualityChecks", "result"),
        seen("qualityChecks", "kind"),
      ]).toEqual([6, 4, 3, 2]);
      for (const [table, least, most] of [
        ["productionPlans", 20, 60],
        ["jobOrders", 80, 240],
        ["materialUses", 80, 320],
        ["outputs", 100, 340],
        ["qualityChecks", 140, 460],
        ["defectActions", 10, 60],
        ["monthlyProduction", 36, 36],
      ] as const) {
        const count = rows[table]!.length;
        expect([table, count, count >= least && count <= most]).toEqual([
          table,
          count,
          true,
        ]);
      }
    }
  });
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
  expect(productionFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...PRODUCTION.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const plan = (rows: SampleRows, status: string) =>
    first(rows, "productionPlans", (row) => row.status === status);
  const step = (rows: SampleRows, process: string, status = "done") =>
    first(
      rows,
      "jobOrders",
      (row) => row.process === process && row.status === status,
    );
  const machined = (rows: SampleRows) =>
    first(rows, "jobOrders", (row) => row.machine);
  const flawed = (rows: SampleRows) =>
    first(rows, "qualityChecks", (row) => row.result === "partial");
  const closed = (rows: SampleRows) =>
    first(rows, "defectActions", (row) => row.status === "closed");
  const retired = (rows: SampleRows) =>
    first(rows, "people", (row) => row.status === "retired").id;
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    [
      "M1 made here",
      (r) =>
        (plan(r, "done").product = first(r, "items", (i) => i.supplier).code),
    ],
    [
      "M1 line",
      (r) =>
        (plan(r, "done").line = first(
          r,
          "locations",
          (row) => row.kind === "site",
        ).code),
    ],
    ["M1 owner", (r) => (plan(r, "done").owner = retired(r))],
    ["M2 dates", (r) => (plan(r, "done").end = plan(r, "done").start)],
    ["M2 state", (r) => (plan(r, "active").status = "planned")],
    ["M2 one whole", (r) => delete step(r, "assemble").parent],
    [
      "M2 within the plan",
      (r) => (step(r, "inspect").end = "2027-06-01T10:00"),
    ],
    ["M2 quantity", (r) => add(step(r, "assemble"), "planned")],
    ["M2 progress", (r) => (step(r, "assemble").progress = 90)],
    ["M2 done together", (r) => (step(r, "inspect").status = "waiting")],
    ["M2 worker", (r) => (step(r, "assemble").worker = retired(r))],
    [
      "M2 in turn",
      (r) => {
        const job = step(r, "assemble");
        job.predecessors = [
          first(
            r,
            "jobOrders",
            (row) => row.process === "inspect" && row.plan === job.plan,
          ).id,
        ];
      },
    ],
    [
      "M2 one at a time",
      (r) => {
        const job = machined(r);
        r.jobOrders!.push({ ...job, id: "X" });
      },
    ],
    ["M3 parts", (r) => add(r.materialUses![0]!, "quantity")],
    ["M3 parts", (r) => r.materialUses!.splice(2, 1)],
    ["M3 unit", (r) => (r.materialUses![0]!.unit = "m")],
    ["M4 made", (r) => add(r.outputs![0]!, "good")],
    ["M4 progress", (r) => add(plan(r, "active"), "progress", 5)],
    ["M4 same plan", (r) => (r.outputs![0]!.plan = plan(r, "active").id)],
    ["M4 by hand once", (r) => (r.outputs![0]!.job = step(r, "inspect").id)],
    ["M4 in its days", (r) => (r.outputs![0]!.date = "2020-01-01")],
    ["M4 amounts", (r) => (r.outputs![0]!.hours = 0)],
    [
      "M5 of a flaw",
      (r) =>
        (closed(r).check = first(
          r,
          "qualityChecks",
          (c) => c.result === "pass",
        ).id),
    ],
    ["M5 closed", (r) => delete closed(r).action],
    [
      "M5 cause",
      (r) => {
        closed(r).cause = "machine";
        for (const row of r.jobOrders!) delete row.machine;
      },
    ],
    ["M5 dates", (r) => (closed(r).closedOn = "2020-01-01")],
    ["M5 owner", (r) => (closed(r).owner = retired(r))],
    [
      "M5 once",
      (r) => r.defectActions!.push({ ...r.defectActions![0]!, id: "X" }),
    ],
    ["M6 good", (r) => add(r.monthlyProduction![0]!, "good")],
    [
      "M6 rate",
      (r) =>
        add(
          first(r, "monthlyProduction", (row) => row.badRate),
          "badRate",
          2,
        ),
    ],
    ["M6 hours", (r) => add(r.monthlyProduction![0]!, "hours")],
    ["M6 planned", (r) => add(r.monthlyProduction![0]!, "planned")],
    ["M6 months", (r) => r.monthlyProduction!.splice(3, 1)],
    ["M7 checked whole", (r) => add(flawed(r), "bad", -1)],
    [
      "M7 limits",
      (r) => (r.qualityChecks![0]!.lower = r.qualityChecks![0]!.upper),
    ],
    ["M7 result", (r) => (flawed(r).result = "pass")],
    ["M7 amounts", (r) => add(r.qualityChecks![0]!, "checked", 1000)],
    ["M7 checker", (r) => (r.qualityChecks![0]!.checker = retired(r))],
    ["M7 date", (r) => (r.qualityChecks![0]!.date = "2020-01-01")],
    [
      "M7 some out of tolerance",
      (r) => {
        for (const row of r.qualityChecks!) row.value = row.lower;
      },
    ],
    [
      "M7 inspected once",
      (r) => {
        r.qualityChecks = r.qualityChecks!.filter((c) => c.kind !== "final");
      },
    ],
    [
      "M8 in time",
      (r) => {
        // (An order for all that is made, due long after any plan could end.)
        const made = plan(r, "done").product;
        r.salesOrders!.push({
          id: "X",
          status: "confirmed",
          end: "2027-01-20",
        });
        r.salesLines!.push({ order: "X", item: made, quantity: 1e6 });
        r.stock = r.stock!.filter((row) => row.item !== made);
        r.stockLines = r.stockLines!.filter((row) => row.item !== made);
      },
    ],
    ["M8 as many", (r) => (plan(r, "done").status = "confirmed")],
    ["M8 made before", (r) => (plan(r, "done").end = "2026-12-31")],
    ["M9 is a run", (r) => (machined(r).start = "2026-01-01T03:00")],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make({ size: "medium" });
    expect(productionFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      productionFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
