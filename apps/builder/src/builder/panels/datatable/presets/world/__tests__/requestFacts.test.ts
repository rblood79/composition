import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_READY_INDUSTRIES } from "../industries";
import { sampleModelsOf } from "../models";
import { REQUESTS } from "../requests";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { requestFacts } from "./support/requestFacts";

/** ADR-355 G4 — requests and approvals, counted again from the rows (breakdown §4.7). */
const REF = "2026-12-31";
/** With every other model beside them: Q3, Q5 and Q7 are of them together. */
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

describe.each(SAMPLE_READY_INDUSTRIES)("ADR-355 G4 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "Q1 ~ Q7 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        expect(requestFacts(rows, REF).slice(0, 8)).toEqual([]);
        for (const name of Object.keys(REQUESTS.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([seed, requestFacts(make({ industry, seed }), REF)]).toEqual([
        seed,
        [],
      ]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          requestFacts(make({ industry, size, refDate }), refDate).slice(0, 8),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts and prices only, and leaves no Korean in English", () => {
    const own = (locale: "ko" | "en") => {
      const rows = make({ industry, locale, size: "medium" });
      return Object.keys(REQUESTS.tables).map((name) => rows[name]!);
    };
    const bare = (locale: "ko" | "en") =>
      own(locale).map((rows) =>
        rows.map((row) => ({
          ...row,
          title: undefined,
          reason: undefined,
          comment: undefined,
          price: undefined,
        })),
      );
    expect(bare("en")).toEqual(bare("ko"));
    expect(JSON.stringify(own("en"))).not.toMatch(/[가-힣]/);
  });

  it("every type and decision in use, and about as many rows as the design says", () => {
    for (const seed of SEEDS) {
      const rows = make({ industry, size: "medium", seed });
      const seen = (table: string, field: string) =>
        new Set(rows[table]!.map((row) => row[field])).size;
      expect([
        seen("requests", "kind"),
        seen("requests", "priority"),
        seen("approvals", "decision"),
      ]).toEqual([3, 3, 3]);
      for (const [table, about] of [
        ["requests", 140],
        ["requestLines", 240],
        ["approvals", 230],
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
  expect(requestFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...REQUESTS.dependsOn!].sort());
});

describe("ADR-355 G4 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const request = (rows: SampleRows, status: string, kind?: string) =>
    first(
      rows,
      "requests",
      (row) => row.status === status && (!kind || row.kind === kind),
    );
  const stepOf = (rows: SampleRows, of: SampleRow, decision?: string) =>
    first(
      rows,
      "approvals",
      (row) =>
        row.request === of.id && (!decision || row.decision === decision),
    );
  const lineOf = (rows: SampleRows, of: SampleRow) =>
    first(rows, "requestLines", (row) => row.request === of.id);
  const retired = (rows: SampleRows) =>
    first(rows, "people", (row) => row.status === "retired").id;
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    [
      "Q1 lines",
      (r) => {
        const { id } = request(r, "done", "buy");
        r.requestLines = r.requestLines!.filter((row) => row.request !== id);
      },
    ],
    [
      "Q1 items once",
      (r) => r.requestLines!.push({ ...r.requestLines![0]!, id: "X" }),
    ],
    ["Q1 asset", (r) => delete request(r, "active", "repair").asset],
    [
      "Q1 place",
      (r) =>
        (r.requests![0]!.place = first(
          r,
          "locations",
          (row) => row.kind === "site",
        ).code),
    ],
    ["Q1 unit and price", (r) => add(r.requestLines![0]!, "price")],
    ["Q1 quantity", (r) => (r.requestLines![0]!.quantity = 0)],
    ["Q2 order", (r) => add(r.approvals![0]!, "order")],
    ["Q2 state", (r) => (request(r, "sent").status = "approved")],
    ["Q2 state", (r) => (request(r, "review").status = "sent")],
    ["Q2 state", (r) => (request(r, "rejected").status = "done")],
    [
      "Q2 progress",
      (r) => (stepOf(r, request(r, "sent")).progress = "completed"),
    ],
    [
      "Q2 comment",
      (r) => delete stepOf(r, request(r, "rejected"), "rejected").comment,
    ],
    [
      "Q3 someone else",
      (r) => {
        const row = request(r, "done");
        row.requester = stepOf(r, row).approver;
      },
    ],
    [
      "Q3 above",
      (r) => {
        const row = request(r, "sent");
        stepOf(r, row).approver = first(
          r,
          "people",
          (one) =>
            one.org !== "U-000" && !String(row.org).startsWith(String(one.org)),
        ).id;
      },
    ],
    [
      "Q3 grade",
      (r) => {
        const { approver } = stepOf(r, request(r, "sent"));
        first(r, "people", (row) => row.id === approver).grade = "g0";
      },
    ],
    [
      "Q3 in post",
      (r) => (stepOf(r, request(r, "done")).approver = retired(r)),
    ],
    [
      "Q3 there then",
      (r) => {
        const { approver } = stepOf(r, request(r, "done"));
        first(
          r,
          "assignments",
          (row) => row.person === approver && !row.end,
        ).start = "2026-12-31";
      },
    ],
    [
      "Q3 one each",
      (r) => {
        const step = stepOf(r, request(r, "review"));
        r.approvals!.push({ ...step, id: "X" });
      },
    ],
    ["Q3 asker", (r) => (request(r, "done").requester = retired(r))],
    [
      "Q3 unit",
      (r) => {
        const row = request(r, "done");
        row.org = first(r, "orgs", (org) => org.code !== row.org).code;
      },
    ],
    [
      "Q3 asker there then",
      (r) => {
        const { requester } = request(r, "done");
        first(
          r,
          "assignments",
          (row) => row.person === requester && !row.end,
        ).start = "2026-12-31";
      },
    ],
    [
      "Q3 own asset",
      (r) => {
        const row = request(r, "active", "repair");
        row.asset = first(r, "assets", (one) => one.org !== row.org).code;
      },
    ],
    [
      "Q4 asset was there",
      (r) => {
        const { asset } = request(r, "active", "repair");
        first(r, "assets", (row) => row.code === asset).introducedOn =
          "2026-12-31";
      },
    ],
    [
      "Q4 asset was in use",
      (r) => {
        const { asset, registeredAt } = request(r, "active", "repair");
        first(
          r,
          "workOrders",
          (row) => row.asset === asset && !row.parent,
        ).start = registeredAt;
      },
    ],
    [
      "Q3 own types",
      (r) => {
        const line = r.requestLines![0]!;
        const row = first(r, "requests", (one) => one.id === line.request);
        const [one, other] = ["SF-", "RH-"].map((type) =>
          first(r, "assets", (asset) => String(asset.code).startsWith(type)),
        ) as [SampleRow, SampleRow];
        row.org = one.org;
        line.item = other.item;
      },
    ],
    [
      "Q4 in turn",
      (r) => (stepOf(r, request(r, "done")).decidedAt = "2020-01-01T10:00"),
    ],
    ["Q4 asked", (r) => delete request(r, "done").requestedOn],
    [
      "Q4 by now",
      (r) => (request(r, "draft").registeredAt = "2027-01-01T09:00"),
    ],
    ["Q4 done", (r) => delete request(r, "done").doneOn],
    ["Q4 needed", (r) => (request(r, "done").neededOn = "2020-01-01")],
    [
      "Q4 some overdue",
      (r) => {
        for (const row of r.requests!) row.neededOn = "2027-06-01";
      },
    ],
    [
      "Q5 needed",
      (r) => {
        const line = lineOf(r, request(r, "active", "buy"));
        const item = first(r, "items", (row) => row.code === line.item);
        r.stock!.push({
          item: item.code,
          quantity: 1e6,
          location: "X",
        });
        for (const row of r.stock!)
          if (row.item === item.code) row.quantity = 1e6;
      },
    ],
    [
      "Q5 there",
      (r) => {
        const row = first(
          r,
          "requests",
          (one) =>
            one.kind === "issue" &&
            one.status !== "done" &&
            one.status !== "rejected",
        );
        lineOf(r, row).quantity = 1e6;
      },
    ],
    [
      "Q7 buy",
      (r) => {
        for (const row of r.purchaseOrders!) row.status = "cancelled";
      },
    ],
    [
      "Q7 issue",
      (r) => {
        for (const row of r.stockDocs!) row.status = "cancelled";
      },
    ],
    [
      "Q7 repair",
      (r) => {
        for (const row of r.workOrders!) row.place = "X";
      },
    ],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(requestFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      requestFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
  it("Q6 every state", () => {
    const rows = make({ size: "medium" });
    for (const row of rows.requests!)
      if (row.status === "sent") row.status = "review";
    expect(requestFacts(rows, REF).join()).toContain("Q6 every state");
  });
});
