import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_READY_INDUSTRIES } from "../industries";
import { sampleModelsOf } from "../models";
import { SALES } from "../sales";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { salesFacts } from "./support/salesFacts";

/** ADR-355 G4 — sales and customers, counted again from the rows (breakdown §4.6). */
const REF = "2026-12-31";
/** With every other model beside them: C9 is of the inventory too. */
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

/** (Defense has no customers.) */
const INDUSTRIES = SAMPLE_READY_INDUSTRIES.filter((industry) =>
  SALES.industries.includes(industry),
);

describe.each(INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "C1 ~ C9 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(salesFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(SALES.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, salesFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          salesFacts(make({ industry, size, refDate }), refDate).slice(0, 8),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts and prices only, and leaves no Korean in English", () => {
    const own = (locale: "ko" | "en") => {
      const rows = make({ industry, locale, size: "medium" });
      return Object.keys(SALES.tables).map((name) => rows[name]!);
    };
    const bare = (locale: "ko" | "en") =>
      own(locale).map((rows) =>
        rows.map((row) => ({
          ...row,
          name: undefined,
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

  it("the last month is a month like the others", () => {
    for (const size of ["medium", "large"] as const)
      for (const seed of SEEDS) {
        const months = new Map<unknown, number>();
        for (const row of make({ industry, size, seed }).monthlySales!)
          months.set(
            row.month,
            (months.get(row.month) ?? 0) + (row.ordered as number),
          );
        const all = [...months.values()];
        const last = all.pop()!;
        expect([size, seed, last <= Math.max(...all) * 1.5]).toEqual([
          size,
          seed,
          true,
        ]);
      }
  });

  it("what a person would find odd is not there", () => {
    for (const size of ["small", "medium", "large"] as const)
      for (const seed of SEEDS) {
        const rows = make({ industry, size, seed });
        const at = (list: string, key: string) =>
          new Map(rows[list]!.map((row) => [row[key], row]));
        const deals = at("opportunities", "id");
        const stages = at("salesStages", "code");
        // An order sent in part is on the way in every world.
        expect(rows.salesOrders!.some((row) => row.status === "partial")).toBe(
          true,
        );
        // No one asks the same of the same item twice in two months.
        const asked = new Map<string, number>();
        const again = rows.inquiries!.filter((row) => {
          const key = `${row.customer} ${row.title}`;
          const day = Date.parse(`${row.openedAt}Z`);
          const last = asked.get(key);
          asked.set(key, day);
          return last !== undefined && day - last < 60 * 86_400_000;
        });
        expect([size, seed, again]).toEqual([size, seed, []]);
        // A quote is sent from the proposal on.
        expect(
          rows.activities!.filter(
            (row) =>
              row.result === "견적서 보냄" &&
              (stages.get(deals.get(row.opportunity)!.stage)!.order as number) <
                3,
          ),
        ).toEqual([]);
      }
  });

  it("every choice in use, and about as many rows as the design says", () => {
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("opportunities", "status"),
        seen("opportunities", "stage"),
        seen("activities", "kind"),
        seen("inquiries", "kind"),
        seen("inquiries", "status"),
        seen("inquiries", "priority"),
      ]).toEqual([3, 6, 4, 3, 3, 3]);
      // (A cancelled one: not in every world.)
      expect(seen("salesOrders", "status")).toBeGreaterThanOrEqual(4);
      for (const [table, about] of [
        ["opportunities", 160],
        ["activities", 420],
        ["salesOrders", 85],
        ["salesLines", 165],
        ["inquiries", 120],
        ["monthlySales", 215],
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
  expect(salesFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...SALES.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const deal = (rows: SampleRows, status: string) =>
    first(rows, "opportunities", (row) => row.status === status);
  const order = (rows: SampleRows, status: string) =>
    first(rows, "salesOrders", (row) => row.status === status);
  const fromDeal = (rows: SampleRows) =>
    first(rows, "salesOrders", (row) => row.opportunity);
  const lineOf = (rows: SampleRows, of: SampleRow) =>
    first(rows, "salesLines", (row) => row.order === of.id);
  const closed = (rows: SampleRows) =>
    first(rows, "inquiries", (row) => row.status === "done");
  const supplier = (rows: SampleRows) =>
    first(rows, "partners", (row) => row.kind === "supplier").code;
  const retired = (rows: SampleRows) =>
    first(rows, "people", (row) => row.status === "retired").id;
  const other = (rows: SampleRows, table: string, key: string, not: unknown) =>
    first(rows, table, (row) => row[key] !== not)[key];
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    ["C1 customer", (r) => (r.opportunities![0]!.customer = supplier(r))],
    ["C1 customer", (r) => (r.salesOrders![0]!.customer = supplier(r))],
    ["C1 customer", (r) => (r.inquiries![0]!.customer = supplier(r))],
    [
      "C1 contact",
      (r) => {
        const row = r.opportunities![0]!;
        row.contact = first(
          r,
          "partnerContacts",
          (one) => one.partner !== row.customer,
        ).id;
      },
    ],
    ["C1 owner", (r) => (r.opportunities![0]!.owner = retired(r))],
    ["C1 owner", (r) => (r.salesOrders![0]!.owner = retired(r))],
    ["C1 owner", (r) => (r.inquiries![0]!.owner = retired(r))],
    ["C1 known", (r) => (r.salesOrders![0]!.start = "1999-01-01")],
    ["C2 reason", (r) => delete deal(r, "lost").lostReason],
    ["C2 dates", (r) => (deal(r, "open").createdOn = "2027-01-02")],
    ["C2 quote", (r) => (deal(r, "open").quote = 0)],
    ["C2 probability", (r) => (deal(r, "lost").probability = 10)],
    ["C2 probability", (r) => (deal(r, "open").probability = 100)],
    ["C2 whose", (r) => (r.activities![0]!.owner = retired(r))],
    ["C2 while open", (r) => (r.activities![0]!.start = "2020-01-01T09:00")],
    ["C2 time", (r) => (r.activities![0]!.end = r.activities![0]!.start)],
    ["C2 result", (r) => delete r.activities![0]!.result],
    [
      "C2 one at a time",
      (r) => r.activities!.push({ ...r.activities![0]!, id: "X" }),
    ],
    ["C3 closed", (r) => (deal(r, "lost").closeOn = "2027-01-02")],
    [
      "C3 a few late",
      (r) => {
        for (const row of r.opportunities!)
          if (row.status === "open") row.closeOn = "2027-02-01";
      },
    ],
    ["C4 reached", (r) => add(r.salesStages![2]!, "reached")],
    ["C4 fewer", (r) => add(r.salesStages![5]!, "reached", 100)],
    ["C5 won", (r) => (fromDeal(r).start = "2026-12-30")],
    [
      "C5 near the quote",
      (r) => {
        const { opportunity } = fromDeal(r);
        add(
          first(r, "opportunities", (row) => row.id === opportunity),
          "quote",
          1e9,
        );
      },
    ],
    [
      "C5 once",
      (r) => {
        const { opportunity } = fromDeal(r);
        first(
          r,
          "salesOrders",
          (row) => row.opportunity !== opportunity,
        ).opportunity = opportunity;
      },
    ],
    ["C5 ordered", (r) => delete fromDeal(r).opportunity],
    ["C6 dates", (r) => (r.salesOrders![0]!.end = r.salesOrders![0]!.start)],
    ["C6 state", (r) => (order(r, "done").status = "partial")],
    ["C6 state", (r) => (order(r, "confirmed").status = "done")],
    [
      "C6 items once",
      (r) => r.salesLines!.push({ ...r.salesLines![0]!, id: "X" }),
    ],
    ["C6 unit and price", (r) => (r.salesLines![0]!.unit = "m")],
    ["C6 shipped", (r) => delete lineOf(r, order(r, "done")).shippedOn],
    [
      "C6 shipped after",
      (r) => (lineOf(r, order(r, "done")).shippedOn = "2020-01-01"),
    ],
    ["C7 amount", (r) => add(r.salesOrders![0]!, "amount")],
    [
      "C7 region",
      (r) => {
        const row = r.salesOrders![0]!;
        row.region = other(r, "salesOrders", "region", row.region);
      },
    ],
    ["C7 ordered", (r) => add(r.monthlySales![0]!, "ordered")],
    ["C7 shipped", (r) => add(r.monthlySales![0]!, "shipped")],
    ["C7 new deals", (r) => add(r.monthlySales![0]!, "newDeals")],
    ["C7 target", (r) => (r.monthlySales![0]!.target = 0)],
    [
      "C7 everyone",
      (r) => {
        const { owner } = first(r, "monthlySales", (row) => row.ordered);
        r.monthlySales = r.monthlySales!.filter((row) => row.owner !== owner);
      },
    ],
    ["C8 item", (r) => (r.inquiries![0]!.item = "X")],
    ["C8 closed", (r) => delete closed(r).closedAt],
    ["C8 by now", (r) => (closed(r).closedAt = "2027-01-02T10:00")],
    ["C8 hours", (r) => add(closed(r), "hours")],
    [
      "C8 had arrived",
      (r) => {
        const row = first(
          r,
          "inquiries",
          (one) => one.kind !== "ask" && one.status === "done",
        );
        for (const line of r.salesLines!)
          if (line.item === row.item) line.shippedOn = "2026-12-31";
      },
    ],
    [
      "C8 damaged is soon",
      (r) => {
        const row = first(
          r,
          "inquiries",
          (one) => one.kind !== "ask" && one.status === "done",
        );
        row.title = "도착 때 파손";
        for (const line of r.salesLines!)
          if (line.item === row.item) line.shippedOn = "2025-06-01";
      },
    ],
    [
      "C7 was here",
      (r) => {
        const { owner } = r.monthlySales![0]!;
        first(r, "people", (row) => row.id === owner).hiredOn = "2026-12-01";
      },
    ],
    [
      "C8 some over",
      (r) => {
        for (const row of r.inquiries!) row.target = 1e6;
      },
    ],
    [
      "C9 shipped is issued",
      (r) =>
        (first(
          r,
          "stockDocs",
          (row) => row.kind === "out" && row.partner && row.status === "done",
        ).status = "cancelled"),
    ],
    [
      "C9 to go is ordered",
      (r) => {
        for (const row of r.salesOrders!) row.status = "cancelled";
      },
    ],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(salesFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      salesFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
