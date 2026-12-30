import { describe, expect, it } from "vitest";
import { SAMPLE_CONCEPTS } from "../concepts";
import { SAMPLE_READY_INDUSTRIES } from "../industries";
import { OPERATIONS } from "../operations";
import type { SampleRows, SampleWorldInput } from "../types";
import { createSampleWorld } from "../world";
import { operationFacts } from "./support/operationFacts";

/** ADR-355 G2 — operations and maintenance, counted again from the rows (breakdown §4.1). */
const REF = "2026-12-31";
const make = (overrides: Partial<SampleWorldInput> = {}): SampleRows => {
  const world = createSampleWorld({
    industry: "defense",
    size: "small",
    seed: 1,
    refDate: REF,
    locale: "ko",
    ...overrides,
  });
  return { ...SAMPLE_CONCEPTS.rows(world), ...OPERATIONS.rows(world) };
};
const SEEDS = [1, 2, 3, 20261231, 987654321];

describe.each(SAMPLE_READY_INDUSTRIES)("ADR-355 G2 — %s", (industry) => {
  it.each(
    (["small", "medium", "large"] as const).flatMap((size) =>
      SEEDS.map((seed) => [size, seed] as const),
    ),
  )(
    "O1 ~ O12 hold in both languages (%s, seed %i)",
    (size, seed) => {
      for (const locale of ["ko", "en"] as const)
        expect(
          operationFacts(make({ industry, size, seed, locale }), REF).slice(
            0,
            8,
          ),
        ).toEqual([]);
    },
    60_000,
  );

  it.each(["2027-01-01", "2028-02-29", "2026-03-31"])(
    "and on %s",
    (refDate) => {
      for (const size of ["small", "large"] as const)
        expect(
          operationFacts(make({ industry, size, refDate }), refDate).slice(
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
      "note",
      "finding",
      "position",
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

  it("every choice in use, and the weeks ahead", () => {
    const rows = make({ industry, size: "medium" });
    const seen = (table: string, field: string) =>
      new Set(rows[table]!.map((row) => row[field]));
    expect(seen("placements", "purpose").size).toBe(4);
    expect(seen("opSchedules", "status").size).toBe(3);
    expect(seen("opSchedules", "kind").size).toBe(3);
    expect(seen("inspections", "kind").size).toBe(4);
    expect(seen("inspections", "condition").size).toBe(5);
    expect(seen("workOrders", "status").size).toBe(4);
    expect(seen("workOrders", "kind").size).toBe(6);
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
  expect(operationFacts(rows, REF)).toEqual([]);
  expect([...read].sort()).toEqual([...OPERATIONS.dependsOn!].sort());
});

describe("ADR-355 G2 — the facts can fail", () => {
  const first = (
    rows: SampleRows,
    table: string,
    test: (row: Record<string, unknown>) => unknown,
  ) => rows[table]!.find(test)!;
  const add = (row: Record<string, unknown>, key: string, by = 1) =>
    ((row[key] as number) += by);
  const BREAKS: readonly [string, (rows: SampleRows) => void][] = [
    ["O1 host", (r) => (first(r, "mounts", (m) => !m.end).host = "none")],
    [
      "O2 hours",
      (r) =>
        add(
          first(r, "components", (c) => c.kind === "major"),
          "hours",
          0.1,
        ),
    ],
    ["O2 at mount", (r) => add(r.mounts![0]!, "hoursAtMount", 0.1)],
    ["O3 uses", (r) => add(r.opRecords![0]!, "uses")],
    ["O3 person", (r) => add(r.opRecords![0]!, "hours", 0.1)],
    [
      "O4",
      (r) => {
        const gone = first(
          r,
          "mounts",
          (m) => m.reason === "moved" || m.reason === "periodic",
        );
        const next = first(
          r,
          "mounts",
          (m) => m.host === gone.host && m.start === gone.end,
        );
        next.start = "2026-12-30";
      },
    ],
    [
      "O5 life",
      (r) =>
        (first(r, "mounts", (m) => m.reason === "life").hoursAtRemoval = 1),
    ],
    [
      "O6 now",
      (r) =>
        (first(r, "placements", (p) => !p.end).spot = r.locations!.find(
          (l) => l.capacity,
        )!.code),
    ],
    [
      "O6 room",
      (r) =>
        r.placements!.push(
          ...[1, 2].map((n) => ({
            ...first(r, "placements", (p) => !p.end),
            id: `X${n}`,
          })),
        ),
    ],
    [
      "O7 overlap",
      (r) => (r.opSchedules![1] = { ...r.opSchedules![0]!, id: "X" }),
    ],
    [
      "O7 qualified",
      (r) =>
        (r.opSchedules![0]!.operator = r.people!.find(
          (p) => p.jobFamily === "maintenance",
        )!.id),
    ],
    ["O8", (r) => r.opRecords!.pop()],
    [
      "O9",
      (r) =>
        (first(r, "assets", (a) => a.status === "maintenance").status =
          "available"),
    ],
    [
      "O10 cover",
      (r) =>
        (first(r, "workOrders", (w) => w.parent && w.status === "done").end =
          "2027-06-01T10:00"),
    ],
    [
      "O10 before",
      (r) =>
        (first(
          r,
          "workOrders",
          (w) => (w.predecessors as string[]).length > 0,
        ).start = "2025-01-01T09:00"),
    ],
    [
      "O10 state",
      (r) => (first(r, "workOrders", (w) => w.status === "done").progress = 60),
    ],
    [
      "O10 swap",
      (r) =>
        (first(r, "workOrders", (w) => w.kind === "periodic").kind = "swap"),
    ],
    [
      "O11 work",
      (r) =>
        (first(r, "inspections", (i) => i.condition === "A").condition = "E"),
    ],
    ["O11 next", (r) => (r.inspections![0]!.nextOn = "2030-01-01")],
    ["O12 rate", (r) => add(r.monthlyAvailability![0]!, "rate")],
    ["O12 hours", (r) => add(r.monthlyAvailability![0]!, "hours", 0.1)],
    ["reading hours", (r) => add(r.measurements![0]!, "totalHours", 50)],
  ];
  it.each(BREAKS)("%s", (fact, breakIt) => {
    const rows = make();
    expect(operationFacts(rows, REF)).toEqual([]);
    breakIt(rows);
    expect(
      operationFacts(rows, REF).some((line) => line.startsWith(`${fact} `)),
    ).toBe(true);
  });
});
