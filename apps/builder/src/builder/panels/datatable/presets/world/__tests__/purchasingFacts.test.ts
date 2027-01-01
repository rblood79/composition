import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_INDUSTRIES } from "../types";
import { INVENTORY } from "../inventory";
import { PURCHASING } from "../purchasing";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { purchasingFacts } from "./support/purchasingFacts";

/** ADR-355 G4 — purchasing and materials, counted again from the rows (breakdown §4.4). */
const REF = "2026-12-31";
/** With the inventory's rows beside them: P6 and P7 are of the two together. */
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
    ...INVENTORY.rows(world),
    ...PURCHASING.rows(world),
  });
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

describe.each(SAMPLE_INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "P1 ~ P7 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(purchasingFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(PURCHASING.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, purchasingFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          purchasingFacts(make({ industry, size, refDate }), refDate).slice(
            0,
            8,
          ),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the prices only", () => {
    const own = (locale: "ko" | "en") => {
      const rows = make({ industry, locale, size: "medium" });
      return Object.keys(PURCHASING.tables).map((name) =>
        rows[name]!.map((row) => ({
          ...row,
          price: undefined,
          ordered: undefined,
        })),
      );
    };
    expect(own("en")).toEqual(own("ko"));
  });

  it("an airframe is not bought like a supply, and a scored supplier was known all year", () => {
    for (const size of ["small", "medium", "large"] as const)
      for (const seed of SEEDS) {
        const rows = make({ industry, size, seed });
        const kept = new Set(rows.stockLines!.map((row) => row.item));
        expect(
          rows.purchaseLines!.filter(
            (row) => !kept.has(row.item) && (row.price as number) > 100_000_000,
          ),
        ).toEqual([]);
        const scores = rows.supplierScores!;
        const [first] = scores;
        expect(
          scores.filter(
            (row) =>
              String(
                rows.partners!.find((item) => item.code === row.supplier)!
                  .firstDealOn,
              ).slice(0, 7) > String(first!.month),
          ),
        ).toEqual([]);
      }
  });

  it("every state in use, and about as many rows as the design says", () => {
    // (Who sells what it buys receives more.)
    const most = ["enterprise", "logistics"].includes(industry) ? 1.5 : 1.3;
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("purchaseOrders", "status"),
        seen("receiptChecks", "result"),
      ]).toEqual([6, 3]);
      // (「None」 is one of them: a check that passed has no reason.)
      expect(seen("receiptChecks", "reason")).toBeGreaterThanOrEqual(4);
      for (const [table, about] of [
        ["demandPlans", 240],
        ["purchaseOrders", 120],
        ["purchaseLines", 285],
        ["receiptChecks", 250],
        ["supplierScores", 60],
      ] as const) {
        const count = rows[table]!.length;
        expect([
          table,
          count,
          count >= about * 0.7 && count <= about * most,
        ]).toEqual([table, count, true]);
      }
      // (A supplier is not due something every month, but a table of blanks says nothing.)
      const scores = rows.supplierScores!;
      expect(
        scores.filter((row) => row.onTime !== undefined).length,
      ).toBeGreaterThan(scores.length * 0.4);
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
  expect(purchasingFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...PURCHASING.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const order = (rows: SampleRows, status: string) =>
    first(rows, "purchaseOrders", (row) => row.status === status);
  const drop = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown,
  ) => (rows[table] = rows[table]!.filter((row) => !test(row)));
  const isReceipt = (row: SampleRow) =>
    row.kind === "in" && row.partner && row.status === "done";
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    [
      "P1 supplier",
      (r) =>
        (first(
          r,
          "partners",
          (p) => p.code === r.purchaseOrders![0]!.supplier,
        ).kind = "carrier"),
    ],
    [
      "P1 known",
      (r) =>
        (first(
          r,
          "partners",
          (p) => p.code === r.purchaseOrders![0]!.supplier,
        ).firstDealOn = "2026-12-30"),
    ],
    [
      "P1 owner",
      (r) =>
        (r.purchaseOrders![0]!.owner = first(
          r,
          "people",
          (p) => p.status === "retired",
        ).id),
    ],
    [
      "P1 place",
      (r) =>
        (r.purchaseOrders![0]!.place = first(
          r,
          "locations",
          (p) => p.kind === "site",
        ).code),
    ],
    [
      "P1 due",
      (r) => (r.purchaseOrders![0]!.end = r.purchaseOrders![0]!.start),
    ],
    [
      "P1 written",
      (r) => (r.purchaseOrders![0]!.registeredAt = "2026-12-30T09:00"),
    ],
    [
      "P1 written by now",
      (r) => (order(r, "draft").registeredAt = "2027-01-01T09:00"),
    ],
    ["P1 placed", (r) => (order(r, "draft").start = "2026-12-30")],
    [
      "P1 lines",
      (r) =>
        drop(r, "purchaseLines", (line) => line.order === order(r, "draft").id),
    ],
    [
      "P1 line supplier",
      (r) =>
        (r.purchaseLines![0]!.supplier = first(
          r,
          "partners",
          (p) => p.code !== r.purchaseLines![0]!.supplier,
        ).code),
    ],
    ["P1 unit and price", (r) => add(r.purchaseLines![0]!, "price")],
    ["P1 quantity", (r) => (r.purchaseLines!.at(-1)!.quantity = 0)],
    [
      "P2 within the order",
      (r) =>
        add(
          first(
            r,
            "purchaseLines",
            (line) => line.id === r.receiptChecks![0]!.line,
          ),
          "quantity",
          -1,
        ),
    ],
    ["P2 sum", (r) => add(r.receiptChecks![0]!, "rejected")],
    ["P2 unit", (r) => (r.receiptChecks![0]!.unit = "m")],
    [
      "P2 checker",
      (r) =>
        (r.receiptChecks![0]!.checker = first(
          r,
          "people",
          (p) => p.status === "retired",
        ).id),
    ],
    [
      "P2 two people",
      (r) => {
        const check = r.receiptChecks![0]!;
        const line = first(r, "purchaseLines", (row) => row.id === check.line);
        check.checker = first(
          r,
          "purchaseOrders",
          (row) => row.id === line.order,
        ).owner;
      },
    ],
    ["P2 date", (r) => (r.receiptChecks![0]!.date = "2027-01-01")],
    ["P3 state", (r) => (order(r, "done").status = "partial")],
    ["P3 state", (r) => (order(r, "partial").status = "ordered")],
    ["P3 state", (r) => (order(r, "ordered").status = "done")],
    [
      "P4 result",
      (r) =>
        (first(r, "receiptChecks", (c) => c.result === "pass").result =
          "partial"),
    ],
    [
      "P4 reason",
      (r) => delete first(r, "receiptChecks", (c) => c.reason).reason,
    ],
    [
      "P4 size",
      (r) => {
        const check = first(r, "receiptChecks", (c) => c.unit !== "EA");
        check.reason = "size";
      },
    ],
    [
      "P4 some fail",
      (r) => drop(r, "receiptChecks", (c) => c.result === "fail"),
    ],
    [
      "P5 on time",
      (r) =>
        add(
          first(r, "supplierScores", (s) => s.onTime !== undefined),
          "onTime",
        ),
    ],
    [
      "P5 pass rate",
      (r) =>
        (first(r, "supplierScores", (s) => s.passRate === undefined).passRate =
          0),
    ],
    ["P5 ordered", (r) => add(r.supplierScores![0]!, "ordered")],
    ["P5 months", (r) => r.supplierScores!.splice(3, 1)],
    ["P6 unit", (r) => (r.demandPlans![0]!.unit = "m")],
    ["P6 expected", (r) => (r.demandPlans![0]!.expected = -1)],
    ["P6 planned", (r) => add(r.demandPlans![0]!, "planned")],
    [
      "P6 low is on order",
      (r) => {
        for (const row of r.purchaseOrders!)
          if (row.status !== "done") row.status = "cancelled";
      },
    ],
    [
      "P7 receipt is checked",
      (r) => {
        const doc = first(r, "stockDocs", isReceipt);
        add(
          first(r, "stockLines", (line) => line.doc === doc.id),
          "quantity",
        );
      },
    ],
    [
      "P7 check is received",
      (r) => (first(r, "stockDocs", isReceipt).status = "cancelled"),
    ],
    [
      "P7 as many",
      (r) => {
        const doc = first(r, "stockDocs", isReceipt);
        const line = first(r, "stockLines", (row) => row.doc === doc.id);
        r.stockLines!.push({ ...line, id: "X" });
      },
    ],
    [
      "P7 to come is on order",
      (r) => {
        for (const row of r.purchaseOrders!)
          if (row.status !== "done") row.status = "cancelled";
      },
    ],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(purchasingFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      purchasingFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
