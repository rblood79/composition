import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_INDUSTRIES, type SampleIndustryId } from "../types";
import { INVENTORY } from "../inventory";
import type { SampleRow, SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { inventoryFacts } from "./support/inventoryFacts";

/** ADR-355 G3 — inventory and logistics, counted again from the rows (breakdown §4.2). */
const REF = "2026-12-31";
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const world = createSampleWorld({
    industry: "manufacturing",
    size: "small",
    seed: 1,
    refDate: REF,
    locale: "ko",
    ...overrides,
  });
  return { ...SAMPLE_CONCEPTS.rows(world), ...INVENTORY.rows(world) };
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

describe.each(SAMPLE_INDUSTRIES)("ADR-355 G3 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "L1 ~ L14 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const) {
        const rows = make({ industry, size, seed, locale });
        // (L7 is of the larger sizes: the small world has a dozen issues in all.)
        expect(
          inventoryFacts(rows, REF, { levels: size !== "small" }).slice(0, 8),
        ).toEqual([]);
        for (const name of Object.keys(INVENTORY.tables))
          expect([name, rows[name]!.length <= 1000]).toEqual([name, true]);
      }
    },
    60_000,
  );

  it("and with the seeds a person gets (forty small worlds)", () => {
    for (let seed = 100; seed < 140; seed += 1)
      expect([
        seed,
        inventoryFacts(make({ industry, seed }), REF, { levels: false }),
      ]).toEqual([seed, []]);
  });

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          inventoryFacts(make({ industry, size, refDate }), refDate, {
            levels: size !== "small",
          }).slice(0, 8),
        ).toEqual([]);
    },
    60_000,
  );

  it("the language changes the texts and the currency only", () => {
    const TEXTS = new Set([
      "name",
      "title",
      "address",
      "region",
      "city",
      "description",
      "price",
      "fee",
      "inAmount",
      "outAmount",
      "moveAmount",
      "adjustAmount",
      "target",
      "opening",
      "closing",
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
        seen("stockDocs", "kind"),
        seen("stockDocs", "status"),
        seen("lots", "status"),
        seen("shipments", "status"),
        seen("countRounds", "kind"),
        seen("countRounds", "status"),
        seen("countLines", "status"),
      ]).toEqual([3, 5, 4, 3, 3, 3, 2]);
      for (const [table, about] of [
        ["stockDocs", 160],
        ["stockLines", 480],
        ["stock", 160],
        ["shipments", 60],
        ["monthlyLogistics", 36],
        ["countRounds", 6],
        ["stockAdjustments", 40],
      ] as const) {
        const count = rows[table]!.length;
        expect([
          table,
          count,
          count > about * 0.6 && count < about * 1.3,
        ]).toEqual([table, count, true]);
      }
    }
  });
});

it("the stock is spread over every site", () => {
  for (const industry of SAMPLE_INDUSTRIES) {
    const rows = make({ industry, size: "large" });
    const bySite = [1, 2, 3, 4].map(
      (site) =>
        rows.stock!.filter((row) =>
          String(row.location).startsWith(`L-${site}`),
        ).length / rows.stock!.length,
    );
    expect(Math.min(...bySite)).toBeGreaterThan(0.15);
    expect(rows.countLines!.length).toBeGreaterThan(800);
  }
});

it("who sells has customers for its issues; a unit that does not has none", () => {
  const partnersOf = (industry: SampleIndustryId) =>
    make({ industry, size: "medium" }).stockDocs!.filter(
      (doc) => doc.kind === "out" && doc.partner,
    ).length;
  for (const industry of ["enterprise", "manufacturing", "logistics"] as const)
    expect(partnersOf(industry)).toBeGreaterThan(20);
  expect(partnersOf("infrastructure")).toBe(0);
  expect(partnersOf("defense")).toBe(0);
});

it("who has vehicles that carry goods delivers with them; the others' drivers have none", () => {
  for (const industry of SAMPLE_INDUSTRIES)
    for (const size of ["medium", "large"] as const) {
      const own = make({ industry, size }).shipments!.filter(
        (row) => row.driver,
      );
      const rides = own.filter((row) => row.vehicle);
      if (industry === "logistics" || industry === "enterprise") {
        expect(rides.length).toBe(own.length);
        expect(rides.length).toBeGreaterThan(5);
      } else expect(rides).toEqual([]);
    }
});

it("what is on its way is on the way: between the site and the customer, heading there", () => {
  const rad = Math.PI / 180;
  const angle = (a: SampleRow, b: SampleRow) => {
    const [p, q] = [(a.latitude as number) * rad, (b.latitude as number) * rad];
    const turn = ((b.longitude as number) - (a.longitude as number)) * rad;
    return Math.acos(
      Math.min(
        1,
        Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(turn),
      ),
    );
  };
  let abroad = 0;
  for (const seed of SEEDS) {
    const rows = make({ size: "large", seed });
    for (const row of rows.shipments!.filter((s) => s.status === "moving")) {
      const from = rows.locations!.find((l) => l.code === row.from)!;
      const doc = rows.stockDocs!.find((d) => d.id === row.doc)!;
      const to = rows.partners!.find((p) => p.code === doc.partner)!;
      const whole = angle(from, to);
      expect(angle(from, row) + angle(row, to)).toBeCloseTo(whole, 3);
      expect(angle(from, row) / whole).toBeCloseTo(
        (row.progress as number) / 100,
        2,
      );
      const ahead = {
        latitude:
          (row.latitude as number) +
          0.05 * Math.cos((row.heading as number) * rad),
        longitude:
          (row.longitude as number) +
          (0.05 * Math.sin((row.heading as number) * rad)) /
            Math.cos((row.latitude as number) * rad),
      };
      expect(angle(ahead, to)).toBeLessThan(angle(row, to));
      if (to.country !== "410") abroad += 1;
    }
  }
  expect(abroad).toBeGreaterThan(0);
});

it("the facts read no shared field the model does not name (`dependsOn`)", () => {
  const read = new Set<string>();
  // (A world that has vehicles of its own to deliver with.)
  const rows = make({ industry: "logistics", size: "medium" });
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
  expect(inventoryFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...INVENTORY.dependsOn!].sort());
});

describe("ADR-355 G3 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: SampleRow) => unknown = () => true,
  ) => rows[table]!.find(test)!;
  const add = (row: SampleRow, key: string, by = 1) =>
    ((row[key] as number) += by);
  const doc = (rows: SampleRows, kind: string, status = "done") =>
    first(rows, "stockDocs", (d) => d.kind === kind && d.status === status);
  const closed = (rows: SampleRows) =>
    first(rows, "countRounds", (r) => r.status === "closed").id;
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    ["L1 stock", (r) => add(r.stock![0]!, "quantity")],
    ["L1 rows", (r) => r.stock!.pop()],
    [
      "L1 never below 0",
      (r) => {
        const { id } = doc(r, "out");
        add(
          first(r, "stockLines", (l) => l.doc === id),
          "quantity",
          99999,
        );
      },
    ],
    ["L1 capacity", (r) => (r.stock![0]!.capacity = 0)],
    [
      "L2 unit",
      (r) =>
        (r.stockLines![0]!.unit =
          r.stockLines![0]!.unit === "EA" ? "kg" : "EA"),
    ],
    ["L2 price", (r) => add(r.stockLines![0]!, "price")],
    ["L3 in", (r) => add(r.monthlyLogistics![3]!, "inAmount")],
    ["L3 out", (r) => add(r.monthlyLogistics![3]!, "outAmount")],
    ["L3 move", (r) => add(r.monthlyLogistics![3]!, "moveAmount")],
    ["L3 adjust", (r) => add(r.monthlyLogistics![3]!, "adjustAmount")],
    ["L3 closing", (r) => add(r.monthlyLogistics![3]!, "closing")],
    ["L3 opening", (r) => add(r.monthlyLogistics![4]!, "opening")],
    // (Every month moved by the same amount: the months still follow one another.)
    [
      "L14 closing",
      (r) => {
        for (const row of r.monthlyLogistics!) {
          add(row, "opening", 100);
          add(row, "closing", 100);
        }
      },
    ],
    [
      "L4 partner",
      (r) =>
        (doc(r, "in").partner = first(
          r,
          "partners",
          (p) => p.kind === "customer",
        ).code),
    ],
    [
      "L4 carrier",
      (r) =>
        (first(r, "shipments", (s) => s.carrier).carrier = first(
          r,
          "partners",
          (p) => p.kind === "supplier",
        ).code),
    ],
    [
      "L4 main supplier",
      (r) => {
        const receipt = first(
          r,
          "stockDocs",
          (d) => d.kind === "in" && d.partner,
        );
        receipt.partner = first(
          r,
          "partners",
          (p) => p.kind === "supplier" && p.code !== receipt.partner,
        ).code;
      },
    ],
    ["L5 ends", (r) => (doc(r, "in").from = doc(r, "in").to)],
    ["L5 two sites", (r) => (doc(r, "move").from = doc(r, "move").to)],
    ["L6 issue", (r) => (r.shipments![0]!.doc = doc(r, "in").id)],
    ["L6 after", (r) => (r.shipments![0]!.departAt = "2020-01-01T09:00")],
    [
      "L6 state",
      (r) => (first(r, "shipments", (s) => s.status === "done").progress = 50),
    ],
    [
      "L6 position",
      (r) => (first(r, "shipments", (s) => s.status === "done").speed = 50),
    ],
    [
      "L7",
      (r) => {
        for (const item of r.items!) delete item.reorderPoint;
      },
    ],
    [
      "L8",
      (r) => {
        for (const line of r.stockLines!) line.unit = "EA";
      },
    ],
    ["L9 month", (r) => r.monthlyLogistics!.splice(5, 1)],
    ["L10 left", (r) => add(r.lots![0]!, "left")],
    ["L10 receipt", (r) => add(r.lots![0]!, "received")],
    [
      "L10 state",
      (r) =>
        (first(
          r,
          "lots",
          (l) => l.status === "usable" && l.expiresOn,
        ).expiresOn = "2026-12-30"),
    ],
    [
      "L11 booked",
      (r) =>
        add(
          first(r, "countLines", (l) => l.round === closed(r)),
          "booked",
        ),
    ],
    [
      "L11 site",
      (r) => {
        const line = first(r, "countLines", (l) => l.round === closed(r));
        line.location = first(
          r,
          "stock",
          (s) =>
            String(s.location).slice(0, 3) !==
            String(line.location).slice(0, 3),
        ).location;
      },
    ],
    [
      "L11 one line",
      (r) => r.countLines!.push({ ...r.countLines![0]!, id: "X" }),
    ],
    ["L12", (r) => r.stockAdjustments!.pop()],
    ["L12 quantity", (r) => add(r.stockAdjustments![0]!, "quantity")],
    [
      "L13 line",
      (r) => (first(r, "countLines", (l) => l.status === "open").counted = 0),
    ],
    ["L13 progress", (r) => add(r.countRounds![0]!, "progress", -1)],
    [
      "L13 one going on",
      (r) =>
        (first(r, "countRounds", (c) => c.status === "active").status =
          "closed"),
    ],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(inventoryFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      inventoryFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});

it("a count's correction is in the month's closing: 10 at 100 with 2 found is 1,200", () => {
  const closing = (last: number) => {
    const rows = make();
    // One item, one receipt before the year, one count that found two more.
    const [item] = rows.items!.filter((row) => row.unit === "EA");
    Object.assign(item!, { price: 100 });
    const site = first(rows.locations!, (row) => row.kind === "site").code;
    const place = first(
      rows.locations!,
      (row) => row.parent && String(row.code).startsWith(String(site)),
    ).code;
    const person = first(
      rows.people!,
      (row) => row.status === "active" && String(row.hiredOn) < "2025",
    ).id;
    const line = { item: item!.code, unit: "EA", price: 100 };
    const months = Array.from(
      { length: 12 },
      (_, index) => `2026-${String(index + 1).padStart(2, "0")}`,
    );
    return inventoryFacts(
      {
        ...rows,
        stockDocs: [
          {
            id: "D",
            kind: "in",
            status: "done",
            to: place,
            owner: person,
            date: "2025-12-20",
            registeredAt: "2025-12-19T10:00",
          },
        ],
        stockLines: [{ id: "L", doc: "D", quantity: 10, ...line }],
        stock: [
          {
            id: "S",
            location: place,
            item: item!.code,
            unit: "EA",
            quantity: 12,
            capacity: 100,
          },
        ],
        lots: [],
        shipments: [],
        countRounds: [
          {
            id: "R",
            site,
            status: "closed",
            start: "2026-03-10",
            end: "2026-03-12",
            progress: 100,
            owner: person,
          },
        ],
        countLines: [
          {
            id: "C",
            round: "R",
            location: place,
            booked: 10,
            counted: 12,
            status: "counted",
            counter: person,
            countedAt: "2026-03-10T10:00",
            reason: "entry",
            ...line,
          },
        ],
        stockAdjustments: [
          {
            id: "A",
            line: "C",
            quantity: 2,
            unit: "EA",
            approver: person,
            date: "2026-03-12",
          },
        ],
        monthlyLogistics: months.map((month, index) => ({
          month,
          site,
          inAmount: 0,
          outAmount: 0,
          moveAmount: 0,
          adjustAmount: index === 2 ? 200 : 0,
          opening: index < 3 ? 1000 : last,
          closing: index < 2 ? 1000 : last,
        })),
      },
      REF,
      { levels: false },
    ).filter((line) => !/^L8|^L13 one/.test(line));
  };
  const first = (rows: SampleRow[], test: (row: SampleRow) => unknown) =>
    rows.find(test)!;
  expect(closing(1200)).toEqual([]);
  // (As it was before the design counted corrections.)
  const left = closing(1000).map((line) =>
    line.split(" ").slice(0, 2).join(" "),
  );
  expect(new Set(left)).toEqual(new Set(["L3 closing", "L14 closing"]));
});
