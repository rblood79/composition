import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SALES } from "../sales";
import { SAMPLE_INDUSTRIES } from "../types";
import { sampleModelsOf } from "../models";
import { FINANCE } from "../finance";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { financeFacts } from "./support/financeFacts";

/** ADR-355 G4 — finance and management, counted again from the rows (breakdown §4.8). */
const REF = "2026-12-31";
/** With every other model beside them: R7 is of them together. */
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const world = createSampleWorld({
    industry: "defense",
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

describe.each(SAMPLE_INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "R1 ~ R7 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(financeFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(FINANCE.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, financeFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          financeFacts(make({ industry, size, refDate }), refDate).slice(0, 8),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts and prices only, and leaves no Korean in English", () => {
    const own = (locale: "ko" | "en") => {
      const rows = make({ industry, locale, size: "medium" });
      return Object.keys(FINANCE.tables).map((name) => rows[name]!);
    };
    const bare = (locale: "ko" | "en") =>
      own(locale).map((rows) =>
        rows.map((row) => ({
          ...row,
          name: undefined,
          memo: undefined,
          amount: undefined,
          revenue: undefined,
          target: undefined,
          cost: undefined,
        })),
      );
    expect(bare("en")).toEqual(bare("ko"));
    expect(JSON.stringify(own("en"))).not.toMatch(/[가-힣]/);
  });

  it("every choice in use, and about as many rows as the design says", () => {
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("budgets", "account"),
        seen("projects", "status"),
        seen("projectMembers", "role"),
      ]).toEqual([7, 4, 2]);
      expect(seen("payments", "method")).toBe(
        SALES.industries.includes(industry) ? 3 : 2,
      );
      // A month with a repair step done, or a transport confirmed, has cost something: the last and
      // the first are no emptier than what happened in them.
      const spent = (account: string, month: string) =>
        rows.expenses!.some(
          (row) =>
            String(row.date).startsWith(month) &&
            rows.budgets!.find((budget) => budget.id === row.budget)!
              .account === account,
        );
      const isIn = (value: unknown, month: string) =>
        String(value ?? "").startsWith(month);
      expect(spent("maintenance", "2026-12")).toBe(
        rows.workOrders!.some(
          (row) =>
            row.parent && row.status === "done" && isIn(row.end, "2026-12"),
        ),
      );
      expect(
        spent("transport", "2026-01") || spent("transport", "2026-02"),
      ).toBe(
        rows.shipments!.some(
          (row) => row.carrier && isIn(row.receivedAt, "2026-01"),
        ) || spent("transport", "2026-02"),
      );
      for (const [table, least, most] of [
        ["budgets", 28, 42],
        ["expenses", 480, 480],
        ["invoices", 70, 230],
        ["payments", 70, 240],
        ["contracts", 36, 42],
        ["projects", 24, 24],
        ["projectMembers", 80, 130],
        ["monthlyFinance", 84, 84],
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

it("worlds that could not be made, or had a project led from elsewhere", () => {
  for (const [industry, seed, refDate] of [
    ["manufacturing", 695232985, "2026-04-28"],
    ["defense", 982141538, "2028-03-22"],
    ["defense", 930466558, "2028-01-27"],
  ] as const)
    expect([
      seed,
      financeFacts(make({ industry, seed, refDate }), refDate),
    ]).toEqual([seed, []]);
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
  expect(financeFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...FINANCE.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const retired = (rows: SampleRows) =>
    first(rows, "people", (row) => row.status === "retired").id;
  const of = (rows: SampleRows, kind: string) =>
    first(rows, "partners", (row) => row.kind === kind).code;
  const team = (rows: SampleRows) =>
    first(rows, "orgs", (row) => String(row.code).split("-").length === 3).code;
  const sold = (rows: SampleRows) =>
    first(rows, "invoices", (row) => row.direction === "sales");
  const whole = (rows: SampleRows, status?: string) =>
    first(
      rows,
      "projects",
      (row) => !row.parent && (!status || row.status === status),
    );
  const phase = (rows: SampleRows, status: string) =>
    first(rows, "projects", (row) => row.parent && row.status === status);
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    ["R1 department", (r) => (r.budgets![0]!.org = team(r))],
    ["R1 amounts", (r) => (r.budgets![0]!.amount = 0)],
    ["R1 year", (r) => ((r.budgets![0]!.year as number) += 1)],
    [
      "R3 contract covers",
      (r) => {
        for (const row of r.contracts!) row.amount = 1;
      },
    ],
    ["R1 span", (r) => (r.budgets![0]!.end = r.budgets![0]!.start)],
    [
      "R1 past and below",
      (r) => {
        for (const row of r.budgets!) row.amount = 1e15;
      },
    ],
    [
      "R1 one of a kind",
      (r) => r.budgets!.push({ ...r.budgets![0]!, id: "X" }),
    ],
    ["R1 unit", (r) => (r.expenses![0]!.org = team(r))],
    ["R1 amount", (r) => (r.expenses![0]!.amount = 0)],
    ["R1 in time", (r) => (r.expenses![0]!.date = "2020-01-01")],
    ["R2 within", (r) => add(r.payments![0]!, "amount", 1e12)],
    [
      "R2 state",
      (r) =>
        (first(r, "invoices", (row) => row.status === "overdue").status =
          "issued"),
    ],
    ["R2 dates", (r) => (r.invoices![0]!.dueOn = r.invoices![0]!.issuedOn)],
    [
      "R2 some overdue",
      (r) => {
        for (const row of r.invoices!) row.status = "done";
      },
    ],
    ["R2 same partner", (r) => (r.payments![0]!.partner = "X")],
    ["R2 paid after", (r) => (r.payments![0]!.date = "2020-01-01")],
    ["R3 partner", (r) => (sold(r).partner = of(r, "supplier"))],
    ["R3 department", (r) => (r.invoices![0]!.org = team(r))],
    [
      "R3 known",
      (r) => {
        for (const row of r.partners!) row.firstDealOn = "2026-12-31";
      },
    ],
    ["R3 contract", (r) => (r.contracts![0]!.kind = "X")],
    ["R3 contract state", (r) => (r.contracts![0]!.status = "review")],
    [
      "R3 contract known",
      (r) => {
        for (const row of r.partners!) row.firstDealOn = "2026-12-31";
      },
    ],
    ["R3 contract owner", (r) => (r.contracts![0]!.owner = retired(r))],
    [
      "R3 one contract at a time",
      (r) => r.contracts!.push({ ...r.contracts![0]!, id: "X" }),
    ],
    [
      "R4 owner's unit",
      (r) => {
        const row = whole(r, "active");
        row.owner = first(
          r,
          "people",
          (one) =>
            one.status === "active" &&
            one.org !== "U-000" &&
            !String(one.org).startsWith(String(row.org)),
        ).id;
      },
    ],
    [
      "R4 not late yet",
      (r) => (whole(r, "planned").baselineEnd = "2026-01-01"),
    ],
    [
      "R2 method",
      (r) =>
        (first(r, "payments", (row) => (row.amount as number) > 1e7).method =
          "card"),
    ],
    [
      "R3 contract family",
      (r) =>
        (r.contracts![0]!.owner = first(
          r,
          "people",
          (row) => row.jobFamily === "production" && row.status === "active",
        ).id),
    ],
    [
      "R6 target",
      (r) => {
        for (const row of r.monthlyFinance!) row.target = 0;
      },
    ],
    ["R4 owner", (r) => (whole(r).owner = retired(r))],
    ["R4 state", (r) => (phase(r, "done").progress = 90)],
    ["R4 delayed", (r) => (phase(r, "delayed").status = "active")],
    [
      "R4 in turn",
      (r) => {
        const row = first(
          r,
          "projects",
          (one) => (one.predecessors as unknown[]).length,
        );
        row.start = "2020-01-01";
      },
    ],
    ["R4 parent", (r) => (phase(r, "done").parent = "X")],
    ["R4 covers", (r) => (whole(r).start = "2026-12-30")],
    ["R4 progress", (r) => add(whole(r, "delayed"), "progress", 3)],
    [
      "R4 budget",
      (r) => {
        const row = whole(r);
        row.budget = first(r, "budgets", (one) => one.org !== row.org).id;
      },
    ],
    [
      "R4 some delayed",
      (r) => {
        for (const row of r.projects!) row.status = "active";
      },
    ],
    ["R5 within", (r) => (r.projectMembers![0]!.end = "2030-01-01")],
    ["R5 in post", (r) => (r.projectMembers![0]!.person = retired(r))],
    [
      "R5 lead",
      (r) =>
        (first(r, "projectMembers", (row) => row.role === "member").role =
          "lead"),
    ],
    ["R5 load", (r) => (r.projectMembers![0]!.share = 101)],
    [
      "R5 once",
      (r) => r.projectMembers!.push({ ...r.projectMembers![0]!, id: "X" }),
    ],
    ["R6 cost", (r) => add(r.monthlyFinance![0]!, "cost")],
    [
      "R6 revenue",
      (r) =>
        add(
          first(r, "monthlyFinance", (row) => row.revenue !== undefined),
          "revenue",
        ),
    ],
    [
      "R6 everyone",
      (r) =>
        r.monthlyFinance!.splice(
          r.monthlyFinance!.findIndex((row) => row.cost),
          1,
        ),
    ],
    [
      "R7 bought is spent",
      (r) => {
        r.expenses = r.expenses!.filter((row) => !row.partner);
      },
    ],
    [
      "R7 received is invoiced",
      (r) => {
        r.invoices = r.invoices!.filter((row) => row.direction === "sales");
      },
    ],
    [
      "R7 received is invoiced only",
      (r) =>
        (first(r, "purchaseOrders", (row) => row.status === "done").status =
          "partial"),
    ],
    [
      "R7 shipped is invoiced",
      (r) => {
        r.invoices = r.invoices!.filter((row) => row.direction !== "sales");
      },
    ],
    [
      "R7 carried is invoiced",
      (r) => {
        for (const row of r.shipments!) if (row.fee) add(row, "fee");
      },
    ],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make({ industry: "manufacturing", size: "medium" });
    expect(financeFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      financeFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
