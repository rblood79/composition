import { describe, expect, it } from "vitest";
import type { DataOp } from "@composition/shared";
import { buildSampleChange } from "../build";
import { SAMPLE_INDUSTRIES } from "../types";
import { SAMPLE_LINKS } from "../links";
import { sampleModelsOf } from "../models";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { linkFacts } from "./support/linkFacts";

/** ADR-355 G4 — the references between two models' documents, counted again from the rows (§5). */
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const input = {
    industry: "manufacturing",
    size: "medium",
    seed: 1,
    refDate: "2026-12-31",
    locale: "ko",
    ...overrides,
  } as const;
  const { ops, tables } = buildSampleChange(
    input,
    sampleModelsOf(input.industry),
    { newId: () => "0123456789abcdef" },
  );
  const rows = new Map(
    (ops as Extract<DataOp, { op: "create_collection" }>[]).map((op) => [
      op.id,
      op.rows,
    ]),
  );
  return structuredClone(
    Object.fromEntries(
      Object.entries(tables).map(([name, { collectionId }]) => [
        name,
        rows.get(collectionId) as SampleRow[],
      ]),
    ),
  );
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

describe.each(SAMPLE_INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "K1 ~ K9 hold, and the same in both languages (%s, seed %i)",
    (size, seed) => {
      const [ko, en] = (["ko", "en"] as const).map((locale) =>
        make({ industry, size, seed, locale }),
      ) as [SampleRows, SampleRows];
      expect(linkFacts(ko).slice(0, 5)).toEqual([]);
      expect(linkFacts(en).slice(0, 5)).toEqual([]);
      for (const { table, key } of SAMPLE_LINKS)
        expect(en[table]?.map((row) => row[key])).toEqual(
          ko[table]?.map((row) => row[key]),
        );
    },
    60_000,
  );

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          linkFacts(make({ industry, size, refDate })).slice(0, 5),
        ).toEqual([]);
    },
  );

  it("each of them is there in some of these worlds", () => {
    const worlds = SEEDS.map((seed) => make({ industry, seed }));
    for (const { table, key, target } of SAMPLE_LINKS)
      if (worlds[0]![table] && worlds[0]![target])
        expect([
          table,
          key,
          worlds.some((rows) => rows[table]!.some((row) => row[key])),
        ]).toEqual([table, key, true]);
  });
});

describe("ADR-355 G4 — the facts can fail", () => {
  /** A row with a source, and that source. */
  const pair = (rows: SampleRows, table: string, key: string) => {
    const { target } = SAMPLE_LINKS.find(
      (link) => link.table === table && link.key === key,
    )!;
    const row = rows[table]!.find((one) => one[key])!;
    return [row, rows[target]!.find((one) => one.id === row[key])!] as const;
  };
  const change =
    (table: string, key: string, side: 0 | 1, values: SampleRow) =>
    (rows: SampleRows) =>
      Object.assign(pair(rows, table, key)[side], values);
  const without = (table: string, key: string) => (rows: SampleRows) => {
    for (const row of rows[table]!) delete row[key];
  };
  const BREAKS: readonly [string, (rows: SampleRows) => unknown][] = [
    [
      "K0 invoices.salesOrder there",
      change("invoices", "salesOrder", 0, { salesOrder: "X" }),
    ],
    [
      "K0 invoices.salesOrder only with both",
      (rows) => delete rows.salesOrders,
    ],
    [
      "K1 a purchase",
      change("purchaseOrders", "request", 1, { kind: "issue" }),
    ],
    [
      "K1 agreed before",
      change("purchaseOrders", "request", 1, { status: "rejected" }),
    ],
    ["K1 same lines", change("purchaseOrders", "request", 1, { place: "X" })],
    ["K2 an issue", change("stockDocs", "request", 1, { kind: "buy" })],
    [
      "K2 agreed before",
      change("stockDocs", "request", 0, { registeredAt: "2020-01-01T09:00" }),
    ],
    [
      "K2 same lines",
      (rows) => {
        const [doc] = pair(rows, "stockDocs", "request");
        rows.stockLines = rows.stockLines!.filter((row) => row.doc !== doc.id);
      },
    ],
    ["K3 a repair", change("workOrders", "request", 1, { kind: "buy" })],
    [
      "K3 agreed before",
      change("workOrders", "request", 0, { registeredAt: "2020-01-01T09:00" }),
    ],
    ["K3 same asset", change("workOrders", "request", 0, { asset: "X" })],
    ["K3 one of each", without("purchaseOrders", "request")],
    [
      "K4 same customer",
      change("stockDocs", "salesOrder", 1, { customer: "X" }),
    ],
    [
      "K4 same lines",
      (rows) => {
        for (const row of rows.salesLines!) row.shippedOn = "2020-01-01";
      },
    ],
    ["K4 each issue sold", without("stockDocs", "salesOrder")],
    ["K5 in time", change("stockDocs", "workOrder", 1, { end: "2020-01-01" })],
    [
      "K5 written after",
      change("stockDocs", "workOrder", 1, { registeredAt: "2099-01-01T09:00" }),
    ],
    [
      "K5 same site",
      (rows) => {
        const [doc, work] = pair(rows, "stockDocs", "workOrder");
        work.place = String(doc.from).startsWith("L-1") ? "L-2" : "L-1";
      },
    ],
    [
      "K5 fits",
      (rows) => {
        const [doc, work] = pair(rows, "stockDocs", "workOrder");
        const model = (asset: SampleRow) =>
          rows.items!.find((row) => row.code === asset.item)!.model;
        const own = rows.assets!.find((row) => row.code === work.asset)!;
        const other = rows.assets!.find((row) => model(row) !== model(own))!;
        rows.stockLines!.find((row) => row.doc === doc.id)!.item = other.item;
      },
    ],
    [
      "K6 made before",
      change("stockDocs", "jobOrder", 1, { status: "active" }),
    ],
    [
      "K6 same item",
      (rows) => {
        for (const row of rows.productionPlans!) row.product = "X";
      },
    ],
    [
      "K7 same receipt",
      change("receiptChecks", "stockDoc", 0, { date: "2020-01-01" }),
    ],
    ["K7 accepted", change("receiptChecks", "stockDoc", 0, { accepted: 0 })],
    ["K7 each receipt checked", without("receiptChecks", "stockDoc")],
    ["K8 same sale", change("invoices", "salesOrder", 0, { amount: 1 })],
    ["K8 same purchase", change("invoices", "purchaseOrder", 0, { amount: 1 })],
    ["K8 each sale", without("invoices", "salesOrder")],
    ["K8 each purchase", without("invoices", "purchaseOrder")],
    ["K9 was won", change("contracts", "opportunity", 1, { status: "lost" })],
    [
      "K9 one contract",
      (rows) => {
        const [contract] = pair(rows, "contracts", "opportunity");
        rows.contracts!.push({ ...contract, id: "X" });
      },
    ],
  ];
  it.each([
    ["K10 on a run", "driver"],
    ["K10 on a run", "departAt"],
    ["K10 on a run", "kind"],
    ["K10 back by the end", "end"],
    ["K10 from its site", "from"],
  ] as const)("%s (%s)", (fact, key) => {
    const rows = make({ industry: "logistics", size: "medium" });
    expect(linkFacts(rows)).toEqual([]);
    const row = rows.shipments!.find((one) => one.vehicle)!;
    if (key === "from")
      row.from = String(row.from).startsWith("L-1") ? "L-2" : "L-1";
    else if (key === "kind" || key === "end") {
      const run = rows.opSchedules!.find(
        (one) =>
          one.asset === row.vehicle &&
          String(one.start) <= String(row.departAt) &&
          String(row.arriveAt) <= String(one.end),
      )!;
      run[key] = key === "kind" ? "check" : row.arriveAt;
    } else row[key] = key === "driver" ? "X" : "2020-01-01T09:00";
    expect(linkFacts(rows).some((line) => line.startsWith(`${fact} `))).toBe(
      true,
    );
  });

  it.each(BREAKS)("%s", (fact, breakIt) => {
    // (A world that has each of them.)
    const rows = SEEDS.map((seed) => make({ seed })).find((world) =>
      SAMPLE_LINKS.every(({ table, key }) =>
        world[table]!.some((row) => row[key]),
      ),
    )!;
    expect(linkFacts(rows)).toEqual([]);
    breakIt(rows);
    expect(linkFacts(rows).some((line) => line.startsWith(`${fact} `))).toBe(
      true,
    );
  });
});
